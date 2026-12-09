import { useEffect, useState, type FormEvent } from 'react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import './scoring.css';

type Slot = 'BLUE' | 'GREEN';
type Model = { slot: Slot; version: string; umbral: number };
type Bureau = {
  estado: 'CLOSED' | 'OPEN' | 'HALF_OPEN'; limiteRps: number; tasaAciertosCache: number;
  consultas: number; cacheFresca: number; cacheVencida: number; respaldo: number; fallos: number;
};
type Evaluation = {
  solicitudId: string; modeloVersion: string; puntaje: number; probabilidadIncumplimiento: number;
  resultado: 'APROBADO' | 'RECHAZADO' | 'REVISION_MANUAL'; buroEstado: string; latenciaMs: number;
  logOddsBase: number; logOdds: number;
  shapValues: { variable: string; valor: number; contribucion: number }[];
};
type Audit = {
  total: number; p95Ms: number | null;
  grupos: { dimension: string; grupo: string; total: number; tasaAprobacion: number }[];
};

const labels: Record<string, string> = {
  buro: 'Buró de crédito', serviciosPublicos: 'Servicios públicos', billeteras: 'Billeteras',
  ecommerce: 'Comercio electrónico', recargas: 'Recargas', educacion: 'Educación financiera',
  OK: 'Consulta directa', CACHE_FRESH: 'Caché vigente', CACHE_STALE: 'Caché vencida',
  FALLBACK_SIN_BURO: 'Sin buró', CLOSED: 'Cerrado', OPEN: 'Abierto', HALF_OPEN: 'Semiabierto',
  APROBADO: 'Aprobado', RECHAZADO: 'Rechazado', REVISION_MANUAL: 'Revisión manual',
};
const percent = new Intl.NumberFormat('es-BO', { style: 'percent', maximumFractionDigits: 1 });
const initialMonth = () => new Date(Date.now() - 4 * 3600_000).toISOString().slice(0, 7);
const api = '/api/scoring';

function ScoringDetails({ value }: { value: Evaluation }) {
  const max = Math.max(0.1, ...value.shapValues.map(item => Math.abs(item.contribucion)));
  return (
    <section className="card score-detail">
      <div className="score-heading">
        <div><h2>Evaluación crediticia</h2><span>{value.modeloVersion} · {value.latenciaMs} ms</span></div>
        <span className={'badge ' + (value.resultado === 'APROBADO' ? 'badge-ok' : value.resultado === 'RECHAZADO' ? 'badge-err' : 'badge-warn')}>
          {labels[value.resultado]}
        </span>
      </div>
      <div className="score-metrics">
        <div><span>Puntaje</span><strong>{value.puntaje}<small> / 850</small></strong></div>
        <div><span>Riesgo de incumplimiento</span><strong>{percent.format(value.probabilidadIncumplimiento)}</strong></div>
        <div><span>Origen del buró</span><strong className="score-source">{labels[value.buroEstado]}</strong></div>
      </div>
      <h3>Contribuciones SHAP</h3>
      <p className="score-caption">Los aportes negativos reducen el riesgo estimado. Base en log-odds {value.logOddsBase.toFixed(3)} · Final {value.logOdds.toFixed(3)}</p>
      <ul className="shap-list">
        {value.shapValues.map(item => (
          <li key={item.variable}>
            <span>{labels[item.variable] ?? item.variable}</span>
            <div className="shap-track" aria-hidden="true">
              <i data-negative={item.contribucion < 0} style={{ width: Math.abs(item.contribucion) / max * 50 + '%' }} />
            </div>
            <output>{item.contribucion > 0 ? '+' : ''}{item.contribucion.toFixed(3)}</output>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function ScoringPage() {
  const { user } = useAuth();
  const canEvaluate = user?.rol === 'ADMIN' || user?.rol === 'ANALISTA';
  const canAudit = canEvaluate || user?.rol === 'REGULADOR';
  const [model, setModel] = useState<Model>();
  const [bureau, setBureau] = useState<Bureau>();
  const [evaluations, setEvaluations] = useState<Evaluation[]>([]);
  const [selected, setSelected] = useState('');
  const [month, setMonth] = useState(initialMonth);
  const [audit, setAudit] = useState<Audit>();
  const [ci, setCi] = useState('');
  const [pending, setPending] = useState(false);
  const [changing, setChanging] = useState(false);
  const [error, setError] = useState('');
  const [auditError, setAuditError] = useState('');
  const [bureauError, setBureauError] = useState(false);

  useEffect(() => {
    if (!canEvaluate) return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    apiRequest<Model>(api + '/modelos/activo', options).then(setModel)
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    apiRequest<{ evaluaciones: Evaluation[] }>(api + '/evaluaciones', options)
      .then(({ evaluaciones }) => {
        setEvaluations(current => [...current, ...evaluaciones.filter(item => !current.some(prev => prev.solicitudId === item.solicitudId))]);
        setSelected(id => id || evaluaciones[0]?.solicitudId || '');
      })
      .catch(error => { if (!controller.signal.aborted) setError(error.message); });
    function updateBureau() {
      apiRequest<Bureau>(api + '/buro/estado', options).then(data => {
        setBureau(data);
        setBureauError(false);
      }).catch(() => { if (!controller.signal.aborted) setBureauError(true); });
    }
    updateBureau();
    const timer = setInterval(updateBureau, 4000);
    return () => { clearInterval(timer); controller.abort(); };
  }, [canEvaluate]);

  useEffect(() => {
    if (!canAudit || !month) return;
    const controller = new AbortController();
    setAudit(undefined);
    setAuditError('');
    apiRequest<Audit>(api + '/auditoria/sesgo?mes=' + month, { signal: controller.signal })
      .then(setAudit).catch(error => { if (!controller.signal.aborted) setAuditError(error.message); });
    return () => controller.abort();
  }, [month, canAudit, evaluations.length]);

  async function runEvaluation(event: FormEvent) {
    event.preventDefault();
    setError('');
    setPending(true);
    try {
      const data = await apiRequest<Evaluation>(api + '/evaluaciones', {
        method: 'POST',
        body: JSON.stringify({ ci, solicitudId: crypto.randomUUID(), solicitanteId: 'demo-' + ci.trim() }),
      });
      setEvaluations(previous => [data, ...previous]);
      setSelected(data.solicitudId);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Falló la evaluación');
    } finally {
      setPending(false);
    }
  }

  async function switchModel(slot: Slot) {
    setChanging(true);
    setError('');
    try {
      setModel(await apiRequest<Model>(api + '/modelos/activo', { method: 'PUT', body: JSON.stringify({ slot }) }));
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Falló el cambio de modelo');
    } finally {
      setChanging(false);
    }
  }

  const evaluation = evaluations.find(item => item.solicitudId === selected);

  return (
    <div className="score-page">
      <header><h1>Scoring crediticio</h1><p>Evalúa el riesgo y consulta las señales que explican cada decisión.</p></header>
      {!canAudit && <p role="status">El acceso requiere el rol Analista, Administrador o Regulador.</p>}
      {error && <p className="alert-error" role="alert">{error}</p>}
      {canEvaluate && <>
        <div className="score-overview">
          <section className="card">
            <div className="score-heading"><h2>Modelo activo</h2>{model && <span className="badge badge-info">{model.slot}</span>}</div>
            {model ? <p>{model.version} · Umbral {model.umbral}</p> : <p>Cargando modelo…</p>}
            {user?.rol === 'ADMIN' && model && <button className="btn btn-secondary" disabled={changing}
              onClick={() => switchModel(model.slot === 'BLUE' ? 'GREEN' : 'BLUE')}>
              {changing ? 'Activando…' : model.slot === 'BLUE' ? 'Activar Green' : 'Activar Blue'}
            </button>}
          </section>
          <section className="card">
            <div className="score-heading"><h2>Circuito del buró</h2>{bureau && <span className={'badge ' + (bureau.estado === 'CLOSED' ? 'badge-ok' : 'badge-warn')}>{labels[bureau.estado]}</span>}</div>
            {bureauError ? <p role="status">Estado del buró no disponible.</p> : bureau ? <>
              <p>{bureau.limiteRps} consultas/s · {percent.format(bureau.tasaAciertosCache)} de aciertos en caché</p>
              <small>{bureau.cacheFresca} vigentes · {bureau.cacheVencida} vencidos · {bureau.respaldo} sin buró</small>
            </> : <p>Consultando estado…</p>}
          </section>
        </div>
        <section className="card">
          <h2>Consultar o probar una evaluación</h2>
          <div className="score-actions">
            <form onSubmit={runEvaluation}>
              <label className="input-group"><span className="input-label">CI de prueba</span>
                <input className="input-field" value={ci} onChange={event => setCi(event.target.value)} placeholder="6012345" pattern="[A-Za-z0-9\-]{4,24}" required maxLength={24} />
              </label>
              <button className="btn btn-primary" type="submit" disabled={pending}>{pending ? 'Evaluando…' : 'Evaluar'}</button>
            </form>
            {!!evaluations.length && <label className="input-group"><span className="input-label">Evaluaciones recientes</span>
              <select className="input-field" value={selected} onChange={event => setSelected(event.target.value)}>
                {evaluations.map(item => <option key={item.solicitudId} value={item.solicitudId}>
                  {item.solicitudId.slice(0, 12)} · {item.puntaje} puntos
                </option>)}
              </select>
            </label>}
          </div>
        </section>
        {evaluation && <ScoringDetails value={evaluation} />}
      </>}
      {canAudit && <section className="card">
        <div className="score-heading"><h2>Auditoría demográfica</h2>
          <label className="input-group"><span className="input-label">Mes</span>
            <input type="month" required className="input-field" value={month} onChange={event => { if (event.target.value) setMonth(event.target.value); }} />
          </label>
        </div>
        {auditError ? <p role="alert">{auditError}</p> : !audit ? <p>Cargando auditoría…</p> : !audit.total ? <p>Este mes no tiene evaluaciones.</p> : <>
          <p>{audit.total} evaluaciones · P95 de scoring {audit.p95Ms} ms</p>
          <div className="score-table"><table>
            <thead><tr><th>Dimensión</th><th>Grupo</th><th>Evaluaciones</th><th>Aprobación</th></tr></thead>
            <tbody>{audit.grupos.map(group => <tr key={group.dimension + ':' + group.grupo}>
              <td>{group.dimension}</td><td>{group.grupo}</td><td>{group.total}</td><td>{percent.format(group.tasaAprobacion)}</td>
            </tr>)}</tbody>
          </table></div>
        </>}
      </section>}
    </div>
  );
}
