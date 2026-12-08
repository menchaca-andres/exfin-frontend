import { HuPlaceholder } from '../../components/HuPlaceholder';

export function CreditosPage() {
  return (
    <HuPlaceholder
      hu="HU-06"
      mvp="MVP 1 · 60%"
      owner="I4"
      title="Decisión de Créditos (CQRS + Event Sourcing) y Revisión Manual"
      service="ms-creditos"
      apiPrefix="/api/creditos"
      checklist={[
        'Bandeja del analista para montos > USD 500, buró degradado o alerta de fraude con evidencia SHAP precargada',
        'Aprobación automática <= USD 500 en < 90 segundos con tiempo registrado',
        'Aplicación de bonificación de tasa por educación financiera y asignación de fondo',
        'Historial de eventos del agregado y reconstrucción temporal (time-travel)',
      ]}
    />
  );
}
