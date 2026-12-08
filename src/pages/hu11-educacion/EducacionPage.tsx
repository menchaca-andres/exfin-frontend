import { HuPlaceholder } from '../../components/HuPlaceholder';

export function EducacionPage() {
  return (
    <HuPlaceholder
      hu="HU-11"
      mvp="MVP 3 · 80%"
      owner="I5"
      title="Educación Financiera Gamificada"
      service="ms-educacion"
      apiPrefix="/api/educacion"
      checklist={[
        'Catálogo de al menos 3 cursos cortos con cuestionario de evaluación',
        'Acumulación de puntos, insignias y subida de nivel',
        'Publicación de educacion.nivel para mejorar el score y aplicar bonificación de tasa',
      ]}
    />
  );
}
