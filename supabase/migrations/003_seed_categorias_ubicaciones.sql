-- 003_seed_categorias_ubicaciones.sql — Datos iniciales.
-- Categorías propuestas en el Análisis Funcional §4.2 — punto de partida
-- editable: el usuario pidió que categorías/subcategorías sean administrables
-- desde la UI para servir como filtros, así que esta lista no es definitiva.

INSERT INTO categorias (prefijo, nombre) VALUES
  ('ELE', 'ELÉCTRICO'),
  ('PLO', 'PLOMERÍA / SANITARIO'),
  ('PIN', 'PINTURA Y ACABADOS'),
  ('FER', 'FERRETERÍA / TORNILLERÍA'),
  ('SEG', 'CERRAJERÍA / SEGURIDAD'),
  ('ASE', 'ASEO'),
  ('JAR', 'JARDINERÍA / FUMIGACIÓN'),
  ('CON', 'CONSTRUCCIÓN');

-- Subcategorías de ejemplo — ampliar libremente desde la UI de catálogo.
INSERT INTO subcategorias (categoria_id, nombre)
SELECT id, s.nombre FROM categorias, LATERAL (VALUES ('BOMBILLOS / LED'), ('TOMAS Y APAGADORES'), ('CABLES')) AS s(nombre)
WHERE prefijo = 'ELE';
INSERT INTO subcategorias (categoria_id, nombre)
SELECT id, s.nombre FROM categorias, LATERAL (VALUES ('CODOS Y UNIONES'), ('LLAVES Y MANGUERAS'), ('REPUESTOS SANITARIOS')) AS s(nombre)
WHERE prefijo = 'PLO';
INSERT INTO subcategorias (categoria_id, nombre)
SELECT id, s.nombre FROM categorias, LATERAL (VALUES ('PINTURAS Y ESMALTES'), ('BROCHAS Y RODILLOS'), ('THINNER Y SOLVENTES')) AS s(nombre)
WHERE prefijo = 'PIN';
INSERT INTO subcategorias (categoria_id, nombre)
SELECT id, s.nombre FROM categorias, LATERAL (VALUES ('TORNILLOS'), ('TUERCAS Y ARANDELAS'), ('CHAZOS Y REMACHES')) AS s(nombre)
WHERE prefijo = 'FER';
INSERT INTO subcategorias (categoria_id, nombre)
SELECT id, s.nombre FROM categorias, LATERAL (VALUES ('CHAPAS'), ('CANDADOS'), ('CIERRAPUERTAS Y BISAGRAS')) AS s(nombre)
WHERE prefijo = 'SEG';

-- Ubicaciones actuales (Análisis Funcional §2, punto 15).
INSERT INTO ubicaciones (nombre) VALUES ('BODEGA'), ('TALLER');

-- Colaboradores de mantenimiento (Análisis Funcional §8, punto 22).
INSERT INTO colaboradores (nombre) VALUES ('RICARDO'), ('GERSON'), ('FAVIO'), ('CESAR');

-- ── Usuario administrador ─────────────────────────────────────────
-- NO se inserta un usuario real aquí: no se debe adivinar un email/contraseña
-- por el administrador. Ejecutar manualmente una vez definidos, por ejemplo:
--
--   INSERT INTO usuarios (nombre, email, password_hash, rol)
--   VALUES ('<nombre>', '<email>', crypt('<contraseña-elegida>', gen_salt('bf')), 'ADMIN');
