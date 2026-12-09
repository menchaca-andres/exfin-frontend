import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiRequest } from '../api/client';

interface ServiceDescriptor {
  name: string;
  description: string;
  endpoint: string;
}

const SERVICES: ServiceDescriptor[] = [
  { name: 'gateway', description: 'API Gateway y autenticación JWT', endpoint: '/api/health' },
  { name: 'simuladores', description: 'Buró SOAP, OCR y fuentes externas', endpoint: '/api/simuladores/health' },
  { name: 'ms-solicitudes', description: 'Originación y orquestación de solicitudes', endpoint: '/api/solicitudes/health' },
  { name: 'ms-scoring', description: 'Motor de scoring SHAP, Blue/Green y Circuit Breaker', endpoint: '/api/scoring/health' },
  { name: 'ms-creditos', description: 'Decisión de créditos (CQRS + Event Sourcing)', endpoint: '/api/creditos/health' },
  { name: 'ms-desembolsos', description: 'Desembolso multicanal con reintentos', endpoint: '/api/desembolsos/health' },
  { name: 'ms-cobranza', description: 'Cuotas, recordatorios, acuerdos y mora', endpoint: '/api/cobranza/health' },
  { name: 'ms-inversionistas', description: 'Métricas de cartera en tiempo real', endpoint: '/api/inversionistas/health' },
  { name: 'ms-fraude', description: 'Verificación biométrica local y velocidad', endpoint: '/api/fraude/health' },
  { name: 'ms-educacion', description: 'Educación financiera gamificada', endpoint: '/api/educacion/health' },
  { name: 'ms-auditoria', description: 'Libro inmutable firmado con Ed25519', endpoint: '/api/auditoria/health' },
];

type HealthState = 'loading' | 'ok' | 'degraded' | 'offline';

export function DashboardPage() {
  const [statuses, setStatuses] = useState<Record<string, { state: HealthState; db?: string }>>({});

  async function refresh() {
    const next: Record<string, { state: HealthState; db?: string }> = {};
    await Promise.all(
      SERVICES.map(async (svc) => {
        try {
          const data = await apiRequest<{ status?: string; database?: string; dbConnected?: boolean }>(
            svc.endpoint,
          );
          const state: HealthState =
            data.status === 'ok' ? 'ok' : data.status === 'degraded' ? 'degraded' : 'ok';
          next[svc.name] = { state, db: data.database };
        } catch {
          next[svc.name] = { state: 'offline' };
        }
      }),
    );
    setStatuses(next);
  }

  useEffect(() => {
    refresh();
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
        <div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Estado de Microservicios</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Verificación en tiempo real a través del API Gateway
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={refresh}>
          <RefreshCw size={15} />
          Actualizar
        </button>
      </div>

      <div className="grid-cards">
        {SERVICES.map((svc) => {
          const info = statuses[svc.name] || { state: 'loading' as HealthState };
          const badgeClass =
            info.state === 'ok'
              ? 'badge-ok'
              : info.state === 'degraded'
                ? 'badge-warn'
                : info.state === 'offline'
                  ? 'badge-err'
                  : 'badge-info';

          return (
            <div className="card" key={svc.name} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '0.95rem' }}>{svc.name}</strong>
                <span className={`badge ${badgeClass}`}>{info.state.toUpperCase()}</span>
              </div>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                {svc.description}
              </div>
              <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                {svc.endpoint}
                {info.db ? ` · DB: ${info.db}` : ''}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
