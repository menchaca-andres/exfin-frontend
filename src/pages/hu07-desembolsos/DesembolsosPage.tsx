import { HuPlaceholder } from '../../components/HuPlaceholder';

export function DesembolsosPage() {
  return (
    <HuPlaceholder
      hu="HU-07"
      mvp="MVP 2 · 70%"
      owner="I4"
      title="Desembolso Multi-Canal"
      service="ms-desembolsos"
      apiPrefix="/api/desembolsos"
      checklist={[
        'Estado de desembolsos por billetera digital, cuenta bancaria o corresponsal en efectivo',
        'Idempotencia por referencia única y visualización de reintentos (3 intentos con backoff)',
        'Cambio de canal ante fallo (cuentas terminadas en 999)',
        'Generación de código de retiro en corresponsal con fecha de vencimiento',
      ]}
    />
  );
}
