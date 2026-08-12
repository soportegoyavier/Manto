// inventario-mantenimiento-api — Edge Function proxy para todas las
// operaciones de este proyecto. Mismo patrón que zaiko-api en Zaiko, pero
// con su propio proyecto Supabase, su propio SESSION_JWT_SECRET y su propio
// shared/permissions.js — son sistemas independientes (ver Arquitectura
// Técnica v1 §1 y §13).
//
// El cliente llama con { action: 'fn_nombre', ...params }. Esta función:
//   1. Valida que `action` esté en ALLOWED_ACTIONS y en ACCIONES.
//   2. Si la acción no es pública, verifica el JWT de sesión y relee el rol
//      EN VIVO desde `usuarios` (nunca confía en un rol embebido en el token).
//   3. Comprueba el permiso que exige la acción contra el rol del usuario.
//   4. Ejecuta vía supabase.rpc(action, params) con la clave service_role
//      (nunca expuesta al cliente).
//
// Despliegue:
//   supabase functions deploy inventario-mantenimiento-api --project-ref <ref> --no-verify-jwt
//
// --no-verify-jwt es OBLIGATORIO: el header Authorization lleva el JWT propio
// de este proyecto (firmado con SESSION_JWT_SECRET), no la anon key de
// Supabase. Sin ese flag, el gateway intenta validarlo contra su propio
// secreto y rechaza toda request autenticada con 401.
//
// Ejecutar 004_revoke_grant.sql SOLO después de desplegar y probar esta
// función en producción.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SignJWT, jwtVerify } from 'https://esm.sh/jose@5';
import { ACCIONES as ACCIONES_RAW, puedeEjecutar, esPublica } from '../../../shared/permissions.js';

const ACCIONES: Record<string, { permiso?: string; public?: boolean }> = ACCIONES_RAW;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const ALLOWED_ACTIONS = new Set(Object.keys(ACCIONES));

// ── Convención de mayúsculas (propuesta, ver Arquitectura Técnica v1 §12) ──
// Igual que en Zaiko: todo en mayúsculas salvo correo, contraseña, URLs y
// nombres de tabla. Pendiente de confirmación final del usuario — se puede
// desactivar borrando la llamada a mayusculizar() más abajo sin tocar nada más.
function esCampoExcluidoMayus(key: string): boolean {
  const k = key.toLowerCase().replace(/^p_/, '');
  if (k === 'tabla') return true;
  if (k.includes('correo') || k.includes('email')) return true;
  if (k.includes('password') || k.includes('contrasena') || k.includes('contraseña')) return true;
  if (k === 'url' || k.endsWith('_url')) return true;
  return false;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function mayusculizar(obj: any): any {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) return obj.map(mayusculizar);
  if (typeof obj === 'object') {
    const res: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (typeof v === 'string') {
        res[k] = esCampoExcluidoMayus(k) ? v : v.toUpperCase();
      } else if (v !== null && typeof v === 'object') {
        res[k] = mayusculizar(v);
      } else {
        res[k] = v;
      }
    }
    return res;
  }
  return obj;
}

// ── Identidad: emisión y verificación del JWT de sesión ──────────────
function _jwtSecret(): Uint8Array {
  const s = Deno.env.get('SESSION_JWT_SECRET');
  if (!s) throw new Error('SESSION_JWT_SECRET no configurado');
  return new TextEncoder().encode(s);
}

async function _emitirToken(idUsuario: string): Promise<string> {
  return await new SignJWT({ sub: idUsuario })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(_jwtSecret());
}

async function _verificarToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, _jwtSecret());
    return typeof payload.sub === 'string' ? payload.sub : null;
  } catch {
    return null;
  }
}

function _extraerBearer(req: Request): string {
  const h = req.headers.get('Authorization') || req.headers.get('authorization') || '';
  return h.replace(/^Bearer\s+/i, '').trim();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  function fail(status: number, msg: string) {
    return new Response(JSON.stringify({ error: msg }), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });
  }

  try {
    const body = await req.json();
    const { action, ...params } = body as { action: string; [key: string]: unknown };

    if (!action || !ALLOWED_ACTIONS.has(action) || !ACCIONES[action]) {
      return fail(403, 'Acción no permitida');
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
      { auth: { persistSession: false } },
    );

    const paramsUpper = mayusculizar(params);

    if (!esPublica(action)) {
      const token = _extraerBearer(req);
      const callerId = token ? await _verificarToken(token) : null;
      if (!callerId) return fail(401, 'Sesión inválida o expirada — inicia sesión de nuevo');

      const { data: userRow, error: userErr } = await supabase
        .from('usuarios')
        .select('rol, activo')
        .eq('id', callerId)
        .maybeSingle();
      if (userErr || !userRow) return fail(401, 'Sesión inválida — usuario no encontrado');

      const rol = (userRow as { rol?: string }).rol || '';
      if (!(userRow as { activo?: boolean }).activo) return fail(403, 'Cuenta desactivada');
      if (!puedeEjecutar(rol, action)) return fail(403, 'Tu rol no tiene permiso para esta acción');
    }

    const { data, error } = await supabase.rpc(action, paramsUpper);

    if (error) {
      return new Response(JSON.stringify({ error: error.message }), { status: 400, headers: { ...CORS, 'Content-Type': 'application/json' } });
    }

    if (action === 'fn_login' && data && (data as { ok?: boolean }).ok && (data as { id_usuario?: string }).id_usuario) {
      (data as Record<string, unknown>).token = await _emitirToken((data as { id_usuario: string }).id_usuario);
    }

    return new Response(JSON.stringify(data), { headers: { ...CORS, 'Content-Type': 'application/json' } });
  } catch (e) {
    return new Response(JSON.stringify({ error: String(e) }), { status: 500, headers: { ...CORS, 'Content-Type': 'application/json' } });
  }
});
