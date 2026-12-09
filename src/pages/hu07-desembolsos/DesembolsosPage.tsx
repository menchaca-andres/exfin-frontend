import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Banknote,
  Building2,
  CheckCircle2,
  Copy,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Store,
  Wallet,
} from 'lucide-react';
import { apiRequest, ApiClientError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';
import type { CanalDesembolso, Desembolso, EstadoDesembolso } from './types';

function estadoBadgeClass(estado: EstadoDesembolso): string {
  switch (estado) {
    case 'DESEMBOLSADO':
      return 'badge-ok';
    case 'REQUIERE_CAMBIO_CANAL':
    case 'FALLIDO':
      return 'badge-err';
    case 'PROCESANDO':
      return 'badge-warn';
    default:
      return 'badge-info';
  }
}

function canalIcon(canal: CanalDesembolso) {
  switch (canal) {
    case 'BILLETERA':
      return <Wallet size={15} />;
    case 'BANCO':
      return <Building2 size={15} />;
    case 'CORRESPONSAL':
      return <Store size={15} />;
  }
}

export function DesembolsosPage() {
  const { user } = useAuth();
  const [desembolsos, setDesembolsos] = useState<Desembolso[]>([]);
  const [selected, setSelected] = useState<Desembolso | null>(null);
  const [showDemoForm, setShowDemoForm] = useState(false);

  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Switch channel state
  const [nuevoCanal, setNuevoCanal] = useState<CanalDesembolso>('CORRESPONSAL');
  const [nuevaCuenta, setNuevaCuenta] = useState('AGENTE-LPZ-01');

  // Demo execution form
  const [demoForm, setDemoForm] = useState({
    creditoId: '',
    montoUsd: 350,
    plazoMeses: 6,
    tasaAnualFinal: 12.0,
    canalDesembolso: 'CORRESPONSAL' as CanalDesembolso,
    cuentaDestino: 'AGENTE-LPZ-01',
  });

  const loadDesembolsos = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<{ desembolsos: Desembolso[] }>('/api/desembolsos');
      setDesembolsos(res.desembolsos);
      setSelected((prev) => {
        if (!prev) return res.desembolsos[0] ?? null;
        return res.desembolsos.find((d) => d.id === prev.id) ?? res.desembolsos[0] ?? null;
      });
    } catch (err) {
      setError(
        err instanceof ApiClientError
          ? `${err.code}: ${err.message}`
          : 'Error al consultar ms-desembolsos.',
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDesembolsos();
  }, [loadDesembolsos]);

  useEffect(() => {
    if (selected?.canalesAlternativos && selected.canalesAlternativos.length > 0) {
      const nextCanal = selected.canalesAlternativos[0];
      setNuevoCanal(nextCanal);
      setNuevaCuenta(
        nextCanal === 'CORRESPONSAL'
          ? 'AGENTE-LPZ-01'
          : nextCanal === 'BILLETERA'
            ? '70123456'
            : '1000456789',
      );
    }
  }, [selected?.id, selected?.canal, selected?.canalesAlternativos]);

  async function handleCambiarCanal(e: FormEvent) {
    e.preventDefault();
    if (!selected) return;
    setActionLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ desembolso: Desembolso }>(
        `/api/desembolsos/${selected.id}/cambiar-canal`,
        {
          method: 'POST',
          body: JSON.stringify({
            nuevoCanal,
            nuevaCuentaDestino: nuevaCuenta.trim(),
          }),
        },
      );
      setNotice(
        res.desembolso.estado === 'DESEMBOLSADO'
          ? `Desembolso completado por canal ${res.desembolso.canal}. Evento credito.desembolsado publicado.`
          : `El nuevo canal también falló tras 3 intentos (${res.desembolso.ultimoError}).`,
      );
      await loadDesembolsos();
      setSelected(res.desembolso);
    } catch (err) {
      setError(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Error al cambiar canal');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleReintentarActual() {
    if (!selected) return;
    setActionLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ desembolso: Desembolso }>(
        `/api/desembolsos/${selected.id}/reintentar`,
        { method: 'POST' },
      );
      setNotice(`Reintento finalizado. Estado actual: ${res.desembolso.estado}`);
      await loadDesembolsos();
      setSelected(res.desembolso);
    } catch (err) {
      setError(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Error al reintentar');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleProbarIdempotencia(target: Desembolso) {
    setActionLoading(true);
    setError(null);
    setNotice(null);
    try {
      const res = await apiRequest<{ desembolso: Desembolso; idempotentHit: boolean }>(
        '/api/desembolsos/ejecutar',
        {
          method: 'POST',
          body: JSON.stringify({
            creditoId: target.creditoId,
            solicitudId: target.solicitudId,
            solicitanteId: target.solicitanteId,
            fondoId: target.fondoId,
            montoUsd: Number(target.montoUsd),
            plazoMeses: target.plazoMeses,
            tasaAnualFinal: Number(target.tasaAnualFinal),
            canalDesembolso: target.canal,
            cuentaDestino: target.cuentaDestino,
          }),
        },
      );
      setNotice(
        res.idempotentHit
          ? `Idempotencia verificada: referencia ${res.desembolso.referenciaUnica} ya existía — NO se ejecutó un doble pago.`
          : `Desembolso ejecutado (${res.desembolso.estado}).`,
      );
    } catch (err) {
      setError(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Error probando idempotencia');
    } finally {
      setActionLoading(false);
    }
  }

  async function handleDemoSubmit(e: FormEvent) {
    e.preventDefault();
    setActionLoading(true);
    setError(null);
    setNotice(null);
    try {
      const creditoId = demoForm.creditoId.trim() || crypto.randomUUID();
      const res = await apiRequest<{ desembolso: Desembolso; idempotentHit: boolean }>(
        '/api/desembolsos/ejecutar',
        {
          method: 'POST',
          body: JSON.stringify({
            creditoId,
            solicitudId: `SOL-${Date.now()}`,
            solicitanteId: user?.rol === 'SOLICITANTE' ? user.id : 'usr-sol-001',
            fondoId: 'fondo-andino-01',
            montoUsd: Number(demoForm.montoUsd),
            plazoMeses: Number(demoForm.plazoMeses),
            tasaAnualFinal: Number(demoForm.tasaAnualFinal),
            canalDesembolso: demoForm.canalDesembolso,
            cuentaDestino: demoForm.cuentaDestino.trim(),
          }),
        },
      );
      setNotice(
        res.idempotentHit
          ? `Evento duplicado interceptado por idempotencia (${res.desembolso.referenciaUnica}).`
          : `Desembolso procesado (${res.desembolso.estado}) con referencia ${res.desembolso.referenciaUnica}.`,
      );
      setShowDemoForm(false);
      await loadDesembolsos();
      setSelected(res.desembolso);
    } catch (err) {
      setError(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Error ejecutando desembolso');
    } finally {
      setActionLoading(false);
    }
  }

  function copyCode(code: string) {
    navigator.clipboard?.writeText(code).catch(() => undefined);
    setNotice(`Código de retiro ${code} copiado al portapapeles.`);
  }

  const totalDesembolsado = desembolsos.filter((d) => d.estado === 'DESEMBOLSADO').length;
  const totalPendienteCambio = desembolsos.filter(
    (d) => d.estado === 'REQUIERE_CAMBIO_CANAL' || d.estado === 'FALLIDO',
  ).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <span className="badge badge-info">HU-07 · MVP 2</span>
            <span className="badge badge-ok">Idempotente · 3 Reintentos Backoff</span>
          </div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Desembolso Multi-Canal</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.88rem' }}>
            Billetera digital, cuenta bancaria o corresponsal en efectivo con código de retiro y cambio de canal ante fallos.
          </p>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowDemoForm((v) => !v)}
          >
            <Sparkles size={15} />
            {showDemoForm ? 'Ocultar Simulador' : 'Probar Desembolso (Demo)'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={loadDesembolsos} disabled={loading}>
            <RefreshCw size={15} />
            Actualizar
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid-cards">
        <div className="card">
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>TOTAL DESEMBOLSOS</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: 6 }}>{desembolsos.length}</div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>COMPLETADOS</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: 6, color: 'var(--status-success)' }}>
            {totalDesembolsado}
          </div>
        </div>
        <div className="card">
          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>REQUIEREN CAMBIO DE CANAL</div>
          <div style={{ fontSize: '1.6rem', fontWeight: 700, marginTop: 6, color: 'var(--status-danger)' }}>
            {totalPendienteCambio}
          </div>
        </div>
      </div>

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

      {/* Demo Execution Drawer */}
      {showDemoForm && (
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
            <strong style={{ fontSize: '1rem' }}>Ejecutar Desembolso Directo (o probar cuenta *999)</strong>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  setDemoForm({
                    creditoId: '',
                    montoUsd: 350,
                    plazoMeses: 6,
                    tasaAnualFinal: 12,
                    canalDesembolso: 'BILLETERA',
                    cuentaDestino: '70123456',
                  })
                }
              >
                Billetera OK
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  setDemoForm({
                    creditoId: '',
                    montoUsd: 400,
                    plazoMeses: 6,
                    tasaAnualFinal: 14,
                    canalDesembolso: 'CORRESPONSAL',
                    cuentaDestino: 'AGENTE-LPZ-01',
                  })
                }
              >
                Corresponsal (Código Efectivo)
              </button>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() =>
                  setDemoForm({
                    creditoId: '',
                    montoUsd: 500,
                    plazoMeses: 12,
                    tasaAnualFinal: 16,
                    canalDesembolso: 'BANCO',
                    cuentaDestino: '2000123999',
                  })
                }
              >
                Cuenta *999 (3 Reintentos → Fallback)
              </button>
            </div>
          </div>

          <form
            onSubmit={handleDemoSubmit}
            style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 12 }}
          >
            <div className="input-group">
              <label className="input-label">Crédito ID (UUID opcional)</label>
              <input
                className="input-field"
                placeholder="Auto-generado si vacío"
                value={demoForm.creditoId}
                onChange={(e) => setDemoForm({ ...demoForm, creditoId: e.target.value })}
              />
            </div>
            <div className="input-group">
              <label className="input-label">Monto (USD)</label>
              <input
                type="number"
                className="input-field"
                value={demoForm.montoUsd}
                onChange={(e) => setDemoForm({ ...demoForm, montoUsd: Number(e.target.value) })}
              />
            </div>
            <div className="input-group">
              <label className="input-label">Canal</label>
              <select
                className="input-field"
                value={demoForm.canalDesembolso}
                onChange={(e) =>
                  setDemoForm({ ...demoForm, canalDesembolso: e.target.value as CanalDesembolso })
                }
              >
                <option value="BILLETERA">BILLETERA</option>
                <option value="BANCO">BANCO</option>
                <option value="CORRESPONSAL">CORRESPONSAL</option>
              </select>
            </div>
            <div className="input-group">
              <label className="input-label">Cuenta / Teléfono / Punto</label>
              <input
                className="input-field"
                value={demoForm.cuentaDestino}
                onChange={(e) => setDemoForm({ ...demoForm, cuentaDestino: e.target.value })}
              />
            </div>
            <div style={{ gridColumn: '1 / -1', display: 'flex', justifyContent: 'flex-end' }}>
              <button type="submit" className="btn btn-primary" disabled={actionLoading}>
                <Banknote size={15} />
                {actionLoading ? 'Procesando...' : 'Ejecutar Desembolso'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Main Split View */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: selected ? 'minmax(300px, 1fr) minmax(420px, 1.4fr)' : '1fr',
          gap: 18,
          alignItems: 'start',
        }}
      >
        {/* Left List */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <strong>Historial de Desembolsos</strong>
            <span className="badge badge-info">{desembolsos.length}</span>
          </div>

          {desembolsos.length === 0 ? (
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', margin: '8px 0' }}>
              No hay desembolsos registrados aún. Al aprobar un crédito en HU-06 (o usar el simulador aquí), aparecerá automáticamente.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {desembolsos.map((d) => {
                const active = selected?.id === d.id;
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setSelected(d)}
                    style={{
                      textAlign: 'left',
                      background: active ? 'var(--bg-hover)' : 'var(--bg-elevated)',
                      border: `1px solid ${active ? 'var(--brand-primary)' : 'var(--border-subtle)'}`,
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
                      <strong style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.92rem' }}>
                        {canalIcon(d.canal)}
                        USD {Number(d.montoUsd).toFixed(2)} · {d.canal}
                      </strong>
                      <span className={`badge ${estadoBadgeClass(d.estado)}`}>{d.estado}</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', fontFamily: 'var(--font-mono)', color: 'var(--text-muted)' }}>
                      Ref: {d.referenciaUnica}
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                      <span>Intentos: {d.intentos}</span>
                      <span>{new Date(d.createdAt).toLocaleString()}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Detail */}
        {selected && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    Referencia Idempotente: {selected.referenciaUnica}
                  </div>
                  <h2 style={{ margin: '4px 0 0', fontSize: '1.2rem' }}>
                    USD {Number(selected.montoUsd).toFixed(2)} vía {selected.canal}
                  </h2>
                </div>
                <span className={`badge ${estadoBadgeClass(selected.estado)}`}>{selected.estado}</span>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 10 }}>
                <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>CUENTA / DESTINO</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, marginTop: 2 }}>
                    {selected.cuentaDestino}
                  </div>
                </div>
                <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>INTENTOS EJECUTADOS</div>
                  <div style={{ fontWeight: 700, marginTop: 2 }}>{selected.intentos}</div>
                </div>
                <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>REF. PROVEEDOR</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.84rem', marginTop: 2 }}>
                    {selected.proveedorReferencia || '—'}
                  </div>
                </div>
                <div style={{ background: 'var(--bg-elevated)', padding: 10, borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>CRÉDITO ID</div>
                  <div style={{ fontFamily: 'var(--font-mono)', fontSize: '0.75rem', marginTop: 2 }}>
                    {selected.creditoId.slice(0, 12)}...
                  </div>
                </div>
              </div>

              {/* Corresponsal Cash Withdrawal Code Card */}
              {selected.estado === 'DESEMBOLSADO' && selected.codigoRetiro && (
                <div
                  style={{
                    background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.14), rgba(56, 189, 248, 0.1))',
                    border: '1px solid rgba(16, 185, 129, 0.45)',
                    borderRadius: 'var(--radius-md)',
                    padding: 16,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontWeight: 600, color: 'var(--brand-primary)' }}>
                      <CheckCircle2 size={16} /> Código de Retiro en Corresponsal (Efectivo)
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                      onClick={() => copyCode(selected.codigoRetiro!)}
                    >
                      <Copy size={13} /> Copiar
                    </button>
                  </div>
                  <div
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: '1.6rem',
                      fontWeight: 800,
                      letterSpacing: '0.12em',
                      color: 'var(--text-primary)',
                    }}
                  >
                    {selected.codigoRetiro}
                  </div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                    Presenta este código y tu documento de identidad en el agente corresponsal autorizado.
                    {selected.codigoVenceEn && (
                      <>
                        {' '}
                        Vence el: <strong>{new Date(selected.codigoVenceEn).toLocaleString()}</strong>
                      </>
                    )}
                  </div>
                </div>
              )}

              {/* Failure & Channel Switch Panel */}
              {(selected.estado === 'REQUIERE_CAMBIO_CANAL' || selected.estado === 'FALLIDO') && (
                <div
                  style={{
                    background: 'rgba(239, 68, 68, 0.08)',
                    border: '1px solid rgba(239, 68, 68, 0.35)',
                    borderRadius: 'var(--radius-md)',
                    padding: 14,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 12,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#fca5a5', fontWeight: 600 }}>
                    <AlertTriangle size={16} />
                    El canal {selected.canal} falló tras {selected.maxIntentos} reintentos con backoff creciente
                  </div>
                  {selected.ultimoError && (
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                      Motivo: <code>{selected.ultimoError}</code>
                    </div>
                  )}

                  <form
                    onSubmit={handleCambiarCanal}
                    style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 10 }}
                  >
                    <div className="input-group">
                      <label className="input-label">Seleccionar otro canal</label>
                      <select
                        className="input-field"
                        value={nuevoCanal}
                        onChange={(e) => setNuevoCanal(e.target.value as CanalDesembolso)}
                      >
                        {(selected.canalesAlternativos.length > 0
                          ? selected.canalesAlternativos
                          : (['BILLETERA', 'BANCO', 'CORRESPONSAL'] as CanalDesembolso[])
                        ).map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="input-group">
                      <label className="input-label">Nueva cuenta / teléfono / agente</label>
                      <input
                        className="input-field"
                        required
                        value={nuevaCuenta}
                        onChange={(e) => setNuevaCuenta(e.target.value)}
                      />
                    </div>
                    <div style={{ gridColumn: '1 / -1', display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                      <button type="submit" className="btn btn-primary" disabled={actionLoading}>
                        <ArrowRightLeft size={15} />
                        Cambiar Canal y Desembolsar
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary"
                        disabled={actionLoading}
                        onClick={handleReintentarActual}
                      >
                        <RotateCcw size={15} />
                        Reintentar Canal Actual
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Idempotency Verification Button */}
              <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={actionLoading}
                  onClick={() => handleProbarIdempotencia(selected)}
                >
                  <ShieldCheck size={15} />
                  Simular Evento Duplicado (Verificar Idempotencia)
                </button>
              </div>
            </div>

            {/* Retry / Backoff Attempt Log */}
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <strong style={{ fontSize: '0.96rem' }}>Bitácora de Intentos y Backoff</strong>
                <span className="badge badge-info">{selected.historialIntentos?.length ?? 0} registros</span>
              </div>

              {!selected.historialIntentos || selected.historialIntentos.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.84rem', margin: 0 }}>
                  Sin intentos registrados todavía.
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {selected.historialIntentos.map((it) => (
                    <div
                      key={it.id}
                      style={{
                        background: 'var(--bg-elevated)',
                        border: '1px solid var(--border-subtle)',
                        borderRadius: 'var(--radius-sm)',
                        padding: '10px 12px',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 4,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className={`badge ${it.exitoso ? 'badge-ok' : 'badge-err'}`}>
                            Intento #{it.numeroIntento} · {it.exitoso ? 'OK' : 'FALLO'}
                          </span>
                          <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.8rem' }}>
                            {it.canal} ({it.cuentaDestinoEnmascarada})
                          </span>
                        </div>
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                          Backoff: {it.backoffMs} ms · {new Date(it.ejecutadoEn).toLocaleTimeString()}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.78rem', color: it.exitoso ? 'var(--text-secondary)' : '#fca5a5' }}>
                        Código: <code>{it.codigoRespuesta || '—'}</code>
                        {it.proveedorReferencia ? ` · Ref: ${it.proveedorReferencia}` : ''}
                        {it.mensajeError ? ` · ${it.mensajeError}` : ''}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
