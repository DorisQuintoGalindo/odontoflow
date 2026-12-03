import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import { PREMIOS_CATALOGO } from '../src/config/clinicConfig';
import type {
  AppointmentStatus,
  AuthUser,
  CanjePremio,
  Cita,
  GamificacionPaciente,
  HistoriaClinica,
  MovimientoPuntos,
  Paciente,
  Pago,
  PaymentMethod,
  Servicio,
  ServicioHistorialItem,
  ToothFinding,
  Usuario,
} from '../src/types/clinic';
import {
  calcularNivelSalud,
  calcularProximaLimpieza,
  calcularPuntosVisita,
  calcularTotalOrdenCobro,
  generarCodigoCita,
  generarCodigoCupon,
  generarNumeroComprobante,
  hayCruceDeHorario,
  normalizarRolUsuario,
  puedeCambiarEstado,
} from '../src/utils/clinicRules';

interface StoredUsuario extends Usuario {
  dni: string;
  password_hash: string;
  telefono: string | null;
}

interface LocalDatabaseState {
  usuarios: StoredUsuario[];
  pacientes: Paciente[];
  servicios: Servicio[];
  citas: Cita[];
  historias: HistoriaClinica[];
  pagos: Pago[];
  movimientos_puntos: MovimientoPuntos[];
  canjes_premios: CanjePremio[];
}

const DATA_FILE = path.resolve(process.cwd(), 'database', 'local-data.json');

// Hashes bcrypt de credenciales de prueba (Doctor2026!, Recepcion2026!, Paciente2026!)
const HASH_DOCTOR_DEMO = '$2b$10$sGbHh6CaSybDywNGfITi/OrKUkmyXYdub9MvmXHBH176nmQXLoNTa';
const HASH_RECEPCION_DEMO = '$2b$10$qR/llEKj0TfGCGNMtbbBu.vhp08l2xNh0sKi9w3gM8FCOSjJmV3gq';
const HASH_PACIENTE_DEMO = '$2b$10$JVdxy0.BY4B5P3PzcdtXwePk23b/YMASgsaZlzycunUYeTuhazxCu';

const CATALOGO_SERVICIOS_BASE: Array<Omit<Servicio, 'id' | 'activo'>> = [
  { nombre: 'Consulta y Diagnóstico Integral', categoria: 'Diagnóstico', duracion_min: 30, precio_pen: 50 },
  { nombre: 'Profilaxis y Limpieza Ultrasónica', categoria: 'Prevención', duracion_min: 45, precio_pen: 110 },
  { nombre: 'Curación con Resina Estética', categoria: 'Operatoria', duracion_min: 45, precio_pen: 140 },
  { nombre: 'Endodoncia Unirradicular', categoria: 'Endodoncia', duracion_min: 60, precio_pen: 320 },
  { nombre: 'Extracción Dental Simple', categoria: 'Cirugía', duracion_min: 40, precio_pen: 120 },
  { nombre: 'Blanqueamiento Dental LED', categoria: 'Estética', duracion_min: 60, precio_pen: 380 },
  { nombre: 'Destartraje y Raspaje Periodontal', categoria: 'Periodoncia', duracion_min: 60, precio_pen: 180 },
  { nombre: 'Ortodoncia: Evaluación y Plan de Brackets', categoria: 'Ortodoncia', duracion_min: 45, precio_pen: 150 },
  { nombre: 'Control Mensual de Ortodoncia', categoria: 'Ortodoncia', duracion_min: 30, precio_pen: 120 },
  { nombre: 'Corona de Porcelana / Zirconio', categoria: 'Rehabilitación', duracion_min: 60, precio_pen: 850 },
  { nombre: 'Prótesis Parcial Removible', categoria: 'Rehabilitación', duracion_min: 60, precio_pen: 650 },
  { nombre: 'Extracción de Tercera Molar (Muela del Juicio)', categoria: 'Cirugía', duracion_min: 60, precio_pen: 280 },
  { nombre: 'Sellantes Dentales Preventivos', categoria: 'Prevención', duracion_min: 30, precio_pen: 75 },
  { nombre: 'Aplicación de Flúor Barniz', categoria: 'Prevención', duracion_min: 25, precio_pen: 65 },
  { nombre: 'Carilla Estética de Resina', categoria: 'Estética', duracion_min: 60, precio_pen: 290 },
  { nombre: 'Férula de Relajamiento (Bruxismo)', categoria: 'Rehabilitación', duracion_min: 45, precio_pen: 260 },
];

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function getDaysAgoIso(days: number): string {
  const dt = new Date();
  dt.setDate(dt.getDate() - days);
  return dt.toISOString().slice(0, 10);
}

function buildInitialSeed(): LocalDatabaseState {
  const hoy = getTodayIso();
  const hace185Dias = getDaysAgoIso(185);
  const mananaDate = new Date();
  mananaDate.setDate(mananaDate.getDate() + 1);
  const manana = mananaDate.toISOString().slice(0, 10);

  return {
    usuarios: [
      {
        id: 1,
        dni: '40223344',
        nombre: 'Dra. Valeria Mendoza',
        rol: 'odontologo',
        especialidad: 'Odontología General y Estética',
        correo: 'valeria.mendoza@odontoflow.pe',
        telefono: '964100200',
        password_hash: HASH_DOCTOR_DEMO,
        activo: true,
      },
      {
        id: 2,
        dni: '40334455',
        nombre: 'Dr. Carlos Paredes',
        rol: 'odontologo',
        especialidad: 'Ortodoncia y Endodoncia',
        correo: 'carlos.paredes@odontoflow.pe',
        telefono: '964100201',
        password_hash: HASH_DOCTOR_DEMO,
        activo: true,
      },
      {
        id: 3,
        dni: '40112233',
        nombre: 'Lucía Quispe',
        rol: 'recepcionista',
        especialidad: 'Atención al Paciente y Caja',
        correo: 'recepcion@odontoflow.pe',
        telefono: '964100202',
        password_hash: HASH_RECEPCION_DEMO,
        activo: true,
      },
      {
        id: 4,
        dni: '73575054',
        nombre: 'Doris Quinto Galindo',
        rol: 'paciente',
        especialidad: null,
        correo: 'doris.quinto@correo.pe',
        telefono: '964200100',
        password_hash: HASH_PACIENTE_DEMO,
        activo: true,
      },
      {
        id: 5,
        dni: '72485190',
        nombre: 'Mateo Huamán Salazar',
        rol: 'paciente',
        especialidad: null,
        correo: 'mateo.huaman@correo.pe',
        telefono: '964215870',
        password_hash: HASH_PACIENTE_DEMO,
        activo: true,
      },
      {
        id: 6,
        dni: '45891234',
        nombre: 'Camila Rojas Astucuri',
        rol: 'paciente',
        especialidad: null,
        correo: 'camila.rojas@correo.pe',
        telefono: '954889120',
        password_hash: HASH_PACIENTE_DEMO,
        activo: true,
      },
      {
        id: 7,
        dni: '70912456',
        nombre: 'Rodrigo Córdova Pérez',
        rol: 'paciente',
        especialidad: null,
        correo: 'rodrigo.c@correo.pe',
        telefono: '987441029',
        password_hash: HASH_PACIENTE_DEMO,
        activo: true,
      },
    ],
    servicios: CATALOGO_SERVICIOS_BASE.map((srv, idx) => ({
      id: idx + 1,
      ...srv,
      activo: true,
    })),
    pacientes: [
      {
        id: 1,
        dni: '72485190',
        nombres: 'Mateo Huamán Salazar',
        telefono: '964215870',
        correo: 'mateo.huaman@correo.pe',
        fecha_nacimiento: '1996-05-14',
        alergias: 'Ninguna reportada',
        puntos_salud: 110,
        racha_semestral: 0,
        ultima_limpieza_fecha: hoy,
        creado_en: `${hoy}T08:30:00Z`,
      },
      {
        id: 2,
        dni: '45891234',
        nombres: 'Camila Rojas Astucuri',
        telefono: '954889120',
        correo: 'camila.rojas@correo.pe',
        fecha_nacimiento: '1992-11-03',
        alergias: 'Penicilina',
        puntos_salud: 10,
        racha_semestral: 0,
        ultima_limpieza_fecha: null,
        creado_en: `${hoy}T08:45:00Z`,
      },
      {
        id: 3,
        dni: '70912456',
        nombres: 'Rodrigo Córdova Pérez',
        telefono: '987441029',
        correo: 'rodrigo.c@correo.pe',
        fecha_nacimiento: '2001-02-22',
        alergias: 'Ninguna reportada',
        puntos_salud: 10,
        racha_semestral: 0,
        ultima_limpieza_fecha: null,
        creado_en: `${hoy}T09:00:00Z`,
      },
      {
        id: 4,
        dni: '73575054',
        nombres: 'Doris Quinto Galindo',
        telefono: '964200100',
        correo: 'doris.quinto@correo.pe',
        fecha_nacimiento: '1999-08-18',
        alergias: 'Ninguna reportada',
        puntos_salud: 260,
        racha_semestral: 1,
        ultima_limpieza_fecha: hace185Dias,
        creado_en: `${hoy}T09:05:00Z`,
      },
    ],
    citas: [
      {
        id: 1,
        codigo: 'CITA-2026-0001',
        paciente_id: 1,
        odontologo_id: 1,
        servicio_id: 2,
        fecha: hoy,
        hora: '09:00',
        estado: 'Atendida',
        hora_llegada: `${hoy}T08:52:00Z`,
        motivo: 'Limpieza semestral y revisión general',
        recordatorio_enviado: true,
        creado_en: `${hoy}T08:00:00Z`,
      },
      {
        id: 2,
        codigo: 'CITA-2026-0002',
        paciente_id: 2,
        odontologo_id: 1,
        servicio_id: 3,
        fecha: hoy,
        hora: '10:30',
        estado: 'En Espera',
        hora_llegada: `${hoy}T10:18:00Z`,
        motivo: 'Molestia en molar superior derecho al masticar',
        recordatorio_enviado: true,
        creado_en: `${hoy}T08:15:00Z`,
      },
      {
        id: 3,
        codigo: 'CITA-2026-0003',
        paciente_id: 3,
        odontologo_id: 2,
        servicio_id: 1,
        fecha: hoy,
        hora: '11:30',
        estado: 'Programada',
        hora_llegada: null,
        motivo: 'Evaluación para ortodoncia',
        recordatorio_enviado: false,
        creado_en: `${hoy}T08:25:00Z`,
      },
      {
        id: 4,
        codigo: 'CITA-2026-0004',
        paciente_id: 1,
        odontologo_id: 2,
        servicio_id: 6,
        fecha: manana,
        hora: '15:00',
        estado: 'Programada',
        hora_llegada: null,
        motivo: 'Sesión de blanqueamiento estético',
        recordatorio_enviado: false,
        creado_en: `${hoy}T09:10:00Z`,
      },
    ],
    historias: [
      {
        id: 1,
        cita_id: 1,
        paciente_id: 1,
        odontologo_id: 1,
        fecha: hoy,
        diagnostico: 'Gingivitis leve localizada en sector anteroinferior',
        tratamiento_realizado: 'Profilaxis ultrasónica completa y aplicación de flúor barniz',
        receta: 'Enjuague bucal Clorhexidina 0.12% cada 12 horas por 7 días. Cepillo cerdas suaves.',
        piezas: [
          { pieza: 31, condicion: 'Resina', nota: 'Control en buen estado' },
          { pieza: 46, condicion: 'Sano', nota: 'Sin lesiones activas' },
        ],
        observaciones: 'Se recomienda control preventivo en 6 meses.',
        creado_en: `${hoy}T09:40:00Z`,
      },
    ],
    pagos: [
      {
        id: 1,
        numero_comprobante: 'B001-00001',
        cita_id: 1,
        paciente_id: 1,
        odontologo_id: 1,
        concepto: 'Profilaxis y Limpieza Ultrasónica (CITA-2026-0001)',
        monto_base_pen: 110,
        monto_adicional_pen: 0,
        monto_pen: 110,
        nota_cobro: 'Tarifa estándar de profilaxis.',
        monto_usd: 29.48,
        tipo_cambio_usado: 0.268,
        metodo_pago: 'Yape / Plin',
        estado: 'Pagado',
        fecha_pago: `${hoy}T09:45:00Z`,
        creado_en: `${hoy}T09:40:00Z`,
      },
    ],
    movimientos_puntos: [
      {
        id: 1,
        paciente_id: 1,
        pago_id: null,
        tipo: 'bienvenida',
        puntos: 10,
        descripcion: 'Bono de bienvenida a Racha de Salud OdontoFlow',
        creado_en: `${hoy}T08:30:00Z`,
      },
      {
        id: 2,
        paciente_id: 1,
        pago_id: 1,
        tipo: 'prevencion',
        puntos: 100,
        descripcion: 'Profilaxis y Limpieza Ultrasónica (B001-00001)',
        creado_en: `${hoy}T09:45:00Z`,
      },
      {
        id: 3,
        paciente_id: 2,
        pago_id: null,
        tipo: 'bienvenida',
        puntos: 10,
        descripcion: 'Bono de bienvenida a Racha de Salud OdontoFlow',
        creado_en: `${hoy}T08:45:00Z`,
      },
      {
        id: 4,
        paciente_id: 3,
        pago_id: null,
        tipo: 'bienvenida',
        puntos: 10,
        descripcion: 'Bono de bienvenida a Racha de Salud OdontoFlow',
        creado_en: `${hoy}T09:00:00Z`,
      },
      {
        id: 5,
        paciente_id: 4,
        pago_id: null,
        tipo: 'bienvenida',
        puntos: 10,
        descripcion: 'Bono de bienvenida a Racha de Salud OdontoFlow',
        creado_en: `${hace185Dias}T09:00:00Z`,
      },
      {
        id: 6,
        paciente_id: 4,
        pago_id: null,
        tipo: 'prevencion',
        puntos: 100,
        descripcion: 'Profilaxis preventiva inicial',
        creado_en: `${hace185Dias}T09:30:00Z`,
      },
      {
        id: 7,
        paciente_id: 4,
        pago_id: null,
        tipo: 'prevencion',
        puntos: 100,
        descripcion: 'Limpieza ultrasónica de control semestral',
        creado_en: `${hace185Dias}T10:00:00Z`,
      },
      {
        id: 8,
        paciente_id: 4,
        pago_id: null,
        tipo: 'puntualidad',
        puntos: 50,
        descripcion: 'Bono de puntualidad semestral (+1 racha)',
        creado_en: `${hace185Dias}T10:00:00Z`,
      },
    ],
    canjes_premios: [],
  };
}

class ClinicRepository {
  private pool: Pool | null = null;
  private usePostgres = false;
  private localState: LocalDatabaseState | null = null;

  async init(): Promise<{ mode: 'postgresql' | 'local-json' }> {
    const dbUrl = process.env.DATABASE_URL?.trim();
    if (dbUrl && !dbUrl.includes('tu_password')) {
      try {
        this.pool = new Pool({
          connectionString: dbUrl,
          ssl: dbUrl.includes('localhost') || dbUrl.includes('127.0.0.1')
            ? false
            : { rejectUnauthorized: false },
        });
        await this.pool.query('SELECT 1');
        await this.pool.query(`
          ALTER TABLE usuarios
            ADD COLUMN IF NOT EXISTS dni VARCHAR(15),
            ADD COLUMN IF NOT EXISTS password_hash TEXT,
            ADD COLUMN IF NOT EXISTS telefono VARCHAR(20);
          UPDATE usuarios SET rol = LOWER(rol) WHERE rol <> LOWER(rol);
          ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_rol_check;
          ALTER TABLE usuarios
            ADD CONSTRAINT usuarios_rol_check
            CHECK (rol IN ('paciente', 'recepcionista', 'odontologo', 'admin'));
          ALTER TABLE pacientes
            ADD COLUMN IF NOT EXISTS puntos_salud INTEGER NOT NULL DEFAULT 10,
            ADD COLUMN IF NOT EXISTS racha_semestral INTEGER NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS ultima_limpieza_fecha DATE;
          ALTER TABLE citas ADD COLUMN IF NOT EXISTS hora_llegada TIMESTAMP;
          ALTER TABLE pagos
            ADD COLUMN IF NOT EXISTS odontologo_id INTEGER REFERENCES usuarios(id),
            ADD COLUMN IF NOT EXISTS monto_base_pen NUMERIC(10, 2) NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS monto_adicional_pen NUMERIC(10, 2) NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS nota_cobro TEXT;
          UPDATE pagos SET monto_base_pen = monto_pen WHERE monto_base_pen = 0 AND monto_pen > 0;
          CREATE TABLE IF NOT EXISTS movimientos_puntos (
            id SERIAL PRIMARY KEY,
            paciente_id INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
            pago_id INTEGER REFERENCES pagos(id) ON DELETE SET NULL,
            tipo VARCHAR(30) NOT NULL CHECK (tipo IN ('bienvenida', 'prevencion', 'puntualidad', 'tratamiento', 'canje')),
            puntos INTEGER NOT NULL,
            descripcion TEXT NOT NULL,
            creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE TABLE IF NOT EXISTS canjes_premios (
            id SERIAL PRIMARY KEY,
            paciente_id INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
            codigo_cupon VARCHAR(30) UNIQUE NOT NULL,
            premio_id VARCHAR(60) NOT NULL,
            premio_nombre VARCHAR(180) NOT NULL,
            puntos_costo INTEGER NOT NULL CHECK (puntos_costo > 0),
            estado VARCHAR(20) NOT NULL DEFAULT 'Activo' CHECK (estado IN ('Activo', 'Usado')),
            creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
          );
          CREATE INDEX IF NOT EXISTS idx_movimientos_paciente ON movimientos_puntos(paciente_id);
          CREATE INDEX IF NOT EXISTS idx_movimientos_pago ON movimientos_puntos(pago_id);
          CREATE INDEX IF NOT EXISTS idx_canjes_paciente ON canjes_premios(paciente_id);
          UPDATE usuarios
            SET dni = '40223344',
                telefono = COALESCE(telefono, '964100200'),
                password_hash = COALESCE(password_hash, '${HASH_DOCTOR_DEMO}')
            WHERE correo = 'valeria.mendoza@odontoflow.pe';
          UPDATE usuarios
            SET dni = '40334455',
                telefono = COALESCE(telefono, '964100201'),
                password_hash = COALESCE(password_hash, '${HASH_DOCTOR_DEMO}')
            WHERE correo = 'carlos.paredes@odontoflow.pe';
          UPDATE usuarios
            SET dni = '40112233',
                telefono = COALESCE(telefono, '964100202'),
                password_hash = COALESCE(password_hash, '${HASH_RECEPCION_DEMO}')
            WHERE correo = 'recepcion@odontoflow.pe';
          UPDATE usuarios
            SET dni = '40001122',
                telefono = COALESCE(telefono, '964100203'),
                password_hash = COALESCE(password_hash, '${HASH_RECEPCION_DEMO}')
            WHERE correo = 'admin@odontoflow.pe';
          INSERT INTO pacientes (dni, nombres, telefono, correo, alergias) VALUES
            ('73575054', 'Doris Quinto Galindo', '964200100', 'doris.quinto@correo.pe', 'Ninguna reportada'),
            ('72485190', 'Mateo Huamán Salazar', '964215870', 'mateo.huaman@correo.pe', 'Ninguna reportada')
          ON CONFLICT (dni) DO NOTHING;
          INSERT INTO usuarios (dni, nombre, rol, especialidad, correo, telefono, password_hash, activo)
          SELECT
            p.dni,
            p.nombres,
            'paciente',
            NULL,
            CASE
              WHEN p.correo IS NULL OR BTRIM(p.correo) = '' OR EXISTS (
                SELECT 1 FROM usuarios u2 WHERE u2.correo = p.correo
              ) THEN p.dni || '@paciente.odontoflow.pe'
              ELSE p.correo
            END,
            p.telefono,
            '${HASH_PACIENTE_DEMO}',
            TRUE
          FROM pacientes p
          WHERE NOT EXISTS (SELECT 1 FROM usuarios u WHERE u.dni = p.dni);
          CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_dni ON usuarios(dni);
          INSERT INTO servicios (nombre, categoria, duracion_min, precio_pen, activo)
          SELECT v.nombre, v.categoria, v.duracion_min, v.precio_pen, TRUE
          FROM (
            VALUES
              ('Destartraje y Raspaje Periodontal', 'Periodoncia', 60, 180.00),
              ('Ortodoncia: Evaluación y Plan de Brackets', 'Ortodoncia', 45, 150.00),
              ('Control Mensual de Ortodoncia', 'Ortodoncia', 30, 120.00),
              ('Corona de Porcelana / Zirconio', 'Rehabilitación', 60, 850.00),
              ('Prótesis Parcial Removible', 'Rehabilitación', 60, 650.00),
              ('Extracción de Tercera Molar (Muela del Juicio)', 'Cirugía', 60, 280.00),
              ('Sellantes Dentales Preventivos', 'Prevención', 30, 75.00),
              ('Aplicación de Flúor Barniz', 'Prevención', 25, 65.00),
              ('Carilla Estética de Resina', 'Estética', 60, 290.00),
              ('Férula de Relajamiento (Bruxismo)', 'Rehabilitación', 45, 260.00)
          ) AS v(nombre, categoria, duracion_min, precio_pen)
          WHERE NOT EXISTS (
            SELECT 1 FROM servicios s WHERE LOWER(BTRIM(s.nombre)) = LOWER(BTRIM(v.nombre))
          );
          INSERT INTO movimientos_puntos (paciente_id, tipo, puntos, descripcion)
          SELECT p.id, 'bienvenida', 10, 'Bono de bienvenida a Racha de Salud OdontoFlow'
          FROM pacientes p
          WHERE NOT EXISTS (SELECT 1 FROM movimientos_puntos m WHERE m.paciente_id = p.id);
          UPDATE pacientes SET puntos_salud = GREATEST(COALESCE(puntos_salud, 0), 10) WHERE puntos_salud IS NULL OR puntos_salud < 10;
          DO $$
          DECLARE
            v_doris_id INTEGER;
            v_mateo_id INTEGER;
          BEGIN
            SELECT id INTO v_doris_id FROM pacientes WHERE dni = '73575054';
            IF v_doris_id IS NOT NULL THEN
              IF (SELECT COALESCE(puntos_salud, 0) FROM pacientes WHERE id = v_doris_id) = 10 THEN
                INSERT INTO movimientos_puntos (paciente_id, tipo, puntos, descripcion)
                VALUES
                  (v_doris_id, 'prevencion', 100, 'Profilaxis preventiva histórica'),
                  (v_doris_id, 'prevencion', 100, 'Control semestral previo (hace 6 meses)'),
                  (v_doris_id, 'puntualidad', 50, 'Bono de puntualidad semestral (+1 racha)');
                UPDATE pacientes
                SET puntos_salud = 260,
                    racha_semestral = GREATEST(COALESCE(racha_semestral, 0), 1),
                    ultima_limpieza_fecha = COALESCE(ultima_limpieza_fecha, (CURRENT_DATE - INTERVAL '185 days')::DATE)
                WHERE id = v_doris_id;
              END IF;
            END IF;
            SELECT id INTO v_mateo_id FROM pacientes WHERE dni = '72485190';
            IF v_mateo_id IS NOT NULL THEN
              IF (SELECT COALESCE(puntos_salud, 0) FROM pacientes WHERE id = v_mateo_id) = 10 THEN
                INSERT INTO movimientos_puntos (paciente_id, tipo, puntos, descripcion)
                VALUES (v_mateo_id, 'prevencion', 100, 'Profilaxis y Limpieza Ultrasónica');
                UPDATE pacientes
                SET puntos_salud = 110,
                    ultima_limpieza_fecha = COALESCE(ultima_limpieza_fecha, CURRENT_DATE)
                WHERE id = v_mateo_id;
              END IF;
            END IF;
          END $$;
        `);
        this.usePostgres = true;
        return { mode: 'postgresql' };
      } catch (err) {
        console.warn('No se pudo conectar a PostgreSQL, usando almacenamiento local JSON:', (err as Error).message);
        this.pool = null;
        this.usePostgres = false;
      }
    }

    this.loadLocal();
    return { mode: 'local-json' };
  }

  private loadLocal(): LocalDatabaseState {
    if (this.localState) return this.localState;
    const dir = path.dirname(DATA_FILE);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf8');
      this.localState = JSON.parse(raw) as LocalDatabaseState;
      this.migrateLocalAuthAndServices();
    } else {
      this.localState = buildInitialSeed();
      this.saveLocal();
    }
    return this.localState;
  }

  private migrateLocalAuthAndServices(): void {
    if (!this.localState) return;
    let changed = false;
    if (!Array.isArray(this.localState.movimientos_puntos)) {
      this.localState.movimientos_puntos = [];
      changed = true;
    }
    if (!Array.isArray(this.localState.canjes_premios)) {
      this.localState.canjes_premios = [];
      changed = true;
    }

    for (const srv of CATALOGO_SERVICIOS_BASE) {
      if (
        !this.localState.servicios.some(
          (existing) => existing.nombre.trim().toLowerCase() === srv.nombre.trim().toLowerCase()
        )
      ) {
        const nextId = this.localState.servicios.reduce((m, s) => Math.max(m, s.id), 0) + 1;
        this.localState.servicios.push({ id: nextId, ...srv, activo: true });
        changed = true;
      }
    }

    for (const u of this.localState.usuarios) {
      const rolNorm = normalizarRolUsuario(u.rol);
      if (u.rol !== rolNorm) {
        u.rol = rolNorm;
        changed = true;
      }
      if (!u.dni) {
        if (u.correo === 'valeria.mendoza@odontoflow.pe') u.dni = '40223344';
        else if (u.correo === 'carlos.paredes@odontoflow.pe') u.dni = '40334455';
        else if (u.correo === 'recepcion@odontoflow.pe') u.dni = '40112233';
        else u.dni = `4000000${u.id}`;
        changed = true;
      }
      if (!u.password_hash) {
        u.password_hash = u.rol === 'odontologo' ? HASH_DOCTOR_DEMO : HASH_RECEPCION_DEMO;
        changed = true;
      }
    }

    for (const p of this.localState.pacientes) {
      if (p.puntos_salud === undefined || p.puntos_salud === null) {
        p.puntos_salud = 10;
        p.racha_semestral = p.racha_semestral ?? 0;
        p.ultima_limpieza_fecha = p.ultima_limpieza_fecha ?? null;
        changed = true;
      }
      if (!this.localState.movimientos_puntos.some((m) => m.paciente_id === p.id)) {
        const nextMovId =
          this.localState.movimientos_puntos.reduce((m, x) => Math.max(m, x.id), 0) + 1;
        this.localState.movimientos_puntos.push({
          id: nextMovId,
          paciente_id: p.id,
          pago_id: null,
          tipo: 'bienvenida',
          puntos: 10,
          descripcion: 'Bono de bienvenida a Racha de Salud OdontoFlow',
          creado_en: p.creado_en || new Date().toISOString(),
        });
        changed = true;
      }
      if (!this.localState.usuarios.some((u) => u.dni === p.dni)) {
        const nextId = this.localState.usuarios.reduce((m, u) => Math.max(m, u.id), 0) + 1;
        this.localState.usuarios.push({
          id: nextId,
          dni: p.dni,
          nombre: p.nombres,
          rol: 'paciente',
          especialidad: null,
          correo: p.correo || `${p.dni}@paciente.odontoflow.pe`,
          telefono: p.telefono,
          password_hash: HASH_PACIENTE_DEMO,
          activo: true,
        });
        changed = true;
      }
    }

    // Backfill consistente para cuentas demo si provienen de versión anterior sin puntos
    const doris = this.localState.pacientes.find((p) => p.dni === '73575054');
    if (doris && (doris.puntos_salud ?? 10) === 10) {
      const dorisMovs = this.localState.movimientos_puntos.filter((m) => m.paciente_id === doris.id);
      if (dorisMovs.length <= 1) {
        const hace185Dias = getDaysAgoIso(185);
        let nextMovId = this.localState.movimientos_puntos.reduce((m, x) => Math.max(m, x.id), 0) + 1;
        this.localState.movimientos_puntos.push(
          {
            id: nextMovId++,
            paciente_id: doris.id,
            pago_id: null,
            tipo: 'prevencion',
            puntos: 100,
            descripcion: 'Profilaxis preventiva inicial',
            creado_en: `${hace185Dias}T09:30:00Z`,
          },
          {
            id: nextMovId++,
            paciente_id: doris.id,
            pago_id: null,
            tipo: 'prevencion',
            puntos: 100,
            descripcion: 'Limpieza ultrasónica de control semestral',
            creado_en: `${hace185Dias}T10:00:00Z`,
          },
          {
            id: nextMovId,
            paciente_id: doris.id,
            pago_id: null,
            tipo: 'puntualidad',
            puntos: 50,
            descripcion: 'Bono de puntualidad semestral (+1 racha)',
            creado_en: `${hace185Dias}T10:00:00Z`,
          }
        );
        doris.puntos_salud = 260;
        doris.racha_semestral = 1;
        doris.ultima_limpieza_fecha = hace185Dias;
        changed = true;
      }
    }

    const mateo = this.localState.pacientes.find((p) => p.dni === '72485190');
    if (mateo && (mateo.puntos_salud ?? 10) === 10) {
      const mateoMovs = this.localState.movimientos_puntos.filter((m) => m.paciente_id === mateo.id);
      if (mateoMovs.length <= 1) {
        const nextMovId = this.localState.movimientos_puntos.reduce((m, x) => Math.max(m, x.id), 0) + 1;
        this.localState.movimientos_puntos.push({
          id: nextMovId,
          paciente_id: mateo.id,
          pago_id: 1,
          tipo: 'prevencion',
          puntos: 100,
          descripcion: 'Profilaxis y Limpieza Ultrasónica (B001-00001)',
          creado_en: new Date().toISOString(),
        });
        mateo.puntos_salud = 110;
        mateo.ultima_limpieza_fecha = getTodayIso();
        changed = true;
      }
    }

    if (changed) this.saveLocal();
  }

  private saveLocal(): void {
    if (!this.localState) return;
    fs.writeFileSync(DATA_FILE, JSON.stringify(this.localState, null, 2), 'utf8');
  }

  async getUsuarioAuthByDni(dni: string): Promise<(AuthUser & { password_hash: string; activo: boolean }) | null> {
    const cleanDni = dni.trim();
    if (this.usePostgres && this.pool) {
      const res = await this.pool.query<{
        id: number;
        dni: string;
        nombre: string;
        rol: string;
        especialidad: string | null;
        correo: string;
        telefono: string | null;
        password_hash: string;
        activo: boolean;
      }>(
        'SELECT id, dni, nombre, rol, especialidad, correo, telefono, password_hash, activo FROM usuarios WHERE dni = $1',
        [cleanDni]
      );
      const row = res.rows[0];
      if (!row) return null;
      return {
        id: row.id,
        dni: row.dni,
        nombre: row.nombre,
        rol: normalizarRolUsuario(row.rol),
        especialidad: row.especialidad,
        correo: row.correo,
        telefono: row.telefono,
        password_hash: row.password_hash || '',
        activo: row.activo,
      };
    }

    const state = this.loadLocal();
    const u = state.usuarios.find((item) => item.dni === cleanDni);
    if (!u) return null;
    return {
      id: u.id,
      dni: u.dni,
      nombre: u.nombre,
      rol: normalizarRolUsuario(u.rol),
      especialidad: u.especialidad,
      correo: u.correo,
      telefono: u.telefono,
      password_hash: u.password_hash,
      activo: u.activo,
    };
  }

  async registerPacienteUser(input: {
    dni: string;
    nombres: string;
    apellidos: string;
    telefono: string;
    correo: string;
    password_hash: string;
  }): Promise<AuthUser> {
    const cleanDni = input.dni.trim();
    const nombreCompleto = `${input.nombres.trim()} ${input.apellidos.trim()}`.replace(/\s+/g, ' ');
    const cleanTel = input.telefono.replace(/\s+/g, '');
    const cleanCorreo = input.correo.trim().toLowerCase();

    if (this.usePostgres && this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const dupDni = await client.query('SELECT id FROM usuarios WHERE dni = $1', [cleanDni]);
        if (dupDni.rows.length > 0) {
          throw new Error('Ya existe una cuenta registrada con ese DNI. Inicia sesión.');
        }
        const dupCorreo = await client.query('SELECT id FROM usuarios WHERE LOWER(correo) = $1', [cleanCorreo]);
        if (dupCorreo.rows.length > 0) {
          throw new Error('Ese correo electrónico ya está registrado en otra cuenta.');
        }

        const userRes = await client.query<{
          id: number;
          dni: string;
          nombre: string;
          rol: string;
          especialidad: string | null;
          correo: string;
          telefono: string | null;
        }>(
          `INSERT INTO usuarios (dni, nombre, rol, especialidad, correo, telefono, password_hash, activo)
           VALUES ($1, $2, 'paciente', NULL, $3, $4, $5, TRUE)
           RETURNING id, dni, nombre, rol, especialidad, correo, telefono`,
          [cleanDni, nombreCompleto, cleanCorreo, cleanTel, input.password_hash]
        );

        const pacExist = await client.query<{ id: number }>('SELECT id FROM pacientes WHERE dni = $1', [cleanDni]);
        let pacienteId: number;
        if (pacExist.rows.length > 0) {
          pacienteId = pacExist.rows[0].id;
          await client.query(
            'UPDATE pacientes SET nombres = $1, telefono = $2, correo = $3 WHERE id = $4',
            [nombreCompleto, cleanTel, cleanCorreo, pacienteId]
          );
        } else {
          const pacIns = await client.query<{ id: number }>(
            `INSERT INTO pacientes (dni, nombres, telefono, correo, alergias, puntos_salud, racha_semestral)
             VALUES ($1, $2, $3, $4, 'Ninguna reportada', 10, 0)
             RETURNING id`,
            [cleanDni, nombreCompleto, cleanTel, cleanCorreo]
          );
          pacienteId = pacIns.rows[0].id;
          await client.query(
            `INSERT INTO movimientos_puntos (paciente_id, tipo, puntos, descripcion)
             VALUES ($1, 'bienvenida', 10, 'Bono de bienvenida al crear cuenta (+10 pts)')`,
            [pacienteId]
          );
        }

        await client.query('COMMIT');
        const created = userRes.rows[0];
        return {
          id: created.id,
          dni: created.dni,
          nombre: created.nombre,
          rol: 'paciente',
          especialidad: created.especialidad,
          correo: created.correo,
          telefono: created.telefono,
        };
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    const state = this.loadLocal();
    if (state.usuarios.some((u) => u.dni === cleanDni)) {
      throw new Error('Ya existe una cuenta registrada con ese DNI. Inicia sesión.');
    }
    if (state.usuarios.some((u) => u.correo.toLowerCase() === cleanCorreo)) {
      throw new Error('Ese correo electrónico ya está registrado en otra cuenta.');
    }

    const nextUserId = state.usuarios.reduce((m, u) => Math.max(m, u.id), 0) + 1;
    const newUser: StoredUsuario = {
      id: nextUserId,
      dni: cleanDni,
      nombre: nombreCompleto,
      rol: 'paciente',
      especialidad: null,
      correo: cleanCorreo,
      telefono: cleanTel,
      password_hash: input.password_hash,
      activo: true,
    };
    state.usuarios.push(newUser);

    const existingPac = state.pacientes.find((p) => p.dni === cleanDni);
    if (existingPac) {
      existingPac.nombres = nombreCompleto;
      existingPac.telefono = cleanTel;
      existingPac.correo = cleanCorreo;
    } else {
      const nextPacId = state.pacientes.reduce((m, p) => Math.max(m, p.id), 0) + 1;
      state.pacientes.push({
        id: nextPacId,
        dni: cleanDni,
        nombres: nombreCompleto,
        telefono: cleanTel,
        correo: cleanCorreo,
        fecha_nacimiento: '',
        alergias: 'Ninguna reportada',
        puntos_salud: 10,
        racha_semestral: 0,
        ultima_limpieza_fecha: null,
        creado_en: new Date().toISOString(),
      });
      const nextMovId = state.movimientos_puntos.reduce((m, x) => Math.max(m, x.id), 0) + 1;
      state.movimientos_puntos.push({
        id: nextMovId,
        paciente_id: nextPacId,
        pago_id: null,
        tipo: 'bienvenida',
        puntos: 10,
        descripcion: 'Bono de bienvenida al crear cuenta (+10 pts)',
        creado_en: new Date().toISOString(),
      });
    }
    this.saveLocal();

    return {
      id: newUser.id,
      dni: newUser.dni,
      nombre: newUser.nombre,
      rol: 'paciente',
      especialidad: null,
      correo: newUser.correo,
      telefono: newUser.telefono,
    };
  }

  private enrichCitas(state: LocalDatabaseState): Cita[] {
    return state.citas
      .map((c) => {
        const pac = state.pacientes.find((p) => p.id === c.paciente_id);
        const odo = state.usuarios.find((u) => u.id === c.odontologo_id);
        const srv = state.servicios.find((s) => s.id === c.servicio_id);
        return {
          ...c,
          paciente_nombre: pac?.nombres || 'Paciente',
          paciente_dni: pac?.dni || '',
          paciente_telefono: pac?.telefono || '',
          paciente_correo: pac?.correo || '',
          paciente_alergias: pac?.alergias || 'Ninguna reportada',
          odontologo_nombre: odo?.nombre || 'Odontólogo',
          servicio_nombre: srv?.nombre || 'Servicio dental',
          servicio_precio: srv?.precio_pen ?? 0,
          servicio_duracion: srv?.duracion_min ?? 30,
          servicio_categoria: srv?.categoria || 'General',
        };
      })
      .sort((a, b) => `${b.fecha} ${b.hora}`.localeCompare(`${a.fecha} ${a.hora}`));
  }

  async getCatalogos(): Promise<{ odontologos: Usuario[]; servicios: Servicio[] }> {
    if (this.usePostgres && this.pool) {
      const odoRes = await this.pool.query<Usuario>(
        "SELECT id, dni, nombre, rol, especialidad, correo, telefono, activo FROM usuarios WHERE LOWER(rol) = 'odontologo' AND activo = TRUE ORDER BY id"
      );
      const srvRes = await this.pool.query<Servicio>(
        'SELECT id, nombre, categoria, duracion_min, precio_pen::float8 AS precio_pen, activo FROM servicios WHERE activo = TRUE ORDER BY id'
      );
      return {
        odontologos: odoRes.rows.map((o) => ({ ...o, rol: normalizarRolUsuario(o.rol) })),
        servicios: srvRes.rows,
      };
    }
    const state = this.loadLocal();
    return {
      odontologos: state.usuarios
        .filter((u) => normalizarRolUsuario(u.rol) === 'odontologo' && u.activo)
        .map(({ password_hash: _ph, ...rest }) => rest),
      servicios: state.servicios.filter((s) => s.activo),
    };
  }

  async getPacientes(search?: string): Promise<Paciente[]> {
    const q = (search || '').trim().toLowerCase();
    if (this.usePostgres && this.pool) {
      const baseQuery = `
        SELECT id, dni, nombres, telefono, correo,
               TO_CHAR(fecha_nacimiento, 'YYYY-MM-DD') AS fecha_nacimiento,
               alergias,
               COALESCE(puntos_salud, 10) AS puntos_salud,
               COALESCE(racha_semestral, 0) AS racha_semestral,
               TO_CHAR(ultima_limpieza_fecha, 'YYYY-MM-DD') AS ultima_limpieza_fecha,
               creado_en
        FROM pacientes`;
      if (q) {
        const res = await this.pool.query<Paciente>(
          `${baseQuery} WHERE LOWER(nombres) LIKE $1 OR dni LIKE $1 ORDER BY id DESC`,
          [`%${q}%`]
        );
        return res.rows;
      }
      const res = await this.pool.query<Paciente>(`${baseQuery} ORDER BY id DESC`);
      return res.rows;
    }
    const state = this.loadLocal();
    const list = [...state.pacientes].sort((a, b) => b.id - a.id);
    if (!q) return list;
    return list.filter(
      (p) => p.nombres.toLowerCase().includes(q) || p.dni.includes(q) || p.telefono.includes(q)
    );
  }

  async getPacienteByDni(dni: string): Promise<Paciente | null> {
    if (this.usePostgres && this.pool) {
      const res = await this.pool.query<Paciente>(
        `SELECT id, dni, nombres, telefono, correo,
                TO_CHAR(fecha_nacimiento, 'YYYY-MM-DD') AS fecha_nacimiento,
                alergias,
                COALESCE(puntos_salud, 10) AS puntos_salud,
                COALESCE(racha_semestral, 0) AS racha_semestral,
                TO_CHAR(ultima_limpieza_fecha, 'YYYY-MM-DD') AS ultima_limpieza_fecha,
                creado_en
         FROM pacientes WHERE dni = $1`,
        [dni.trim()]
      );
      return res.rows[0] || null;
    }
    const state = this.loadLocal();
    return state.pacientes.find((p) => p.dni === dni.trim()) || null;
  }

  async getGamificacionPaciente(pacienteId: number): Promise<GamificacionPaciente> {
    const hoyIso = getTodayIso();
    if (this.usePostgres && this.pool) {
      const pacRes = await this.pool.query<{
        puntos_salud: number;
        racha_semestral: number;
        ultima_limpieza_fecha: string | null;
      }>(
        `SELECT COALESCE(puntos_salud, 10) AS puntos_salud,
                COALESCE(racha_semestral, 0) AS racha_semestral,
                TO_CHAR(ultima_limpieza_fecha, 'YYYY-MM-DD') AS ultima_limpieza_fecha
         FROM pacientes WHERE id = $1`,
        [pacienteId]
      );
      const pac = pacRes.rows[0] || {
        puntos_salud: 10,
        racha_semestral: 0,
        ultima_limpieza_fecha: null,
      };
      const [movRes, canjeRes] = await Promise.all([
        this.pool.query<MovimientoPuntos>(
          `SELECT id, paciente_id, pago_id, tipo, puntos, descripcion,
                  TO_CHAR(creado_en, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS creado_en
           FROM movimientos_puntos
           WHERE paciente_id = $1
           ORDER BY id DESC
           LIMIT 20`,
          [pacienteId]
        ),
        this.pool.query<CanjePremio>(
          `SELECT id, paciente_id, codigo_cupon, premio_id, premio_nombre, puntos_costo, estado,
                  TO_CHAR(creado_en, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS creado_en
           FROM canjes_premios
           WHERE paciente_id = $1
           ORDER BY id DESC`,
          [pacienteId]
        ),
      ]);

      const proxima = calcularProximaLimpieza(pac.ultima_limpieza_fecha, hoyIso);
      return {
        puntos_salud: Number(pac.puntos_salud || 0),
        racha_semestral: Number(pac.racha_semestral || 0),
        ultima_limpieza_fecha: pac.ultima_limpieza_fecha,
        nivel: calcularNivelSalud(pac.puntos_salud),
        proxima_limpieza_fecha: proxima.proximaFecha,
        dias_para_proxima_limpieza: proxima.diasRestantes,
        en_ventana_racha: proxima.enVentanaRacha,
        movimientos: movRes.rows,
        canjes: canjeRes.rows,
      };
    }

    const state = this.loadLocal();
    const pac = state.pacientes.find((p) => p.id === pacienteId);
    const puntos = Number(pac?.puntos_salud ?? 10);
    const racha = Number(pac?.racha_semestral ?? 0);
    const ultimaLimpieza = pac?.ultima_limpieza_fecha || null;
    const proxima = calcularProximaLimpieza(ultimaLimpieza, hoyIso);

    return {
      puntos_salud: puntos,
      racha_semestral: racha,
      ultima_limpieza_fecha: ultimaLimpieza,
      nivel: calcularNivelSalud(puntos),
      proxima_limpieza_fecha: proxima.proximaFecha,
      dias_para_proxima_limpieza: proxima.diasRestantes,
      en_ventana_racha: proxima.enVentanaRacha,
      movimientos: state.movimientos_puntos
        .filter((m) => m.paciente_id === pacienteId)
        .sort((a, b) => b.id - a.id)
        .slice(0, 20),
      canjes: state.canjes_premios
        .filter((c) => c.paciente_id === pacienteId)
        .sort((a, b) => b.id - a.id),
    };
  }

  async canjearPremioPaciente(pacienteId: number, premioId: string): Promise<CanjePremio> {
    const premio = PREMIOS_CATALOGO.find((p) => p.id === premioId);
    if (!premio) {
      throw new Error('El premio seleccionado no existe en el catálogo.');
    }

    if (this.usePostgres && this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const pacRes = await client.query<{ puntos_salud: number }>(
          'SELECT COALESCE(puntos_salud, 0) AS puntos_salud FROM pacientes WHERE id = $1 FOR UPDATE',
          [pacienteId]
        );
        if (pacRes.rows.length === 0) {
          throw new Error('Paciente no encontrado.');
        }
        const saldoActual = Number(pacRes.rows[0].puntos_salud || 0);
        if (saldoActual < premio.costo_puntos) {
          throw new Error(
            `Puntos insuficientes. Tienes ${saldoActual} pts y este premio requiere ${premio.costo_puntos} pts.`
          );
        }

        const countRes = await client.query<{ total: string }>('SELECT COUNT(*) AS total FROM canjes_premios');
        const codigoCupon = generarCodigoCupon(Number(countRes.rows[0].total) + 1);

        await client.query(
          'UPDATE pacientes SET puntos_salud = puntos_salud - $1 WHERE id = $2',
          [premio.costo_puntos, pacienteId]
        );
        await client.query(
          `INSERT INTO movimientos_puntos (paciente_id, tipo, puntos, descripcion)
           VALUES ($1, 'canje', $2, $3)`,
          [pacienteId, -premio.costo_puntos, `Canje de premio: ${premio.nombre} (${codigoCupon})`]
        );
        const canjeRes = await client.query<CanjePremio>(
          `INSERT INTO canjes_premios (paciente_id, codigo_cupon, premio_id, premio_nombre, puntos_costo, estado)
           VALUES ($1, $2, $3, $4, $5, 'Activo')
           RETURNING id, paciente_id, codigo_cupon, premio_id, premio_nombre, puntos_costo, estado,
                     TO_CHAR(creado_en, 'YYYY-MM-DD"T"HH24:MI:SS"Z"') AS creado_en`,
          [pacienteId, codigoCupon, premio.id, premio.nombre, premio.costo_puntos]
        );

        await client.query('COMMIT');
        return canjeRes.rows[0];
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    const state = this.loadLocal();
    const pac = state.pacientes.find((p) => p.id === pacienteId);
    if (!pac) throw new Error('Paciente no encontrado.');
    const saldoActual = Number(pac.puntos_salud ?? 0);
    if (saldoActual < premio.costo_puntos) {
      throw new Error(
        `Puntos insuficientes. Tienes ${saldoActual} pts y este premio requiere ${premio.costo_puntos} pts.`
      );
    }

    pac.puntos_salud = saldoActual - premio.costo_puntos;
    const nextCanjeId = state.canjes_premios.reduce((m, c) => Math.max(m, c.id), 0) + 1;
    const codigoCupon = generarCodigoCupon(nextCanjeId);
    const canje: CanjePremio = {
      id: nextCanjeId,
      paciente_id: pacienteId,
      codigo_cupon: codigoCupon,
      premio_id: premio.id,
      premio_nombre: premio.nombre,
      puntos_costo: premio.costo_puntos,
      estado: 'Activo',
      creado_en: new Date().toISOString(),
    };
    state.canjes_premios.push(canje);

    const nextMovId = state.movimientos_puntos.reduce((m, x) => Math.max(m, x.id), 0) + 1;
    state.movimientos_puntos.push({
      id: nextMovId,
      paciente_id: pacienteId,
      pago_id: null,
      tipo: 'canje',
      puntos: -premio.costo_puntos,
      descripcion: `Canje de premio: ${premio.nombre} (${codigoCupon})`,
      creado_en: new Date().toISOString(),
    });
    this.saveLocal();
    return canje;
  }

  async getHistorialServiciosByPaciente(pacienteId: number): Promise<ServicioHistorialItem[]> {
    if (this.usePostgres && this.pool) {
      const res = await this.pool.query<{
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
        piezas_json: string | null;
        monto_pen: number;
        estado_pago: 'Pendiente' | 'Pagado' | 'Sin orden';
        numero_comprobante: string | null;
      }>(
        `SELECT
           c.id AS cita_id,
           c.codigo AS codigo_cita,
           TO_CHAR(COALESCE(h.fecha, c.fecha), 'YYYY-MM-DD') AS fecha_atencion,
           c.hora,
           s.nombre AS servicio_nombre,
           s.categoria AS servicio_categoria,
           u.nombre AS odontologo_nombre,
           c.estado AS estado_cita,
           h.diagnostico,
           h.tratamiento_realizado,
           h.observaciones,
           h.receta,
           h.piezas_json,
           COALESCE(pg.monto_pen, s.precio_pen)::float8 AS monto_pen,
           COALESCE(pg.estado, 'Sin orden') AS estado_pago,
           pg.numero_comprobante
         FROM citas c
         JOIN servicios s ON s.id = c.servicio_id
         JOIN usuarios u ON u.id = c.odontologo_id
         LEFT JOIN historias_clinicas h ON h.cita_id = c.id
         LEFT JOIN pagos pg ON pg.cita_id = c.id
         WHERE c.paciente_id = $1
         ORDER BY c.fecha DESC, c.hora DESC, c.id DESC`,
        [pacienteId]
      );

      return res.rows.map((r) => ({
        cita_id: r.cita_id,
        codigo_cita: r.codigo_cita,
        fecha_atencion: r.fecha_atencion,
        hora: r.hora,
        servicio_nombre: r.servicio_nombre,
        servicio_categoria: r.servicio_categoria,
        odontologo_nombre: r.odontologo_nombre,
        estado_cita: r.estado_cita,
        diagnostico: r.diagnostico,
        tratamiento_realizado: r.tratamiento_realizado,
        observaciones: r.observaciones,
        receta: r.receta,
        piezas: r.piezas_json ? (JSON.parse(r.piezas_json) as ToothFinding[]) : [],
        monto_pen: Number(r.monto_pen || 0),
        estado_pago: r.estado_pago,
        numero_comprobante: r.numero_comprobante,
      }));
    }

    const state = this.loadLocal();
    return state.citas
      .filter((c) => c.paciente_id === pacienteId)
      .sort((a, b) => `${b.fecha} ${b.hora}`.localeCompare(`${a.fecha} ${a.hora}`))
      .map((c) => {
        const srv = state.servicios.find((s) => s.id === c.servicio_id);
        const odo = state.usuarios.find((u) => u.id === c.odontologo_id);
        const hist = state.historias.find((h) => h.cita_id === c.id);
        const pago = state.pagos.find((pg) => pg.cita_id === c.id);
        return {
          cita_id: c.id,
          codigo_cita: c.codigo,
          fecha_atencion: hist?.fecha || c.fecha,
          hora: c.hora,
          servicio_nombre: srv?.nombre || 'Servicio dental',
          servicio_categoria: srv?.categoria || 'General',
          odontologo_nombre: odo?.nombre || 'Odontólogo',
          estado_cita: c.estado,
          diagnostico: hist?.diagnostico || null,
          tratamiento_realizado: hist?.tratamiento_realizado || null,
          observaciones: hist?.observaciones || null,
          receta: hist?.receta || null,
          piezas: hist?.piezas || [],
          monto_pen: Number(pago?.monto_pen ?? srv?.precio_pen ?? 0),
          estado_pago: pago?.estado || 'Sin orden',
          numero_comprobante: pago?.numero_comprobante || null,
        };
      });
  }

  async createOrUpdatePaciente(input: {
    dni: string;
    nombres: string;
    telefono: string;
    correo?: string;
    fecha_nacimiento?: string;
    alergias?: string;
  }): Promise<Paciente> {
    if (this.usePostgres && this.pool) {
      const existing = await this.getPacienteByDni(input.dni);
      if (existing) {
        const res = await this.pool.query<Paciente>(
          `UPDATE pacientes SET nombres = $1, telefono = $2, correo = COALESCE($3, correo), alergias = COALESCE($4, alergias)
           WHERE id = $5 RETURNING *`,
          [input.nombres.trim(), input.telefono.trim(), input.correo?.trim() || null, input.alergias?.trim() || null, existing.id]
        );
        return res.rows[0];
      }
      const res = await this.pool.query<Paciente>(
        `INSERT INTO pacientes (dni, nombres, telefono, correo, fecha_nacimiento, alergias, puntos_salud, racha_semestral)
         VALUES ($1, $2, $3, $4, $5, $6, 10, 0) RETURNING *`,
        [
          input.dni.trim(),
          input.nombres.trim(),
          input.telefono.trim(),
          input.correo?.trim() || '',
          input.fecha_nacimiento || null,
          input.alergias?.trim() || 'Ninguna reportada',
        ]
      );
      await this.pool.query(
        `INSERT INTO movimientos_puntos (paciente_id, tipo, puntos, descripcion)
         VALUES ($1, 'bienvenida', 10, 'Bono de bienvenida a Racha de Salud OdontoFlow')`,
        [res.rows[0].id]
      );
      return res.rows[0];
    }

    const state = this.loadLocal();
    const existing = state.pacientes.find((p) => p.dni === input.dni.trim());
    if (existing) {
      existing.nombres = input.nombres.trim();
      existing.telefono = input.telefono.trim();
      if (input.correo !== undefined) existing.correo = input.correo.trim();
      if (input.alergias !== undefined && input.alergias.trim()) existing.alergias = input.alergias.trim();
      this.saveLocal();
      return existing;
    }
    const nextId = state.pacientes.reduce((max, p) => Math.max(max, p.id), 0) + 1;
    const created: Paciente = {
      id: nextId,
      dni: input.dni.trim(),
      nombres: input.nombres.trim(),
      telefono: input.telefono.trim(),
      correo: input.correo?.trim() || '',
      fecha_nacimiento: input.fecha_nacimiento || '',
      alergias: input.alergias?.trim() || 'Ninguna reportada',
      puntos_salud: 10,
      racha_semestral: 0,
      ultima_limpieza_fecha: null,
      creado_en: new Date().toISOString(),
    };
    state.pacientes.push(created);
    const nextMovId = state.movimientos_puntos.reduce((m, x) => Math.max(m, x.id), 0) + 1;
    state.movimientos_puntos.push({
      id: nextMovId,
      paciente_id: nextId,
      pago_id: null,
      tipo: 'bienvenida',
      puntos: 10,
      descripcion: 'Bono de bienvenida a Racha de Salud OdontoFlow',
      creado_en: new Date().toISOString(),
    });
    this.saveLocal();
    return created;
  }

  async getCitas(filters?: { fecha?: string; estado?: string; dni?: string; odontologo_id?: number }): Promise<Cita[]> {
    if (this.usePostgres && this.pool) {
      const res = await this.pool.query<Cita>(`
        SELECT c.id, c.codigo, c.paciente_id, c.odontologo_id, c.servicio_id,
               TO_CHAR(c.fecha, 'YYYY-MM-DD') AS fecha,
               c.hora, c.estado, c.hora_llegada, c.motivo, c.recordatorio_enviado, c.creado_en,
               p.nombres AS paciente_nombre, p.dni AS paciente_dni, p.telefono AS paciente_telefono,
               p.correo AS paciente_correo, p.alergias AS paciente_alergias, u.nombre AS odontologo_nombre,
               s.nombre AS servicio_nombre, s.categoria AS servicio_categoria,
               s.precio_pen::float8 AS servicio_precio, s.duracion_min AS servicio_duracion
        FROM citas c
        JOIN pacientes p ON p.id = c.paciente_id
        JOIN usuarios u ON u.id = c.odontologo_id
        JOIN servicios s ON s.id = c.servicio_id
        ORDER BY c.fecha DESC, c.hora DESC
      `);
      return res.rows.filter((c) => {
        if (filters?.fecha && String(c.fecha).slice(0, 10) !== filters.fecha) return false;
        if (filters?.estado && filters.estado !== 'Todas' && c.estado !== filters.estado) return false;
        if (filters?.dni && c.paciente_dni !== filters.dni) return false;
        if (filters?.odontologo_id && c.odontologo_id !== filters.odontologo_id) return false;
        return true;
      });
    }

    const state = this.loadLocal();
    return this.enrichCitas(state).filter((c) => {
      if (filters?.fecha && c.fecha !== filters.fecha) return false;
      if (filters?.estado && filters.estado !== 'Todas' && c.estado !== filters.estado) return false;
      if (filters?.dni && c.paciente_dni !== filters.dni) return false;
      if (filters?.odontologo_id && c.odontologo_id !== filters.odontologo_id) return false;
      return true;
    });
  }

  async createCita(input: {
    paciente_id: number;
    odontologo_id: number;
    servicio_id: number;
    fecha: string;
    hora: string;
    motivo: string;
  }): Promise<Cita> {
    const todasCitas = await this.getCitas();
    if (hayCruceDeHorario(todasCitas, input.odontologo_id, input.fecha, input.hora)) {
      throw new Error('El odontólogo seleccionado ya tiene una cita reservada en esa fecha y hora.');
    }

    if (this.usePostgres && this.pool) {
      const countRes = await this.pool.query<{ total: string }>('SELECT COUNT(*) AS total FROM citas');
      const siguiente = Number(countRes.rows[0].total) + 1;
      const codigo = generarCodigoCita(siguiente, input.fecha);
      const res = await this.pool.query<Cita>(
        `INSERT INTO citas (codigo, paciente_id, odontologo_id, servicio_id, fecha, hora, estado, motivo)
         VALUES ($1, $2, $3, $4, $5, $6, 'Programada', $7) RETURNING *`,
        [codigo, input.paciente_id, input.odontologo_id, input.servicio_id, input.fecha, input.hora, input.motivo.trim()]
      );
      const list = await this.getCitas();
      return list.find((c) => c.id === res.rows[0].id)!;
    }

    const state = this.loadLocal();
    const nextId = state.citas.reduce((max, c) => Math.max(max, c.id), 0) + 1;
    const newCita: Cita = {
      id: nextId,
      codigo: generarCodigoCita(nextId, input.fecha),
      paciente_id: input.paciente_id,
      odontologo_id: input.odontologo_id,
      servicio_id: input.servicio_id,
      fecha: input.fecha,
      hora: input.hora,
      estado: 'Programada',
      hora_llegada: null,
      motivo: input.motivo.trim(),
      recordatorio_enviado: false,
      creado_en: new Date().toISOString(),
    };
    state.citas.push(newCita);
    this.saveLocal();
    return this.enrichCitas(state).find((c) => c.id === newCita.id)!;
  }

  async updateCitaEstado(citaId: number, nuevoEstado: AppointmentStatus): Promise<Cita> {
    if (this.usePostgres && this.pool) {
      const currentRes = await this.pool.query<Cita>('SELECT * FROM citas WHERE id = $1', [citaId]);
      const actual = currentRes.rows[0];
      if (!actual) throw new Error('Cita no encontrada.');
      if (!puedeCambiarEstado(actual.estado, nuevoEstado)) {
        throw new Error(`No se puede cambiar el estado de "${actual.estado}" a "${nuevoEstado}".`);
      }
      if (nuevoEstado === 'En Espera') {
        await this.pool.query(
          'UPDATE citas SET estado = $1, hora_llegada = COALESCE(hora_llegada, CURRENT_TIMESTAMP) WHERE id = $2',
          [nuevoEstado, citaId]
        );
      } else {
        await this.pool.query('UPDATE citas SET estado = $1 WHERE id = $2', [nuevoEstado, citaId]);
      }
      const list = await this.getCitas();
      return list.find((c) => c.id === citaId)!;
    }

    const state = this.loadLocal();
    const cita = state.citas.find((c) => c.id === citaId);
    if (!cita) throw new Error('Cita no encontrada.');
    if (!puedeCambiarEstado(cita.estado, nuevoEstado)) {
      throw new Error(`No se puede cambiar el estado de "${cita.estado}" a "${nuevoEstado}".`);
    }
    cita.estado = nuevoEstado;
    if (nuevoEstado === 'En Espera' && !cita.hora_llegada) {
      cita.hora_llegada = new Date().toISOString();
    }
    this.saveLocal();
    return this.enrichCitas(state).find((c) => c.id === citaId)!;
  }

  async markReminderSent(citaId: number): Promise<void> {
    if (this.usePostgres && this.pool) {
      await this.pool.query('UPDATE citas SET recordatorio_enviado = TRUE WHERE id = $1', [citaId]);
      return;
    }
    const state = this.loadLocal();
    const cita = state.citas.find((c) => c.id === citaId);
    if (cita) {
      cita.recordatorio_enviado = true;
      this.saveLocal();
    }
  }

  async getHistoriasByPaciente(pacienteId: number): Promise<HistoriaClinica[]> {
    if (this.usePostgres && this.pool) {
      const res = await this.pool.query<HistoriaClinica & { piezas_json: string }>(
        `SELECT h.id, h.cita_id, h.paciente_id, h.odontologo_id,
                TO_CHAR(h.fecha, 'YYYY-MM-DD') AS fecha,
                h.diagnostico, h.tratamiento_realizado, h.receta, h.piezas_json, h.observaciones, h.creado_en,
                u.nombre AS odontologo_nombre
         FROM historias_clinicas h
         JOIN usuarios u ON u.id = h.odontologo_id
         WHERE h.paciente_id = $1
         ORDER BY h.fecha DESC, h.id DESC`,
        [pacienteId]
      );
      return res.rows.map((r) => ({
        ...r,
        piezas: JSON.parse(r.piezas_json || '[]') as ToothFinding[],
      }));
    }

    const state = this.loadLocal();
    return state.historias
      .filter((h) => h.paciente_id === pacienteId)
      .map((h) => ({
        ...h,
        odontologo_nombre: state.usuarios.find((u) => u.id === h.odontologo_id)?.nombre || 'Odontólogo',
      }))
      .sort((a, b) => b.id - a.id);
  }

  async registrarAtencionClinica(input: {
    cita_id: number;
    diagnostico: string;
    tratamiento_realizado: string;
    receta: string;
    piezas: ToothFinding[];
    observaciones: string;
    monto_extra_pen?: number;
    nota_cobro?: string;
  }): Promise<{ cita: Cita; historia: HistoriaClinica; pago: Pago }> {
    const citas = await this.getCitas();
    const cita = citas.find((c) => c.id === input.cita_id);
    if (!cita) throw new Error('La cita seleccionada no existe.');
    if (cita.estado === 'Cancelada') throw new Error('No se puede atender una cita cancelada.');

    const orden = calcularTotalOrdenCobro(
      Number(cita.servicio_precio ?? 50),
      Number(input.monto_extra_pen || 0)
    );
    const concepto = `${cita.servicio_nombre} (${cita.codigo})`;
    const notaCobro =
      input.nota_cobro?.trim() ||
      (orden.adicional > 0
        ? `Incluye procedimiento adicional de consultorio (+S/ ${orden.adicional.toFixed(2)}).`
        : 'Tarifa estándar del servicio atendido.');

    if (this.usePostgres && this.pool) {
      await this.pool.query("UPDATE citas SET estado = 'Atendida' WHERE id = $1", [cita.id]);
      const histRes = await this.pool.query<HistoriaClinica>(
        `INSERT INTO historias_clinicas (cita_id, paciente_id, odontologo_id, fecha, diagnostico, tratamiento_realizado, receta, piezas_json, observaciones)
         VALUES ($1, $2, $3, CURRENT_DATE, $4, $5, $6, $7, $8) RETURNING *`,
        [
          cita.id,
          cita.paciente_id,
          cita.odontologo_id,
          input.diagnostico.trim(),
          input.tratamiento_realizado.trim(),
          input.receta.trim(),
          JSON.stringify(input.piezas),
          input.observaciones.trim(),
        ]
      );

      let pagoRes = await this.pool.query<Pago>('SELECT * FROM pagos WHERE cita_id = $1', [cita.id]);
      if (pagoRes.rows.length === 0) {
        pagoRes = await this.pool.query<Pago>(
          `INSERT INTO pagos (cita_id, paciente_id, odontologo_id, concepto, monto_base_pen, monto_adicional_pen, monto_pen, nota_cobro, estado)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 'Pendiente') RETURNING *`,
          [
            cita.id,
            cita.paciente_id,
            cita.odontologo_id,
            concepto,
            orden.base,
            orden.adicional,
            orden.total,
            notaCobro,
          ]
        );
      }

      const updatedCitas = await this.getCitas();
      const updatedCita = updatedCitas.find((c) => c.id === cita.id)!;
      const historias = await this.getHistoriasByPaciente(cita.paciente_id);
      return {
        cita: updatedCita,
        historia: historias.find((h) => h.id === histRes.rows[0].id)!,
        pago: pagoRes.rows[0],
      };
    }

    const state = this.loadLocal();
    const rawCita = state.citas.find((c) => c.id === cita.id)!;
    rawCita.estado = 'Atendida';

    const nextHistId = state.historias.reduce((max, h) => Math.max(max, h.id), 0) + 1;
    const nuevaHistoria: HistoriaClinica = {
      id: nextHistId,
      cita_id: cita.id,
      paciente_id: cita.paciente_id,
      odontologo_id: cita.odontologo_id,
      fecha: getTodayIso(),
      diagnostico: input.diagnostico.trim(),
      tratamiento_realizado: input.tratamiento_realizado.trim(),
      receta: input.receta.trim(),
      piezas: input.piezas,
      observaciones: input.observaciones.trim(),
      creado_en: new Date().toISOString(),
    };
    state.historias.push(nuevaHistoria);

    let pago = state.pagos.find((p) => p.cita_id === cita.id);
    if (!pago) {
      const nextPagoId = state.pagos.reduce((max, p) => Math.max(max, p.id), 0) + 1;
      pago = {
        id: nextPagoId,
        numero_comprobante: null,
        cita_id: cita.id,
        paciente_id: cita.paciente_id,
        odontologo_id: cita.odontologo_id,
        concepto,
        monto_base_pen: orden.base,
        monto_adicional_pen: orden.adicional,
        monto_pen: orden.total,
        nota_cobro: notaCobro,
        monto_usd: null,
        tipo_cambio_usado: null,
        metodo_pago: null,
        estado: 'Pendiente',
        fecha_pago: null,
        creado_en: new Date().toISOString(),
      };
      state.pagos.push(pago);
    }

    this.saveLocal();
    return {
      cita: this.enrichCitas(state).find((c) => c.id === cita.id)!,
      historia: {
        ...nuevaHistoria,
        odontologo_nombre: cita.odontologo_nombre,
      },
      pago,
    };
  }

  async getPagos(): Promise<Pago[]> {
    if (this.usePostgres && this.pool) {
      const res = await this.pool.query<Pago>(
        `SELECT pg.*,
                p.nombres AS paciente_nombre,
                p.dni AS paciente_dni,
                p.telefono AS paciente_telefono,
                COALESCE(p.puntos_salud, 10) AS paciente_puntos_actuales,
                u.nombre AS odontologo_nombre,
                pg.monto_base_pen::float8 AS monto_base_pen,
                pg.monto_adicional_pen::float8 AS monto_adicional_pen,
                pg.monto_pen::float8 AS monto_pen,
                pg.monto_usd::float8 AS monto_usd,
                pg.tipo_cambio_usado::float8 AS tipo_cambio_usado,
                COALESCE((SELECT SUM(mp.puntos) FROM movimientos_puntos mp WHERE mp.pago_id = pg.id AND mp.puntos > 0), 0)::int AS puntos_ganados_visita
         FROM pagos pg
         JOIN pacientes p ON p.id = pg.paciente_id
         LEFT JOIN usuarios u ON u.id = pg.odontologo_id
         ORDER BY pg.estado ASC, pg.id DESC`
      );
      return res.rows.map((row) => ({
        ...row,
        paciente_nivel: calcularNivelSalud(row.paciente_puntos_actuales ?? 10).nivel,
      }));
    }

    const state = this.loadLocal();
    return state.pagos
      .map((pg) => {
        const pac = state.pacientes.find((p) => p.id === pg.paciente_id);
        const odo = state.usuarios.find((u) => u.id === pg.odontologo_id);
        const puntosVisita = state.movimientos_puntos
          .filter((m) => m.pago_id === pg.id && m.puntos > 0)
          .reduce((sum, m) => sum + m.puntos, 0);
        const puntosActuales = Number(pac?.puntos_salud ?? 10);
        return {
          ...pg,
          monto_base_pen: pg.monto_base_pen ?? pg.monto_pen,
          monto_adicional_pen: pg.monto_adicional_pen ?? 0,
          paciente_nombre: pac?.nombres || 'Paciente',
          paciente_dni: pac?.dni || '',
          paciente_telefono: pac?.telefono || '',
          paciente_puntos_actuales: puntosActuales,
          paciente_nivel: calcularNivelSalud(puntosActuales).nivel,
          puntos_ganados_visita: puntosVisita,
          odontologo_nombre: odo?.nombre || 'Odontólogo',
        };
      })
      .sort((a, b) => {
        if (a.estado !== b.estado) return a.estado === 'Pendiente' ? -1 : 1;
        return b.id - a.id;
      });
  }

  async registrarPago(input: {
    pago_id: number;
    metodo_pago: PaymentMethod;
    tipo_cambio_usado: number;
    monto_usd: number;
  }): Promise<Pago> {
    const hoyIso = getTodayIso();

    if (this.usePostgres && this.pool) {
      const client = await this.pool.connect();
      try {
        await client.query('BEGIN');
        const pagoRes = await client.query<{
          id: number;
          cita_id: number;
          paciente_id: number;
          estado: string;
        }>('SELECT id, cita_id, paciente_id, estado FROM pagos WHERE id = $1 FOR UPDATE', [input.pago_id]);
        const pagoRow = pagoRes.rows[0];
        if (!pagoRow) throw new Error('Registro de cobro no encontrado.');
        if (pagoRow.estado === 'Pagado') {
          throw new Error('Esta orden ya fue cobrada anteriormente.');
        }

        const countRes = await client.query<{ total: string }>(
          "SELECT COUNT(*) AS total FROM pagos WHERE estado = 'Pagado'"
        );
        const numeroComprobante = generarNumeroComprobante(Number(countRes.rows[0].total) + 1);

        await client.query(
          `UPDATE pagos SET estado = 'Pagado', metodo_pago = $1, tipo_cambio_usado = $2,
           monto_usd = $3, numero_comprobante = $4, fecha_pago = CURRENT_TIMESTAMP
           WHERE id = $5`,
          [input.metodo_pago, input.tipo_cambio_usado, input.monto_usd, numeroComprobante, input.pago_id]
        );

        const srvRes = await client.query<{ nombre: string; categoria: string }>(
          `SELECT s.nombre, s.categoria
           FROM citas c
           JOIN servicios s ON s.id = c.servicio_id
           WHERE c.id = $1`,
          [pagoRow.cita_id]
        );
        const pacRes = await client.query<{
          ultima_limpieza_fecha: string | null;
        }>(
          `SELECT TO_CHAR(ultima_limpieza_fecha, 'YYYY-MM-DD') AS ultima_limpieza_fecha
           FROM pacientes WHERE id = $1 FOR UPDATE`,
          [pagoRow.paciente_id]
        );

        const srv = srvRes.rows[0] || { nombre: 'Atención dental', categoria: 'General' };
        const ultimaLimpieza = pacRes.rows[0]?.ultima_limpieza_fecha || null;
        const puntosCalc = calcularPuntosVisita({
          categoria: srv.categoria,
          servicioNombre: srv.nombre,
          ultimaLimpiezaFecha: ultimaLimpieza,
          fechaPagoIso: hoyIso,
        });

        await client.query(
          `INSERT INTO movimientos_puntos (paciente_id, pago_id, tipo, puntos, descripcion)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            pagoRow.paciente_id,
            pagoRow.id,
            puntosCalc.esPrevencion ? 'prevencion' : 'tratamiento',
            puntosCalc.puntosBase,
            `${srv.nombre} (${numeroComprobante})`,
          ]
        );

        if (puntosCalc.puntosBonoPuntualidad > 0) {
          await client.query(
            `INSERT INTO movimientos_puntos (paciente_id, pago_id, tipo, puntos, descripcion)
             VALUES ($1, $2, 'puntualidad', $3, $4)`,
            [
              pagoRow.paciente_id,
              pagoRow.id,
              puntosCalc.puntosBonoPuntualidad,
              `Bono puntualidad semestral (+1 racha · ${numeroComprobante})`,
            ]
          );
        }

        await client.query(
          `UPDATE pacientes
           SET puntos_salud = COALESCE(puntos_salud, 10) + $1,
               racha_semestral = COALESCE(racha_semestral, 0) + $2,
               ultima_limpieza_fecha = CASE WHEN $3 THEN CURRENT_DATE ELSE ultima_limpieza_fecha END
           WHERE id = $4`,
          [
            puntosCalc.totalPuntos,
            puntosCalc.incrementaRacha ? 1 : 0,
            puntosCalc.actualizaUltimaLimpieza,
            pagoRow.paciente_id,
          ]
        );

        await client.query('COMMIT');
        const list = await this.getPagos();
        return list.find((p) => p.id === input.pago_id)!;
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
    }

    const state = this.loadLocal();
    const pago = state.pagos.find((p) => p.id === input.pago_id);
    if (!pago) throw new Error('Registro de cobro no encontrado.');
    if (pago.estado === 'Pagado') {
      throw new Error('Esta orden ya fue cobrada anteriormente.');
    }

    const pagadosCount = state.pagos.filter((p) => p.estado === 'Pagado').length;
    const numeroComprobante = generarNumeroComprobante(pagadosCount + 1);
    pago.estado = 'Pagado';
    pago.metodo_pago = input.metodo_pago;
    pago.tipo_cambio_usado = input.tipo_cambio_usado;
    pago.monto_usd = input.monto_usd;
    pago.numero_comprobante = numeroComprobante;
    pago.fecha_pago = new Date().toISOString();

    const cita = state.citas.find((c) => c.id === pago.cita_id);
    const srv = state.servicios.find((s) => s.id === cita?.servicio_id);
    const pac = state.pacientes.find((p) => p.id === pago.paciente_id);

    if (pac) {
      const puntosCalc = calcularPuntosVisita({
        categoria: srv?.categoria || 'General',
        servicioNombre: srv?.nombre || pago.concepto,
        ultimaLimpiezaFecha: pac.ultima_limpieza_fecha || null,
        fechaPagoIso: hoyIso,
      });

      pac.puntos_salud = Number(pac.puntos_salud ?? 10) + puntosCalc.totalPuntos;
      if (puntosCalc.incrementaRacha) {
        pac.racha_semestral = Number(pac.racha_semestral ?? 0) + 1;
      }
      if (puntosCalc.actualizaUltimaLimpieza) {
        pac.ultima_limpieza_fecha = hoyIso;
      }

      const nextMovId = state.movimientos_puntos.reduce((m, x) => Math.max(m, x.id), 0) + 1;
      state.movimientos_puntos.push({
        id: nextMovId,
        paciente_id: pac.id,
        pago_id: pago.id,
        tipo: puntosCalc.esPrevencion ? 'prevencion' : 'tratamiento',
        puntos: puntosCalc.puntosBase,
        descripcion: `${srv?.nombre || pago.concepto} (${numeroComprobante})`,
        creado_en: pago.fecha_pago,
      });

      if (puntosCalc.puntosBonoPuntualidad > 0) {
        state.movimientos_puntos.push({
          id: nextMovId + 1,
          paciente_id: pac.id,
          pago_id: pago.id,
          tipo: 'puntualidad',
          puntos: puntosCalc.puntosBonoPuntualidad,
          descripcion: `Bono puntualidad semestral (+1 racha · ${numeroComprobante})`,
          creado_en: pago.fecha_pago,
        });
      }
    }

    this.saveLocal();
    const list = await this.getPagos();
    return list.find((p) => p.id === input.pago_id)!;
  }
}

export const db = new ClinicRepository();
