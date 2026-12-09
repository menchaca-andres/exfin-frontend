import { useCallback, useEffect, useState } from 'react';
import { Mail, MessageCircle, MessageSquare, RefreshCw } from 'lucide-react';
import { apiRequest, ApiClientError } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

type ModoBuro = 'NORMAL' | 'LENTO' | 'CAIDO';

interface EstadoBuro {
  modo: ModoBuro;
  modoDesde: string;
  limitePorSegundo: number;
  consultasUltimoSegundo: number;
  comportamiento: Record<ModoBuro, string>;
  estadisticas: {
    recibidas: number;
    respondidas: number;
    lentas: number;
    rechazadasPorLimite: number;
    rechazadasPorCaida: number;
    invalidas: number;
    ultimaConsultaEn: string | null;
  };
}

interface Mensaje {
  mensajeId: string;
  canal: 'WHATSAPP' | 'SMS' | 'EMAIL';
  destino: string;
  texto: string;
  origen: string | null;
  enviadoEn: string;
}

interface Perfil {
  perfil: string;
  documento: string;
  nombres: string;
  apellidos: string;
  montoSugerido: number;
  plazoSugeridoMeses: number;
  resultadoEsperado: string;
  usuario: string | null;
}

const MODOS: Array<{ modo: ModoBuro; etiqueta: string; clase: string }> = [
  { modo: 'NORMAL', etiqueta: 'Normal', clase: 'badge-ok' },
  { modo: 'LENTO', etiqueta: 'Lento (15 s)', clase: 'badge-warn' },
  { modo: 'CAIDO', etiqueta: 'Caído (503)', clase: 'badge-err' },
];

const ICONO_CANAL = {
  WHATSAPP: <MessageCircle size={14} />,
  SMS: <MessageSquare size={14} />,
  EMAIL: <Mail size={14} />,
};

const REFRESCO_MS = 3000;

function hora(iso: string | null) {
  return iso ? new Date(iso).toLocaleTimeString() : '—';
}

export function SimuladorPage() {
  const { user } = useAuth();
  const [buro, setBuro] = useState<EstadoBuro | null>(null);
  const [mensajes, setMensajes] = useState<Mensaje[]>([]);
  const [perfiles, setPerfiles] = useState<Perfil[]>([]);
  const [cambiando, setCambiando] = useState<ModoBuro | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refrescar = useCallback(async () => {
    try {
      const [estado, bandeja] = await Promise.all([
        apiRequest<EstadoBuro>('/api/simuladores/simuladores/buro/modo'),
        apiRequest<{ mensajes: Mensaje[] }>('/api/simuladores/mensajeria/bandeja'),
      ]);
      setBuro(estado);
      setMensajes(bandeja.mensajes);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'Simuladores no disponibles');
    }
  }, []);

  useEffect(() => {
    if (user?.rol !== 'ADMIN') return;
    apiRequest<{ perfiles: Perfil[] }>('/api/simuladores/simuladores/perfiles')
      .then((r) => setPerfiles(r.perfiles))
      .catch(() => undefined);
    refrescar();
    const id = setInterval(refrescar, REFRESCO_MS);
    return () => clearInterval(id);
  }, [user?.rol, refrescar]);

  async function cambiarModo(modo: ModoBuro) {
    setCambiando(modo);
    try {
      const estado = await apiRequest<EstadoBuro>('/api/simuladores/simuladores/buro/modo', {
        method: 'POST',
        body: JSON.stringify({ modo }),
      });
      setBuro(estado);
      setError(null);
    } catch (err) {
      setError(err instanceof ApiClientError ? `${err.code}: ${err.message}` : 'No se pudo cambiar el modo');
    } finally {
      setCambiando(null);
    }
  }

  if (user?.rol !== 'ADMIN') {
    return (
      <div className="card">
        <h1 style={{ margin: 0, fontSize: '1.2rem' }}>Simulador de la demo</h1>
        <p style={{ color: 'var(--text-secondary)' }}>Esta pantalla es solo para el rol ADMIN.</p>
      </div>
    );
  }

  const modoActual = MODOS.find((m) => m.modo === buro?.modo);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 16 }}>
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
            <span className="badge badge-ok">HU-02</span>
            <span className="badge badge-warn">Responsable: I1</span>
          </div>
          <h1 style={{ margin: 0, fontSize: '1.5rem' }}>Control remoto de la demo</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            Simuladores de APIs externas · se actualiza cada {REFRESCO_MS / 1000} s
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={refrescar}>
          <RefreshCw size={15} />
          Actualizar
        </button>
      </div>

      {error && (
        <div className="alert-error" role="alert">
          {error}
        </div>
      )}

      <section className="card" aria-labelledby="titulo-buro">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <h2 id="titulo-buro" style={{ margin: 0, fontSize: '1.05rem' }}>
            Buró de crédito (SOAP)
          </h2>
          {modoActual && (
            <span className={`badge ${modoActual.clase}`} aria-live="polite">
              Modo actual: {modoActual.modo} · desde {hora(buro?.modoDesde ?? null)}
            </span>
          )}
        </div>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', margin: '8px 0 14px' }}>
          Cambia el modo para mostrar el circuit breaker de ms-scoring. Límite: {buro?.limitePorSegundo ?? 10}{' '}
          consultas por segundo.
        </p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {MODOS.map((m) => (
            <button
              key={m.modo}
              type="button"
              className={`btn ${buro?.modo === m.modo ? 'btn-primary' : 'btn-secondary'}`}
              aria-pressed={buro?.modo === m.modo}
              disabled={cambiando !== null}
              onClick={() => cambiarModo(m.modo)}
              title={buro?.comportamiento[m.modo]}
            >
              {cambiando === m.modo ? 'Cambiando…' : m.etiqueta}
            </button>
          ))}
        </div>
        {buro && (
          <div className="sim-stats">
            <Stat etiqueta="Recibidas" valor={buro.estadisticas.recibidas} />
            <Stat etiqueta="Respondidas" valor={buro.estadisticas.respondidas} />
            <Stat etiqueta="Lentas (≥ 8 s)" valor={buro.estadisticas.lentas} />
            <Stat etiqueta="429 por límite" valor={buro.estadisticas.rechazadasPorLimite} />
            <Stat etiqueta="503 por caída" valor={buro.estadisticas.rechazadasPorCaida} />
            <Stat etiqueta="Último segundo" valor={buro.consultasUltimoSegundo} />
            <Stat etiqueta="Última consulta" valor={hora(buro.estadisticas.ultimaConsultaEn)} />
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="titulo-bandeja">
        <h2 id="titulo-bandeja" style={{ margin: '0 0 12px', fontSize: '1.05rem' }}>
          Bandeja de mensajes enviados <span className="badge badge-info">{mensajes.length}</span>
        </h2>
        {mensajes.length === 0 ? (
          <p style={{ color: 'var(--text-muted)', margin: 0 }}>Todavía no se envió ningún mensaje.</p>
        ) : (
          <div className="sim-table-wrap">
            <table className="sim-table">
              <thead>
                <tr>
                  <th scope="col">Hora</th>
                  <th scope="col">Canal</th>
                  <th scope="col">Destino</th>
                  <th scope="col">Origen</th>
                  <th scope="col">Mensaje</th>
                </tr>
              </thead>
              <tbody>
                {mensajes.map((m) => (
                  <tr key={m.mensajeId}>
                    <td className="mono">{hora(m.enviadoEn)}</td>
                    <td>
                      <span className="badge badge-info">
                        {ICONO_CANAL[m.canal]}
                        {m.canal}
                      </span>
                    </td>
                    <td className="mono">{m.destino}</td>
                    <td className="mono">{m.origen ?? '—'}</td>
                    <td>{m.texto}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card" aria-labelledby="titulo-perfiles">
        <h2 id="titulo-perfiles" style={{ margin: '0 0 12px', fontSize: '1.05rem' }}>
          Perfiles de la demo
        </h2>
        <div className="sim-table-wrap">
          <table className="sim-table">
            <thead>
              <tr>
                <th scope="col">Perfil</th>
                <th scope="col">Documento</th>
                <th scope="col">Nombre</th>
                <th scope="col">Usuario</th>
                <th scope="col">Monto sugerido</th>
                <th scope="col">Resultado esperado</th>
              </tr>
            </thead>
            <tbody>
              {perfiles.map((p) => (
                <tr key={p.perfil}>
                  <td className="mono">{p.perfil}</td>
                  <td className="mono">{p.documento}</td>
                  <td>
                    {p.nombres} {p.apellidos}
                  </td>
                  <td className="mono">{p.usuario ?? '—'}</td>
                  <td className="mono">
                    {p.montoSugerido} USD · {p.plazoSugeridoMeses} m
                  </td>
                  <td>{p.resultadoEsperado}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function Stat({ etiqueta, valor }: { etiqueta: string; valor: number | string }) {
  return (
    <div className="sim-stat">
      <div className="sim-stat-valor">{valor}</div>
      <div className="sim-stat-etiqueta">{etiqueta}</div>
    </div>
  );
}
