-- 004_revoke_grant.sql — Cierra el acceso directo a los fn_*.
--
-- APLICAR SOLO DESPUÉS de desplegar y probar en producción la Edge Function
-- inventario-mantenimiento-api (mismo orden de precaución que 015_revoke_anon_zaiko.sql
-- en Zaiko) — a partir de aquí, anon/authenticated ya no pueden invocar
-- ningún fn_* directamente; todo tiene que pasar por la Edge Function con
-- service_role.

DO $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    SELECT p.proname, pg_get_function_identity_arguments(p.oid) AS args
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname LIKE 'fn\_%'
  LOOP
    EXECUTE format('REVOKE EXECUTE ON FUNCTION public.%I(%s) FROM PUBLIC, anon, authenticated', r.proname, r.args);
    EXECUTE format('GRANT EXECUTE ON FUNCTION public.%I(%s) TO service_role', r.proname, r.args);
  END LOOP;
END $$;
