-- 007_eliminar_proveedor_habitual.sql — El "proveedor habitual" (proveedor
-- por defecto de un material) deja de ser parte del modelo de negocio.
-- El proveedor REAL de una compra (entradas.proveedor_id) no se toca — es
-- un dato distinto: qué proveedor se usó en esa factura puntual.

ALTER TABLE materiales DROP COLUMN proveedor_habitual_id;
ALTER TABLE entradas DROP COLUMN proveedor_mismo_habitual;

-- CREATE OR REPLACE no permite quitar un parámetro — hay que dropear con la
-- firma exacta anterior y recrear.
DROP FUNCTION fn_upsert_material(TEXT, TEXT, SMALLINT, INT, TEXT, TEXT, INT, NUMERIC);

CREATE FUNCTION fn_upsert_material(
  p_id TEXT, p_nombre TEXT, p_categoria_id SMALLINT, p_subcategoria_id INT,
  p_especificacion TEXT, p_unidad_medida TEXT, p_stock_minimo NUMERIC
) RETURNS JSONB AS $$
DECLARE v_id TEXT; v_prefijo TEXT;
BEGIN
  IF p_id IS NULL THEN
    SELECT prefijo INTO v_prefijo FROM categorias WHERE id = p_categoria_id;
    IF v_prefijo IS NULL THEN RAISE EXCEPTION 'Categoría inválida'; END IF;
    v_id := fn_generar_id(v_prefijo);
    INSERT INTO materiales (id, nombre, categoria_id, subcategoria_id, especificacion, unidad_medida, stock_minimo)
      VALUES (v_id, p_nombre, p_categoria_id, p_subcategoria_id, p_especificacion, p_unidad_medida, COALESCE(p_stock_minimo, 0));
  ELSE
    v_id := p_id;
    UPDATE materiales SET
      nombre = p_nombre, categoria_id = p_categoria_id, subcategoria_id = p_subcategoria_id,
      especificacion = p_especificacion, unidad_medida = p_unidad_medida,
      stock_minimo = COALESCE(p_stock_minimo, 0)
    WHERE id = v_id;
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP FUNCTION fn_registrar_entrada_compra(TEXT, INT, BOOLEAN, TEXT, JSONB);

CREATE FUNCTION fn_registrar_entrada_compra(
  p_numero_factura TEXT, p_proveedor_id INT, p_recibido_por TEXT, p_items JSONB
) RETURNS JSONB AS $$
DECLARE v_entrada_id TEXT; v_item JSONB; v_material_id TEXT; v_ubicacion_id SMALLINT; v_cantidad NUMERIC; v_costo NUMERIC;
BEGIN
  v_entrada_id := fn_generar_id('ENT');
  INSERT INTO entradas (id, tipo, numero_factura, proveedor_id, recibido_por, fecha)
    VALUES (v_entrada_id, 'COMPRA', p_numero_factura, p_proveedor_id, p_recibido_por, now());

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_material_id  := v_item->>'material_id';
    v_ubicacion_id := (v_item->>'ubicacion_id')::SMALLINT;
    v_cantidad     := (v_item->>'cantidad')::NUMERIC;
    v_costo        := NULLIF(v_item->>'costo_unitario', '')::NUMERIC;

    IF v_cantidad IS NULL OR v_cantidad <= 0 THEN
      RAISE EXCEPTION 'Cantidad inválida para %', v_material_id;
    END IF;

    INSERT INTO entrada_detalle (entrada_id, material_id, ubicacion_id, cantidad, costo_unitario)
      VALUES (v_entrada_id, v_material_id, v_ubicacion_id, v_cantidad, v_costo);

    INSERT INTO material_stock (material_id, ubicacion_id, cantidad)
      VALUES (v_material_id, v_ubicacion_id, v_cantidad)
      ON CONFLICT (material_id, ubicacion_id) DO UPDATE SET cantidad = material_stock.cantidad + v_cantidad;

    IF v_costo IS NOT NULL THEN
      UPDATE materiales SET costo_referencia = v_costo WHERE id = v_material_id;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('ok', true, 'id', v_entrada_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
