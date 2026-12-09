import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';

interface CuotaCobranza {
  id: string;
  creditoId: string;
  solicitanteId: string;
  canalPreferido: 'WHATSAPP' | 'SMS' | 'EMAIL';
  numeroCuota: number;
  totalCuotas: number;
  montoCuotaUsd: number;
  saldoCreditoUsd: number;
  fechaVencimiento: string;
  estado: 'PENDIENTE' | 'PAGADA' | 'EN_MORA' | 'REESTRUCTURADA';
  diasMora: number;
  reportadoBuro: boolean;
}

interface RecordatorioCobranza {
  id: string;
  creditoId: string;
  tipo: string;
  canal: string;
  mensaje: string;
  enviadoEn: string;
}

interface AcuerdoPago {
  id: string;
  creditoId: string;
  tipo: 'ACUERDO_PAGO' | 'REESTRUCTURACION';
  nuevoPlazoMeses: number;
  nuevaTasaAnual: number;
  detalle: string;
  creadoEn: string;
}

interface CobranzaResumenResponse {
  relojSimulado: string;
  diasAdelantados: number;
  kpis: {
    totalCuotas: number;
    pendientes: number;
    pagadas: number;
    enMora: number;
    reportadasBuro: number;
  };
  cuotas: CuotaCobranza[];
  recordatorios: RecordatorioCobranza[];
  acuerdos: AcuerdoPago[];
}

export function CobranzaPage() {
  const [data, setData] = useState<CobranzaResumenResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [creditoAcuerdo, setCreditoAcuerdo] = useState('CRED-2026-001');
  const [tipoAcuerdo, setTipoAcuerdo] = useState<'ACUERDO_PAGO' | 'REESTRUCTURACION'>('REESTRUCTURACION');
  const [nuevoPlazo, setNuevoPlazo] = useState(6);
  const [nuevaTasa, setNuevaTasa] = useState(13.5);
  const [detalleAcuerdo, setDetalleAcuerdo] = useState('Reprogramación de saldo pendiente con gracia de 15 días');

  async function cargar() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<CobranzaResumenResponse>('/api/cobranza/resumen');
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error conectando con ms-cobranza');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void cargar();
  }, []);

  async function handleAdelantarReloj(dias: number) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ mensaje: string }>('/api/cobranza/reloj/adelantar', {
        method: 'POST',
        body: JSON.stringify({ dias }),
      });
      setBanner(res.mensaje);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al adelantar reloj');
      setLoading(false);
    }
  }

  async function handlePagar(cuotaId: string) {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ mensaje: string }>(`/api/cobranza/cuotas/${cuotaId}/pagar`, {
        method: 'POST',
      });
      setBanner(res.mensaje);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error registrando pago');
      setLoading(false);
    }
  }

  async function handleCrearAcuerdo(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ mensaje: string }>('/api/cobranza/acuerdos', {
        method: 'POST',
        body: JSON.stringify({
          creditoId: creditoAcuerdo,
          tipo: tipoAcuerdo,
          nuevoPlazoMeses: nuevoPlazo,
          nuevaTasaAnual: nuevaTasa,
          detalle: detalleAcuerdo,
        }),
      });
      setBanner(res.mensaje);
      await cargar();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error creando acuerdo');
      setLoading(false);
    }
  }

  return (
    <div className="page-container" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="badge">HU-08 · MVP 2 (70%) · I5</span>
          <h2 style={{ margin: '6px 0 4px' }}>Gestión Integral de Cobranza</h2>
          <p style={{ margin: 0, opacity: 0.8 }}>
            Reloj del sistema: <strong>{data ? new Date(data.relojSimulado).toLocaleDateString() : '...'}</strong> (+{data?.diasAdelantados ?? 0} días simulados)
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" disabled={loading} onClick={() => void handleAdelantarReloj(27)}>
            Adelantar +27 días (-3d aviso)
          </button>
          <button className="btn btn-primary" disabled={loading} onClick={() => void handleAdelantarReloj(35)}>
            Adelantar +35 días (Mora &gt;30d + Buró)
          </button>
        </div>
      </div>

      {banner && (
        <div className="card" style={{ borderLeft: '4px solid #16a34a' }}>
          <strong>Evento ejecutado:</strong> {banner}
        </div>
      )}
      {error && (
        <div className="card" style={{ borderLeft: '4px solid #dc2626' }}>
          <strong>Error:</strong> {error}
        </div>
      )}

      {data && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 12 }}>
          <div className="card">
            <small>Total Cuotas</small>
            <h3 style={{ margin: '4px 0' }}>{data.kpis.totalCuotas}</h3>
          </div>
          <div className="card">
            <small>Pendientes</small>
            <h3 style={{ margin: '4px 0' }}>{data.kpis.pendientes}</h3>
          </div>
          <div className="card">
            <small>Pagadas</small>
            <h3 style={{ margin: '4px 0', color: '#16a34a' }}>{data.kpis.pagadas}</h3>
          </div>
          <div className="card">
            <small>En Mora</small>
            <h3 style={{ margin: '4px 0', color: '#dc2626' }}>{data.kpis.enMora}</h3>
          </div>
          <div className="card">
            <small>Reportadas al Buró (&gt;30d)</small>
            <h3 style={{ margin: '4px 0', color: '#b91c1c' }}>{data.kpis.reportadasBuro}</h3>
          </div>
        </div>
      )}

      <div className="card">
        <h3 style={{ marginTop: 0 }}>Cronograma de Cuotas y Control de Mora</h3>
        <div style={{ overflowX: 'auto' }}>
          <table className="table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th>Crédito</th>
                <th>Cuota</th>
                <th>Monto (USD)</th>
                <th>Vencimiento</th>
                <th>Canal</th>
                <th>Estado / Mora</th>
                <th>Buró</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              {data?.cuotas.map((c) => (
                <tr key={c.id}>
                  <td><strong>{c.creditoId}</strong></td>
                  <td>{c.numeroCuota} / {c.totalCuotas}</td>
                  <td>${Number(c.montoCuotaUsd).toFixed(2)}</td>
                  <td>{new Date(c.fechaVencimiento).toLocaleDateString()}</td>
                  <td>{c.canalPreferido}</td>
                  <td>
                    <span className="badge">
                      {c.estado}{c.diasMora > 0 ? ` (${c.diasMora} días)` : ''}
                    </span>
                  </td>
                  <td>{c.reportadoBuro ? 'REPORTADO' : 'Normal'}</td>
                  <td>
                    {c.estado !== 'PAGADA' ? (
                      <button className="btn btn-primary" disabled={loading} onClick={() => void handlePagar(c.id)}>
                        Registrar Pago
                      </button>
                    ) : (
                      <span>Pagada</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: 16 }}>
        <form className="card" onSubmit={(e) => void handleCrearAcuerdo(e)} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ margin: 0 }}>Registrar Acuerdo de Pago / Reestructuración</h3>
          <label>
            ID de Crédito
            <input className="input" value={creditoAcuerdo} onChange={(e) => setCreditoAcuerdo(e.target.value)} required />
          </label>
          <label>
            Tipo de Gestión
            <select className="input" value={tipoAcuerdo} onChange={(e) => setTipoAcuerdo(e.target.value as 'ACUERDO_PAGO' | 'REESTRUCTURACION')}>
              <option value="ACUERDO_PAGO">Acuerdo de Pago</option>
              <option value="REESTRUCTURACION">Reestructuración (Nuevo Plan)</option>
            </select>
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <label style={{ flex: 1 }}>
              Nuevo Plazo (meses)
              <input className="input" type="number" min={1} max={36} value={nuevoPlazo} onChange={(e) => setNuevoPlazo(Number(e.target.value))} required />
            </label>
            <label style={{ flex: 1 }}>
              Nueva Tasa Anual (%)
              <input className="input" type="number" step="0.1" value={nuevaTasa} onChange={(e) => setNuevaTasa(Number(e.target.value))} required />
            </label>
          </div>
          <label>
            Detalle / Condiciones
            <input className="input" value={detalleAcuerdo} onChange={(e) => setDetalleAcuerdo(e.target.value)} required />
          </label>
          <button className="btn btn-primary" type="submit" disabled={loading}>
            Confirmar y Publicar Evento
          </button>
        </form>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 380, overflowY: 'auto' }}>
          <h3 style={{ margin: 0 }}>Bandeja de Recordatorios Omnicanal</h3>
          {data?.recordatorios.map((r) => (
            <div key={r.id} style={{ padding: 8, borderBottom: '1px solid rgba(128,128,128,0.2)', fontSize: 13 }}>
              <div>
                <strong>[{r.canal}] {r.tipo}</strong> · {r.creditoId}
              </div>
              <div>{r.mensaje}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
