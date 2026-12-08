import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  History,
  Inbox,
  Play,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { apiRequest, ApiClientError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type {
  CanalDesembolso,
  CreditoEventItem,
  CreditoProyeccion,
  CreditosStats,
  EstadoCredito,
  ReconstruccionResponse,
} from './types';

type TabKey = 'bandeja' | 'historial' | 'simular';

function estadoBadgeClass(estado: EstadoCredito): string {
  switch (estado) {
    case 'APROBADO':
      return 'badge-ok';
    case 'EN_REVISION_MANUAL':
      return 'badge-warn';
    case 'RECHAZADO':
      return 'badge-err';
    default:
      return 'badge-info';
  }
}

function formatMs(ms: number | null): string {
  if (ms === null || ms === undefined) return '—';
  if (ms < 1000) return `${ms} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function CreditosPage() {
  const { user } = useAuth();
  const isAnalyst = user?.rol === 'ANALISTA' || user?.rol === 'ADMIN';

  const [tab, setTab] = useState<TabKey>(isAnalyst ? 'bandeja' : 'historial');
  const [creditos, setCreditos] = useState<CreditoProyeccion[]>([]);
  const [bandeja, setBandeja] = useState<CreditoProyeccion[]>([]);
  const [stats, setStats] = useState<CreditosStats | null>(null);
  const [selected, setSelected] = useState<CreditoProyeccion | null>(null);
  const [eventos, setEventos] = useState<CreditoEventItem[]>([]);
  const [reconstruccion, setReconstruccion] = useState<ReconstruccionResponse | null>(null);
  const [fechaCorteInput, setFechaCorteInput] = useState('');

  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Analyst decision form state
  const [fondoId, setFondoId] = useState('fondo-andino-01');
  const [bonificacionOverride, setBonificacionOverride] = useState('');
  const [comentario, setComentario] = useState('');
  const [motivoRechazo, setMotivoRechazo] = useState('');

  // Quick evaluation form state (to test HU-06 + HU-07 end-to-end)
  const [simForm, setSimForm] = useState({
    nombreSolicitante: 'Maria Quispe Mamani',
    documentoSolicitante: '6012345',
    montoUsd: 400,
    plazoMeses: 6,
    canalDesembolso: 'BILLETERA' as CanalDesembolso,
    cuentaDestino: '70123456',
    puntajeScore: 765,
    resultadoScoring: 'APROBADO' as 'APROBADO' | 'REVISION_MANUAL' | 'RECHAZADO',
    buroEstado: 'OK' as 'OK' | 'CACHE_FRESH' | 'CACHE_STALE' | 'FALLBACK_SIN_BURO',
    bonificacionEducacion: 2.0,
    alertaFraudeRiesgo: 'BAJO' as 'NINGUNA' | 'BAJO' | 'MEDIO' | 'ALTO',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const listRes = await apiRequest<{ creditos: CreditoProyeccion[] }>('/api/creditos');
      setCreditos(listRes.creditos);

      if (isAnalyst) {
        const [bandejaRes, statsRes] = await Promise.all([
          apiRequest<{ creditos: CreditoProyeccion[] }>('/api/creditos/bandeja'),
          apiRequest<CreditosStats>('/api/creditos/stats'),
        ]);
        setBandeja(bandejaRes.creditos);
        setStats(statsRes);
      } else if (user?.rol !== 'SOLICITANTE') {
        const statsRes = await apiRequest<CreditosStats>('/api/creditos/stats').catch(() => null);
        setStats(statsRes);
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(`${err.code}: ${err.message}`);
      } else {
        setError('Error al cargar los créditos desde ms-creditos.');
      }
    } finally {
      setLoading(false);
    }
  }, [isAnalyst, user?.rol]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectCredito = useCallback(async (credito: CreditoProyeccion) => {
    setSelected(credito);
    setFondoId(credito.fondoId || 'fondo-andino-01');
    setBonificacionOverride(String(credito.bonificacionTasa ?? 0));
    setComentario('');
    setMotivoRechazo('');
    setReconstruccion(null);
    setFechaCorteInput('');
    setError(null);

    try {
      const evRes = await apiRequest<{ eventos: CreditoEventItem[] }>(
        `/api/creditos/${credito.creditoId}/eventos`,
      );
      setEventos(evRes.eventos);
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(`${err.code}: ${err.message}`);
      }
    }
  }, []);

  async function handleAprobar() {
    if (!selected) return;
    setActionLoading(true);
    setError(null);
    setNotice(null);
    try {
      const bonifNum = bonificacionOverride.trim() !== '' ? Number(bonificacionOverride) : undefined;
      const res = await apiRequest<{ credito: CreditoProyeccion }>(
        `/api/creditos/${selected.creditoId}/aprobar`,
        {
          method: 'POST',
          body: JSON.stringify({
            expectedVersion: selected.ultimaVersion,
            fondoId,
            bonificacionTasa: bonifNum,
            comentario: comentario.trim() || undefined,
          }),
        },
      );
      setNotice(
        `Crédito ${res.credito.creditoId.slice(0, 8)} aprobado manualmente (tasa final ${res.credito.tasaAnualFinal}%). Evento credito.aprobado publicado.`,
      );
      await loadData();
      await selectCredito(res.credito);
    } catch (err) {
      setError(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Error al aprobar');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleRechazar() {
    if (!selected) return;
    if (motivoRechazo.trim().length < 3) {
      setError('Ingrese un motivo de rechazo (mínimo 3 caracteres).');
      return;
    }
    setActionLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ credito: CreditoProyeccion }>(
        `/api/creditos/${selected.creditoId}/rechazar`,
        {
          method: 'POST',
          body: JSON.stringify({
            expectedVersion: selected.ultimaVersion,
            motivo: motivoRechazo.trim(),
          }),
        },
      );
      setNotice(`Crédito ${res.credito.creditoId.slice(0, 8)} rechazado. Evento credito.rechazado publicado.`);
      await loadData();
      await selectCredito(res.credito);
    } catch (err) {
      setError(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Error al rechazar');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReconstruir(fechaIso?: string) {
    if (!selected) return;
    setError(null);
    const targetFecha = fechaIso ?? fechaCorteInput.trim();
    const qs = targetFecha ? `?fecha=${encodeURIComponent(targetFecha)}` : '';
    try {
      const res = await apiRequest<ReconstruccionResponse>(
        `/api/creditos/${selected.creditoId}/reconstruir${qs}`,
      );
      setReconstruccion(res);
      if (fechaIso) setFechaCorteInput(fechaIso);
    } catch (err) {
      setError(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Error en reconstrucción temporal');
    }
  }

  async function handleSimularEvaluacion(e: FormEvent) {
    e.preventDefault();
    setActionLoading(true);
    setError(null);
    setNotice(null);
    try {
      const solicitudId = `SOL-${Date.now()}`;
      const res = await apiRequest<{ credito: CreditoProyeccion; eventosGenerados: number }>(
        '/api/creditos/evaluar',
        {
          method: 'POST',
          body: JSON.stringify({
            solicitudId,
            solicitanteId: user?.rol === 'SOLICITANTE' ? user.id : 'usr-sol-001',
            nombreSolicitante: simForm.nombreSolicitante,
            documentoSolicitante: simForm.documentoSolicitante,
            montoUsd: Number(simForm.montoUsd),
            plazoMeses: Number(simForm.plazoMeses),
            canalDesembolso: simForm.canalDesembolso,
            cuentaDestino: simForm.cuentaDestino,
            puntajeScore: Number(simForm.puntajeScore),
            probabilidadIncumplimiento: Number(((850 - simForm.puntajeScore) / 1000).toFixed(4)),
            resultadoScoring: simForm.resultadoScoring,
            buroEstado: simForm.buroEstado,
            modeloVersion: 'logreg-v2.1-blue',
            bonificacionEducacion: Number(simForm.bonificacionEducacion),
            shapValues: [
              { variable: 'historial_buro', valor: 0.88, promedio: 0.62, peso: 0.35, contribucion: 0.091 },
              { variable: 'servicios_publicos', valor: 0.94, promedio: 0.71, peso: 0.22, contribucion: 0.051 },
              { variable: 'billetera_digital', valor: 0.79, promedio: 0.55, peso: 0.18, contribucion: 0.043 },
              { variable: 'ecommerce_recargas', valor: 0.64, promedio: 0.50, peso: 0.12, contribucion: 0.017 },
              {
                variable: 'educacion_financiera',
                valor: Number(simForm.bonificacionEducacion),
                promedio: 0.5,
                peso: 0.13,
                contribucion: Number(((simForm.bonificacionEducacion - 0.5) * 0.13).toFixed(3)),
              },
            ],
            fuentesResumen: {
              buro: simForm.buroEstado,
              serviciosPublicosPagadosATiempo: '12/12 meses',
              billeteraMovimientosMes: 28,
              recargasPromedioUsd: 18.5,
            },
            alertaFraude:
              simForm.alertaFraudeRiesgo === 'NINGUNA'
                ? null
                : {
                    riesgo: simForm.alertaFraudeRiesgo,
                    motivos:
                      simForm.alertaFraudeRiesgo === 'BAJO'
                        ? ['VERIFICACION_BIOMETRICA_OK']
                        : ['MULTIPLES_INTENTOS_DISPOSITIVO', 'SIMILITUD_BIOMETRICA_LIMITE'],
                    similitudBiometrica: simForm.alertaFraudeRiesgo === 'BAJO' ? 0.96 : 0.74,
                  },
          }),
        },
      );

      setNotice(
        `Evaluación registrada (${res.eventosGenerados} eventos en Event Store). Estado: ${res.credito.estado} · Tasa final: ${res.credito.tasaAnualFinal}%`,
      );
      await loadData();
      await selectCredito(res.credito);
      setTab(res.credito.estado === 'EN_REVISION_MANUAL' && isAnalyst ? 'bandeja' : 'historial');
    } catch (err) {
      setError(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Error al evaluar crédito');
    } finally {
      setActionLoading(false);
    }
  }

  function applyPreset(preset: 'auto' | 'monto_alto' | 'buro_fraude' | 'fallo_999') {
    if (preset === 'auto') {
      setSimForm({
        nombreSolicitante: 'Maria Quispe Mamani',
        documentoSolicitante: '6012345',
        montoUsd: 350,
        plazoMeses: 6,
        canalDesembolso: 'BILLETERA',
        cuentaDestino: '70123456',
        puntajeScore: 780,
        resultadoScoring: 'APROBADO',
        buroEstado: 'OK',
        bonificacionEducacion: 2.0,
        alertaFraudeRiesgo: 'BAJO',
      });
    } else if (preset === 'monto_alto') {
      setSimForm({
        nombreSolicitante: 'Valeria Mendoza Ortiz',
        documentoSolicitante: '5033445',
        montoUsd: 1800,
        plazoMeses: 18,
        canalDesembolso: 'BANCO',
        cuentaDestino: '1000458821',
        puntajeScore: 745,
        resultadoScoring: 'APROBADO',
        buroEstado: 'OK',
        bonificacionEducacion: 1.5,
        alertaFraudeRiesgo: 'BAJO',
      });
    } else if (preset === 'buro_fraude') {
      setSimForm({
        nombreSolicitante: 'Diego Vargas Flores',
        documentoSolicitante: '7045678',
        montoUsd: 450,
        plazoMeses: 12,
        canalDesembolso: 'CORRESPONSAL',
        cuentaDestino: 'AGENTE-SCZ-01',
        puntajeScore: 660,
        resultadoScoring: 'REVISION_MANUAL',
        buroEstado: 'FALLBACK_SIN_BURO',
        bonificacionEducacion: 0.5,
        alertaFraudeRiesgo: 'ALTO',
      });
    } else {
      setSimForm({
        nombreSolicitante: 'Maria Quispe Mamani',
        documentoSolicitante: '6012345',
        montoUsd: 250,
        plazoMeses: 3,
        canalDesembolso: 'BANCO',
        cuentaDestino: '2000123999',
        puntajeScore: 775,
        resultadoScoring: 'APROBADO',
        buroEstado: 'OK',
        bonificacionEducacion: 1.0,
        alertaFraudeRiesgo: 'BAJO',
      });
    }
  }

  const displayedList = tab === 'bandeja' ? bandeja : creditos;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span className="badge badge-info">HU-06 · MVP 1</span>
            <span className="badge badge-ok">CQRS + Event Sourcing</span>
          </div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Decisión de Créditos y Revisión Manual</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            Aprobación automática ≤ USD 500 (&lt; 90s), escalamiento con evidencia SHAP y reconstrucción temporal.
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={loadData} disabled={loading}>
          <RefreshCw size={15} />
          Actualizar
        </button>
      </div>

      {/* KPIs */}
      {stats && (
        <div className="grid-cards">
          <div className="card">
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>APROBACIÓN AUTOMÁTICA (≤ $500)</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: 6 }}>{stats.aprobadosAutomaticos}</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--status-success)', marginTop: 4 }}>
              Promedio: {formatMs(stats.promedioTiempoAutoMs)} · SLA &lt; 90s {stats.slaAutoCumplido ? 'OK' : 'ALERTA'}
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>BANDEJA REVISIÓN MANUAL</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: 6, color: 'var(--status-warning)' }}>
              {stats.enRevisionManual}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 4 }}>
              &gt; $500, buró degradado o fraude
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>APROBADOS MANUAL / RECHAZADOS</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: 6 }}>
              {stats.aprobadosManuales} <span style={{ color: 'var(--text-muted)', fontSize: '1rem' }}>/</span>{' '}
              <span style={{ color: 'var(--status-danger)' }}>{stats.rechazados}</span>
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 4 }}>
              Reestructurados: {stats.reestructurados}
            </div>
          </div>
          <div className="card">
            <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>MONTO APROBADO TOTAL</div>
            <div style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: 6, color: 'var(--brand-primary)' }}>
              USD {stats.montoAprobadoTotalUsd.toLocaleString('en-US', { minimumFractionDigits: 2 })}
            </div>
            <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 4 }}>
              Total evaluados: {stats.totalCreditos}
            </div>
          </div>
        </div>
      )}

      {/* Alerts */}
      {error && <div className="alert-error">{error}</div>}
      {notice && (
        <div
          style={{
            background: 'rgba(16, 185, 129, 0.12)',
            border: '1px solid rgba(16, 185, 129, 0.35)',
            color: '#6ee7b7',
            padding: '10px 12px',
            borderRadius: 'var(--radius-sm)',
            fontSize: '0.86rem',
          }}
        >
          {notice}
        </div>
      )}

      {/* Tabs */}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {isAnalyst && (
          <button
            type="button"
            className={`btn ${tab === 'bandeja' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('bandeja')}
          >
            <Inbox size={15} />
            Bandeja del Analista ({bandeja.length})
          </button>
        )}
        <button
          type="button"
          className={`btn ${tab === 'historial' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('historial')}
        >
          <History size={15} />
          Créditos &amp; Event Store ({creditos.length})
        </button>
        <button
          type="button"
          className={`btn ${tab === 'simular' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setTab('simular')}
        >
          <Sparkles size={15} />
          Evaluar Crédito (Demo)
        </button>
      </div>

      {/* TAB: Simular Evaluación */}
      {tab === 'simular' && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.1rem' }}>Enviar Comando de Evaluación a ms-creditos</h2>
            <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)' }}>
              Ejecuta el flujo completo de Event Sourcing + CQRS y publica automáticamente <code>credito.aprobado</code> hacia HU-07 si aplica.
            </p>
          </div>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset('auto')}>
              Preset: Auto-Aprobación ($350)
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset('monto_alto')}>
              Preset: Monto Alto ($1,800 → Bandeja)
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset('buro_fraude')}>
              Preset: Buró Caído + Fraude → Bandeja
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => applyPreset('fallo_999')}>
              Preset: Auto + Cuenta *999 (Fallo HU-07)
            </button>
          </div>

          <form onSubmit={handleSimularEvaluacion} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 14 }}>
            <div className="input-group">
              <label className="input-label">Solicitante</label>
              <input
                className="input-field"
                value={simForm.nombreSolicitante}
                onChange={(e) => setSimForm({ ...simForm, nombreSolicitante: e.target.value })}
              />
            </div>
            <div className="input-group">
              <label className="input-label">Documento (CI - cifrado AES-256)</label>
              <input
                className="input-field"
                value={simForm.documentoSolicitante}
                onChange={(e) => setSimForm({ ...simForm, documentoSolicitante: e.target.value })}
              />
            </div>
            <div className="input-group">
              <label className="input-label">Monto (USD)</label>
              <input
                type="number"
                className="input-field"
                min={50}
                max={50000}
                value={simForm.montoUsd}
                onChange={(e) => setSimForm({ ...simForm, montoUsd: Number(e.target.value) })}
              />
            </div>
            <div className="input-group">
              <label className="input-label">Plazo (meses)</label>
              <input
                type="number"
                className="input-field"
                min={1}
                max={60}
                value={simForm.plazoMeses}
                onChange={(e) => setSimForm({ ...simForm, plazoMeses: Number(e.target.value) })}
              />
            </div>
            <div className="input-group">
              <label className="input-label">Canal de Desembolso</label>
              <select
                className="input-field"
                value={simForm.canalDesembolso}
                onChange={(e) => setSimForm({ ...simForm, canalDesembolso: e.target.value as CanalDesembolso })}
              >
                <option value="BILLETERA">BILLETERA</option>
                <option value="BANCO">BANCO</option>
                <option value="CORRESPONSAL">CORRESPONSAL</option>
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Cuenta / Teléfono Destino</label>
              <input
                className="input-field"
                value={simForm.cuentaDestino}
                onChange={(e) => setSimForm({ ...simForm, cuentaDestino: e.target.value })}
              />
            </div>
            <div className="input-group">
              <label className="input-label">Puntaje Score (300-850)</label>
              <input
                type="number"
                className="input-field"
                min={300}
                max={850}
                value={simForm.puntajeScore}
                onChange={(e) => setSimForm({ ...simForm, puntajeScore: Number(e.target.value) })}
              />
            </div>
            <div className="input-group">
              <label className="input-label">Resultado Scoring</label>
              <select
                className="input-field"
                value={simForm.resultadoScoring}
                onChange={(e) =>
                  setSimForm({
                    ...simForm,
                    resultadoScoring: e.target.value as 'APROBADO' | 'REVISION_MANUAL' | 'RECHAZADO',
                  })
                }
              >
                <option value="APROBADO">APROBADO</option>
                <option value="REVISION_MANUAL">REVISION_MANUAL</option>
                <option value="RECHAZADO">RECHAZADO</option>
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Estado del Buró</label>
              <select
                className="input-field"
                value={simForm.buroEstado}
                onChange={(e) =>
                  setSimForm({
                    ...simForm,
                    buroEstado: e.target.value as 'OK' | 'CACHE_FRESH' | 'CACHE_STALE' | 'FALLBACK_SIN_BURO',
                  })
                }
              >
                <option value="OK">OK</option>
                <option value="CACHE_FRESH">CACHE_FRESH</option>
                <option value="CACHE_STALE">CACHE_STALE (Escala)</option>
                <option value="FALLBACK_SIN_BURO">FALLBACK_SIN_BURO (Escala)</option>
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Bonificación Educación (%)</label>
              <input
                type="number"
                step="0.5"
                min={0}
                max={5}
                className="input-field"
                value={simForm.bonificacionEducacion}
                onChange={(e) => setSimForm({ ...simForm, bonificacionEducacion: Number(e.target.value) })}
              />
            </div>
            <div className="input-group">
              <label className="input-label">Alerta de Fraude</label>
              <select
                className="input-field"
                value={simForm.alertaFraudeRiesgo}
                onChange={(e) =>
                  setSimForm({
                    ...simForm,
                    alertaFraudeRiesgo: e.target.value as 'NINGUNA' | 'BAJO' | 'MEDIO' | 'ALTO',
                  })
                }
              >
                <option value="NINGUNA">Sin alerta</option>
                <option value="BAJO">BAJO</option>
                <option value="MEDIO">MEDIO (Escala)</option>
                <option value="ALTO">ALTO (Escala)</option>
              </select>
            </div>

            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={actionLoading}>
                <Play size={15} />
                {actionLoading ? 'Evaluando...' : 'Ejecutar Comando Evaluar Crédito'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB: Bandeja & Historial */}
      {tab !== 'simular' && (
        <div style={{ display: 'grid', gridTemplateColumns: selected ? 'minmax(300px, 1fr) minmax(420px, 1.4fr)' : '1fr', gap: 18, alignItems: 'start' }}>
          {/* Left column: Credit list */}
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.96rem' }}>
                {tab === 'bandeja' ? 'Pendientes de Revisión Manual' : 'Proyección CQRS de Créditos'}
              </strong>
              <span className="badge badge-info">{displayedList.length}</span>
            </div>

            {displayedList.length === 0 ? (
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: '8px 0' }}>
                {tab === 'bandeja'
                  ? 'No hay créditos pendientes en la bandeja del analista.'
                  : 'Aún no existen créditos registrados. Usa la pestaña "Evaluar Crédito (Demo)" para probar.'}
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {displayedList.map((c) => {
                  const isActive = selected?.creditoId === c.creditoId;
                  return (
                    <button
                      key={c.creditoId}
                      type="button"
                      onClick={() => selectCredito(c)}
                      style={{
                        textAlign: 'left',
                        background: isActive ? 'var(--bg-hover)' : 'var(--bg-elevated)',
                        border: `1px solid ${isActive ? 'var(--brand-primary)' : 'var(--border-subtle)'}`,
                        borderRadius: 'var(--radius-md)',
                        padding: 12,
                        color: 'var(--text-primary)',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong style={{ fontSize: '0.92rem' }}>
                          USD {Number(c.montoUsd).toFixed(2)} · {c.plazoMeses}m
                        </strong>
                        <span className={`badge ${estadoBadgeClass(c.estado)}`}>{c.estado}</span>
                      </div>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                        {c.nombreSolicitante || c.solicitanteId} · Score <strong>{c.puntajeScore}</strong> · Tasa{' '}
                        <strong>{c.tasaAnualFinal}%</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.73rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                        <span>v{c.ultimaVersion} · {c.canalDesembolso}</span>
                        <span>{c.aprobacionAutomatica ? `AUTO (${formatMs(c.tiempoTotalMs)})` : c.fondoId}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right column: Selected credit detail + Analyst actions + Event Store + Time-Travel */}
          {selected && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              {/* Summary & Evidence Card */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                  <div>
                    <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                      ID: {selected.creditoId} · Solicitud: {selected.solicitudId}
                    </div>
                    <h2 style={{ margin: '4px 0 0', fontSize: '1.2rem' }}>
                      USD {Number(selected.montoUsd).toFixed(2)} — {selected.nombreSolicitante || selected.solicitanteId}
                    </h2>
                  </div>
                  <span className={`badge ${estadoBadgeClass(selected.estado)}`}>{selected.estado}</span>
                </div>

                {/* Key Metrics Grid */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
                  <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>SCORE / BURÓ</div>
                    <div style={{ fontWeight: 700, marginTop: 2 }}>{selected.puntajeScore} · {selected.buroEstado}</div>
                  </div>
                  <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>TASA FINAL</div>
                    <div style={{ fontWeight: 700, marginTop: 2, color: 'var(--brand-primary)' }}>
                      {selected.tasaAnualFinal}%{' '}
                      <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 400 }}>
                        ({selected.tasaAnualBase}% − {selected.bonificacionTasa}%)
                      </span>
                    </div>
                  </div>
                  <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>CANAL / FONDO</div>
                    <div style={{ fontWeight: 600, marginTop: 2, fontSize: '0.84rem' }}>
                      {selected.canalDesembolso} · {selected.fondoId}
                    </div>
                  </div>
                  <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 'var(--radius-sm)' }}>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>TIEMPO DECISIÓN</div>
                    <div style={{ fontWeight: 600, marginTop: 2 }}>{formatMs(selected.tiempoTotalMs)}</div>
                  </div>
                </div>

                {/* Escalation Reasons */}
                {selected.motivosEscalamiento.length > 0 && (
                  <div style={{ background: 'rgba(245, 158, 11, 0.1)', border: '1px solid rgba(245, 158, 11, 0.35)', borderRadius: 'var(--radius-sm)', padding: 10 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.8rem', fontWeight: 600, color: 'var(--status-warning)' }}>
                      <AlertTriangle size={14} /> Motivos de Escalamiento
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
                      {selected.motivosEscalamiento.map((m) => (
                        <span key={m} className="badge badge-warn">{m}</span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Fraud Alert */}
                {selected.alertaFraude && (
                  <div style={{ background: 'var(--bg-elevated)', borderRadius: 'var(--radius-sm)', padding: 10, border: '1px solid var(--border-subtle)' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', fontWeight: 600 }}>
                        <ShieldAlert size={14} /> Verificación de Fraude
                      </span>
                      <span className={`badge ${selected.alertaFraude.riesgo === 'ALTO' ? 'badge-err' : selected.alertaFraude.riesgo === 'MEDIO' ? 'badge-warn' : 'badge-ok'}`}>
                        Riesgo {selected.alertaFraude.riesgo}
                      </span>
                    </div>
                    {selected.alertaFraude.motivos.length > 0 && (
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: 6 }}>
                        Motivos: {selected.alertaFraude.motivos.join(', ')}
                        {selected.alertaFraude.similitudBiometrica !== undefined &&
                          ` · Similitud biométrica: ${(selected.alertaFraude.similitudBiometrica * 100).toFixed(1)}%`}
                      </div>
                    )}
                  </div>
                )}

                {/* SHAP Contributions */}
                {selected.shapValues && selected.shapValues.length > 0 && (
                  <div>
                    <div style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 8 }}>
                      Contribuciones SHAP ({selected.modeloVersion || 'modelo'})
                    </div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      {selected.shapValues.map((s) => {
                        const positive = s.contribucion >= 0;
                        const widthPct = Math.min(100, Math.max(8, Math.abs(s.contribucion) * 450));
                        return (
                          <div key={s.variable} style={{ display: 'grid', gridTemplateColumns: '140px 1fr 64px', alignItems: 'center', gap: 8, fontSize: '0.78rem' }}>
                            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {s.variable}
                            </span>
                            <div style={{ background: 'var(--bg-page)', height: 10, borderRadius: 999, overflow: 'hidden' }}>
                              <div
                                style={{
                                  width: `${widthPct}%`,
                                  height: '100%',
                                  background: positive ? 'var(--status-success)' : 'var(--status-danger)',
                                }}
                              />
                            </div>
                            <span style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', color: positive ? 'var(--status-success)' : 'var(--status-danger)' }}>
                              {positive ? '+' : ''}{s.contribucion.toFixed(3)}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Analyst Approval / Rejection Controls */}
                {isAnalyst && selected.estado === 'EN_REVISION_MANUAL' && (
                  <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
                    <strong style={{ fontSize: '0.9rem' }}>Decisión del Analista (v{selected.ultimaVersion})</strong>
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10 }}>
                      <div className="input-group">
                        <label className="input-label">Fondo Asignado</label>
                        <select className="input-field" value={fondoId} onChange={(e) => setFondoId(e.target.value)}>
                          <option value="fondo-andino-01">fondo-andino-01</option>
                          <option value="fondo-latam-02">fondo-latam-02</option>
                        </select>
                      </div>
                      <div className="input-group">
                        <label className="input-label">Bonificación Educación (%)</label>
                        <input
                          type="number"
                          step="0.5"
                          min={0}
                          max={5}
                          className="input-field"
                          value={bonificacionOverride}
                          onChange={(e) => setBonificacionOverride(e.target.value)}
                        />
                      </div>
                    </div>
                    <div className="input-group">
                      <label className="input-label">Comentario de aprobación / Motivo de rechazo</label>
                      <input
                        className="input-field"
                        placeholder="Ej: Ingresos validados con recibo de servicio eléctrico..."
                        value={comentario || motivoRechazo}
                        onChange={(e) => {
                          setComentario(e.target.value);
                          setMotivoRechazo(e.target.value);
                        }}
                      />
                    </div>
                    <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-primary" disabled={actionLoading} onClick={handleAprobar}>
                        <CheckCircle2 size={15} />
                        Aprobar Crédito
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        style={{ borderColor: 'var(--status-danger)', color: '#fca5a5' }}
                        disabled={actionLoading}
                        onClick={handleRechazar}
                      >
                        <XCircle size={15} />
                        Rechazar Crédito
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Event Store + Time-Travel Card */}
              <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Clock size={16} color="var(--brand-accent)" />
                    <strong style={{ fontSize: '0.96rem' }}>Event Store &amp; Reconstrucción Temporal (Time-Travel)</strong>
                  </div>
                  <span className="badge badge-info">{eventos.length} eventos</span>
                </div>

                {/* Custom timestamp reconstructor */}
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                  <input
                    className="input-field"
                    style={{ flex: 1, minWidth: 220, fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}
                    placeholder="ISO timestamp (ej: 2026-12-08T19:15:00.000Z) o haz clic en un evento"
                    value={fechaCorteInput}
                    onChange={(e) => setFechaCorteInput(e.target.value)}
                  />
                  <button type="button" className="btn btn-secondary" onClick={() => handleReconstruir()}>
                    Reconstruir a fecha
                  </button>
                </div>

                {/* Reconstructed snapshot output */}
                {reconstruccion && (
                  <div
                    style={{
                      background: 'rgba(56, 189, 248, 0.08)',
                      border: '1px solid rgba(56, 189, 248, 0.35)',
                      borderRadius: 'var(--radius-md)',
                      padding: 12,
                      fontSize: '0.82rem',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                      <strong>Estado reconstruido al {new Date(reconstruccion.fechaCorte).toLocaleString()}</strong>
                      <span className="badge badge-info">
                        v{reconstruccion.versionEnFecha} ({reconstruccion.eventosReproducidos}/{reconstruccion.eventosTotales} eventos)
                      </span>
                    </div>
                    {reconstruccion.estadoReconstruido ? (
                      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', color: 'var(--text-secondary)' }}>
                        <span>Estado: <strong style={{ color: 'var(--text-primary)' }}>{reconstruccion.estadoReconstruido.estado}</strong></span>
                        <span>Score: <strong>{reconstruccion.estadoReconstruido.puntajeScore}</strong></span>
                        <span>Tasa: <strong>{reconstruccion.estadoReconstruido.tasaAnualFinal}%</strong></span>
                        <span>Plazo: <strong>{reconstruccion.estadoReconstruido.plazoMeses}m</strong></span>
                      </div>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>El crédito aún no existía en esa fecha.</span>
                    )}
                  </div>
                )}

                {/* Event Stream List */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {eventos.map((ev) => (
                    <div
                      key={ev.id}
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '10px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className="badge badge-info">v{ev.version}</span>
                          <strong style={{ fontFamily: 'var(--font-mono)', fontSize: '0.82rem' }}>{ev.eventType}</strong>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                            {new Date(ev.occurredAt).toLocaleString()}
                          </span>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            style={{ padding: '3px 8px', fontSize: '0.72rem' }}
                            onClick={() => handleReconstruir(ev.occurredAt)}
                          >
                            Time-travel aquí
                          </button>
                        </div>
                      </div>
                      <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                        Actor: <code>{ev.actorId || 'system'}</code> ({ev.actorRol || 'SYSTEM'})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
