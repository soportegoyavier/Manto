// src/utils/dom.utils.js — Funciones puras de DOM y formato de display.
// Adaptado del mismo patrón usado en Zaiko (src/utils/dom.utils.js) — se
// duplica en vez de importarse porque son dos apps independientes hasta la
// integración (ver Arquitectura Técnica v1, §2).

export function esc(s) {
  return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
export function gv(id) { return (document.getElementById(id) || {}).value || ''; }
export function setText(id, v) { const el = document.getElementById(id); if (el) el.textContent = v; }
export function setHTML(id, h) { const el = document.getElementById(id); if (el) el.innerHTML = h; }

export function empty(cols, msg) {
  return "<tr><td colspan='" + cols + "' style='text-align:center;color:var(--muted);padding:22px;font-style:italic'>" + esc(msg) + '</td></tr>';
}

export function debounce(fn, ms) {
  let t = null;
  return function (...args) {
    if (t) clearTimeout(t);
    t = setTimeout(() => fn.apply(this, args), ms);
  };
}

// Fecha corta dd/mm/aaaa — mismo cuidado de timezone que fdh() en Zaiko:
// nunca asumir que un timestamptz sin normalizar ya está en hora local.
export function fd(d) {
  if (!d) return '—';
  try {
    const iso = String(d).replace(/T.*/, '').slice(0, 10);
    const [y, m, day] = iso.split('-');
    if (y && y.length === 4) return `${day}/${m}/${y}`;
    return String(d);
  } catch { return '—'; }
}

// Fecha + hora local, normalizando timezone explícito (Z / +HH:MM) igual
// que fdh() en Zaiko — este bug (fdh sin normalizar) ya costó una corrección
// ahí, así que se replica la solución probada desde el día 1 aquí.
export function fdh(d) {
  if (!d) return '—';
  try {
    const s = String(d);
    const norm = s.replace(' ', 'T');
    const dt = new Date(norm);
    if (isNaN(dt.getTime())) return s;
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(dt.getDate())}/${pad(dt.getMonth() + 1)}/${dt.getFullYear()} ${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
  } catch { return '—'; }
}

const BADGE_CLASS = {
  ACTIVO: 'bG', DISPONIBLE: 'bG', ABIERTO: 'bG', ENVIADO: 'bG',
  ASIGNADA: 'bO', PENDIENTE: 'bO', EN_MANTENIMIENTO: 'bB', CERRADO: 'bX',
  DESCONTINUADO: 'bR', DADA_DE_BAJA: 'bR', PERDIDA: 'bR', ACTIVA: 'bG', DEVUELTA: 'bX',
};
export function bdg(estado) {
  const c = BADGE_CLASS[(estado || '').toUpperCase()] || 'bX';
  return `<span class="bdg ${c}">${esc(estado || '—')}</span>`;
}
