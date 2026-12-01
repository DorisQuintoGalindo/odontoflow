import type { AppointmentStatus, Cita, Pago, WorkspaceRole } from '../types/clinic';

/**
 * Valida que el DNI peruano tenga 8 dígitos numéricos (o carnet de extranjería 9-12 dígitos).
 */
export function validarDocumento(dni: string): { valido: boolean; mensaje?: string } {
  const limpio = dni.trim();
  if (!/^\d{8,12}$/.test(limpio)) {
    return {
      valido: false,
      mensaje: 'El documento debe contener entre 8 y 12 dígitos numéricos.',
    };
  }
  return { valido: true };
}

/**
 * Valida estrictamente DNI peruano de 8 dígitos numéricos para registro público de pacientes.
 */
export function validarDniRegistro(dni: string): { valido: boolean; mensaje?: string } {
  const limpio = dni.trim();
  if (!/^\d{8}$/.test(limpio)) {
    return {
      valido: false,
      mensaje: 'El DNI para registro debe tener exactamente 8 dígitos numéricos.',
    };
  }
  return { valido: true };
}

/**
 * Valida un número de celular peruano (9 dígitos) o teléfono local válido.
 */
export function validarTelefono(telefono: string): { valido: boolean; mensaje?: string } {
  const limpio = telefono.replace(/\s+/g, '');
  if (!/^\d{7,15}$/.test(limpio)) {
    return {
      valido: false,
      mensaje: 'Ingresa un número de teléfono válido (7 a 15 dígitos).',
    };
  }
  return { valido: true };
}

/**
 * Valida todos los datos requeridos en el registro público de un paciente nuevo.
 */
export function validarRegistroPaciente(input: {
  dni: string;
  nombres: string;
  apellidos: string;
  telefono: string;
  correo: string;
  password: string;
}): { valido: boolean; mensaje?: string } {
  const dniCheck = validarDniRegistro(input.dni || '');
  if (!dniCheck.valido) return dniCheck;

  if (!input.nombres || input.nombres.trim().length < 2) {
    return { valido: false, mensaje: 'Ingresa tus nombres (mínimo 2 caracteres).' };
  }
  if (!input.apellidos || input.apellidos.trim().length < 2) {
    return { valido: false, mensaje: 'Ingresa tus apellidos (mínimo 2 caracteres).' };
  }

  const telCheck = validarTelefono(input.telefono || '');
  if (!telCheck.valido) return telCheck;

  const correo = (input.correo || '').trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
    return { valido: false, mensaje: 'Ingresa un correo electrónico válido.' };
  }

  if (!input.password || input.password.length < 6) {
    return { valido: false, mensaje: 'La contraseña debe tener al menos 6 caracteres.' };
  }

  return { valido: true };
}

/**
 * Normaliza el rol almacenado en base de datos hacia los 3 roles operativos del sistema.
 */
export function normalizarRolUsuario(rol: string): WorkspaceRole {
  const limpio = rol.trim().toLowerCase();
  if (limpio === 'odontologo') return 'odontologo';
  if (limpio === 'paciente') return 'paciente';
  return 'recepcionista';
}

/**
 * Verifica qué módulos de la interfaz puede abrir cada rol autenticado.
 */
export function puedeAccederModulo(
  rol: WorkspaceRole,
  modulo: 'portal' | 'recepcion' | 'caja' | 'consultorio' | 'pacientes'
): boolean {
  if (rol === 'paciente') return modulo === 'portal';
  if (rol === 'recepcionista') return modulo === 'recepcion' || modulo === 'caja';
  if (rol === 'odontologo') return modulo === 'consultorio' || modulo === 'pacientes';
  return false;
}

/**
 * Convierte un monto en soles (PEN) a dólares (USD) usando la tasa de cambio vigente.
 */
export function convertirPenAUsd(montoPen: number, tasaCambio: number): number {
  if (!Number.isFinite(montoPen) || montoPen < 0) {
    throw new Error('El monto en soles no puede ser negativo.');
  }
  if (!Number.isFinite(tasaCambio) || tasaCambio <= 0) {
    throw new Error('La tasa de cambio debe ser mayor a cero.');
  }
  return Number((montoPen * tasaCambio).toFixed(2));
}

/**
 * Calcula el total exacto de la orden de cobro sumando tarifa base + adicional del consultorio.
 */
export function calcularTotalOrdenCobro(montoBasePen: number, montoAdicionalPen: number): {
  base: number;
  adicional: number;
  total: number;
} {
  if (!Number.isFinite(montoBasePen) || montoBasePen < 0) {
    throw new Error('La tarifa base no puede ser negativa.');
  }
  if (!Number.isFinite(montoAdicionalPen) || montoAdicionalPen < 0) {
    throw new Error('El monto adicional no puede ser negativo.');
  }
  const base = Number(montoBasePen.toFixed(2));
  const adicional = Number(montoAdicionalPen.toFixed(2));
  return {
    base,
    adicional,
    total: Number((base + adicional).toFixed(2)),
  };
}

/**
 * Verifica si un odontólogo ya tiene una cita activa en la misma fecha y hora.
 */
export function hayCruceDeHorario(
  citas: Pick<Cita, 'id' | 'odontologo_id' | 'fecha' | 'hora' | 'estado'>[],
  odontologoId: number,
  fecha: string,
  hora: string,
  ignorarCitaId?: number
): boolean {
  return citas.some(
    (c) =>
      c.id !== ignorarCitaId &&
      c.odontologo_id === odontologoId &&
      c.fecha === fecha &&
      c.hora === hora &&
      c.estado !== 'Cancelada'
  );
}

/**
 * Verifica si una transición de estado de cita es válida según la regla de negocio del flujo cerrado.
 */
export function puedeCambiarEstado(
  actual: AppointmentStatus,
  nuevo: AppointmentStatus
): boolean {
  if (actual === nuevo) return true;
  const permitidos: Record<AppointmentStatus, AppointmentStatus[]> = {
    Programada: ['En Espera', 'En Atencion', 'Cancelada'],
    'En Espera': ['En Atencion', 'Programada', 'Cancelada'],
    'En Atencion': ['Atendida', 'En Espera', 'Cancelada'],
    Atendida: [],
    Cancelada: ['Programada'],
  };
  return permitidos[actual].includes(nuevo);
}

/**
 * Ordena las citas en cola del consultorio priorizando primero "En Atencion" y "En Espera" por hora de llegada.
 */
export function ordenarColaConsultorio<
  T extends Pick<Cita, 'estado' | 'hora_llegada' | 'fecha' | 'hora'>,
>(citas: T[]): T[] {
  const prioridad: Record<AppointmentStatus, number> = {
    'En Atencion': 0,
    'En Espera': 1,
    Programada: 2,
    Atendida: 3,
    Cancelada: 4,
  };
  return [...citas]
    .filter((c) => c.estado !== 'Atendida' && c.estado !== 'Cancelada')
    .sort((a, b) => {
      const diff = prioridad[a.estado] - prioridad[b.estado];
      if (diff !== 0) return diff;
      if (a.hora_llegada && b.hora_llegada) {
        return a.hora_llegada.localeCompare(b.hora_llegada);
      }
      return `${a.fecha} ${a.hora}`.localeCompare(`${b.fecha} ${b.hora}`);
    });
}

/**
 * Calcula los totales financieros de caja (ingresos cobrados y saldo pendiente).
 */
export function calcularResumenCaja(pagos: Pick<Pago, 'monto_pen' | 'estado'>[]): {
  totalCobradoPen: number;
  totalPendientePen: number;
  cantidadPagados: number;
  cantidadPendientes: number;
} {
  let totalCobradoPen = 0;
  let totalPendientePen = 0;
  let cantidadPagados = 0;
  let cantidadPendientes = 0;

  for (const p of pagos) {
    if (p.estado === 'Pagado') {
      totalCobradoPen += Number(p.monto_pen);
      cantidadPagados += 1;
    } else {
      totalPendientePen += Number(p.monto_pen);
      cantidadPendientes += 1;
    }
  }

  return {
    totalCobradoPen: Number(totalCobradoPen.toFixed(2)),
    totalPendientePen: Number(totalPendientePen.toFixed(2)),
    cantidadPagados,
    cantidadPendientes,
  };
}

/**
 * Genera el código de cita secuencial con formato legible (ej: CITA-2026-0005).
 */
export function generarCodigoCita(siguienteNumero: number, fecha: string): string {
  const anio = fecha.slice(0, 4) || '2026';
  const padded = String(siguienteNumero).padStart(4, '0');
  return `CITA-${anio}-${padded}`;
}

/**
 * Genera número de boleta electrónica interna (ej: B001-00012).
 */
export function generarNumeroComprobante(siguienteNumero: number): string {
  return `B001-${String(siguienteNumero).padStart(5, '0')}`;
}
