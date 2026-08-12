-- 006_salidas_multi_item.sql — Una salida pasa a ser un movimiento completo
-- (cabecera) que puede contener varios materiales (detalle), igual que ya
-- funciona entradas/entrada_detalle. Además: valida en el propio backend
-- que el colaborador solicitante pertenezca al trabajo seleccionado (no
-- solo en la UI) — punto 4 del pedido.

-- ── Tabla de detalle ──────────────────────────────────────────────
CREATE TABLE salida_detalle (
  id           SERIAL PRIMARY KEY,
  salida_id    TEXT NOT NULL REFERENCES salidas(id),
  material_id  TEXT NOT NULL REFERENCES materiales(id),
  ubicacion_id SMALLINT NOT NULL REFERENCES ubicaciones(id),
  cantidad     NUMERIC(12,2) NOT NULL CHECK (cantidad > 0),
  observacion  TEXT
);
CREATE INDEX idx_salida_detalle_material ON salida_detalle(material_id);
CREATE INDEX idx_salida_detalle_salida ON salida_detalle(salida_id);
ALTER TABLE salida_detalle ENABLE ROW LEVEL SECURITY;

-- Migra las salidas ya existentes (incluye datos reales cargados por el
-- usuario) antes de tocar la tabla original — nada se pierde.
INSERT INTO salida_detalle (salida_id, material_id, ubicacion_id, cantidad)
  SELECT id, material_id, ubicacion_id, cantidad FROM salidas;

-- ── `salidas` queda como cabecera pura ────────────────────────────
ALTER TABLE salidas DROP COLUMN material_id, DROP COLUMN ubicacion_id, DROP COLUMN cantidad;

-- ── fn_registrar_salida: ahora recibe items[] y valida colaborador↔trabajo ─
DROP FUNCTION fn_registrar_salida(TEXT, SMALLINT, NUMERIC, INT, TEXT, TEXT);

CREATE FUNCTION fn_registrar_salida(
  p_colaborador_solicitante_id INT, p_trabajo_id TEXT, p_motivo_libre TEXT, p_items JSONB
) RETURNS JSONB AS $$
DECLARE
  v_id TEXT; v_item JSONB;
  v_material_id TEXT; v_ubicacion_id SMALLINT; v_cantidad NUMERIC; v_observacion TEXT;
  v_stock NUMERIC;
BEGIN
  IF p_items IS NULL OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'La salida debe tener al menos un ítem';
  END IF;

  -- Validación real del punto 4 — vive en el backend, no solo en la UI.
  -- Aunque el HTML se manipule o el JS falle, esto la detiene igual.
  IF p_trabajo_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM trabajo_colaboradores
    WHERE trabajo_id = p_trabajo_id AND colaborador_id = p_colaborador_solicitante_id
  ) THEN
    RAISE EXCEPTION 'El colaborador no pertenece al trabajo seleccionado';
  END IF;

  v_id := fn_generar_id('SAL');
  INSERT INTO salidas (id, colaborador_solicitante_id, trabajo_id, motivo_libre)
    VALUES (v_id, p_colaborador_solicitante_id, p_trabajo_id, p_motivo_libre);

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_material_id  := v_item->>'material_id';
    v_ubicacion_id := (v_item->>'ubicacion_id')::SMALLINT;
    v_cantidad     := (v_item->>'cantidad')::NUMERIC;
    v_observacion  := NULLIF(v_item->>'observacion', '');

    IF v_cantidad IS NULL OR v_cantidad <= 0 THEN
      RAISE EXCEPTION 'Cantidad inválida para %', v_material_id;
    END IF;

    SELECT cantidad INTO v_stock FROM material_stock
      WHERE material_id = v_material_id AND ubicacion_id = v_ubicacion_id FOR UPDATE;
    IF v_stock IS NULL OR v_stock < v_cantidad THEN
      RAISE EXCEPTION 'Stock insuficiente en esa ubicación para %', v_material_id;
    END IF;

    UPDATE material_stock SET cantidad = cantidad - v_cantidad
      WHERE material_id = v_material_id AND ubicacion_id = v_ubicacion_id;

    INSERT INTO salida_detalle (salida_id, material_id, ubicacion_id, cantidad, observacion)
      VALUES (v_id, v_material_id, v_ubicacion_id, v_cantidad, v_observacion);
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ── Historiales: ahora unen contra salida_detalle ─────────────────
CREATE OR REPLACE FUNCTION fn_historial_material(p_material_id TEXT) RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(t ORDER BY t.fecha DESC), '[]'::jsonb))
  FROM (
    SELECT 'ENTRADA'::text AS tipo_movimiento, e.id, e.fecha, ed.cantidad, e.tipo AS subtipo, NULL::text AS motivo
    FROM entrada_detalle ed JOIN entradas e ON e.id = ed.entrada_id WHERE ed.material_id = p_material_id
    UNION ALL
    SELECT 'SALIDA', s.id, s.fecha, sd.cantidad, NULL::text, COALESCE(s.motivo_libre, s.trabajo_id)
    FROM salida_detalle sd JOIN salidas s ON s.id = sd.salida_id WHERE sd.material_id = p_material_id
    UNION ALL
    SELECT 'BAJA', b.id, b.fecha, b.cantidad, NULL::text, b.motivo
    FROM bajas_consumibles b WHERE b.material_id = p_material_id
    UNION ALL
    SELECT 'AJUSTE', a.id, a.fecha, a.cantidad_real - a.cantidad_sistema, NULL::text, a.motivo
    FROM ajustes_inventario a WHERE a.material_id = p_material_id
  ) t;
$$ LANGUAGE sql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION fn_historial_colaborador(p_colaborador_id INT) RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(t ORDER BY t.fecha DESC), '[]'::jsonb))
  FROM (
    SELECT 'SALIDA'::text AS tipo_movimiento, s.id, s.fecha, sd.material_id AS referencia, sd.cantidad
    FROM salidas s JOIN salida_detalle sd ON sd.salida_id = s.id WHERE s.colaborador_solicitante_id = p_colaborador_id
    UNION ALL
    SELECT 'HERRAMIENTA_ASIGNADA', a.id, a.fecha_entrega, a.herramienta_id, NULL::numeric
    FROM asignaciones_herramienta a WHERE a.colaborador_id = p_colaborador_id
  ) t;
$$ LANGUAGE sql SECURITY DEFINER;

CREATE OR REPLACE FUNCTION fn_historial_trabajo(p_trabajo_id TEXT) RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(t ORDER BY t.fecha DESC), '[]'::jsonb))
  FROM (
    SELECT 'SALIDA'::text AS tipo_movimiento, s.id, s.fecha, sd.material_id, sd.cantidad
    FROM salidas s JOIN salida_detalle sd ON sd.salida_id = s.id WHERE s.trabajo_id = p_trabajo_id
    UNION ALL
    SELECT 'SOBRANTE_DEVUELTO', ed.entrada_id, e.fecha, ed.material_id, ed.cantidad
    FROM entrada_detalle ed JOIN entradas e ON e.id = ed.entrada_id WHERE e.trabajo_id = p_trabajo_id
  ) t;
$$ LANGUAGE sql SECURITY DEFINER;

-- ── fn_listar_trabajos: incluye colaboradores_ids (punto 4, frontend) ─
-- Misma firma (p_estado TEXT) — CREATE OR REPLACE, sin redesplegar la Edge Function.
CREATE OR REPLACE FUNCTION fn_listar_trabajos(p_estado TEXT) RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(t ORDER BY t.fecha_apertura DESC), '[]'::jsonb))
  FROM (
    SELECT tr.*,
      COALESCE((SELECT jsonb_agg(tc.colaborador_id) FROM trabajo_colaboradores tc WHERE tc.trabajo_id = tr.id), '[]'::jsonb) AS colaboradores_ids
    FROM trabajos tr
    WHERE (p_estado IS NULL OR tr.estado = p_estado)
  ) t;
$$ LANGUAGE sql SECURITY DEFINER;
