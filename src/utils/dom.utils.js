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

// ── Combobox de material (búsqueda por ID/nombre/especificación) ──
// Reemplaza los <select> gigantes de Entradas/Salidas por un input +
// lista filtrada, para que sea usable con catálogos grandes. pickerId debe
// ser único en la página (ej. 'compra-3', 'salida-5', 'sobrante').
export function materialLabel(m) {
  return `${m.id} — ${m.nombre}${m.especificacion ? ' (' + m.especificacion + ')' : ''}`;
}

export function materialPickerHTML(pickerId, materialActual) {
  return `<div class="mat-picker">
    <input type="text" id="mp-input-${pickerId}" autocomplete="off"
      value="${esc(materialActual ? materialLabel(materialActual) : '')}"
      placeholder="Buscar material…"
      oninput="filtrarMaterialPicker('${pickerId}', this.value)"
      onfocus="filtrarMaterialPicker('${pickerId}', this.value)"
      onblur="setTimeout(() => cerrarMaterialPicker('${pickerId}'), 150)">
    <div class="mat-picker-list" id="mp-list-${pickerId}"></div>
  </div>`;
}

// onElegir(materialId) es un closure real (no un atributo inline), así que
// cada vista puede pasar su propia lógica de selección sin duplicar el
// filtrado/pintado de la lista.
export function pintarListaMaterialPicker(pickerId, materiales, texto, onElegir) {
  const el = document.getElementById(`mp-list-${pickerId}`);
  if (!el) return;
  const q = (texto || '').trim().toLowerCase();
  const resultados = materiales
    .filter((m) => m.estado === 'ACTIVO')
    .filter((m) => !q || m.id.toLowerCase().includes(q) || m.nombre.toLowerCase().includes(q) || (m.especificacion || '').toLowerCase().includes(q))
    .slice(0, 8);
  el.innerHTML = resultados.length
    ? resultados.map((m) => `<div class="mat-picker-item" data-id="${esc(m.id)}">${esc(materialLabel(m))}</div>`).join('')
    : '<div class="mat-picker-empty">Sin resultados</div>';
  el.querySelectorAll('.mat-picker-item').forEach((div) => {
    div.onclick = () => onElegir(div.getAttribute('data-id'));
  });
  el.classList.add('on');
}

export function cerrarMaterialPickerList(pickerId) {
  const el = document.getElementById(`mp-list-${pickerId}`);
  if (el) el.classList.remove('on');
}

export function fijarValorMaterialPicker(pickerId, texto) {
  const input = document.getElementById(`mp-input-${pickerId}`);
  if (input) input.value = texto;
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
