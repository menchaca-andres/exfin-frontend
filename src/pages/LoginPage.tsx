import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { ApiClientError } from '../api/client';

const DEMO_PRESETS = [
  { rol: 'SOLICITANTE', email: 'solicitante@neolend.io' },
  { rol: 'ANALISTA', email: 'analista@neolend.io' },
  { rol: 'GESTOR_COBRANZA', email: 'cobranza@neolend.io' },
  { rol: 'INVERSIONISTA', email: 'inversionista@neolend.io' },
  { rol: 'REGULADOR', email: 'regulador@neolend.io' },
  { rol: 'ADMIN', email: 'admin@neolend.io' },
  { rol: 'BUEN_PAGADOR', email: 'buenpagador@neolend.io' },
  { rol: 'SIN_HISTORIAL', email: 'sinhistorial@neolend.io' },
  { rol: 'MOROSO', email: 'moroso@neolend.io' },
  { rol: 'IDENTIDAD_ROBADA', email: 'identidadrobada@neolend.io' },
  { rol: 'MONTO_ALTO', email: 'montoalto@neolend.io' },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('solicitante@neolend.io');
  const [password, setPassword] = useState('neolend123');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      await login(email, password);
      navigate('/', { replace: true });
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(`${err.code}: ${err.message}`);
      } else {
        setError('No se pudo conectar con el gateway (puerto 3000).');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="login-container">
      <div className="card login-card">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div className="brand-mark">NL</div>
          <div>
            <h1 style={{ margin: 0, fontSize: '1.35rem' }}>NeoLend Financial Corp.</h1>
            <p style={{ margin: '2px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Acceso unificado por rol · Gateway JWT
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div className="input-group">
            <label className="input-label" htmlFor="email">
              Correo electrónico
            </label>
            <input
              id="email"
              type="email"
              className="input-field"
              autoComplete="username"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="input-group">
            <label className="input-label" htmlFor="password">
              Contraseña
            </label>
            <input
              id="password"
              type="password"
              className="input-field"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          {error && (
            <div className="alert-error" role="alert">
              {error}
            </div>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            <LogIn size={16} />
            {submitting ? 'Ingresando...' : 'Ingresar a la plataforma'}
          </button>
        </form>

        <div>
          <div
            style={{
              fontSize: '0.75rem',
              color: 'var(--text-muted)',
              marginBottom: 8,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }}
          >
            Acceso rápido de demo (clave: neolend123)
          </div>
          <div className="preset-grid">
            {DEMO_PRESETS.map((p) => (
              <button
                key={p.email}
                type="button"
                className="preset-btn"
                onClick={() => {
                  setEmail(p.email);
                  setPassword('neolend123');
                }}
              >
                <span className="preset-role">{p.rol}</span>
                <span className="preset-email">{p.email}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
