// src/core/api.js — Única puerta de entrada al backend.
// Mismo patrón que zaiko-api: nunca se llama a Supabase directo (.from/.rpc)
// desde un service — todo pasa por la Edge Function, que valida el JWT de
// sesión propio y el permiso del rol antes de ejecutar el fn_* real.

import { _supabase, EDGE_FUNCTION } from './config.js';
import { SESSION, clearSession } from './state.js';

async function _invoke(action, params, token) {
  return _supabase.functions.invoke(EDGE_FUNCTION, {
    body: { action, ...params },
    headers: token ? { Authorization: 'Bearer ' + token } : {},
  });
}

// Diagnóstico (ver Arquitectura Técnica — punto 5, CORS/502): el gateway de
// Supabase devuelve estos códigos en fallos transitorios de infraestructura
// (ej. cold start en el free tier) — la respuesta nunca llega a ejecutar
// nuestro código, así que no trae cuerpo JSON ni el header CORS explícito,
// y el navegador lo reporta como error de CORS aunque el origen real es
// esto. Un 400/401/403 con cuerpo JSON válido es un error de negocio real
// y NUNCA debe reintentarse — solo estos códigos de gateway, una vez.
const _CODIGOS_GATEWAY_TRANSITORIOS = new Set([502, 503, 504]);

export async function apiCall(action, params = {}) {
  const token = (SESSION && SESSION.token) || '';
  let { data, error } = await _invoke(action, params, token);

  if (error) {
    const status = error.context && error.context.status;
    const esCuerpoJsonValido = !!(data && data.error);
    if (!esCuerpoJsonValido && (status === undefined || _CODIGOS_GATEWAY_TRANSITORIOS.has(status))) {
      await new Promise((r) => setTimeout(r, 600));
      ({ data, error } = await _invoke(action, params, token));
    }
  }

  if (error) {
    const status = error.context && error.context.status;
    if (status === 401) {
      clearSession();
      window.location.reload();
    }
    // error.message del cliente de Supabase es genérico ("Edge Function
    // returned a non-2xx status code") — el mensaje real que sí importa
    // (ej. "Stock insuficiente...") viene en el cuerpo JSON de la respuesta,
    // en error.context (el Response crudo). Zaiko tiene esta misma
    // limitación sin resolver (sbErr() en supabase-api.js); aquí sí se
    // parsea para no perder el mensaje real frente al usuario.
    let msg = (data && data.error) || error.message || 'Error de red';
    if (!(data && data.error) && error.context && typeof error.context.json === 'function') {
      try {
        const body = await error.context.clone().json();
        if (body && body.error) msg = body.error;
      } catch { /* cuerpo no era JSON o ya se leyó — se usa el mensaje genérico */ }
    }
    return { ok: false, error: msg };
  }
  if (data && data.error) return { ok: false, error: data.error };
  return { ok: true, ...data };
}
