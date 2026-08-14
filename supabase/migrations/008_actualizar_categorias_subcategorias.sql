-- 008_actualizar_categorias_subcategorias.sql — Alinea categorías/subcategorías
-- con el árbol de clasificación de referencia (Eléctrico, Ferretería,
-- Herramientas, Pintura, Plomería, Construcción, Aseo, Seguridad, Otros).
--
-- Estrategia: UPDATE (rename) en vez de DELETE+INSERT donde ya existe una fila
-- equivalente, para no romper materiales.categoria_id / materiales.subcategoria_id
-- (FK sin ON DELETE CASCADE, ver 001_schema.sql). Nada se borra a ciegas.
--
-- Decisión registrada: 'SEG' (antes "CERRAJERÍA / SEGURIDAD") se conserva como
-- categoría propia renombrada a 'CERRAJERÍA' — no se fusiona ni se borra, para
-- no perder sus subcategorías reales (chapas, candados, bisagras). La
-- "Seguridad" del árbol de referencia (EPP/Señalización) es un concepto
-- distinto → categoría nueva 'EPP' más abajo.

BEGIN;

-- ── Renombrar categorías existentes que ya coinciden en concepto ──
UPDATE categorias SET nombre = 'ELÉCTRICO'    WHERE prefijo = 'ELE';
UPDATE categorias SET nombre = 'FERRETERÍA'   WHERE prefijo = 'FER';
UPDATE categorias SET nombre = 'PINTURA'      WHERE prefijo = 'PIN';
UPDATE categorias SET nombre = 'PLOMERÍA'     WHERE prefijo = 'PLO';
UPDATE categorias SET nombre = 'CONSTRUCCIÓN' WHERE prefijo = 'CON';
UPDATE categorias SET nombre = 'ASEO'         WHERE prefijo = 'ASE';
UPDATE categorias SET nombre = 'CERRAJERÍA'   WHERE prefijo = 'SEG';

-- ── Categorías nuevas del árbol de referencia ──────────────────────
INSERT INTO categorias (prefijo, nombre) VALUES
  ('HER', 'HERRAMIENTAS'),
  ('EPP', 'SEGURIDAD'),
  ('OTR', 'OTROS')
ON CONFLICT (prefijo) DO UPDATE SET nombre = EXCLUDED.nombre;

-- ── Subcategorías: renombrar las existentes al concepto más cercano,
-- insertar las que falten. Ninguna subcategoría existente se borra.
UPDATE subcategorias s SET nombre = 'ILUMINACIÓN'
  FROM categorias c WHERE s.categoria_id = c.id AND c.prefijo = 'ELE' AND s.nombre = 'BOMBILLOS / LED';
UPDATE subcategorias s SET nombre = 'CABLEADO'
  FROM categorias c WHERE s.categoria_id = c.id AND c.prefijo = 'ELE' AND s.nombre = 'CABLES';
UPDATE subcategorias s SET nombre = 'TOMAS E INTERRUPTORES'
  FROM categorias c WHERE s.categoria_id = c.id AND c.prefijo = 'ELE' AND s.nombre = 'TOMAS Y APAGADORES';
INSERT INTO subcategorias (categoria_id, nombre)
  SELECT id, 'ACCESORIOS ELÉCTRICOS' FROM categorias WHERE prefijo = 'ELE'
  ON CONFLICT (categoria_id, nombre) DO NOTHING;

UPDATE subcategorias s SET nombre = 'TORNILLERÍA'
  FROM categorias c WHERE s.categoria_id = c.id AND c.prefijo = 'FER' AND s.nombre = 'TORNILLOS';
UPDATE subcategorias s SET nombre = 'FIJACIÓN'
  FROM categorias c WHERE s.categoria_id = c.id AND c.prefijo = 'FER' AND s.nombre = 'TUERCAS Y ARANDELAS';
UPDATE subcategorias s SET nombre = 'ACCESORIOS'
  FROM categorias c WHERE s.categoria_id = c.id AND c.prefijo = 'FER' AND s.nombre = 'CHAZOS Y REMACHES';
INSERT INTO subcategorias (categoria_id, nombre)
  SELECT id, 'CERRAJERÍA' FROM categorias WHERE prefijo = 'FER'
  ON CONFLICT (categoria_id, nombre) DO NOTHING;

UPDATE subcategorias s SET nombre = 'PINTURAS'
  FROM categorias c WHERE s.categoria_id = c.id AND c.prefijo = 'PIN' AND s.nombre = 'PINTURAS Y ESMALTES';
UPDATE subcategorias s SET nombre = 'ACCESORIOS'
  FROM categorias c WHERE s.categoria_id = c.id AND c.prefijo = 'PIN' AND s.nombre = 'THINNER Y SOLVENTES';
-- 'BROCHAS Y RODILLOS' ya coincide con la imagen, no requiere cambio.

UPDATE subcategorias s SET nombre = 'CONEXIONES'
  FROM categorias c WHERE s.categoria_id = c.id AND c.prefijo = 'PLO' AND s.nombre = 'CODOS Y UNIONES';
UPDATE subcategorias s SET nombre = 'TUBERÍAS'
  FROM categorias c WHERE s.categoria_id = c.id AND c.prefijo = 'PLO' AND s.nombre = 'LLAVES Y MANGUERAS';
UPDATE subcategorias s SET nombre = 'ACCESORIOS'
  FROM categorias c WHERE s.categoria_id = c.id AND c.prefijo = 'PLO' AND s.nombre = 'REPUESTOS SANITARIOS';

-- CON y ASE no tenían subcategorías de seed (003) → se insertan directo.
INSERT INTO subcategorias (categoria_id, nombre)
  SELECT id, s.nombre FROM categorias, LATERAL (VALUES ('CEMENTO'), ('ESTUCO'), ('YESO'), ('OTROS MATERIALES')) AS s(nombre)
  WHERE prefijo = 'CON'
ON CONFLICT (categoria_id, nombre) DO NOTHING;

INSERT INTO subcategorias (categoria_id, nombre)
  SELECT id, s.nombre FROM categorias, LATERAL (VALUES ('LIMPIEZA'), ('IMPLEMENTOS DE ASEO')) AS s(nombre)
  WHERE prefijo = 'ASE'
ON CONFLICT (categoria_id, nombre) DO NOTHING;

-- Subcategorías de las categorías nuevas.
INSERT INTO subcategorias (categoria_id, nombre)
  SELECT id, s.nombre FROM categorias, LATERAL (VALUES ('MANUALES'), ('ELÉCTRICAS'), ('MEDICIÓN'), ('CORTE')) AS s(nombre)
  WHERE prefijo = 'HER'
ON CONFLICT (categoria_id, nombre) DO NOTHING;

INSERT INTO subcategorias (categoria_id, nombre)
  SELECT id, s.nombre FROM categorias, LATERAL (VALUES ('PROTECCIÓN PERSONAL'), ('SEÑALIZACIÓN')) AS s(nombre)
  WHERE prefijo = 'EPP'
ON CONFLICT (categoria_id, nombre) DO NOTHING;

INSERT INTO subcategorias (categoria_id, nombre)
  SELECT id, s.nombre FROM categorias, LATERAL (VALUES ('MATERIALES VARIOS'), ('ACCESORIOS VARIOS')) AS s(nombre)
  WHERE prefijo = 'OTR'
ON CONFLICT (categoria_id, nombre) DO NOTHING;

-- ── JAR (Jardinería/Fumigación): no está en el árbol de referencia ─
-- Se borra solo si ningún material la referencia todavía; si ya está en uso,
-- se desactiva (activo=false) para que desaparezca de fn_listar_categorias
-- sin violar la FK materiales.categoria_id.
DO $$
DECLARE v_jar_id SMALLINT;
DECLARE v_en_uso BOOLEAN;
BEGIN
  SELECT id INTO v_jar_id FROM categorias WHERE prefijo = 'JAR';
  IF v_jar_id IS NULL THEN RETURN; END IF;

  SELECT EXISTS(SELECT 1 FROM materiales WHERE categoria_id = v_jar_id) INTO v_en_uso;
  IF v_en_uso THEN
    UPDATE categorias SET activo = FALSE WHERE id = v_jar_id;
    UPDATE subcategorias SET activo = FALSE WHERE categoria_id = v_jar_id;
  ELSE
    DELETE FROM subcategorias WHERE categoria_id = v_jar_id;
    DELETE FROM categorias WHERE id = v_jar_id;
  END IF;
END $$;

COMMIT;