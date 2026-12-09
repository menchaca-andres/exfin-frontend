import { useEffect, useState } from 'react';
import { apiRequest, buildSseUrl } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

interface SegmentoMora {
  segmento: string;
  creditos: number;
  saldoVigenteUsd: number;
  capitalMoraUsd: number;
  porcentajeMora: number;
}

interface FlujoMes {
  mes: string;
  ingresoProyectadoUsd: number;
}

interface CreditoCartera {
  id: string;
  creditoId: string;
  fondoId: string;
  nombreFondo: string;
  segmento: string;
  montoCapitalUsd: number;
  saldoVigenteUsd: number;
  tasaAnual: number;
  plazoMeses: number;
  estado: string;
  diasMora: number;
  ingresosCobradosUsd: number;
}

interface PortalInversionistasResponse {
  fondoFiltrado: string;
  eventosProcesados: number;
  ultimaActualizacion: string;
  kpis: {
    tirAnualPct: number;
    morosidadPct: number;
    capitalDesembolsadoUsd: number;
    saldoVigenteUsd: number;
    exposicionRiesgoUsd: number;
  };
  morosidadPorSegmento: SegmentoMora[];
  flujoProyectado12M: FlujoMes[];
  cartera: CreditoCartera[];
}

export function InversionistasPage() {
  const { user } = useAuth();
  const [fondoId, setFondoId] = useState<string>(user?.fondoId ?? 'FONDO-ANDES-01');
  const [data, setData] = useState<PortalInversionistasResponse | null>(null);
  const [sseConectado, setSseConectado] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cargar(selectedFondo = fondoId) {
    try {
      setError(null);
      const res = await apiRequest<PortalInversionistasResponse>(
        `/api/inversionistas/portal?fondoId=${encodeURIComponent(selectedFondo)}`,
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error cargando portal de inversionistas');
    }
  }

  useEffect(() => {
    void cargar(fondoId);
  }, [fondoId]);

  useEffect(() => {
    const es = new EventSource(buildSseUrl('/api/inversionistas/stream'));
    es.addEventListener('connected', () => setSseConectado(true));
    es.addEventListener('cartera_actualizada', () => {
      void cargar(fondoId);
    });
    es.onerror = () => setSseConectado(false);

    const interval = setInterval(() => {
      void cargar(fondoId);
    }, 5000);

    return () => {
      es.close();
      clearInterval(interval);
    };
  }, [fondoId]);

  const maxFlujo = Math.max(1, ...(data?.flujoProyectado12M.map((f) => f.ingresoProyectadoUsd) ?? [1]));

  return (
    <div className="page-container" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="badge">HU-09 · MVP 3 (80%) · I5</span>
          <h2 style={{ margin: '6px 0 4px' }}>Portal de Inversionistas en Tiempo Real</h2>
          <p style={{ margin: 0, opacity: 0.8 }}>
            Stream en vivo: <strong>{sseConectado ? 'Conectado (SSE Activo)' : 'Sincronización automática (5s)'}</strong> · Eventos Kafka procesados: <strong>{data?.eventosProcesados ?? 0}</strong>
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <label style={{ fontSize: 13 }}>
            Fondo Institucional:
            <select
              className="input"
              style={{ marginLeft: 8 }}
              value={fondoId}
              onChange={(e) => setFondoId(e.target.value)}
            >
              <option value="FONDO-ANDES-01">FONDO-ANDES-01 (Andes I)</option>
              <option value="FONDO-ALTIPLANO-02">FONDO-ALTIPLANO-02 (Altiplano II)</option>
              <option value="TODOS">Todos los Fondos (Vista Consolidada)</option>
            </select>
          </label>
        </div>
      </div>

      {error && (
        <div className="card" style={{ borderLeft: '4px solid #dc2626' }}>
          <strong>Aviso:</strong> {error}
        </div>
      )}

      {data && (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 12 }}>
            <div className="card">
              <small>TIR Anualizada Neta</small>
              <h2 style={{ margin: '4px 0', color: '#16a34a' }}>{data.kpis.tirAnualPct}%</h2>
              <small>Retorno ajustado por mora</small>
            </div>
            <div className="card">
              <small>Morosidad de Cartera</small>
              <h2 style={{ margin: '4px 0', color: data.kpis.morosidadPct > 10 ? '#dc2626' : '#d97706' }}>
                {data.kpis.morosidadPct}%
              </h2>
              <small>Capital vencido / saldo vigente</small>
            </div>
            <div className="card">
              <small>Saldo Vigente Fondeado</small>
              <h2 style={{ margin: '4px 0' }}>${data.kpis.saldoVigenteUsd.toFixed(2)}</h2>
              <small>De ${data.kpis.capitalDesembolsadoUsd.toFixed(2)} colocados</small>
            </div>
            <div className="card">
              <small>Exposición al Riesgo (VaR)</small>
              <h2 style={{ margin: '4px 0', color: '#2563eb' }}>${data.kpis.exposicionRiesgoUsd.toFixed(2)}</h2>
              <small>Ponderada por segmento</small>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
            <div className="card">
              <h3 style={{ marginTop: 0 }}>Morosidad por Segmento de Riesgo</h3>
              <table className="table" style={{ width: '100%' }}>
                <thead>
                  <tr>
                    <th>Segmento</th>
                    <th>Créditos</th>
                    <th>Saldo Vigente</th>
                    <th>En Mora</th>
                    <th>% Mora</th>
                  </tr>
                </thead>
                <tbody>
                  {data.morosidadPorSegmento.map((s) => (
                    <tr key={s.segmento}>
                      <td><strong>{s.segmento}</strong></td>
                      <td>{s.creditos}</td>
                      <td>${s.saldoVigenteUsd.toFixed(2)}</td>
                      <td>${s.capitalMoraUsd.toFixed(2)}</td>
                      <td><span className="badge">{s.porcentajeMora}%</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="card">
              <h3 style={{ marginTop: 0 }}>Flujo de Caja Proyectado (12 Meses)</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {data.flujoProyectado12M.slice(0, 8).map((f) => {
                  const pct = Math.min(100, Math.round((f.ingresoProyectadoUsd / maxFlujo) * 100));
                  return (
                    <div key={f.mes} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12 }}>
                      <span style={{ width: 55 }}>{f.mes}</span>
                      <div style={{ flex: 1, background: 'rgba(128,128,128,0.2)', borderRadius: 4, height: 12 }}>
                        <div style={{ width: `${pct}%`, background: '#2563eb', height: '100%', borderRadius: 4 }} />
                      </div>
                      <span style={{ width: 72, textAlign: 'right' }}>${f.ingresoProyectadoUsd.toFixed(2)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0 }}>Detalle de Créditos del Fondo ({data.fondoFiltrado})</h3>
            <div style={{ overflowX: 'auto' }}>
              <table className="table" style={{ width: '100%' }}>
                <thead>
                  <tr>
                    <th>Crédito</th>
                    <th>Fondo</th>
                    <th>Segmento</th>
                    <th>Capital (USD)</th>
                    <th>Saldo Vigente</th>
                    <th>Tasa Anual</th>
                    <th>Cobrado</th>
                    <th>Estado</th>
                  </tr>
                </thead>
                <tbody>
                  {data.cartera.map((c) => (
                    <tr key={c.id}>
                      <td><strong>{c.creditoId}</strong></td>
                      <td>{c.fondoId}</td>
                      <td>{c.segmento}</td>
                      <td>${Number(c.montoCapitalUsd).toFixed(2)}</td>
                      <td>${Number(c.saldoVigenteUsd).toFixed(2)}</td>
                      <td>{Number(c.tasaAnual).toFixed(2)}%</td>
                      <td>${Number(c.ingresosCobradosUsd).toFixed(2)}</td>
                      <td>
                        <span className="badge">
                          {c.estado}{c.diasMora > 0 ? ` (${c.diasMora}d)` : ''}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
