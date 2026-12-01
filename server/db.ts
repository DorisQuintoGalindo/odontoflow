import fs from 'node:fs';
import path from 'node:path';
import { Pool } from 'pg';
import type {
  AppointmentStatus,
  AuthUser,
  Cita,
  HistoriaClinica,
  Paciente,
  Pago,
  PaymentMethod,
  Servicio,
  ServicioHistorialItem,
  ToothFinding,
  Usuario,
} from '../src/types/clinic';
import {
  calcularTotalOrdenCobro,
  generarCodigoCita,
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
}

const DATA_FILE = path.resolve(process.cwd(), 'database', 'local-data.json');

// Hashes bcrypt de credenciales de prueba (Doctor2026!, Recepcion2026!, Paciente2026!)
const HASH_DOCTOR_DEMO = '$2b$10$sGbHh6CaSybDywNGfITi/OrKUkmyXYdub9MvmXHBH176nmQXLoNTa';
const HASH_RECEPCION_DEMO = '$2b$10$qR/llEKj0TfGCGNMtbbBu.vhp08l2xNh0sKi9w3gM8FCOSjJmV3gq';
const HASH_PACIENTE_DEMO = '$2b$10$JVdxy0.BY4B5P3PzcdtXwePk23b/YMASgsaZlzycunUYeTuhazxCu';

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

function buildInitialSeed(): LocalDatabaseState {
  const hoy = getTodayIso();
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
    servicios: [
      {
        id: 1,
        nombre: 'Consulta y Diagnóstico Integral',
        categoria: 'Diagnóstico',
        duracion_min: 30,
        precio_pen: 50,
        activo: true,
      },
      {
        id: 2,
        nombre: 'Profilaxis y Limpieza Ultrasónica',
        categoria: 'Prevención',
        duracion_min: 45,
        precio_pen: 110,
        activo: true,
      },
      {
        id: 3,
        nombre: 'Curación con Resina Estética',
        categoria: 'Operatoria',
        duracion_min: 45,
        precio_pen: 140,
        activo: true,
      },
      {
        id: 4,
        nombre: 'Endodoncia Unirradicular',
        categoria: 'Endodoncia',
        duracion_min: 60,
        precio_pen: 320,
        activo: true,
      },
      {
        id: 5,
        nombre: 'Extracción Dental Simple',
        categoria: 'Cirugía',
        duracion_min: 40,
        precio_pen: 120,
        activo: true,
      },
      {
        id: 6,
        nombre: 'Blanqueamiento Dental LED',
        categoria: 'Estética',
        duracion_min: 60,
        precio_pen: 380,
        activo: true,
      },
    ],
    pacientes: [
      {
        id: 1,
        dni: '72485190',
        nombres: 'Mateo Huamán Salazar',
        telefono: '964215870',
        correo: 'mateo.huaman@correo.pe',
        fecha_nacimiento: '1996-05-14',
        alergias: 'Ninguna reportada',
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
          ALTER TABLE citas ADD COLUMN IF NOT EXISTS hora_llegada TIMESTAMP;
          ALTER TABLE pagos
            ADD COLUMN IF NOT EXISTS odontologo_id INTEGER REFERENCES usuarios(id),
            ADD COLUMN IF NOT EXISTS monto_base_pen NUMERIC(10, 2) NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS monto_adicional_pen NUMERIC(10, 2) NOT NULL DEFAULT 0,
            ADD COLUMN IF NOT EXISTS nota_cobro TEXT;
          UPDATE pagos SET monto_base_pen = monto_pen WHERE monto_base_pen = 0 AND monto_pen > 0;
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
      this.migrateLocalAuth();
    } else {
      this.localState = buildInitialSeed();
      this.saveLocal();
    }
    return this.localState;
  }

  private migrateLocalAuth(): void {
    if (!this.localState) return;
    let changed = false;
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

        const pacExist = await client.query('SELECT id FROM pacientes WHERE dni = $1', [cleanDni]);
        if (pacExist.rows.length > 0) {
          await client.query(
            'UPDATE pacientes SET nombres = $1, telefono = $2, correo = $3 WHERE dni = $4',
            [nombreCompleto, cleanTel, cleanCorreo, cleanDni]
          );
        } else {
          await client.query(
            `INSERT INTO pacientes (dni, nombres, telefono, correo, alergias)
             VALUES ($1, $2, $3, $4, 'Ninguna reportada')`,
            [cleanDni, nombreCompleto, cleanTel, cleanCorreo]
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
      if (q) {
        const res = await this.pool.query<Paciente>(
          'SELECT * FROM pacientes WHERE LOWER(nombres) LIKE $1 OR dni LIKE $1 ORDER BY id DESC',
          [`%${q}%`]
        );
        return res.rows;
      }
      const res = await this.pool.query<Paciente>('SELECT * FROM pacientes ORDER BY id DESC');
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
      const res = await this.pool.query<Paciente>('SELECT * FROM pacientes WHERE dni = $1', [dni.trim()]);
      return res.rows[0] || null;
    }
    const state = this.loadLocal();
    return state.pacientes.find((p) => p.dni === dni.trim()) || null;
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
        `INSERT INTO pacientes (dni, nombres, telefono, correo, fecha_nacimiento, alergias)
         VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
        [
          input.dni.trim(),
          input.nombres.trim(),
          input.telefono.trim(),
          input.correo?.trim() || '',
          input.fecha_nacimiento || null,
          input.alergias?.trim() || 'Ninguna reportada',
        ]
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
      creado_en: new Date().toISOString(),
    };
    state.pacientes.push(created);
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
               s.nombre AS servicio_nombre, s.precio_pen::float8 AS servicio_precio, s.duracion_min AS servicio_duracion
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
        `SELECT pg.*, p.nombres AS paciente_nombre, p.dni AS paciente_dni,
                u.nombre AS odontologo_nombre,
                pg.monto_base_pen::float8 AS monto_base_pen,
                pg.monto_adicional_pen::float8 AS monto_adicional_pen,
                pg.monto_pen::float8 AS monto_pen,
                pg.monto_usd::float8 AS monto_usd,
                pg.tipo_cambio_usado::float8 AS tipo_cambio_usado
         FROM pagos pg
         JOIN pacientes p ON p.id = pg.paciente_id
         LEFT JOIN usuarios u ON u.id = pg.odontologo_id
         ORDER BY pg.estado ASC, pg.id DESC`
      );
      return res.rows;
    }

    const state = this.loadLocal();
    return state.pagos
      .map((pg) => {
        const pac = state.pacientes.find((p) => p.id === pg.paciente_id);
        const odo = state.usuarios.find((u) => u.id === pg.odontologo_id);
        return {
          ...pg,
          monto_base_pen: pg.monto_base_pen ?? pg.monto_pen,
          monto_adicional_pen: pg.monto_adicional_pen ?? 0,
          paciente_nombre: pac?.nombres || 'Paciente',
          paciente_dni: pac?.dni || '',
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
    if (this.usePostgres && this.pool) {
      const countRes = await this.pool.query<{ total: string }>(
        "SELECT COUNT(*) AS total FROM pagos WHERE estado = 'Pagado'"
      );
      const numeroComprobante = generarNumeroComprobante(Number(countRes.rows[0].total) + 1);
      await this.pool.query(
        `UPDATE pagos SET estado = 'Pagado', metodo_pago = $1, tipo_cambio_usado = $2,
         monto_usd = $3, numero_comprobante = $4, fecha_pago = CURRENT_TIMESTAMP
         WHERE id = $5`,
        [input.metodo_pago, input.tipo_cambio_usado, input.monto_usd, numeroComprobante, input.pago_id]
      );
      const list = await this.getPagos();
      return list.find((p) => p.id === input.pago_id)!;
    }

    const state = this.loadLocal();
    const pago = state.pagos.find((p) => p.id === input.pago_id);
    if (!pago) throw new Error('Registro de cobro no encontrado.');
    const pagadosCount = state.pagos.filter((p) => p.estado === 'Pagado').length;
    pago.estado = 'Pagado';
    pago.metodo_pago = input.metodo_pago;
    pago.tipo_cambio_usado = input.tipo_cambio_usado;
    pago.monto_usd = input.monto_usd;
    pago.numero_comprobante = generarNumeroComprobante(pagadosCount + 1);
    pago.fecha_pago = new Date().toISOString();
    this.saveLocal();
    const list = await this.getPagos();
    return list.find((p) => p.id === input.pago_id)!;
  }
}

export const db = new ClinicRepository();
