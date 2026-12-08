import { useEffect, useState, type FormEvent } from 'react';
import { Check, RefreshCw, ShieldAlert, ShieldCheck, X } from 'lucide-react';
import { ApiClientError, apiRequest } from '../../api/client';

interface AlertaFraude {
  id: string;
  solicitudId: string;
  ci: string;
  ciHash: string;
  dispositivoId: string;
  riesgo: 'BAJO' | 'MEDIO' | 'ALTO';
  similitudBiometrica: number;
  motivos: string[];
  estado: 'PENDIENTE' | 'CONFIRMADA' | 'DESCARTADA';
  revisadoPor: string | null;
  comentarioRevision: string | null;
  creadoEn: string;
}

interface IdentidadRobadaResumen {
  id: string;
  ciMasked: string;
  ciHash: string;
  motivo: string;
  fuente: string;
  dimensionesVector: number;
}

export function FraudePage() {
  const [alertas, setAlertas] = useState<AlertaFraude[]>([]);
  const [identidades, setIdentidades] = useState<IdentidadRobadaResumen[]>([]);
  const [filtroEstado, setFiltroEstado] = useState<string>('');
  const [comentarioMap, setComentarioMap] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Quick fraud evaluation tester
  const [testCi, setTestCi] = useState('9011223');
  const [testDispositivo, setTestDispositivo] = useState('device-demo-01');
  const [testResultado, setTestResultado] = useState<Record<string, unknown> | null>(null);

  async function cargarDatos() {
    setLoading(true);
    setError(null);
    try {
      const query = filtroEstado ? `?estado=${filtroEstado}` : '';
      const [alertRes, idRes] = await Promise.all([
        apiRequest<{ alertas: AlertaFraude[] }>(`/api/fraude/alertas${query}`),
        apiRequest<{ identidades: IdentidadRobadaResumen[] }>('/api/fraude/identidades-robadas'),
      ]);
      setAlertas(alertRes.alertas || []);
      setIdentidades(idRes.identidades || []);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(`${err.code}: ${err.message} (Requiere rol ANALISTA, ADMIN o REGULADOR)`);
      } else {
        setError('No se pudo conectar con ms-fraude.');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargarDatos();
  }, [filtroEstado]);

  async function resolver(id: string, estado: 'CONFIRMADA' | 'DESCARTADA') {
    setError(null);
    try {
      await apiRequest(`/api/fraude/alertas/${id}/resolver`, {
        method: 'PATCH',
        body: JSON.stringify({
          estado,
          comentario: comentarioMap[id] || `Resuelta por analista como ${estado}`,
        }),
      });
      await cargarDatos();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(`${err.code}: ${err.message}`);
      }
    }
  }

  async function ejecutarPruebaRapida(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const vector =
      testCi === '9011223'
        ? [0.99, 0.01, 0.98, 0.02, 0.97, 0.03, 0.96, 0.04]
        : [0.12, 0.85, 0.33, 0.71, 0.44, 0.62, 0.19, 0.91];
    try {
      const res = await apiRequest<Record<string, unknown>>('/api/fraude/evaluar', {
        method: 'POST',
        body: JSON.stringify({
          solicitudId: `demo-${Date.now()}`,
          ci: testCi,
          vectorBiometrico: vector,
          dispositivoId: testDispositivo,
        }),
      });
      setTestResultado(res);
      await cargarDatos();
    } catch (err) {
      if (err instanceof ApiClientError) setError(`${err.code}: ${err.message}`);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
            <span className="badge badge-ok">
              <ShieldCheck size={12} /> Data Residency: LOCAL_IN_COUNTRY
            </span>
          </div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Detección de Fraude Biométrico &amp; Velocidad</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Comparación biométrica local (&lt; 2s) contra identidades robadas y reglas de velocidad por documento/dispositivo.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <select
            className="input-field"
            value={filtroEstado}
            onChange={(e) => setFiltroEstado(e.target.value)}
            aria-label="Filtrar alertas por estado"
          >
            <option value="">Todos los estados</option>
            <option value="PENDIENTE">Pendientes</option>
            <option value="CONFIRMADA">Confirmadas</option>
            <option value="DESCARTADA">Descartadas</option>
          </select>
          <button type="button" className="btn btn-secondary" onClick={cargarDatos} disabled={loading}>
            <RefreshCw size={15} /> Actualizar
          </button>
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      {/* Alerts List */}
      <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Bandeja de Alertas ({alertas.length})</h2>
        {alertas.length === 0 ? (
          <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            No hay alertas de fraude para el filtro seleccionado.
          </p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {alertas.map((a) => (
              <div
                key={a.id}
                style={{
                  border: '1px solid var(--border-subtle)',
                  borderRadius: 'var(--radius-md)',
                  padding: 14,
                  background: 'var(--bg-elevated)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 10,
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <ShieldAlert
                      size={18}
                      color={a.riesgo === 'ALTO' ? 'var(--status-danger)' : 'var(--status-warning)'}
                    />
                    <strong>Solicitud {a.solicitudId}</strong>
                    <span className={`badge ${a.riesgo === 'ALTO' ? 'badge-err' : 'badge-warn'}`}>
                      RIESGO {a.riesgo}
                    </span>
                    <span
                      className={`badge ${
                        a.estado === 'PENDIENTE'
                          ? 'badge-warn'
                          : a.estado === 'CONFIRMADA'
                            ? 'badge-err'
                            : 'badge-ok'
                      }`}
                    >
                      {a.estado}
                    </span>
                  </div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Similitud biométrica: <strong>{(a.similitudBiometrica * 100).toFixed(1)}%</strong> · Dispositivo:{' '}
                    {a.dispositivoId}
                  </div>
                </div>

                <ul style={{ margin: 0, paddingLeft: 20, fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                  {a.motivos.map((m, idx) => (
                    <li key={idx}>{m}</li>
                  ))}
                </ul>

                {a.estado === 'PENDIENTE' ? (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <input
                      type="text"
                      className="input-field"
                      placeholder="Comentario de revisión del analista..."
                      style={{ flex: 1, minWidth: 220, padding: '7px 10px', fontSize: '0.84rem' }}
                      value={comentarioMap[a.id] || ''}
                      onChange={(e) =>
                        setComentarioMap((prev) => ({ ...prev, [a.id]: e.target.value }))
                      }
                    />
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ borderColor: 'var(--status-danger)', color: '#fca5a5' }}
                      onClick={() => resolver(a.id, 'CONFIRMADA')}
                    >
                      <Check size={14} /> Confirmar Fraude
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => resolver(a.id, 'DESCARTADA')}
                    >
                      <X size={14} /> Descartar Alerta
                    </button>
                  </div>
                ) : (
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                    Revisado por <strong>{a.revisadoPor}</strong>: {a.comentarioRevision || 'Sin comentario'}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Bottom grid: Local Stolen Watchlist + Quick Simulator */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 18 }}>
        <div className="card">
          <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>
            Base Local de Identidades Robadas ({identidades.length})
          </h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {identidades.map((id) => (
              <div
                key={id.id}
                style={{
                  padding: 10,
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-page)',
                  border: '1px solid var(--border-subtle)',
                  fontSize: '0.82rem',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <strong style={{ fontFamily: 'var(--font-mono)' }}>CI {id.ciMasked}</strong>
                  <span className="badge badge-info">{id.fuente}</span>
                </div>
                <div style={{ color: 'var(--text-secondary)', marginTop: 4 }}>{id.motivo}</div>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>Prueba rápida de evaluación biométrica / velocidad</h2>
          <form onSubmit={ejecutarPruebaRapida} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="input-group">
              <label className="input-label" htmlFor="test-ci">
                CI (usa 9011223 para identidad robada o 6012345 repetido 3+ veces para velocidad)
              </label>
              <input
                id="test-ci"
                className="input-field"
                value={testCi}
                onChange={(e) => setTestCi(e.target.value)}
              />
            </div>
            <div className="input-group">
              <label className="input-label" htmlFor="test-dev">Dispositivo</label>
              <input
                id="test-dev"
                className="input-field"
                value={testDispositivo}
                onChange={(e) => setTestDispositivo(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Evaluar contra motor local (&lt; 2s)
            </button>
          </form>

          {testResultado && (
            <pre
              style={{
                marginTop: 12,
                padding: 10,
                background: 'var(--bg-page)',
                borderRadius: 6,
                fontSize: '0.75rem',
                fontFamily: 'var(--font-mono)',
                color: 'var(--text-secondary)',
                overflowX: 'auto',
              }}
            >
              {JSON.stringify(testResultado, null, 2)}
            </pre>
          )}
        </div>
      </div>
    </div>
  );
}
