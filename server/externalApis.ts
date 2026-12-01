import type { ExchangeRateInfo, HolidayInfo } from '../src/types/clinic';

let cachedRate: ExchangeRateInfo | null = null;
let cachedHolidays: HolidayInfo[] | null = null;

/**
 * API Externa 1: Consulta tipo de cambio PEN -> USD usando ExchangeRate-API.
 * Si EXCHANGERATE_API_KEY está configurada usa v6; si no, usa el endpoint abierto open.er-api.com.
 * Si falla la red, devuelve un valor de respaldo controlado sin romper la aplicación.
 */
export async function obtenerTipoCambioPenUsd(): Promise<ExchangeRateInfo> {
  const apiKey = process.env.EXCHANGERATE_API_KEY?.trim();
  const endpoint = apiKey
    ? `https://v6.exchangerate-api.com/v6/${apiKey}/latest/PEN`
    : 'https://open.er-api.com/v6/latest/PEN';

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);
    const response = await fetch(endpoint, { signal: controller.signal });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`Error HTTP ${response.status} al consultar tipo de cambio`);
    }

    const data = (await response.json()) as {
      result?: string;
      conversion_rates?: Record<string, number>;
      rates?: Record<string, number>;
      time_last_update_utc?: string;
    };

    const rate = data.conversion_rates?.USD ?? data.rates?.USD;
    if (!rate || typeof rate !== 'number') {
      throw new Error('La respuesta de la API no incluyó la tasa USD');
    }

    cachedRate = {
      base: 'PEN',
      target: 'USD',
      rate: Number(rate.toFixed(4)),
      provider: apiKey ? 'ExchangeRate-API (Con API Key)' : 'ExchangeRate-API Open',
      updatedAt: data.time_last_update_utc || new Date().toISOString(),
      fallback: false,
    };
    return cachedRate;
  } catch (error) {
    if (cachedRate) {
      return {
        ...cachedRate,
        fallback: true,
        warning: `Se usó caché local (${(error as Error).message})`,
      };
    }
    return {
      base: 'PEN',
      target: 'USD',
      rate: 0.268,
      provider: 'Respaldo local referencial',
      updatedAt: new Date().toISOString(),
      fallback: true,
      warning: 'No se pudo conectar con la API de tipo de cambio; usando tasa referencial.',
    };
  }
}

/**
 * API Externa 2: Consulta feriados nacionales de Perú (Nager.Date Public Holidays API)
 * para alertar si una cita se intenta programar en un día feriado.
 */
export async function obtenerFeriadosPeru(anio = 2026): Promise<{
  holidays: HolidayInfo[];
  fallback: boolean;
}> {
  if (cachedHolidays) {
    return { holidays: cachedHolidays, fallback: false };
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 4500);
    const response = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${anio}/PE`, {
      signal: controller.signal,
    });
    clearTimeout(timeoutId);

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const list = (await response.json()) as Array<{
      date: string;
      localName: string;
      name: string;
    }>;

    cachedHolidays = list.map((item) => ({
      date: item.date,
      localName: item.localName,
      name: item.name,
    }));
    return { holidays: cachedHolidays, fallback: false };
  } catch {
    const respaldoPeru: HolidayInfo[] = [
      { date: `${anio}-01-01`, localName: 'Año Nuevo', name: "New Year's Day" },
      { date: `${anio}-05-01`, localName: 'Día del Trabajo', name: 'Labour Day' },
      { date: `${anio}-07-28`, localName: 'Fiestas Patrias', name: 'Independence Day' },
      { date: `${anio}-07-29`, localName: 'Fiestas Patrias', name: 'Independence Day' },
      { date: `${anio}-12-08`, localName: 'Inmaculada Concepción', name: 'Immaculate Conception' },
      { date: `${anio}-12-25`, localName: 'Navidad', name: 'Christmas Day' },
    ];
    return { holidays: respaldoPeru, fallback: true };
  }
}

/**
 * API Externa 3 (Opcional con API Key): Envío de correo de recordatorio vía Resend API.
 */
export async function enviarRecordatorioCorreo(params: {
  correoDestino: string;
  nombrePaciente: string;
  codigoCita: string;
  fecha: string;
  hora: string;
  servicio: string;
}): Promise<{ enviadoReal: boolean; detalle: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!params.correoDestino) {
    throw new Error('El paciente no tiene un correo electrónico registrado.');
  }

  if (!apiKey) {
    return {
      enviadoReal: false,
      detalle: `Recordatorio registrado para ${params.correoDestino} (modo local sin RESEND_API_KEY).`,
    };
  }

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: 'OdontoFlow Citas <onboarding@resend.dev>',
      to: [params.correoDestino],
      subject: `Confirmación de cita dental ${params.codigoCita}`,
      html: `<p>Hola <strong>${params.nombrePaciente}</strong>,</p>
             <p>Te recordamos tu cita para <strong>${params.servicio}</strong> el día <strong>${params.fecha}</strong> a las <strong>${params.hora}</strong>.</p>
             <p>Código de reserva: ${params.codigoCita}.</p>`,
    }),
  });

  if (!response.ok) {
    const errText = await response.text();
    throw new Error(`Error de Resend API (${response.status}): ${errText}`);
  }

  return {
    enviadoReal: true,
    detalle: `Correo enviado correctamente a ${params.correoDestino}.`,
  };
}
