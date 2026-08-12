-- 002_secuencias_y_funciones.sql — fn_generar_id + toda la lógica de negocio.
-- Todas las funciones son SECURITY DEFINER: solo se ejecutan a través de
-- supabase.rpc() desde la Edge Function con service_role (ver 004_revoke_grant.sql
-- y Arquitectura Técnica v1 §5-§6). Ninguna se llama nunca directo desde el cliente.

-- ── ID legible autogenerado, atómico, nunca reutilizado ──────────
CREATE FUNCTION fn_generar_id(p_prefijo TEXT, p_ancho INT DEFAULT 4)
RETURNS TEXT AS $$
DECLARE v_num INT;
BEGIN
  INSERT INTO secuencias_id (prefijo, ultimo_numero) VALUES (p_prefijo, 1)
    ON CONFLICT (prefijo) DO UPDATE SET ultimo_numero = secuencias_id.ultimo_numero + 1
    RETURNING ultimo_numero INTO v_num;
  RETURN p_prefijo || '-' || LPAD(v_num::TEXT, p_ancho, '0');
END;
$$ LANGUAGE plpgsql;

-- ══════════════════════════════════════════════════════════════
-- AUTH
-- ══════════════════════════════════════════════════════════════
CREATE FUNCTION fn_login(p_email TEXT, p_password TEXT)
RETURNS JSONB AS $$
DECLARE v_usuario usuarios%ROWTYPE;
BEGIN
  SELECT * INTO v_usuario FROM usuarios WHERE email = p_email AND activo = TRUE;
  IF NOT FOUND OR v_usuario.password_hash <> crypt(p_password, v_usuario.password_hash) THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Usuario o contraseña incorrectos');
  END IF;
  RETURN jsonb_build_object('ok', true, 'id_usuario', v_usuario.id::text, 'nombre', v_usuario.nombre, 'rol', v_usuario.rol);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ══════════════════════════════════════════════════════════════
-- CATÁLOGOS — alta/edición
-- ══════════════════════════════════════════════════════════════
CREATE FUNCTION fn_upsert_categoria(p_id SMALLINT, p_prefijo TEXT, p_nombre TEXT)
RETURNS JSONB AS $$
DECLARE v_id SMALLINT;
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO categorias (prefijo, nombre) VALUES (p_prefijo, p_nombre) RETURNING id INTO v_id;
  ELSE
    UPDATE categorias SET prefijo = p_prefijo, nombre = p_nombre WHERE id = p_id RETURNING id INTO v_id;
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE FUNCTION fn_upsert_subcategoria(p_id INT, p_categoria_id SMALLINT, p_nombre TEXT)
RETURNS JSONB AS $$
DECLARE v_id INT;
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO subcategorias (categoria_id, nombre) VALUES (p_categoria_id, p_nombre) RETURNING id INTO v_id;
  ELSE
    UPDATE subcategorias SET categoria_id = p_categoria_id, nombre = p_nombre WHERE id = p_id RETURNING id INTO v_id;
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE FUNCTION fn_upsert_ubicacion(p_id SMALLINT, p_nombre TEXT)
RETURNS JSONB AS $$
DECLARE v_id SMALLINT;
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO ubicaciones (nombre) VALUES (p_nombre) RETURNING id INTO v_id;
  ELSE
    UPDATE ubicaciones SET nombre = p_nombre WHERE id = p_id RETURNING id INTO v_id;
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE FUNCTION fn_upsert_proveedor(p_id INT, p_nombre TEXT)
RETURNS JSONB AS $$
DECLARE v_id INT;
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO proveedores (nombre) VALUES (p_nombre) RETURNING id INTO v_id;
  ELSE
    UPDATE proveedores SET nombre = p_nombre WHERE id = p_id RETURNING id INTO v_id;
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE FUNCTION fn_upsert_colaborador(p_id INT, p_nombre TEXT)
RETURNS JSONB AS $$
DECLARE v_id INT;
BEGIN
  IF p_id IS NULL THEN
    INSERT INTO colaboradores (nombre) VALUES (p_nombre) RETURNING id INTO v_id;
  ELSE
    UPDATE colaboradores SET nombre = p_nombre WHERE id = p_id RETURNING id INTO v_id;
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ══════════════════════════════════════════════════════════════
-- MATERIALES
-- ══════════════════════════════════════════════════════════════
CREATE FUNCTION fn_upsert_material(
  p_id TEXT, p_nombre TEXT, p_categoria_id SMALLINT, p_subcategoria_id INT,
  p_especificacion TEXT, p_unidad_medida TEXT, p_proveedor_habitual_id INT, p_stock_minimo NUMERIC
) RETURNS JSONB AS $$
DECLARE v_id TEXT; v_prefijo TEXT;
BEGIN
  IF p_id IS NULL THEN
    SELECT prefijo INTO v_prefijo FROM categorias WHERE id = p_categoria_id;
    IF v_prefijo IS NULL THEN RAISE EXCEPTION 'Categoría inválida'; END IF;
    v_id := fn_generar_id(v_prefijo);
    INSERT INTO materiales (id, nombre, categoria_id, subcategoria_id, especificacion, unidad_medida, proveedor_habitual_id, stock_minimo)
      VALUES (v_id, p_nombre, p_categoria_id, p_subcategoria_id, p_especificacion, p_unidad_medida, p_proveedor_habitual_id, COALESCE(p_stock_minimo, 0));
  ELSE
    v_id := p_id;
    UPDATE materiales SET
      nombre = p_nombre, categoria_id = p_categoria_id, subcategoria_id = p_subcategoria_id,
      especificacion = p_especificacion, unidad_medida = p_unidad_medida,
      proveedor_habitual_id = p_proveedor_habitual_id, stock_minimo = COALESCE(p_stock_minimo, 0)
    WHERE id = v_id;
  END IF;
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE FUNCTION fn_dar_baja_material(p_id TEXT)
RETURNS JSONB AS $$
BEGIN
  UPDATE materiales SET estado = 'DESCONTINUADO' WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Material no encontrado: %', p_id; END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ══════════════════════════════════════════════════════════════
-- ENTRADAS
-- ══════════════════════════════════════════════════════════════
CREATE FUNCTION fn_registrar_entrada_compra(
  p_numero_factura TEXT, p_proveedor_id INT, p_mismo_proveedor_habitual BOOLEAN,
  p_recibido_por TEXT, p_items JSONB
) RETURNS JSONB AS $$
DECLARE v_entrada_id TEXT; v_item JSONB; v_material_id TEXT; v_ubicacion_id SMALLINT; v_cantidad NUMERIC; v_costo NUMERIC;
BEGIN
  v_entrada_id := fn_generar_id('ENT');
  INSERT INTO entradas (id, tipo, numero_factura, proveedor_id, proveedor_mismo_habitual, recibido_por, fecha)
    VALUES (v_entrada_id, 'COMPRA', p_numero_factura, p_proveedor_id, p_mismo_proveedor_habitual, p_recibido_por, now());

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

CREATE FUNCTION fn_registrar_entrada_sobrante(
  p_material_id TEXT, p_ubicacion_id SMALLINT, p_cantidad NUMERIC, p_trabajo_id TEXT, p_recibido_por TEXT
) RETURNS JSONB AS $$
DECLARE v_id TEXT;
BEGIN
  IF p_cantidad IS NULL OR p_cantidad <= 0 THEN RAISE EXCEPTION 'La cantidad debe ser mayor a cero'; END IF;

  v_id := fn_generar_id('ENT');
  INSERT INTO entradas (id, tipo, trabajo_id, recibido_por, fecha)
    VALUES (v_id, 'SOBRANTE_TRABAJO', p_trabajo_id, p_recibido_por, now());
  INSERT INTO entrada_detalle (entrada_id, material_id, ubicacion_id, cantidad, costo_unitario)
    VALUES (v_id, p_material_id, p_ubicacion_id, p_cantidad, NULL);
  INSERT INTO material_stock (material_id, ubicacion_id, cantidad)
    VALUES (p_material_id, p_ubicacion_id, p_cantidad)
    ON CONFLICT (material_id, ubicacion_id) DO UPDATE SET cantidad = material_stock.cantidad + p_cantidad;

  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ══════════════════════════════════════════════════════════════
-- SALIDAS — bloquea si no hay stock suficiente (nunca queda en negativo)
-- ══════════════════════════════════════════════════════════════
CREATE FUNCTION fn_registrar_salida(
  p_material_id TEXT, p_ubicacion_id SMALLINT, p_cantidad NUMERIC,
  p_colaborador_solicitante_id INT, p_trabajo_id TEXT, p_motivo_libre TEXT
) RETURNS JSONB AS $$
DECLARE v_stock NUMERIC; v_id TEXT;
BEGIN
  IF p_cantidad IS NULL OR p_cantidad <= 0 THEN RAISE EXCEPTION 'La cantidad debe ser mayor a cero'; END IF;

  SELECT cantidad INTO v_stock FROM material_stock
    WHERE material_id = p_material_id AND ubicacion_id = p_ubicacion_id
    FOR UPDATE;

  IF v_stock IS NULL OR v_stock < p_cantidad THEN
    RAISE EXCEPTION 'Stock insuficiente en esa ubicación para %', p_material_id;
  END IF;

  UPDATE material_stock SET cantidad = cantidad - p_cantidad
    WHERE material_id = p_material_id AND ubicacion_id = p_ubicacion_id;

  v_id := fn_generar_id('SAL');
  INSERT INTO salidas (id, material_id, ubicacion_id, cantidad, colaborador_solicitante_id, trabajo_id, motivo_libre)
    VALUES (v_id, p_material_id, p_ubicacion_id, p_cantidad, p_colaborador_solicitante_id, p_trabajo_id, p_motivo_libre);

  RETURN jsonb_build_object('ok', true, 'id', v_id, 'stock_restante', v_stock - p_cantidad);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ══════════════════════════════════════════════════════════════
-- BAJAS Y AJUSTES
-- ══════════════════════════════════════════════════════════════
CREATE FUNCTION fn_registrar_baja_consumible(
  p_material_id TEXT, p_ubicacion_id SMALLINT, p_cantidad NUMERIC, p_motivo TEXT, p_reportado_por TEXT
) RETURNS JSONB AS $$
DECLARE v_stock NUMERIC; v_id TEXT;
BEGIN
  IF p_cantidad IS NULL OR p_cantidad <= 0 THEN RAISE EXCEPTION 'La cantidad debe ser mayor a cero'; END IF;

  SELECT cantidad INTO v_stock FROM material_stock
    WHERE material_id = p_material_id AND ubicacion_id = p_ubicacion_id FOR UPDATE;
  IF v_stock IS NULL OR v_stock < p_cantidad THEN
    RAISE EXCEPTION 'No hay stock suficiente registrado para dar de baja esa cantidad';
  END IF;

  UPDATE material_stock SET cantidad = cantidad - p_cantidad
    WHERE material_id = p_material_id AND ubicacion_id = p_ubicacion_id;

  v_id := fn_generar_id('BAJ');
  INSERT INTO bajas_consumibles (id, material_id, ubicacion_id, cantidad, motivo, reportado_por)
    VALUES (v_id, p_material_id, p_ubicacion_id, p_cantidad, p_motivo, p_reportado_por);

  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE FUNCTION fn_registrar_ajuste_inventario(
  p_material_id TEXT, p_ubicacion_id SMALLINT, p_cantidad_real NUMERIC, p_motivo TEXT
) RETURNS JSONB AS $$
DECLARE v_sistema NUMERIC; v_id TEXT;
BEGIN
  IF p_cantidad_real IS NULL OR p_cantidad_real < 0 THEN
    RAISE EXCEPTION 'La cantidad real no puede ser negativa';
  END IF;

  SELECT cantidad INTO v_sistema FROM material_stock
    WHERE material_id = p_material_id AND ubicacion_id = p_ubicacion_id FOR UPDATE;
  v_sistema := COALESCE(v_sistema, 0);

  INSERT INTO material_stock (material_id, ubicacion_id, cantidad)
    VALUES (p_material_id, p_ubicacion_id, p_cantidad_real)
    ON CONFLICT (material_id, ubicacion_id) DO UPDATE SET cantidad = p_cantidad_real;

  v_id := fn_generar_id('AJU');
  INSERT INTO ajustes_inventario (id, material_id, ubicacion_id, cantidad_sistema, cantidad_real, motivo)
    VALUES (v_id, p_material_id, p_ubicacion_id, v_sistema, p_cantidad_real, p_motivo);

  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ══════════════════════════════════════════════════════════════
-- TRABAJOS — cierre siempre manual, nunca obligatorio (Análisis Funcional §7)
-- ══════════════════════════════════════════════════════════════
CREATE FUNCTION fn_crear_trabajo(p_descripcion TEXT, p_tipo TEXT, p_colaboradores_ids INT[])
RETURNS JSONB AS $$
DECLARE v_id TEXT; v_col INT;
BEGIN
  v_id := fn_generar_id('TRA');
  INSERT INTO trabajos (id, descripcion, tipo) VALUES (v_id, p_descripcion, p_tipo);
  FOREACH v_col IN ARRAY COALESCE(p_colaboradores_ids, ARRAY[]::INT[]) LOOP
    INSERT INTO trabajo_colaboradores (trabajo_id, colaborador_id) VALUES (v_id, v_col);
  END LOOP;
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE FUNCTION fn_cerrar_trabajo(p_id TEXT)
RETURNS JSONB AS $$
BEGIN
  UPDATE trabajos SET estado = 'CERRADO', fecha_cierre = now() WHERE id = p_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Trabajo no encontrado: %', p_id; END IF;
  RETURN jsonb_build_object('ok', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ══════════════════════════════════════════════════════════════
-- HERRAMIENTAS — 1 herramienta = 1 responsable a la vez
-- ══════════════════════════════════════════════════════════════
CREATE FUNCTION fn_crear_herramienta(p_nombre TEXT, p_categoria TEXT)
RETURNS JSONB AS $$
DECLARE v_id TEXT;
BEGIN
  v_id := fn_generar_id('HTA');
  INSERT INTO herramientas (id, nombre, categoria) VALUES (v_id, p_nombre, p_categoria);
  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE FUNCTION fn_asignar_herramienta(p_herramienta_id TEXT, p_colaborador_id INT)
RETURNS JSONB AS $$
DECLARE v_estado TEXT; v_id TEXT;
BEGIN
  SELECT estado INTO v_estado FROM herramientas WHERE id = p_herramienta_id FOR UPDATE;
  IF v_estado IS NULL THEN RAISE EXCEPTION 'Herramienta no encontrada'; END IF;
  IF v_estado <> 'DISPONIBLE' THEN
    RAISE EXCEPTION 'La herramienta no está disponible (estado actual: %)', v_estado;
  END IF;

  v_id := fn_generar_id('ASG');
  INSERT INTO asignaciones_herramienta (id, herramienta_id, colaborador_id)
    VALUES (v_id, p_herramienta_id, p_colaborador_id);
  UPDATE herramientas SET estado = 'ASIGNADA' WHERE id = p_herramienta_id;

  RETURN jsonb_build_object('ok', true, 'id', v_id);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE FUNCTION fn_devolver_herramienta(p_asignacion_id TEXT)
RETURNS JSONB AS $$
DECLARE v_herramienta_id TEXT;
BEGIN
  SELECT herramienta_id INTO v_herramienta_id FROM asignaciones_herramienta
    WHERE id = p_asignacion_id AND estado = 'ACTIVA' FOR UPDATE;
  IF v_herramienta_id IS NULL THEN RAISE EXCEPTION 'Asignación activa no encontrada'; END IF;

  UPDATE asignaciones_herramienta SET estado = 'DEVUELTA', fecha_devolucion = now() WHERE id = p_asignacion_id;
  UPDATE herramientas SET estado = 'DISPONIBLE' WHERE id = v_herramienta_id;

  RETURN jsonb_build_object('ok', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- p_atribuible_mal_uso decide si la reposición corre por cuenta del
-- colaborador (Análisis Funcional §4, punto 25) — la decisión administrativa
-- en sí queda fuera del sistema, solo se registra el criterio para reportarlo.
CREATE FUNCTION fn_dar_baja_herramienta(p_herramienta_id TEXT, p_motivo TEXT, p_atribuible_mal_uso BOOLEAN)
RETURNS JSONB AS $$
DECLARE v_asignacion_id TEXT; v_nuevo_estado TEXT;
BEGIN
  v_nuevo_estado := CASE WHEN p_motivo ILIKE '%perdid%' THEN 'PERDIDA' ELSE 'DADA_DE_BAJA' END;

  SELECT id INTO v_asignacion_id FROM asignaciones_herramienta
    WHERE herramienta_id = p_herramienta_id AND estado = 'ACTIVA' FOR UPDATE;
  IF v_asignacion_id IS NOT NULL THEN
    UPDATE asignaciones_herramienta
      SET estado = 'CERRADA_POR_BAJA', fecha_devolucion = now(), motivo_baja = p_motivo, atribuible_mal_uso = p_atribuible_mal_uso
      WHERE id = v_asignacion_id;
  END IF;

  UPDATE herramientas SET estado = v_nuevo_estado WHERE id = p_herramienta_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Herramienta no encontrada'; END IF;

  RETURN jsonb_build_object('ok', true);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ══════════════════════════════════════════════════════════════
-- LECTURAS — listados y reportes (también pasan por el gate, ver §6)
-- ══════════════════════════════════════════════════════════════
CREATE FUNCTION fn_listar_categorias() RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(c ORDER BY c.nombre), '[]'::jsonb))
  FROM categorias c WHERE c.activo;
$$ LANGUAGE sql SECURITY DEFINER;

CREATE FUNCTION fn_listar_subcategorias(p_categoria_id SMALLINT) RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(s ORDER BY s.nombre), '[]'::jsonb))
  FROM subcategorias s WHERE s.activo AND (p_categoria_id IS NULL OR s.categoria_id = p_categoria_id);
$$ LANGUAGE sql SECURITY DEFINER;

CREATE FUNCTION fn_listar_ubicaciones() RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(u ORDER BY u.nombre), '[]'::jsonb))
  FROM ubicaciones u WHERE u.activo;
$$ LANGUAGE sql SECURITY DEFINER;

CREATE FUNCTION fn_listar_proveedores() RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(p ORDER BY p.nombre), '[]'::jsonb))
  FROM proveedores p WHERE p.activo;
$$ LANGUAGE sql SECURITY DEFINER;

CREATE FUNCTION fn_listar_colaboradores() RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(c ORDER BY c.nombre), '[]'::jsonb))
  FROM colaboradores c WHERE c.activo;
$$ LANGUAGE sql SECURITY DEFINER;

CREATE FUNCTION fn_listar_trabajos(p_estado TEXT) RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(t ORDER BY t.fecha_apertura DESC), '[]'::jsonb))
  FROM trabajos t WHERE (p_estado IS NULL OR t.estado = p_estado);
$$ LANGUAGE sql SECURITY DEFINER;

CREATE FUNCTION fn_listar_herramientas(p_estado TEXT) RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(h ORDER BY h.nombre), '[]'::jsonb))
  FROM herramientas h WHERE (p_estado IS NULL OR h.estado = p_estado);
$$ LANGUAGE sql SECURITY DEFINER;

CREATE FUNCTION fn_listar_materiales(p_categoria_id SMALLINT, p_subcategoria_id INT, p_texto TEXT)
RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(t), '[]'::jsonb))
  FROM (
    SELECT m.*, COALESCE(SUM(ms.cantidad), 0) AS stock_total
    FROM materiales m
    LEFT JOIN material_stock ms ON ms.material_id = m.id
    WHERE (p_categoria_id IS NULL OR m.categoria_id = p_categoria_id)
      AND (p_subcategoria_id IS NULL OR m.subcategoria_id = p_subcategoria_id)
      AND (p_texto IS NULL OR m.nombre ILIKE '%' || p_texto || '%' OR m.id ILIKE '%' || p_texto || '%')
    GROUP BY m.id
    ORDER BY m.nombre
  ) t;
$$ LANGUAGE sql SECURITY DEFINER;

CREATE FUNCTION fn_stock_bajo() RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(t), '[]'::jsonb))
  FROM (
    SELECT m.id AS material_id, m.nombre, u.nombre AS ubicacion, ms.cantidad, m.stock_minimo
    FROM material_stock ms
    JOIN materiales m ON m.id = ms.material_id
    JOIN ubicaciones u ON u.id = ms.ubicacion_id
    WHERE ms.cantidad < m.stock_minimo
    ORDER BY m.nombre
  ) t;
$$ LANGUAGE sql SECURITY DEFINER;

CREATE FUNCTION fn_valor_inventario(p_desde DATE, p_hasta DATE)
RETURNS JSONB AS $$
DECLARE v_valor_actual NUMERIC; v_gasto_periodo NUMERIC;
BEGIN
  SELECT COALESCE(SUM(ms.cantidad * COALESCE(m.costo_referencia, 0)), 0) INTO v_valor_actual
  FROM material_stock ms JOIN materiales m ON m.id = ms.material_id;

  SELECT COALESCE(SUM(ed.cantidad * COALESCE(ed.costo_unitario, 0)), 0) INTO v_gasto_periodo
  FROM entrada_detalle ed JOIN entradas e ON e.id = ed.entrada_id
  WHERE e.tipo = 'COMPRA'
    AND (p_desde IS NULL OR e.fecha::date >= p_desde)
    AND (p_hasta IS NULL OR e.fecha::date <= p_hasta);

  RETURN jsonb_build_object('ok', true, 'valor_actual_inventario', v_valor_actual, 'gasto_compras_periodo', v_gasto_periodo);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE FUNCTION fn_historial_material(p_material_id TEXT) RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(t ORDER BY t.fecha DESC), '[]'::jsonb))
  FROM (
    SELECT 'ENTRADA'::text AS tipo_movimiento, e.id, e.fecha, ed.cantidad, e.tipo AS subtipo, NULL::text AS motivo
    FROM entrada_detalle ed JOIN entradas e ON e.id = ed.entrada_id WHERE ed.material_id = p_material_id
    UNION ALL
    SELECT 'SALIDA', s.id, s.fecha, s.cantidad, NULL::text, COALESCE(s.motivo_libre, s.trabajo_id)
    FROM salidas s WHERE s.material_id = p_material_id
    UNION ALL
    SELECT 'BAJA', b.id, b.fecha, b.cantidad, NULL::text, b.motivo
    FROM bajas_consumibles b WHERE b.material_id = p_material_id
    UNION ALL
    SELECT 'AJUSTE', a.id, a.fecha, a.cantidad_real - a.cantidad_sistema, NULL::text, a.motivo
    FROM ajustes_inventario a WHERE a.material_id = p_material_id
  ) t;
$$ LANGUAGE sql SECURITY DEFINER;

CREATE FUNCTION fn_historial_colaborador(p_colaborador_id INT) RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(t ORDER BY t.fecha DESC), '[]'::jsonb))
  FROM (
    SELECT 'SALIDA'::text AS tipo_movimiento, s.id, s.fecha, s.material_id AS referencia, s.cantidad
    FROM salidas s WHERE s.colaborador_solicitante_id = p_colaborador_id
    UNION ALL
    SELECT 'HERRAMIENTA_ASIGNADA', a.id, a.fecha_entrega, a.herramienta_id, NULL::numeric
    FROM asignaciones_herramienta a WHERE a.colaborador_id = p_colaborador_id
  ) t;
$$ LANGUAGE sql SECURITY DEFINER;

CREATE FUNCTION fn_historial_trabajo(p_trabajo_id TEXT) RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(t ORDER BY t.fecha DESC), '[]'::jsonb))
  FROM (
    SELECT 'SALIDA'::text AS tipo_movimiento, s.id, s.fecha, s.material_id, s.cantidad
    FROM salidas s WHERE s.trabajo_id = p_trabajo_id
    UNION ALL
    SELECT 'SOBRANTE_DEVUELTO', ed.entrada_id, e.fecha, ed.material_id, ed.cantidad
    FROM entrada_detalle ed JOIN entradas e ON e.id = ed.entrada_id WHERE e.trabajo_id = p_trabajo_id
  ) t;
$$ LANGUAGE sql SECURITY DEFINER;
