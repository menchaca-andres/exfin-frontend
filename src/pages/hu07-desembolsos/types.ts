export type CanalDesembolso = 'BILLETERA' | 'BANCO' | 'CORRESPONSAL';
export type EstadoDesembolso =
  | 'PENDIENTE'
  | 'PROCESANDO'
  | 'DESEMBOLSADO'
  | 'FALLIDO'
  | 'REQUIERE_CAMBIO_CANAL';

export interface DesembolsoIntento {
  id: string;
  desembolsoId: string;
  numeroIntento: number;
  canal: CanalDesembolso;
  cuentaDestinoEnmascarada: string;
  exitoso: boolean;
  backoffMs: number;
  codigoRespuesta: string | null;
  mensajeError: string | null;
  proveedorReferencia: string | null;
  ejecutadoEn: string;
}

export interface Desembolso {
  id: string;
  creditoId: string;
  solicitudId: string;
  solicitanteId: string;
  fondoId: string;
  referenciaUnica: string;
  montoUsd: number;
  plazoMeses: number;
  tasaAnualFinal: number;
  canal: CanalDesembolso;
  cuentaDestino: string;
  estado: EstadoDesembolso;
  intentos: number;
  maxIntentos: number;
  ultimoError: string | null;
  codigoRetiro: string | null;
  codigoVenceEn: string | null;
  proveedorReferencia: string | null;
  canalesAlternativos: CanalDesembolso[];
  desembolsadoEn: string | null;
  historialIntentos?: DesembolsoIntento[];
  createdAt: string;
  updatedAt: string;
}
