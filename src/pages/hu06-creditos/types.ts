export type CanalDesembolso = 'BILLETERA' | 'BANCO' | 'CORRESPONSAL';
export type EstadoCredito =
  | 'PENDIENTE'
  | 'EN_REVISION_MANUAL'
  | 'APROBADO'
  | 'RECHAZADO'
  | 'REESTRUCTURADO';

export interface ShapContribution {
  variable: string;
  valor: number;
  promedio: number;
  peso: number;
  contribucion: number;
}

export interface AlertaFraudeResumen {
  alertaId?: string;
  riesgo: 'BAJO' | 'MEDIO' | 'ALTO';
  motivos: string[];
  similitudBiometrica?: number;
}

export interface AcuerdoResumen {
  acuerdoId: string;
  tipo: 'ACUERDO_PAGO' | 'REESTRUCTURACION';
  gestorId: string;
  detalle: string;
  registradoEn: string;
}

export interface CreditoProyeccion {
  creditoId: string;
  solicitudId: string;
  solicitanteId: string;
  nombreSolicitante: string | null;
  documentoSolicitante: string | null;
  fondoId: string;
  montoUsd: number;
  plazoMeses: number;
  tasaAnualBase: number;
  bonificacionTasa: number;
  tasaAnualFinal: number;
  canalDesembolso: CanalDesembolso;
  cuentaDestino: string;
  estado: EstadoCredito;
  aprobacionAutomatica: boolean;
  requiereRevisionManual: boolean;
  motivosEscalamiento: string[];
  puntajeScore: number;
  probabilidadIncumplimiento: number | null;
  resultadoScoring: 'APROBADO' | 'REVISION_MANUAL' | 'RECHAZADO';
  buroEstado: 'OK' | 'CACHE_FRESH' | 'CACHE_STALE' | 'FALLBACK_SIN_BURO';
  modeloVersion: string | null;
  shapValues: ShapContribution[];
  fuentesResumen: Record<string, unknown>;
  alertaFraude: AlertaFraudeResumen | null;
  acuerdosCobranza: AcuerdoResumen[];
  motivoRechazo: string | null;
  revisadoPor: string | null;
  comentarioAnalista: string | null;
  tiempoTotalMs: number | null;
  ultimaVersion: number;
  solicitudIniciadaEn: string;
  decididoEn: string | null;
  createdAt: string;
}

export interface CreditoEventItem {
  id: string;
  creditoId: string;
  version: number;
  eventType: string;
  payload: Record<string, unknown>;
  actorId: string | null;
  actorRol: string | null;
  correlationId: string | null;
  occurredAt: string;
}

export interface CreditosStats {
  totalCreditos: number;
  aprobadosAutomaticos: number;
  aprobadosManuales: number;
  enRevisionManual: number;
  rechazados: number;
  reestructurados: number;
  promedioTiempoAutoMs: number;
  slaAutoCumplido: boolean;
  montoAprobadoTotalUsd: number;
}

export interface ReconstruccionResponse {
  creditoId: string;
  fechaCorte: string;
  versionEnFecha: number;
  eventosTotales: number;
  eventosReproducidos: number;
  existeEnFecha: boolean;
  estadoReconstruido: CreditoProyeccion | null;
  eventosAplicados: Array<{
    version: number;
    eventType: string;
    occurredAt: string;
    actorId: string | null;
    actorRol: string | null;
  }>;
}
