// src/utils/id.utils.js — Ayudas de solo lectura sobre IDs.
// El ID real siempre lo genera fn_generar_id() en el servidor (ver
// Arquitectura Técnica v1 §3.2) — nada aquí genera IDs, solo los interpreta
// para mostrarlos o para armar filtros en la UI.

export function prefijoDe(id) {
  const m = /^([A-Z]+)-\d+$/.exec(id || '');
  return m ? m[1] : '';
}

export function esIdValido(id) {
  return /^[A-Z]+-\d{4,}$/.test(id || '');
}
