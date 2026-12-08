import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  FileUp,
  Lock,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { ApiClientError, apiRequest } from '../../api/client';

interface PasoSolicitud {
  id: string;
  orden: number;
  paso: 'DOCUMENTO_OCR' | 'VERIFICACION_FRAUDE' | 'SCORING' | 'DECISION_CREDITO';
  estado: 'COMPLETADO' | 'BLOQUEADO' | 'ERROR' | 'OMITIDO';
  duracionMs: number;
  detalle: Record<string, unknown> | null;
}

interface SolicitudDto {
  id: string;
  ci: string | null;
  nombreCompleto: string | null;
  montoUsd: number;
  plazoMeses: number;
  canalDesembolso: 'BILLETERA' | 'BANCO' | 'CORRESPONSAL';
  cuentaDestino: string;
  estado: string;
  fraudeRiesgo: string | null;
  puntajeScore: number | null;
  creditoId: string | null;
  tiempoTotalMs: number | null;
  cumpleSla3Min: boolean | null;
  pasos: PasoSolicitud[];
  creadoEn: string;
}

const DEMO_DOC_PRESETS = [
  { key: 'buen_pagador', label: 'Buen pagador (CI 6012345)', monto: 350, plazo: 6 },
  { key: 'sin_historial', label: 'Sin historial (CI 7045678)', monto: 300, plazo: 6 },
  { key: 'moroso', label: 'Moroso (CI 8098765)', monto: 400, plazo: 12 },
  { key: 'identidad_robada', label: 'Identidad robada (CI 9011223)', monto: 450, plazo: 6 },
  { key: 'monto_alto', label: 'Monto alto > USD 500 (CI 5033445)', monto: 1500, plazo: 18 },
];

const STEP_LABELS: Record<PasoSolicitud['paso'], string> = {
  DOCUMENTO_OCR: '1. Documento & OCR Local',
  VERIFICACION_FRAUDE: '2. Verificación Biométrica & Fraude',
  SCORING: '3. Motor de Scoring Explicable',
  DECISION_CREDITO: '4. Decisión de Crédito (CQRS + ES)',
};

function badgeForEstado(estado: string) {
  if (estado === 'APROBADA_AUTOMATICA' || estado === 'COMPLETADO') return 'badge-ok';
  if (estado === 'BLOQUEADA_FRAUDE' || estado === 'RECHAZADA' || estado === 'BLOQUEADO' || estado === 'ERROR' || estado === 'ERROR_INTEGRACION') {
    return 'badge-err';
  }
  return 'badge-warn';
}

export function SolicitudPage() {
  const [perfilDemo, setPerfilDemo] = useState('buen_pagador');
  const [nombreArchivo, setNombreArchivo] = useState('ci-buen_pagador.png');
  const [imagenBase64, setImagenBase64] = useState(
    'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  );
  const [montoUsd, setMontoUsd] = useState(350);
  const [plazoMeses, setPlazoMeses] = useState(6);
  const [canalDesembolso, setCanalDesembolso] = useState<'BILLETERA' | 'BANCO' | 'CORRESPONSAL'>('BILLETERA');
  const [cuentaDestino, setCuentaDestino] = useState('70012345');
  const [dispositivoId, setDispositivoId] = useState('android-app-neolend-01');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [activa, setActiva] = useState<SolicitudDto | null>(null);
  const [historial, setHistorial] = useState<SolicitudDto[]>([]);

  async function cargarHistorial() {
    try {
      const res = await apiRequest<{ solicitudes: SolicitudDto[] }>('/api/solicitudes');
      setHistorial(res.solicitudes || []);
      if (!activa && res.solicitudes?.length > 0) {
        setActiva(res.solicitudes[0]);
      }
    } catch {
      // Ignore initial load error if service is still booting
    }
  }

  useEffect(() => {
    cargarHistorial();
  }, []);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setNombreArchivo(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImagenBase64(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const created = await apiRequest<SolicitudDto>('/api/solicitudes', {
        method: 'POST',
        body: JSON.stringify({
          documentoImagenBase64: imagenBase64,
          documentoNombreArchivo: nombreArchivo,
          montoUsd: Number(montoUsd),
          plazoMeses: Number(plazoMeses),
          canalDesembolso,
          cuentaDestino,
          dispositivoId,
          perfilDemo,
        }),
      });
      setActiva(created);
      await cargarHistorial();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(`${err.code}: ${err.message}`);
      } else {
        setError('Error conectando con ms-solicitudes.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 22 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
            <span className="badge badge-ok">
              <Lock size={12} /> AES-256-GCM · Biometría in-country
            </span>
          </div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Solicitud de Crédito Digital (&lt; 3 min)</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Subí solo tu documento de identidad. NeoLend completa el resto automáticamente vía APIs locales y externas.
          </p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 440px) 1fr', gap: 20, alignItems: 'start' }}>
        {/* Intake Form */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Nueva Solicitud</h2>

          <div>
            <div className="input-label" style={{ marginBottom: 6 }}>Perfiles rápidos de demo</div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {DEMO_DOC_PRESETS.map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className="btn btn-secondary"
                  style={{
                    padding: '5px 9px',
                    fontSize: '0.74rem',
                    borderColor: perfilDemo === p.key ? 'var(--brand-primary)' : undefined,
                  }}
                  onClick={() => {
                    setPerfilDemo(p.key);
                    setNombreArchivo(`ci-${p.key}.png`);
                    setMontoUsd(p.monto);
                    setPlazoMeses(p.plazo);
                  }}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 13 }}>
            <div className="input-group">
              <label className="input-label" htmlFor="doc-file">
                Foto del documento de identidad (CI)
              </label>
              <label
                htmlFor="doc-file"
                style={{
                  border: '1px dashed var(--border-strong)',
                  borderRadius: 'var(--radius-md)',
                  padding: '12px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  cursor: 'pointer',
                  background: 'var(--bg-page)',
                }}
              >
                <FileUp size={18} color="var(--brand-primary)" />
                <div style={{ fontSize: '0.84rem' }}>
                  <div>{nombreArchivo}</div>
                  <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                    Click para cargar imagen real (se procesa solo dentro del país)
                  </div>
                </div>
                <input
                  id="doc-file"
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  style={{ display: 'none' }}
                />
              </label>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="input-group">
                <label className="input-label" htmlFor="monto-usd">
                  Monto (USD)
                </label>
                <input
                  id="monto-usd"
                  type="number"
                  min={50}
                  max={50000}
                  step={50}
                  className="input-field"
                  value={montoUsd}
                  onChange={(e) => setMontoUsd(Number(e.target.value))}
                  required
                />
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="plazo-meses">
                  Plazo (meses)
                </label>
                <input
                  id="plazo-meses"
                  type="number"
                  min={1}
                  max={60}
                  className="input-field"
                  value={plazoMeses}
                  onChange={(e) => setPlazoMeses(Number(e.target.value))}
                  required
                />
              </div>
            </div>

            <div style={{ fontSize: '0.78rem', color: montoUsd <= 500 ? 'var(--brand-primary)' : 'var(--status-warning)' }}>
              {montoUsd <= 500
                ? 'Elegible para aprobación automática sin intervención humana (< 90s)'
                : 'Monto > USD 500: escalará a revisión manual con evidencia SHAP precargada'}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className="input-group">
                <label className="input-label" htmlFor="canal-desembolso">
                  Canal de desembolso
                </label>
                <select
                  id="canal-desembolso"
                  className="input-field"
                  value={canalDesembolso}
                  onChange={(e) => setCanalDesembolso(e.target.value as 'BILLETERA' | 'BANCO' | 'CORRESPONSAL')}
                >
                  <option value="BILLETERA">Billetera digital</option>
                  <option value="BANCO">Cuenta bancaria</option>
                  <option value="CORRESPONSAL">Corresponsal (efectivo)</option>
                </select>
              </div>
              <div className="input-group">
                <label className="input-label" htmlFor="cuenta-destino">
                  Cuenta / Teléfono destino
                </label>
                <input
                  id="cuenta-destino"
                  type="text"
                  className="input-field"
                  value={cuentaDestino}
                  onChange={(e) => setCuentaDestino(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="input-group">
              <label className="input-label" htmlFor="dispositivo-id">
                ID de dispositivo (para reglas de velocidad)
              </label>
              <input
                id="dispositivo-id"
                type="text"
                className="input-field"
                value={dispositivoId}
                onChange={(e) => setDispositivoId(e.target.value)}
                required
              />
            </div>

            {error && (
              <div className="alert-error" role="alert">
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary" disabled={submitting}>
              <Sparkles size={16} />
              {submitting ? 'Evaluando solicitud en tiempo real...' : 'Enviar solicitud de crédito'}
            </button>
          </form>
        </div>

        {/* Live Stepper & Result */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
              <h2 style={{ margin: 0, fontSize: '1.05rem' }}>Avance en vivo por pasos</h2>
              {activa && (
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <span className={`badge ${badgeForEstado(activa.estado)}`}>{activa.estado}</span>
                  {activa.tiempoTotalMs !== null && (
                    <span className="badge badge-info">
                      <Clock size={12} /> {(activa.tiempoTotalMs / 1000).toFixed(2)}s
                      {activa.cumpleSla3Min ? ' · SLA < 3m OK' : ' · SLA excedido'}
                    </span>
                  )}
                </div>
              )}
            </div>

            {!activa ? (
              <p style={{ color: 'var(--text-secondary)', margin: 0, fontSize: '0.9rem' }}>
                Envía una solicitud para ver la trazabilidad paso a paso (OCR local → Fraude → Scoring → Crédito).
              </p>
            ) : (
              <>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                    gap: 10,
                    background: 'var(--bg-page)',
                    padding: 12,
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Solicitante OCR</div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>{activa.nombreCompleto || '—'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Documento CI</div>
                    <div style={{ fontSize: '0.88rem', fontFamily: 'var(--font-mono)' }}>{activa.ci || '—'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Riesgo Fraude</div>
                    <div style={{ fontSize: '0.88rem', fontWeight: 600 }}>{activa.fraudeRiesgo || '—'}</div>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Score ML</div>
                    <div style={{ fontSize: '0.88rem', fontFamily: 'var(--font-mono)' }}>
                      {activa.puntajeScore !== null ? activa.puntajeScore : '—'}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {(['DOCUMENTO_OCR', 'VERIFICACION_FRAUDE', 'SCORING', 'DECISION_CREDITO'] as const).map(
                    (pasoKey) => {
                      const found = activa.pasos.find((p) => p.paso === pasoKey);
                      const icon = !found ? (
                        <Clock size={18} color="var(--text-muted)" />
                      ) : found.estado === 'COMPLETADO' ? (
                        <CheckCircle2 size={18} color="var(--status-success)" />
                      ) : found.estado === 'BLOQUEADO' ? (
                        <ShieldAlert size={18} color="var(--status-danger)" />
                      ) : (
                        <XCircle size={18} color="var(--status-danger)" />
                      );

                      return (
                        <div
                          key={pasoKey}
                          style={{
                            padding: 12,
                            borderRadius: 'var(--radius-md)',
                            border: '1px solid var(--border-subtle)',
                            background: 'var(--bg-elevated)',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 6,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, fontSize: '0.9rem' }}>
                              {icon}
                              <span>{STEP_LABELS[pasoKey]}</span>
                            </div>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              {found && (
                                <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                                  {found.duracionMs} ms
                                </span>
                              )}
                              <span className={`badge ${found ? badgeForEstado(found.estado) : 'badge-info'}`}>
                                {found ? found.estado : 'NO EJECUTADO'}
                              </span>
                            </div>
                          </div>
                          {found?.detalle && (
                            <pre
                              style={{
                                margin: 0,
                                fontSize: '0.74rem',
                                fontFamily: 'var(--font-mono)',
                                color: 'var(--text-secondary)',
                                background: 'var(--bg-page)',
                                padding: 8,
                                borderRadius: 6,
                                overflowX: 'auto',
                              }}
                            >
                              {JSON.stringify(found.detalle, null, 2)}
                            </pre>
                          )}
                        </div>
                      );
                    },
                  )}
                </div>
              </>
            )}
          </div>

          {/* Recent Applications */}
          <div className="card">
            <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>
              Solicitudes recientes ({historial.length})
            </h2>
            {historial.length === 0 ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                Aún no hay solicitudes registradas.
              </p>
            ) : (
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.84rem' }}>
                  <thead>
                    <tr style={{ textAlign: 'left', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                      <th style={{ padding: '8px 6px' }}>Solicitante</th>
                      <th style={{ padding: '8px 6px' }}>Monto</th>
                      <th style={{ padding: '8px 6px' }}>Canal</th>
                      <th style={{ padding: '8px 6px' }}>Fraude</th>
                      <th style={{ padding: '8px 6px' }}>Estado</th>
                      <th style={{ padding: '8px 6px' }}>Tiempo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historial.map((s) => (
                      <tr
                        key={s.id}
                        onClick={() => setActiva(s)}
                        style={{
                          cursor: 'pointer',
                          borderBottom: '1px solid var(--border-subtle)',
                          background: activa?.id === s.id ? 'rgba(16,185,129,0.08)' : undefined,
                        }}
                      >
                        <td style={{ padding: '9px 6px' }}>
                          <div>{s.nombreCompleto || 'Sin OCR'}</div>
                          <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                            CI {s.ci || '—'}
                          </div>
                        </td>
                        <td style={{ padding: '9px 6px', fontFamily: 'var(--font-mono)' }}>
                          ${s.montoUsd} ({s.plazoMeses}m)
                        </td>
                        <td style={{ padding: '9px 6px' }}>{s.canalDesembolso}</td>
                        <td style={{ padding: '9px 6px' }}>{s.fraudeRiesgo || '—'}</td>
                        <td style={{ padding: '9px 6px' }}>
                          <span className={`badge ${badgeForEstado(s.estado)}`}>{s.estado}</span>
                        </td>
                        <td style={{ padding: '9px 6px', fontFamily: 'var(--font-mono)' }}>
                          {s.tiempoTotalMs !== null ? `${(s.tiempoTotalMs / 1000).toFixed(2)}s` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
