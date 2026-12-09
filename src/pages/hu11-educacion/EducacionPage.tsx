import { useEffect, useState } from 'react';
import { apiRequest } from '../../api/client';
import { useAuth } from '../../context/AuthContext';

interface PreguntaQuiz {
  id: string;
  pregunta: string;
  opciones: string[];
  respuestaCorrecta: number;
}

interface CursoEducacion {
  id: string;
  codigo: string;
  titulo: string;
  descripcion: string;
  duracionMinutos: number;
  puntosOtorgados: number;
  insignia: string;
  completado: boolean;
  preguntas: PreguntaQuiz[];
}

interface ProgresoEducacion {
  solicitanteId: string;
  puntos: number;
  nivel: number;
  bonificacionTasa: number;
  cursosCompletados: string[];
  insignias: string[];
}

interface EducacionResponse {
  topeBonificacionTasa: number;
  progreso: ProgresoEducacion;
  cursos: CursoEducacion[];
}

export function EducacionPage() {
  const { user } = useAuth();
  const [data, setData] = useState<EducacionResponse | null>(null);
  const [cursoActivo, setCursoActivo] = useState<CursoEducacion | null>(null);
  const [respuestas, setRespuestas] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const solicitanteId = user?.id ?? 'usr-solicitante-01';

  async function cargar() {
    setLoading(true);
    setError(null);
    try {
      const res = await apiRequest<EducacionResponse>(
        `/api/educacion/progreso?solicitanteId=${encodeURIComponent(solicitanteId)}`,
      );
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error conectando con ms-educacion');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void cargar();
  }, [solicitanteId]);

  function abrirQuiz(curso: CursoEducacion) {
    setCursoActivo(curso);
    setRespuestas({ 0: 0, 1: 0 });
    setError(null);
  }

  async function enviarQuiz(e: React.FormEvent) {
    e.preventDefault();
    if (!cursoActivo) return;
    setLoading(true);
    setError(null);
    try {
      const listaRespuestas = cursoActivo.preguntas.map((_, idx) => respuestas[idx] ?? 0);
      const res = await apiRequest<{ aprobado: boolean; mensaje: string }>(
        `/api/educacion/cursos/${cursoActivo.id}/evaluar`,
        {
          method: 'POST',
          body: JSON.stringify({ solicitanteId, respuestas: listaRespuestas }),
        },
      );
      if (res.aprobado) {
        setBanner(res.mensaje);
        setCursoActivo(null);
        await cargar();
      } else {
        setError(res.mensaje);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error evaluando cuestionario');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="page-container" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="card" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <span className="badge">HU-11 · MVP 3 (80%) · I5</span>
          <h2 style={{ margin: '6px 0 4px' }}>Educación Financiera Gamificada</h2>
          <p style={{ margin: 0, opacity: 0.8 }}>
            Completa micro-cursos, gana puntos e insignias y desbloquea descuentos directos en tu tasa de interés (tope -{data?.topeBonificacionTasa ?? 2.5}%).
          </p>
        </div>
      </div>

      {banner && (
        <div className="card" style={{ borderLeft: '4px solid #16a34a' }}>
          <strong>Progreso actualizado (Evento Kafka educacion.nivel):</strong> {banner}
        </div>
      )}
      {error && (
        <div className="card" style={{ borderLeft: '4px solid #dc2626' }}>
          <strong>Atención:</strong> {error}
        </div>
      )}

      {data && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 12 }}>
          <div className="card">
            <small>Nivel Actual</small>
            <h2 style={{ margin: '4px 0', color: '#2563eb' }}>Nivel {data.progreso.nivel}</h2>
            <small>Impacta positivamente en ms-scoring</small>
          </div>
          <div className="card">
            <small>Puntos Acumulados</small>
            <h2 style={{ margin: '4px 0' }}>{data.progreso.puntos} pts</h2>
            <small>{data.progreso.cursosCompletados.length} / {data.cursos.length} cursos aprobados</small>
          </div>
          <div className="card">
            <small>Bonificación en Tasa</small>
            <h2 style={{ margin: '4px 0', color: '#16a34a' }}>-{data.progreso.bonificacionTasa.toFixed(2)}%</h2>
            <small>Aplicada en ms-creditos (Tope -{data.topeBonificacionTasa}%)</small>
          </div>
          <div className="card">
            <small>Insignias Obtenidas</small>
            <div style={{ marginTop: 6, display: 'flex', gap: 4, flexWrap: 'wrap' }}>
              {data.progreso.insignias.length > 0 ? (
                data.progreso.insignias.map((ins) => (
                  <span key={ins} className="badge">{ins}</span>
                ))
              ) : (
                <small>Completa tu primer curso</small>
              )}
            </div>
          </div>
        </div>
      )}

      {cursoActivo && (
        <form className="card" onSubmit={(e) => void enviarQuiz(e)} style={{ border: '2px solid #2563eb', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 style={{ margin: 0 }}>Cuestionario: {cursoActivo.titulo}</h3>
            <button type="button" className="btn btn-secondary" onClick={() => setCursoActivo(null)}>
              Cerrar
            </button>
          </div>

          {cursoActivo.preguntas.map((p, idx) => (
            <div key={p.id} style={{ padding: 10, borderRadius: 6, background: 'rgba(128,128,128,0.08)' }}>
              <p style={{ margin: '0 0 8px', fontWeight: 600 }}>
                {idx + 1}. {p.pregunta}
              </p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {p.opciones.map((op, opIdx) => (
                  <label key={op} style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                    <input
                      type="radio"
                      name={`pregunta-${idx}`}
                      checked={(respuestas[idx] ?? 0) === opIdx}
                      onChange={() => setRespuestas((prev) => ({ ...prev, [idx]: opIdx }))}
                    />
                    <span>{op}</span>
                  </label>
                ))}
              </div>
            </div>
          ))}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              Enviar Respuestas y Reclamar +{cursoActivo.puntosOtorgados} pts
            </button>
          </div>
        </form>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: 16 }}>
        {data?.cursos.map((c) => (
          <div key={c.id} className="card" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                <span className="badge">{c.codigo} · {c.duracionMinutos} min</span>
                <span className="badge">{c.completado ? 'APROBADO' : `+${c.puntosOtorgados} pts`}</span>
              </div>
              <h3 style={{ margin: '6px 0' }}>{c.titulo}</h3>
              <p style={{ margin: 0, fontSize: 13, opacity: 0.85 }}>{c.descripcion}</p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <small>Insignia: <strong>{c.insignia}</strong></small>
              <button className="btn btn-primary" onClick={() => abrirQuiz(c)}>
                {c.completado ? 'Repasar Quiz' : 'Iniciar Cuestionario'}
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
