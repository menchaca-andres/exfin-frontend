import { HuPlaceholder } from '../../components/HuPlaceholder';

export function ScoringPage() {
  return (
    <HuPlaceholder
      hu="HU-04 / HU-05"
      mvp="MVP 1 · 60%"
      owner="I3"
      title="Motor de Scoring Explicable (SHAP), Blue/Green ML y Circuit Breaker"
      service="ms-scoring"
      apiPrefix="/api/scoring"
      checklist={[
        'Gráfico de contribuciones SHAP por variable (buró, servicios públicos, billeteras, e-commerce, recargas y educación)',
        'Control ADMIN de switch Blue/Green del modelo de regresión logística sin downtime',
        'Indicador de estado del Circuit Breaker (Closed/Open/Half-Open), límite 10 RPS y hit-rate de caché Redis',
        'Reporte de auditoría de sesgo demográfico por grupo (sexo, edad, zona)',
      ]}
    />
  );
}
