// src/core/state.js — Estado en memoria del subproyecto.
// Equivalente reducido al DB/IDX de Zaiko: cache de catálogos y colecciones
// que las vistas leen directamente, sin volver a pedir al backend en cada render.

export const DB = {
  materiales: [],
  categorias: [],
  subcategorias: [],
  ubicaciones: [],
  proveedores: [],
  colaboradores: [],
  trabajos: [],
  herramientas: [],
  asignaciones: [],
};

// Sesión activa — se llena en auth.js tras un login exitoso.
// token: JWT firmado por la Edge Function (SESSION_JWT_SECRET propio).
export let SESSION = null;
export function setSession(s) { SESSION = s; }
export function clearSession() { SESSION = null; }

export function getItem(coleccion, id) {
  return (DB[coleccion] || []).find((x) => x.id === id) || null;
}
