import { HuPlaceholder } from '../../components/HuPlaceholder';

export function SolicitudPage() {
  return (
    <HuPlaceholder
      hu="HU-03"
      mvp="MVP 1 · 60%"
      owner="I2"
      title="Solicitud de Crédito con Documento de Identidad"
      service="ms-solicitudes"
      apiPrefix="/api/solicitudes"
      checklist={[
        'Carga de foto del documento de identidad, monto en USD, plazo y canal de desembolso',
        'Enriquecimiento automático vía OCR simulado (procesamiento in-country)',
        'Seguimiento en vivo por pasos: documento, verificación de fraude, scoring y decisión',
        'Registro y visualización del tiempo total de aprobación (< 3 min)',
      ]}
    />
  );
}
