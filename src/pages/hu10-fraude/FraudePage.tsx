import { HuPlaceholder } from '../../components/HuPlaceholder';

export function FraudePage() {
  return (
    <HuPlaceholder
      hu="HU-10"
      mvp="MVP 3 · 80%"
      owner="I2"
      title="Detección de Fraude Biométrico (Data Residency Local)"
      service="ms-fraude"
      apiPrefix="/api/fraude"
      checklist={[
        'Comparación de vector biométrico contra base local de identidades robadas (sin salida del país)',
        'Reglas de velocidad por documento y dispositivo (< 2 segundos de respuesta)',
        'Bandeja de alertas (BAJO / MEDIO / ALTO) para que el analista confirme o descarte',
      ]}
    />
  );
}
