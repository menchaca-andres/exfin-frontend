import { HuPlaceholder } from '../../components/HuPlaceholder';

export function CobranzaPage() {
  return (
    <HuPlaceholder
      hu="HU-08"
      mvp="MVP 2 · 70%"
      owner="I5"
      title="Gestión Integral de Cobranza"
      service="ms-cobranza"
      apiPrefix="/api/cobranza"
      checklist={[
        'Plan de cuotas generado automáticamente tras credito.desembolsado',
        'Recordatorios automáticos (WhatsApp, SMS, email) a -3 días, vencimiento y mora',
        'Registro de acuerdos de pago y reestructuraciones con eventos hacia ms-creditos',
        'Botón de simulación de reloj para adelantar días de mora y generar reporte al buró (> 30 días)',
      ]}
    />
  );
}
