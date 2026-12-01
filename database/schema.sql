-- =============================================================================
-- Script de Base de Datos PostgreSQL para OdontoFlow (Con Separación de Roles)
-- Compatible con PostgreSQL 14+, Neon y Supabase
-- =============================================================================

CREATE TABLE IF NOT EXISTS usuarios (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  rol VARCHAR(30) NOT NULL CHECK (rol IN ('Admin', 'Odontologo', 'Recepcionista')),
  especialidad VARCHAR(100),
  correo VARCHAR(120) UNIQUE NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pacientes (
  id SERIAL PRIMARY KEY,
  dni VARCHAR(15) UNIQUE NOT NULL,
  nombres VARCHAR(120) NOT NULL,
  telefono VARCHAR(20) NOT NULL,
  correo VARCHAR(120),
  fecha_nacimiento DATE,
  alergias TEXT DEFAULT 'Ninguna reportada',
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS servicios (
  id SERIAL PRIMARY KEY,
  nombre VARCHAR(120) NOT NULL,
  categoria VARCHAR(60) NOT NULL,
  duracion_min INTEGER NOT NULL DEFAULT 30,
  precio_pen NUMERIC(10, 2) NOT NULL CHECK (precio_pen >= 0),
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS citas (
  id SERIAL PRIMARY KEY,
  codigo VARCHAR(20) UNIQUE NOT NULL,
  paciente_id INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
  odontologo_id INTEGER NOT NULL REFERENCES usuarios(id),
  servicio_id INTEGER NOT NULL REFERENCES servicios(id),
  fecha DATE NOT NULL,
  hora VARCHAR(10) NOT NULL,
  estado VARCHAR(25) NOT NULL DEFAULT 'Programada'
    CHECK (estado IN ('Programada', 'En Espera', 'En Atencion', 'Atendida', 'Cancelada')),
  hora_llegada TIMESTAMP,
  motivo TEXT,
  recordatorio_enviado BOOLEAN NOT NULL DEFAULT FALSE,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS historias_clinicas (
  id SERIAL PRIMARY KEY,
  cita_id INTEGER REFERENCES citas(id) ON DELETE SET NULL,
  paciente_id INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
  odontologo_id INTEGER NOT NULL REFERENCES usuarios(id),
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  diagnostico TEXT NOT NULL,
  tratamiento_realizado TEXT NOT NULL,
  receta TEXT,
  piezas_json TEXT NOT NULL DEFAULT '[]',
  observaciones TEXT,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS pagos (
  id SERIAL PRIMARY KEY,
  numero_comprobante VARCHAR(30) UNIQUE,
  cita_id INTEGER NOT NULL REFERENCES citas(id) ON DELETE CASCADE,
  paciente_id INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
  odontologo_id INTEGER REFERENCES usuarios(id),
  concepto VARCHAR(180) NOT NULL,
  monto_base_pen NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (monto_base_pen >= 0),
  monto_adicional_pen NUMERIC(10, 2) NOT NULL DEFAULT 0 CHECK (monto_adicional_pen >= 0),
  monto_pen NUMERIC(10, 2) NOT NULL CHECK (monto_pen >= 0),
  nota_cobro TEXT,
  monto_usd NUMERIC(10, 2),
  tipo_cambio_usado NUMERIC(10, 4),
  metodo_pago VARCHAR(30) CHECK (metodo_pago IN ('Efectivo', 'Yape / Plin', 'Tarjeta', 'Transferencia')),
  estado VARCHAR(20) NOT NULL DEFAULT 'Pendiente' CHECK (estado IN ('Pendiente', 'Pagado')),
  fecha_pago TIMESTAMP,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_pacientes_dni ON pacientes(dni);
CREATE INDEX IF NOT EXISTS idx_citas_fecha ON citas(fecha);
CREATE INDEX IF NOT EXISTS idx_citas_estado ON citas(estado);
CREATE INDEX IF NOT EXISTS idx_pagos_estado ON pagos(estado);

INSERT INTO usuarios (nombre, rol, especialidad, correo) VALUES
  ('Dra. Valeria Mendoza', 'Odontologo', 'Odontología General y Estética', 'valeria.mendoza@odontoflow.pe'),
  ('Dr. Carlos Paredes', 'Odontologo', 'Ortodoncia y Endodoncia', 'carlos.paredes@odontoflow.pe'),
  ('Lucía Quispe', 'Recepcionista', 'Atención al Paciente y Caja', 'recepcion@odontoflow.pe'),
  ('Doris Quinto', 'Admin', 'Administración General', 'admin@odontoflow.pe')
ON CONFLICT (correo) DO NOTHING;

INSERT INTO servicios (nombre, categoria, duracion_min, precio_pen) VALUES
  ('Consulta y Diagnóstico Integral', 'Diagnóstico', 30, 50.00),
  ('Profilaxis y Limpieza Ultrasónica', 'Prevención', 45, 110.00),
  ('Curación con Resina Estética', 'Operatoria', 45, 140.00),
  ('Endodoncia Unirradicular', 'Endodoncia', 60, 320.00),
  ('Extracción Dental Simple', 'Cirugía', 40, 120.00),
  ('Blanqueamiento Dental LED', 'Estética', 60, 380.00);
