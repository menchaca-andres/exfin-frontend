import { HuPlaceholder } from '../../components/HuPlaceholder';

export function InversionistasPage() {
  return (
    <HuPlaceholder
      hu="HU-09"
      mvp="MVP 3 · 80%"
      owner="I5"
      title="Portal de Inversionistas en Tiempo Real"
      service="ms-inversionistas"
      apiPrefix="/api/inversionistas"
      checklist={[
        'Métricas en vivo por fondo (SSE sin recargar): TIR, morosidad por segmento, flujo proyectado a 12 meses y exposición al riesgo',
        'Aislamiento por fondo del inversionista autenticado (X-Fondo-Id)',
        'Vista materializada actualizada desde eventos de créditos, desembolsos y cobranza',
      ]}
    />
  );
}
