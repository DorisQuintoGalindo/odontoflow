-- =============================================================================
-- MIGRACIÓN RBAC POR DNI Y CONTRASEÑA EN NEON (PostgreSQL)
-- Ejecutar en el SQL Editor de Neon sobre tu base de datos existente.
-- Conserva intactos los pacientes (73575054, 72485190, etc.), citas,
-- historias clínicas y pagos ya registrados.
-- =============================================================================

-- 1. Ampliar la tabla usuarios para autenticación por DNI y contraseña encriptada
ALTER TABLE usuarios
  ADD COLUMN IF NOT EXISTS dni VARCHAR(15),
  ADD COLUMN IF NOT EXISTS password_hash TEXT,
  ADD COLUMN IF NOT EXISTS telefono VARCHAR(20);

-- 2. Normalizar roles a minúsculas y actualizar restricción CHECK de roles
UPDATE usuarios
SET rol = LOWER(rol)
WHERE rol <> LOWER(rol);

ALTER TABLE usuarios DROP CONSTRAINT IF EXISTS usuarios_rol_check;
ALTER TABLE usuarios
  ADD CONSTRAINT usuarios_rol_check
  CHECK (rol IN ('paciente', 'recepcionista', 'odontologo', 'admin'));

-- 3. Asegurar columnas operativas de citas y pagos (idempotente)
ALTER TABLE citas
  ADD COLUMN IF NOT EXISTS hora_llegada TIMESTAMP;

ALTER TABLE pagos
  ADD COLUMN IF NOT EXISTS odontologo_id INTEGER REFERENCES usuarios(id),
  ADD COLUMN IF NOT EXISTS monto_base_pen NUMERIC(10, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS monto_adicional_pen NUMERIC(10, 2) NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS nota_cobro TEXT;

UPDATE pagos
SET monto_base_pen = monto_pen
WHERE monto_base_pen = 0 AND monto_pen > 0;

-- 4. Vincular DNI y contraseñas encriptadas (bcrypt) al personal existente
--    Odontólogos -> Contraseña: Doctor2026!
--    Recepcionista -> Contraseña: Recepcion2026!
UPDATE usuarios
SET dni = '40223344',
    telefono = COALESCE(telefono, '964100200'),
    password_hash = COALESCE(password_hash, '$2b$10$sGbHh6CaSybDywNGfITi/OrKUkmyXYdub9MvmXHBH176nmQXLoNTa')
WHERE correo = 'valeria.mendoza@odontoflow.pe';

UPDATE usuarios
SET dni = '40334455',
    telefono = COALESCE(telefono, '964100201'),
    password_hash = COALESCE(password_hash, '$2b$10$sGbHh6CaSybDywNGfITi/OrKUkmyXYdub9MvmXHBH176nmQXLoNTa')
WHERE correo = 'carlos.paredes@odontoflow.pe';

UPDATE usuarios
SET dni = '40112233',
    telefono = COALESCE(telefono, '964100202'),
    password_hash = COALESCE(password_hash, '$2b$10$qR/llEKj0TfGCGNMtbbBu.vhp08l2xNh0sKi9w3gM8FCOSjJmV3gq')
WHERE correo = 'recepcion@odontoflow.pe';

UPDATE usuarios
SET dni = '40001122',
    telefono = COALESCE(telefono, '964100203'),
    password_hash = COALESCE(password_hash, '$2b$10$qR/llEKj0TfGCGNMtbbBu.vhp08l2xNh0sKi9w3gM8FCOSjJmV3gq')
WHERE correo = 'admin@odontoflow.pe';

-- Insertar personal si aún no existía en tu base de datos
INSERT INTO usuarios (dni, nombre, rol, especialidad, correo, telefono, password_hash, activo) VALUES
  ('40223344', 'Dra. Valeria Mendoza', 'odontologo', 'Odontología General y Estética', 'valeria.mendoza@odontoflow.pe', '964100200', '$2b$10$sGbHh6CaSybDywNGfITi/OrKUkmyXYdub9MvmXHBH176nmQXLoNTa', TRUE),
  ('40334455', 'Dr. Carlos Paredes', 'odontologo', 'Ortodoncia y Endodoncia', 'carlos.paredes@odontoflow.pe', '964100201', '$2b$10$sGbHh6CaSybDywNGfITi/OrKUkmyXYdub9MvmXHBH176nmQXLoNTa', TRUE),
  ('40112233', 'Lucía Quispe', 'recepcionista', 'Atención al Paciente y Caja', 'recepcion@odontoflow.pe', '964100202', '$2b$10$qR/llEKj0TfGCGNMtbbBu.vhp08l2xNh0sKi9w3gM8FCOSjJmV3gq', TRUE)
ON CONFLICT (correo) DO NOTHING;

-- 5. Garantizar que los pacientes existentes (73575054, 72485190, etc.) tengan cuenta de acceso
INSERT INTO pacientes (dni, nombres, telefono, correo, alergias) VALUES
  ('73575054', 'Doris Quinto Galindo', '964200100', 'doris.quinto@correo.pe', 'Ninguna reportada'),
  ('72485190', 'Mateo Huamán Salazar', '964215870', 'mateo.huaman@correo.pe', 'Ninguna reportada'),
  ('45891234', 'Camila Rojas Astucuri', '954889120', 'camila.rojas@correo.pe', 'Penicilina'),
  ('70912456', 'Rodrigo Córdova Pérez', '987441029', 'rodrigo.c@correo.pe', 'Ninguna reportada')
ON CONFLICT (dni) DO NOTHING;

-- Vincular automáticamente TODOS los pacientes actuales a usuarios con rol 'paciente'
-- Contraseña de prueba para pacientes existentes: Paciente2026!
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
  '$2b$10$JVdxy0.BY4B5P3PzcdtXwePk23b/YMASgsaZlzycunUYeTuhazxCu',
  TRUE
FROM pacientes p
WHERE NOT EXISTS (
  SELECT 1 FROM usuarios u WHERE u.dni = p.dni
);

-- 6. Índice único en dni y optimización de consultas
CREATE UNIQUE INDEX IF NOT EXISTS idx_usuarios_dni ON usuarios(dni);
CREATE INDEX IF NOT EXISTS idx_citas_estado_odontologo ON citas(estado, odontologo_id);
CREATE INDEX IF NOT EXISTS idx_historias_paciente ON historias_clinicas(paciente_id);

-- =============================================================================
-- CREDENCIALES DE PRUEBA LISTAS PARA USAR:
--   Recepcionista : DNI 40112233  | Contraseña: Recepcion2026!
--   Odontólogo 1  : DNI 40223344  | Contraseña: Doctor2026!  (Dra. Valeria Mendoza)
--   Odontólogo 2  : DNI 40334455  | Contraseña: Doctor2026!  (Dr. Carlos Paredes)
--   Paciente 1    : DNI 73575054  | Contraseña: Paciente2026! (Doris Quinto Galindo)
--   Paciente 2    : DNI 72485190  | Contraseña: Paciente2026! (Mateo Huamán Salazar)
-- =============================================================================
