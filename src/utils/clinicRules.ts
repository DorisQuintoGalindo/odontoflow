import { CLINIC_CONFIG } from '../config/clinicConfig';
import type {
  AppointmentStatus,
  Cita,
  NivelSaludInfo,
  Pago,
  WorkspaceRole,
} from '../types/clinic';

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
 * Calcula el total exacto de la orden de cobro sumando tarifa base más adicional del consultorio.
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

/**
 * Genera código único legible de cupón canjeado (ej: ODF-00012).
 */
export function generarCodigoCupon(siguienteNumero: number): string {
  return `ODF-${String(siguienteNumero).padStart(5, '0')}`;
}

/**
 * Calcula el nivel de gamificación ("Racha de Salud") según los puntos acumulados.
 * Bronce: 0 - 399 | Plata: 400 - 799 | Oro: 800+
 */
export function calcularNivelSalud(puntos: number): NivelSaludInfo {
  const safePts = Math.max(0, Math.floor(Number(puntos) || 0));
  if (safePts >= 800) {
    return {
      nivel: 'Oro',
      titulo: 'Embajador Saludable',
      minPuntos: 800,
      siguienteNivel: null,
      puntosFaltantesSiguiente: 0,
      progresoPct: 100,
    };
  }
  if (safePts >= 400) {
    return {
      nivel: 'Plata',
      titulo: 'Sonrisa Constante',
      minPuntos: 400,
      siguienteNivel: 'Oro',
      puntosFaltantesSiguiente: 800 - safePts,
      progresoPct: Math.min(100, Math.round(((safePts - 400) / 400) * 100)),
    };
  }
  return {
    nivel: 'Bronce',
    titulo: 'Paciente Inicial',
    minPuntos: 0,
    siguienteNivel: 'Plata',
    puntosFaltantesSiguiente: 400 - safePts,
    progresoPct: Math.min(100, Math.round((safePts / 400) * 100)),
  };
}

/**
 * Determina si un servicio pertenece al bloque de Prevención (+100 pts).
 */
export function esServicioPreventivo(categoria: string, nombreServicio: string): boolean {
  const cat = (categoria || '').toLowerCase();
  const nom = (nombreServicio || '').toLowerCase();
  return (
    cat.includes('prevenci') ||
    nom.includes('profilaxis') ||
    nom.includes('flúor') ||
    nom.includes('fluor') ||
    nom.includes('sellante')
  );
}

/**
 * Determina si el servicio corresponde a una limpieza / profilaxis que actualiza el control semestral.
 */
export function esLimpiezaProfilaxis(nombreServicio: string): boolean {
  const nom = (nombreServicio || '').toLowerCase();
  return nom.includes('profilaxis') || nom.includes('limpieza');
}

/**
 * Verifica si la limpieza se realiza dentro de los 6 a 7 meses posteriores a la última limpieza (180 a 215 días).
 */
export function esBonoPuntualidadSemestral(
  ultimaLimpiezaIso: string | null | undefined,
  fechaPagoIso: string
): boolean {
  if (!ultimaLimpiezaIso) return false;
  const prevMs = Date.parse(`${ultimaLimpiezaIso.slice(0, 10)}T00:00:00Z`);
  const currMs = Date.parse(`${fechaPagoIso.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(prevMs) || !Number.isFinite(currMs)) return false;
  const diffDays = Math.round((currMs - prevMs) / 86400000);
  return diffDays >= 180 && diffDays <= 215;
}

/**
 * Calcula los puntos ganados al confirmar un pago en Caja.
 */
export function calcularPuntosVisita(input: {
  categoria: string;
  servicioNombre: string;
  ultimaLimpiezaFecha?: string | null;
  fechaPagoIso: string;
}): {
  puntosBase: number;
  puntosBonoPuntualidad: number;
  totalPuntos: number;
  esPrevencion: boolean;
  actualizaUltimaLimpieza: boolean;
  incrementaRacha: boolean;
} {
  const esPrevencion = esServicioPreventivo(input.categoria, input.servicioNombre);
  const esLimpieza = esLimpiezaProfilaxis(input.servicioNombre);
  const puntosBase = esPrevencion ? 100 : 40;
  const incrementaRacha =
    esLimpieza && esBonoPuntualidadSemestral(input.ultimaLimpiezaFecha, input.fechaPagoIso);
  const puntosBonoPuntualidad = incrementaRacha ? 50 : 0;

  return {
    puntosBase,
    puntosBonoPuntualidad,
    totalPuntos: puntosBase + puntosBonoPuntualidad,
    esPrevencion,
    actualizaUltimaLimpieza: esLimpieza,
    incrementaRacha,
  };
}

/**
 * Calcula la fecha recomendada de la próxima limpieza (6 meses después de la última profilaxis)
 * y cuántos días faltan para mantener activa la racha semestral.
 */
export function calcularProximaLimpieza(
  ultimaLimpiezaIso: string | null | undefined,
  hoyIso: string
): {
  proximaFecha: string | null;
  diasRestantes: number | null;
  enVentanaRacha: boolean;
} {
  if (!ultimaLimpiezaIso) {
    return {
      proximaFecha: null,
      diasRestantes: null,
      enVentanaRacha: false,
    };
  }
  const baseStr = ultimaLimpiezaIso.slice(0, 10);
  const baseDate = new Date(`${baseStr}T00:00:00Z`);
  if (Number.isNaN(baseDate.getTime())) {
    return { proximaFecha: null, diasRestantes: null, enVentanaRacha: false };
  }

  const nextDate = new Date(baseDate.getTime());
  nextDate.setUTCMonth(nextDate.getUTCMonth() + 6);
  const proximaFecha = nextDate.toISOString().slice(0, 10);

  const hoyMs = Date.parse(`${hoyIso.slice(0, 10)}T00:00:00Z`);
  const diasRestantes = Math.round((nextDate.getTime() - hoyMs) / 86400000);
  const enVentanaRacha = esBonoPuntualidadSemestral(baseStr, hoyIso);

  return {
    proximaFecha,
    diasRestantes,
    enVentanaRacha,
  };
}

/**
 * Formatea fecha y hora para parámetros de Google Calendar (`YYYYMMDDTHHMMSS`).
 */
function formatCalendarStamp(fechaIso: string, horaHhMm: string, addMinutes = 0): string {
  const [year, month, day] = fechaIso.slice(0, 10).split('-').map(Number);
  const [hour, minute] = horaHhMm.split(':').map(Number);
  const dt = new Date(Date.UTC(year, (month || 1) - 1, day || 1, hour || 9, minute || 0, 0));
  if (addMinutes > 0) {
    dt.setUTCMinutes(dt.getUTCMinutes() + addMinutes);
  }
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  const hh = String(dt.getUTCHours()).padStart(2, '0');
  const min = String(dt.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}${mm}${dd}T${hh}${min}00`;
}

/**
 * Construye el enlace oficial de Google Calendar precargado con título, fecha/hora exacta y detalles de la clínica.
 */
export function buildGoogleCalendarUrl(cita: Cita): string {
  const duracion = cita.servicio_duracion && cita.servicio_duracion > 0 ? cita.servicio_duracion : 30;
  const start = formatCalendarStamp(cita.fecha, cita.hora, 0);
  const end = formatCalendarStamp(cita.fecha, cita.hora, duracion);
  const titulo = `Cita Dental: ${cita.servicio_nombre || 'Atención Odontológica'} - ${CLINIC_CONFIG.nombre}`;
  const detalles = [
    `Código de cita: ${cita.codigo}`,
    `Odontólogo asignado: ${cita.odontologo_nombre || 'Especialista de turno'}`,
    `Recomendaciones previas: ${CLINIC_CONFIG.recomendacionesPrevias}`,
    `Teléfono de la clínica: ${CLINIC_CONFIG.telefono}`,
  ].join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: titulo,
    dates: `${start}/${end}`,
    ctz: CLINIC_CONFIG.zonaHoraria,
    location: CLINIC_CONFIG.direccion,
    details: detalles,
  });

  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/**
 * Normaliza un número telefónico peruano para enlaces wa.me (ej: 964200100 -> 51964200100).
 */
export function normalizarTelefonoWhatsApp(telefono?: string | null): string {
  const digits = (telefono || '').replace(/\D/g, '');
  if (!digits) return CLINIC_CONFIG.telefonoRaw;
  if (digits.length === 9 && digits.startsWith('9')) {
    return `51${digits}`;
  }
  return digits;
}

/**
 * Construye el enlace oficial wa.me con el comprobante formateado y el resumen de Racha de Salud.
 */
export function buildWhatsAppReceiptUrl(
  pago: Pago,
  fallbackTelefono?: string | null,
  fallbackPuntos?: number,
  fallbackNivel?: string
): string {
  const phone = normalizarTelefonoWhatsApp(pago.paciente_telefono || fallbackTelefono);
  const fechaStr = pago.fecha_pago
    ? new Date(pago.fecha_pago).toLocaleDateString('es-PE', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      })
    : new Date().toLocaleDateString('es-PE');

  const puntosSaldo =
    pago.paciente_puntos_actuales !== undefined
      ? pago.paciente_puntos_actuales
      : fallbackPuntos ?? 0;
  const nivel = pago.paciente_nivel || fallbackNivel || calcularNivelSalud(puntosSaldo).nivel;
  const puntosVisita = pago.puntos_ganados_visita ?? 40;

  const lines = [
    `*${CLINIC_CONFIG.nombre}*`,
    `${CLINIC_CONFIG.direccion} · RUC ${CLINIC_CONFIG.ruc}`,
    `------------------------------`,
    `*BOLETA ELECTRÓNICA:* ${pago.numero_comprobante || 'PENDIENTE'}`,
    `*Fecha:* ${fechaStr}`,
    `*Paciente:* ${pago.paciente_nombre || 'Paciente'}`,
    `*Servicio:* ${pago.concepto}`,
    `*Total Pagado:* S/ ${Number(pago.monto_pen).toFixed(2)} (${pago.metodo_pago || 'Efectivo'})`,
    `------------------------------`,
    `*Racha de Salud OdontoFlow*`,
    `Puntos ganados en esta visita: +${puntosVisita} pts`,
    `Saldo actual de puntos: ${puntosSaldo} pts`,
    `Nivel actual: ${nivel}`,
    ``,
    `¡Gracias por cuidar tu sonrisa con nosotros!`,
  ];

  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.join('\n'))}`;
}
