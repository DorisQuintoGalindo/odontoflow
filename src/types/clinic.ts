export type UserRole = 'paciente' | 'recepcionista' | 'odontologo' | 'admin';

export type WorkspaceRole = 'paciente' | 'recepcionista' | 'odontologo';

export type AppointmentStatus =
  | 'Programada'
  | 'En Espera'
  | 'En Atencion'
  | 'Atendida'
  | 'Cancelada';

export type ToothCondition =
  | 'Sano'
  | 'Caries'
  | 'Resina'
  | 'Endodoncia'
  | 'Extraccion'
  | 'Corona';

export type PaymentMethod = 'Efectivo' | 'Yape / Plin' | 'Tarjeta' | 'Transferencia';
export type PaymentStatus = 'Pendiente' | 'Pagado';

export interface AuthUser {
  id: number;
  dni: string;
  nombre: string;
  rol: WorkspaceRole;
  especialidad: string | null;
  correo: string;
  telefono?: string | null;
}

export interface Usuario {
  id: number;
  dni?: string;
  nombre: string;
  rol: UserRole;
  especialidad: string | null;
  correo: string;
  telefono?: string | null;
  activo: boolean;
}

export interface Paciente {
  id: number;
  dni: string;
  nombres: string;
  telefono: string;
  correo: string;
  fecha_nacimiento: string;
  alergias: string;
  creado_en: string;
}

export interface Servicio {
  id: number;
  nombre: string;
  categoria: string;
  duracion_min: number;
  precio_pen: number;
  activo: boolean;
}

export interface Cita {
  id: number;
  codigo: string;
  paciente_id: number;
  odontologo_id: number;
  servicio_id: number;
  fecha: string;
  hora: string;
  estado: AppointmentStatus;
  hora_llegada?: string | null;
  motivo: string;
  recordatorio_enviado: boolean;
  creado_en: string;
  paciente_nombre?: string;
  paciente_dni?: string;
  paciente_telefono?: string;
  paciente_correo?: string;
  paciente_alergias?: string;
  odontologo_nombre?: string;
  servicio_nombre?: string;
  servicio_precio?: number;
  servicio_duracion?: number;
}

export interface ToothFinding {
  pieza: number;
  condicion: ToothCondition;
  nota?: string;
}

export interface HistoriaClinica {
  id: number;
  cita_id: number | null;
  paciente_id: number;
  odontologo_id: number;
  odontologo_nombre?: string;
  fecha: string;
  diagnostico: string;
  tratamiento_realizado: string;
  receta: string;
  piezas: ToothFinding[];
  observaciones: string;
  creado_en: string;
}

export interface ServicioHistorialItem {
  cita_id: number;
  codigo_cita: string;
  fecha_atencion: string;
  hora: string;
  servicio_nombre: string;
  servicio_categoria: string;
  odontologo_nombre: string;
  estado_cita: AppointmentStatus;
  diagnostico: string | null;
  tratamiento_realizado: string | null;
  observaciones: string | null;
  receta: string | null;
  piezas: ToothFinding[];
  monto_pen: number;
  estado_pago: PaymentStatus | 'Sin orden';
  numero_comprobante: string | null;
}

export interface Pago {
  id: number;
  numero_comprobante: string | null;
  cita_id: number;
  paciente_id: number;
  odontologo_id?: number | null;
  odontologo_nombre?: string;
  paciente_nombre?: string;
  paciente_dni?: string;
  concepto: string;
  monto_base_pen: number;
  monto_adicional_pen: number;
  monto_pen: number;
  nota_cobro?: string | null;
  monto_usd: number | null;
  tipo_cambio_usado: number | null;
  metodo_pago: PaymentMethod | null;
  estado: PaymentStatus;
  fecha_pago: string | null;
  creado_en: string;
}

export interface ExchangeRateInfo {
  base: string;
  target: string;
  rate: number;
  provider: string;
  updatedAt: string;
  fallback: boolean;
  warning?: string;
}

export interface HolidayInfo {
  date: string;
  localName: string;
  name: string;
}