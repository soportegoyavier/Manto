-- 005_listar_herramientas_con_asignacion.sql — fn_listar_herramientas ahora
-- incluye quién tiene asignada cada herramienta (si aplica), para que la
-- vista de Herramientas no necesite una segunda función/acción solo para
-- eso (evita tener que redesplegar la Edge Function por un cambio de solo
-- lectura). Mismo nombre y firma — CREATE OR REPLACE, sin romper el allowlist.

CREATE OR REPLACE FUNCTION fn_listar_herramientas(p_estado TEXT) RETURNS JSONB AS $$
  SELECT jsonb_build_object('ok', true, 'data', COALESCE(jsonb_agg(t), '[]'::jsonb))
  FROM (
    SELECT
      h.*,
      a.id AS asignacion_id,
      a.colaborador_id AS asignado_a_id,
      c.nombre AS asignado_a_nombre
    FROM herramientas h
    LEFT JOIN asignaciones_herramienta a ON a.herramienta_id = h.id AND a.estado = 'ACTIVA'
    LEFT JOIN colaboradores c ON c.id = a.colaborador_id
    WHERE (p_estado IS NULL OR h.estado = p_estado)
    ORDER BY h.nombre
  ) t;
$$ LANGUAGE sql SECURITY DEFINER;
