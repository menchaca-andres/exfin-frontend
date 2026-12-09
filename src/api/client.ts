export type UserRole =
  | 'SOLICITANTE'
  | 'ANALISTA'
  | 'GESTOR_COBRANZA'
  | 'INVERSIONISTA'
  | 'REGULADOR'
  | 'ADMIN';

export interface AuthUser {
  id: string;
  nombre: string;
  email: string;
  rol: UserRole;
  fondoId?: string;
  /** Solo los solicitantes de la demo: BUEN_PAGADOR, SIN_HISTORIAL, MOROSO, IDENTIDAD_ROBADA o MONTO_ALTO. */
  perfilDemo?: string;
}

export interface ApiErrorShape {
  code: string;
  message: string;
  details: unknown;
}

export class ApiClientError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: unknown;

  constructor(status: number, body: ApiErrorShape) {
    super(body.message);
    this.name = 'ApiClientError';
    this.status = status;
    this.code = body.code;
    this.details = body.details;
  }
}

const TOKEN_STORAGE_KEY = 'neolend_token';

export function getStoredToken(): string | null {
  return localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (token) {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
}

export function buildSseUrl(path: string): string {
  const token = getStoredToken();
  const normalized = path.startsWith('/') ? path : `/${path}`;
  const sep = normalized.includes('?') ? '&' : '?';
  return token ? `${normalized}${sep}token=${encodeURIComponent(token)}` : normalized;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers);

  if (!headers.has('Content-Type') && options.body && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(path, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const errBody: ApiErrorShape =
      typeof data === 'object' && data && 'code' in data
        ? (data as ApiErrorShape)
        : {
            code: `HTTP_${response.status}`,
            message: typeof data === 'string' && data ? data : response.statusText,
            details: null,
          };
    throw new ApiClientError(response.status, errBody);
  }

  return data as T;
}
