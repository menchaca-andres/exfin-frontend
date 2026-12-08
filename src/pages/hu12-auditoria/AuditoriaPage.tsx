import { HuPlaceholder } from '../../components/HuPlaceholder';

export function AuditoriaPage() {
  return (
    <HuPlaceholder
      hu="HU-12"
      mvp="MVP 4 · 100%"
      owner="I2"
      title="Trazabilidad Auditada y Firmada (Superintendencia de Bancos)"
      service="ms-auditoria"
      apiPrefix="/api/auditoria"
      checklist={[
        'Registro inmutable (append-only, 10 años) con variables, pesos del modelo, SHAP y decisión final',
        'Cadena de hashes SHA-256 + firma digital Ed25519 y exposición de clave pública',
        'Verificador de integridad de cadena que detecta el primer registro alterado',
        'Filtro mensual y exportación del reporte regulatorio firmado para el rol REGULADOR',
      ]}
    />
  );
}
