import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Download,
  KeyRound,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { ApiClientError, apiRequest, getStoredToken } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

interface RegistroAuditoria {
  id: string;
  secuencia: number;
  eventId: string;
  eventType: string;
  solicitudId: string;
  creditoId: string | null;
  modeloVersion: string | null;
  modeloSlot: string | null;
  variablesEntrada: Record<string, unknown>;
  pesosModelo: Record<string, unknown>;
  shapValues: unknown[];
  puntaje: number | null;
  decisionFinal: string;
  prevHash: string;
  recordHash: string;
  firmaEd25519: string;
  periodoMes: string;
  ocurridoEn: string;
  retencionHasta: string;
}

interface VerificationResult {
  valida: boolean;
  totalRegistros: number;
  ultimoHash: string;
  verificadoEn: string;
  primerRegistroAlterado: {
    id: string;
    secuencia: number;
    solicitudId: string;
    motivo: string;
  } | null;
}

interface PublicKeyInfo {
  algoritmo: string;
  fingerprint: string;
  publicKeyPem: string;
  politicaRetencionAnios: number;
  modoTabla: string;
}

function currentYearMonth() {
  const now = new Date();
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function AuditoriaPage() {
  const { user } = useAuth();
  const [mes, setMes] = useState(currentYearMonth());
  const [registros, setRegistros] = useState<RegistroAuditoria[]>([]);
  const [seleccionado, setSeleccionado] = useState<RegistroAuditoria | null>(null);
  const [verificacion, setVerificacion] = useState<VerificationResult | null>(null);
  const [publicKey, setPublicKey] = useState<PublicKeyInfo | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function cargarTodo() {
    setLoading(true);
    setError(null);
    try {
      const [keyRes, regRes, verRes] = await Promise.all([
        apiRequest<PublicKeyInfo>('/api/auditoria/public-key'),
        apiRequest<{ registros: RegistroAuditoria[] }>(
          mes ? `/api/auditoria/registros?mes=${mes}` : '/api/auditoria/registros',
        ),
        apiRequest<VerificationResult>('/api/auditoria/verificar'),
      ]);
      setPublicKey(keyRes);
      setRegistros(regRes.registros || []);
      setVerificacion(verRes);
      if (regRes.registros?.length > 0 && !seleccionado) {
        setSeleccionado(regRes.registros[regRes.registros.length - 1]);
      }
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(`${err.code}: ${err.message} (Requiere rol REGULADOR, ANALISTA o ADMIN)`);
      } else {
        setError('No se pudo conectar con ms-auditoria.');
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    cargarTodo();
  }, [mes]);

  async function exportarReporte(formato: 'json' | 'csv') {
    setError(null);
    try {
      const token = getStoredToken();
      const res = await fetch(
        `/api/auditoria/reportes/mensual?mes=${encodeURIComponent(mes)}&formato=${formato}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        },
      );
      if (!res.ok) {
        const text = await res.text();
        throw new Error(text || `HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `neolend-auditoria-${mes}.${formato}`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error exportando reporte mensual');
    }
  }

  async function insertarDemoFirmado() {
    setError(null);
    try {
      await apiRequest('/api/auditoria/registros', {
        method: 'POST',
        body: JSON.stringify({
          solicitudId: `sol-${Date.now()}`,
          solicitanteId: 'usr-sol-001',
          modeloVersion: 'v1.0-blue',
          modeloSlot: 'BLUE',
          variablesEntrada: {
            puntajeBuro: 720,
            serviciosPublicosAlDia: 0.96,
            transaccionesBilletera: 42,
            recargasMovilesMensual: 18,
            nivelEducacion: 2,
          },
          pesosModelo: {
            puntajeBuro: 0.35,
            serviciosPublicosAlDia: 0.25,
            transaccionesBilletera: 0.2,
            recargasMovilesMensual: 0.1,
            nivelEducacion: 0.1,
          },
          shapValues: [
            { variable: 'puntajeBuro', valor: 720, promedio: 650, peso: 0.35, contribucion: 24.5 },
            { variable: 'serviciosPublicosAlDia', valor: 0.96, promedio: 0.8, peso: 0.25, contribucion: 12.0 },
          ],
          puntaje: 742,
          probabilidadIncumplimiento: 0.08,
          decisionFinal: 'APROBADO',
        }),
      });
      await cargarTodo();
    } catch (err) {
      if (err instanceof ApiClientError) setError(`${err.code}: ${err.message}`);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
            <span className="badge badge-info">Ed25519 + SHA-256 Chain · Retención 10 años</span>
          </div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>
            Trazabilidad Regulatoria Firmada (Superintendencia de Bancos)
          </h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Registro inmutable (append-only en PostgreSQL) de variables de entrada, pesos del modelo, SHAP y decisión final.
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <input
            type="month"
            className="input-field"
            value={mes}
            onChange={(e) => setMes(e.target.value)}
            aria-label="Filtrar por mes"
          />
          <button type="button" className="btn btn-secondary" onClick={cargarTodo} disabled={loading}>
            <RefreshCw size={15} /> Verificar Cadena
          </button>
          {(user?.rol === 'REGULADOR' || user?.rol === 'ADMIN') && (
            <>
              <button type="button" className="btn btn-primary" onClick={() => exportarReporte('json')}>
                <Download size={15} /> Exportar JSON Firmado
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => exportarReporte('csv')}>
                <Download size={15} /> CSV
              </button>
            </>
          )}
          {(user?.rol === 'ADMIN' || user?.rol === 'ANALISTA') && (
            <button type="button" className="btn btn-secondary" onClick={insertarDemoFirmado}>
              <PlusCircle size={15} /> Registrar Demo Firmado
            </button>
          )}
        </div>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      {/* Integrity Banner */}
      {verificacion && (
        <div
          className="card"
          style={{
            borderColor: verificacion.valida ? 'rgba(34,197,94,0.45)' : 'rgba(239,68,68,0.6)',
            background: verificacion.valida ? 'rgba(34,197,94,0.08)' : 'rgba(239,68,68,0.1)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            {verificacion.valida ? (
              <ShieldCheck size={28} color="var(--status-success)" />
            ) : (
              <AlertTriangle size={28} color="var(--status-danger)" />
            )}
            <div>
              <strong style={{ fontSize: '1rem' }}>
                {verificacion.valida
                  ? `CADENA ÍNTEGRA (${verificacion.totalRegistros} registros verificados con Ed25519)`
                  : `ALTERACIÓN DETECTADA EN SECUENCIA #${verificacion.primerRegistroAlterado?.secuencia}`}
              </strong>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', marginTop: 2 }}>
                {verificacion.valida
                  ? `Último hash verificado: ${verificacion.ultimoHash.slice(0, 32)}...`
                  : `${verificacion.primerRegistroAlterado?.motivo} (Solicitud: ${verificacion.primerRegistroAlterado?.solicitudId})`}
              </div>
            </div>
          </div>
          <span className={`badge ${verificacion.valida ? 'badge-ok' : 'badge-err'}`}>
            {verificacion.valida ? 'SIN ALTERACIONES' : 'TAMPER DETECTADO'}
          </span>
        </div>
      )}

      {/* Records Table + Inspector */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.35fr 1fr', gap: 18, alignItems: 'start' }}>
        <div className="card">
          <h2 style={{ margin: '0 0 12px', fontSize: '1rem' }}>
            Libro Inmutable — Periodo {mes} ({registros.length} registros)
          </h2>
          {registros.length === 0 ? (
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
              Sin registros firmados para este mes. Al emitirse <code>scoring.decision</code> en Redpanda aparecerán aquí automáticamente.
            </p>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                <thead>
                  <tr style={{ textAlign: 'left', color: 'var(--text-muted)', borderBottom: '1px solid var(--border-subtle)' }}>
                    <th style={{ padding: '8px 6px' }}>#</th>
                    <th style={{ padding: '8px 6px' }}>Evento / Solicitud</th>
                    <th style={{ padding: '8px 6px' }}>Modelo</th>
                    <th style={{ padding: '8px 6px' }}>Score</th>
                    <th style={{ padding: '8px 6px' }}>Decisión</th>
                    <th style={{ padding: '8px 6px' }}>Hash</th>
                  </tr>
                </thead>
                <tbody>
                  {registros.map((r) => (
                    <tr
                      key={r.id}
                      onClick={() => setSeleccionado(r)}
                      style={{
                        cursor: 'pointer',
                        borderBottom: '1px solid var(--border-subtle)',
                        background: seleccionado?.id === r.id ? 'rgba(16,185,129,0.1)' : undefined,
                      }}
                    >
                      <td style={{ padding: '9px 6px', fontFamily: 'var(--font-mono)' }}>{r.secuencia}</td>
                      <td style={{ padding: '9px 6px' }}>
                        <div style={{ fontWeight: 600 }}>{r.eventType}</div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                          {r.solicitudId}
                        </div>
                      </td>
                      <td style={{ padding: '9px 6px', fontFamily: 'var(--font-mono)' }}>
                        {r.modeloVersion || '—'}
                      </td>
                      <td style={{ padding: '9px 6px', fontFamily: 'var(--font-mono)' }}>
                        {r.puntaje ?? '—'}
                      </td>
                      <td style={{ padding: '9px 6px' }}>
                        <span className="badge badge-info">{r.decisionFinal}</span>
                      </td>
                      <td style={{ padding: '9px 6px', fontFamily: 'var(--font-mono)', fontSize: '0.74rem' }}>
                        {r.recordHash.slice(0, 12)}…
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Column: Record Cryptographic Proof + Public Key */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card">
            <h2 style={{ margin: '0 0 10px', fontSize: '1rem' }}>Evidencia Criptográfica del Registro</h2>
            {!seleccionado ? (
              <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: '0.86rem' }}>
                Seleccioná una fila para inspeccionar variables, pesos del modelo, SHAP, hashes y firma Ed25519.
              </p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: '0.8rem' }}>
                <div style={{ fontFamily: 'var(--font-mono)', wordBreak: 'break-all' }}>
                  <div><strong>prev_hash:</strong> {seleccionado.prevHash}</div>
                  <div><strong>record_hash:</strong> {seleccionado.recordHash}</div>
                  <div><strong>firma_ed25519:</strong> {seleccionado.firmaEd25519}</div>
                  <div><strong>retención hasta:</strong> {seleccionado.retencionHasta.slice(0, 10)} (10 años)</div>
                </div>
                <div>
                  <strong>Variables de entrada, Pesos y SHAP:</strong>
                  <pre
                    style={{
                      margin: '6px 0 0',
                      padding: 10,
                      background: 'var(--bg-page)',
                      borderRadius: 6,
                      fontSize: '0.73rem',
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--text-secondary)',
                      overflowX: 'auto',
                      maxHeight: 260,
                    }}
                  >
                    {JSON.stringify(
                      {
                        variablesEntrada: seleccionado.variablesEntrada,
                        pesosModelo: seleccionado.pesosModelo,
                        shapValues: seleccionado.shapValues,
                      },
                      null,
                      2,
                    )}
                  </pre>
                </div>
              </div>
            )}
          </div>

          {publicKey && (
            <div className="card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <KeyRound size={16} color="var(--brand-primary)" />
                <h2 style={{ margin: 0, fontSize: '0.95rem' }}>Clave Pública del Sistema ({publicKey.algoritmo})</h2>
              </div>
              <div style={{ fontSize: '0.74rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)', marginBottom: 6 }}>
                Fingerprint: {publicKey.fingerprint}
              </div>
              <pre
                style={{
                  margin: 0,
                  padding: 10,
                  background: 'var(--bg-page)',
                  borderRadius: 6,
                  fontSize: '0.72rem',
                  fontFamily: 'var(--font-mono)',
                  color: 'var(--brand-primary)',
                  overflowX: 'auto',
                }}
              >
                {publicKey.publicKeyPem}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
