-- =============================================================================
-- MIGRACIÓN V2: AMPLIACIÓN DE SERVICIOS + GAMIFICACIÓN "RACHA DE SALUD"
-- Ejecutar directamente en el SQL Editor de Neon (PostgreSQL).
-- Es 100% idempotente: no duplica servicios ni sobrescribe historial existente.
-- =============================================================================

-- 1. Ampliación del catálogo de servicios odontológicos (10 nuevos tratamientos en PEN)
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
  SELECT 1
  FROM servicios s
  WHERE LOWER(BTRIM(s.nombre)) = LOWER(BTRIM(v.nombre))
);

-- 2. Columnas de "Racha de Salud" en la tabla pacientes
ALTER TABLE pacientes
  ADD COLUMN IF NOT EXISTS puntos_salud INTEGER NOT NULL DEFAULT 10,
  ADD COLUMN IF NOT EXISTS racha_semestral INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ultima_limpieza_fecha DATE;

-- 3. Tabla de movimientos de puntos (auditoría de abonos y canjes)
CREATE TABLE IF NOT EXISTS movimientos_puntos (
  id SERIAL PRIMARY KEY,
  paciente_id INTEGER NOT NULL REFERENCES pacientes(id) ON DELETE CASCADE,
  pago_id INTEGER REFERENCES pagos(id) ON DELETE SET NULL,
  tipo VARCHAR(30) NOT NULL CHECK (tipo IN ('bienvenida', 'prevencion', 'puntualidad', 'tratamiento', 'canje')),
  puntos INTEGER NOT NULL,
  descripcion TEXT NOT NULL,
  creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 4. Tabla de premios canjeados y cupones aplicables en clínica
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

-- 5. Inicializar historial base de puntos para pacientes existentes sin movimientos aún
INSERT INTO movimientos_puntos (paciente_id, tipo, puntos, descripcion)
SELECT
  p.id,
  'bienvenida',
  10,
  'Bono de bienvenida a Racha de Salud OdontoFlow'
FROM pacientes p
WHERE NOT EXISTS (
  SELECT 1 FROM movimientos_puntos m WHERE m.paciente_id = p.id
);

-- Asegurar saldo mínimo de bienvenida en pacientes existentes
UPDATE pacientes
SET puntos_salud = GREATEST(COALESCE(puntos_salud, 0), 10)
WHERE puntos_salud IS NULL OR puntos_salud < 10;

-- Registrar puntaje inicial realista para Doris (73575054) si aún tiene saldo inicial de 10 pts
-- (permite probar inmediatamente el canje de 200 pts y el bono de puntualidad semestral)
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
      VALUES
        (v_mateo_id, 'prevencion', 100, 'Profilaxis y Limpieza Ultrasónica');

      UPDATE pacientes
      SET puntos_salud = 110,
          ultima_limpieza_fecha = COALESCE(ultima_limpieza_fecha, CURRENT_DATE)
      WHERE id = v_mateo_id;
    END IF;
  END IF;
END $$;
