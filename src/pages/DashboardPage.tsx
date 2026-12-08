import { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { apiRequest } from '../api/client';

interface ServiceDescriptor {
  name: string;
  hu: string;
  owner: string;
  endpoint: string;
}

const SERVICES: ServiceDescriptor[] = [
  { name: 'gateway', hu: 'HU-01', owner: 'I1', endpoint: '/api/health' },
  { name: 'simuladores', hu: 'HU-02', owner: 'I1', endpoint: '/api/simuladores/health' },
  { name: 'ms-solicitudes', hu: 'HU-03', owner: 'I2', endpoint: '/api/solicitudes/health' },
  { name: 'ms-scoring', hu: 'HU-04 / HU-05', owner: 'I3', endpoint: '/api/scoring/health' },
  { name: 'ms-creditos', hu: 'HU-06', owner: 'I4', endpoint: '/api/creditos/health' },
  { name: 'ms-desembolsos', hu: 'HU-07', owner: 'I4', endpoint: '/api/desembolsos/health' },
  { name: 'ms-cobranza', hu: 'HU-08', owner: 'I5', endpoint: '/api/cobranza/health' },
  { name: 'ms-inversionistas', hu: 'HU-09', owner: 'I5', endpoint: '/api/inversionistas/health' },
  { name: 'ms-fraude', hu: 'HU-10', owner: 'I2', endpoint: '/api/fraude/health' },
  { name: 'ms-educacion', hu: 'HU-11', owner: 'I5', endpoint: '/api/educacion/health' },
  { name: 'ms-auditoria', hu: 'HU-12', owner: 'I2', endpoint: '/api/auditoria/health' },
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
                {svc.hu} · Responsable: <strong>{svc.owner}</strong>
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
