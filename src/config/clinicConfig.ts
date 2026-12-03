export interface PremioCatalogoItem {
  id: string;
  nombre: string;
  descripcion: string;
  costo_puntos: number;
}

export interface SintomaCotizadorItem {
  id: string;
  sintoma: string;
  subtitulo: string;
  servicioNombreObjetivo: string;
  rangoEstimadoPen: string;
  explicacion: string;
  especialidad: string;
}

export const CLINIC_CONFIG = {
  nombre: 'Clínica Dental OdontoFlow',
  nombreCorto: 'OdontoFlow',
  ruc: '20601234561',
  direccion: 'Av. Giráldez 420, Huancayo',
  telefono: '+51 964 100 202',
  telefonoRaw: '51964100202',
  correo: 'citas@odontoflow.pe',
  horarioAtencion: 'Lunes a Sábado de 09:00 a 19:00',
  zonaHoraria: 'America/Lima',
  recomendacionesPrevias:
    'Presentarse 10 minutos antes de su cita con DNI físico. Si se realizará limpieza o cirugía, acudir cepillado y evitar alimentos pesados 30 minutos antes.',
} as const;

export const PREMIOS_CATALOGO: PremioCatalogoItem[] = [
  {
    id: 'kit-dental-premium',
    nombre: 'Kit Dental Premium',
    descripcion: 'Cepillo ultrasuave + pasta dental clínica + hilo dental encerado.',
    costo_puntos: 200,
  },
  {
    id: 'fluor-o-dscto-consulta',
    nombre: 'Flúor Barniz Gratis o 50% Dscto. Consulta',
    descripcion: 'Aplicación de Flúor Barniz gratis o 50% de descuento en Consulta de Diagnóstico.',
    costo_puntos: 350,
  },
  {
    id: 'dscto-blanqueamiento-25',
    nombre: '25% de Descuento en Blanqueamiento LED',
    descripcion: 'Cupón válido para una sesión de Blanqueamiento Dental LED en consultorio.',
    costo_puntos: 500,
  },
  {
    id: 'profilaxis-gratis',
    nombre: '1 Profilaxis y Limpieza Ultrasónica Gratis',
    descripcion: 'Canjea una sesión preventiva completa 100% gratuita.',
    costo_puntos: 800,
  },
];

export const SINTOMAS_COTIZADOR: SintomaCotizadorItem[] = [
  {
    id: 'sensibilidad-frio-dulce',
    sintoma: 'Me duele al tomar cosas frías o dulces',
    subtitulo: 'Sensibilidad localizada o posible caries inicial',
    servicioNombreObjetivo: 'Curación con Resina Estética',
    rangoEstimadoPen: 'S/ 120.00 – S/ 160.00',
    explicacion:
      'Suele indicar desmineralización o caries en el esmalte. Una curación con resina estética sella la pieza y elimina la sensibilidad.',
    especialidad: 'Operatoria',
  },
  {
    id: 'sangrado-encias',
    sintoma: 'Me sangran las encías al cepillarme',
    subtitulo: 'Inflamación gingival o acumulación de sarro',
    servicioNombreObjetivo: 'Destartraje y Raspaje Periodontal',
    rangoEstimadoPen: 'S/ 150.00 – S/ 220.00',
    explicacion:
      'El sangrado al cepillado es signo frecuente de gingivitis o cálculo subgingival. Requiere destartraje y raspaje periodontal.',
    especialidad: 'Periodoncia',
  },
  {
    id: 'dientes-blancos',
    sintoma: 'Quiero mis dientes más blancos',
    subtitulo: 'Manchas superficiales o mejora estética de sonrisa',
    servicioNombreObjetivo: 'Blanqueamiento Dental LED',
    rangoEstimadoPen: 'S/ 350.00 – S/ 420.00',
    explicacion:
      'El blanqueamiento clínico con luz LED aclara varios tonos el esmalte en una sola sesión controlada y segura.',
    especialidad: 'Estética',
  },
  {
    id: 'dolor-fuerte-constante',
    sintoma: 'Tengo un dolor fuerte y constante',
    subtitulo: 'Dolor espontáneo, nocturno o al morder',
    servicioNombreObjetivo: 'Endodoncia Unirradicular',
    rangoEstimadoPen: 'S/ 290.00 – S/ 380.00',
    explicacion:
      'Cuando el dolor es pulsátil y continuo puede haber compromiso del nervio dental. Se evalúa tratamiento de conducto (endodoncia).',
    especialidad: 'Endodoncia',
  },
  {
    id: 'alinear-dientes',
    sintoma: 'Quiero alinear mis dientes',
    subtitulo: 'Apiñamiento, espacios o mordida desalineada',
    servicioNombreObjetivo: 'Ortodoncia: Evaluación y Plan de Brackets',
    rangoEstimadoPen: 'S/ 130.00 – S/ 180.00',
    explicacion:
      'Incluye diagnóstico de mordida y planificación integral de ortodoncia con brackets convencionales o estéticos.',
    especialidad: 'Ortodoncia',
  },
  {
    id: 'dolor-mandibula-despertar',
    sintoma: 'Me duele la mandíbula al despertar',
    subtitulo: 'Apretamiento nocturno o desgaste dental (bruxismo)',
    servicioNombreObjetivo: 'Férula de Relajamiento (Bruxismo)',
    rangoEstimadoPen: 'S/ 240.00 – S/ 300.00',
    explicacion:
      'La tensión mandibular matutina suele deberse al bruxismo. Una férula miorrelajante protege tus dientes y articula la mordida.',
    especialidad: 'Rehabilitación',
  },
  {
    id: 'muela-juicio',
    sintoma: 'Me molesta la muela del juicio',
    subtitulo: 'Presión o inflamación en la zona posterior',
    servicioNombreObjetivo: 'Extracción de Tercera Molar (Muela del Juicio)',
    rangoEstimadoPen: 'S/ 250.00 – S/ 350.00',
    explicacion:
      'Las terceras molares retenidas o erupcionadas con poco espacio generan inflamación y requieren evaluación quirúrgica.',
    especialidad: 'Cirugía',
  },
  {
    id: 'limpieza-preventiva',
    sintoma: 'Quiero un control o limpieza preventiva',
    subtitulo: 'Mantenimiento cada 6 meses para cuidar mi salud bucal',
    servicioNombreObjetivo: 'Profilaxis y Limpieza Ultrasónica',
    rangoEstimadoPen: 'S/ 90.00 – S/ 130.00',
    explicacion:
      'Elimina placa bacteriana y sarro superficial, previene caries y suma +100 pts (y +50 pts extra si cumples tu racha semestral).',
    especialidad: 'Prevención',
  },
];
