// src/views/trabajos.view.js — Trabajos: entidad nueva que no existía antes
// de este proyecto (Análisis Funcional §7). Un trabajo puede consumir
// material en varias salidas a lo largo de varios días; el cierre es
// siempre manual y nunca obligatorio.

import { DB } from '../core/state.js';
import { listarColaboradores } from '../services/colaborador.service.js';
import { listarTrabajos, crearTrabajo, cerrarTrabajo, historialTrabajo } from '../services/trabajo.service.js';
import { esc, empty, bdg, fd } from '../utils/dom.utils.js';
import { fmtNum } from '../utils/format.utils.js';
import { openModal, CM, toast, screenLoad } from '../utils/modal.utils.js';

const TIPOS = ['ELÉCTRICO', 'PLOMERÍA', 'PINTURA', 'FERRETERÍA', 'CONSTRUCCIÓN', 'ASEO', 'JARDINERÍA', 'CERRAJERÍA/SEGURIDAD', 'GENERAL'];

let _filtroEstado = 'ABIERTO';
let _historialAbiertoId = null;

export async function rTrabajos() {
  const main = document.getElementById('main-view');
  main.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h2 style="margin:0;font-size:16px">Trabajos</h2>
        <button class="btn" onclick="abrirTrabajo()">+ Nuevo trabajo</button>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:12px">
        <button class="btn ${_filtroEstado === 'ABIERTO' ? '' : 'sec'}" onclick="filtrarTrabajos('ABIERTO')">Abiertos</button>
        <button class="btn ${_filtroEstado === 'CERRADO' ? '' : 'sec'}" onclick="filtrarTrabajos('CERRADO')">Cerrados</button>
        <button class="btn ${_filtroEstado === null ? '' : 'sec'}" onclick="filtrarTrabajos(null)">Todos</button>
      </div>
      <table>
        <thead><tr><th style="width:90px">ID</th><th>Descripción</th><th>Tipo</th><th>Estado</th><th>Apertura</th><th></th></tr></thead>
        <tbody id="tb-trabajos"><tr><td colspan="6" class="empty">Cargando…</td></tr></tbody>
      </table>
    </div>
  `;

  screenLoad(true, 'Cargando trabajos…');
  const [rTra, rCol] = await Promise.all([listarTrabajos(_filtroEstado), listarColaboradores()]);
  screenLoad(false);

  DB.trabajos = rTra.ok ? (rTra.data || []) : [];
  DB.colaboradores = rCol.ok ? (rCol.data || []) : [];

  _pintarTabla();
}

export function filtrarTrabajos(estado) {
  _filtroEstado = estado;
  rTrabajos();
}

function _pintarTabla() {
  const tb = document.getElementById('tb-trabajos');
  if (!DB.trabajos.length) { tb.innerHTML = empty(6, 'No hay trabajos para este filtro'); return; }
  tb.innerHTML = DB.trabajos.map((t) => `
    <tr>
      <td><code>${esc(t.id)}</code></td>
      <td>${esc(t.descripcion)}</td>
      <td>${esc(t.tipo || '—')}</td>
      <td>${bdg(t.estado)}</td>
      <td>${fd(t.fecha_apertura)}</td>
      <td style="white-space:nowrap">
        <button class="btn sec" onclick="toggleHistorialTrabajo('${t.id}')">${_historialAbiertoId === t.id ? 'Ocultar' : 'Historial'}</button>
        ${t.estado === 'ABIERTO' ? `<button class="btn sec" onclick="cerrarTrabajoUI('${t.id}')">Cerrar</button>` : ''}
      </td>
    </tr>
    ${_historialAbiertoId === t.id ? `<tr><td colspan="6" style="background:var(--bg)"><div id="hist-trabajo-${t.id}" class="empty">Cargando historial…</div></td></tr>` : ''}
  `).join('');

  if (_historialAbiertoId) _cargarHistorial(_historialAbiertoId);
}

export async function toggleHistorialTrabajo(id) {
  _historialAbiertoId = _historialAbiertoId === id ? null : id;
  _pintarTabla();
}

async function _cargarHistorial(id) {
  const el = document.getElementById(`hist-trabajo-${id}`);
  if (!el) return;
  const res = await historialTrabajo(id);
  if (!res.ok || !(res.data || []).length) { el.innerHTML = '<span class="empty">Sin movimientos todavía</span>'; return; }
  el.innerHTML = res.data.map((m) => `
    <div style="display:flex;gap:14px;padding:4px 0;font-size:13px">
      <span style="width:150px">${fd(m.fecha)}</span>
      <span style="width:170px">${bdg(m.tipo_movimiento)}</span>
      <span style="width:110px"><code>${esc(m.material_id)}</code></span>
      <span>${fmtNum(m.cantidad)}</span>
    </div>
  `).join('');
}

export function abrirTrabajo() {
  document.getElementById('ft-descripcion').value = '';
  document.getElementById('ft-tipo').innerHTML = TIPOS.map((t) => `<option>${t}</option>`).join('');
  document.getElementById('ft-colaboradores').innerHTML = DB.colaboradores.map((c) => `
    <label style="display:flex;align-items:center;gap:6px;font-weight:400;margin-bottom:4px">
      <input type="checkbox" value="${c.id}" style="width:auto"> ${esc(c.nombre)}
    </label>
  `).join('');
  openModal('m-trabajo');
}

export async function guardarTrabajo() {
  const descripcion = document.getElementById('ft-descripcion').value.trim();
  const tipo = document.getElementById('ft-tipo').value;
  const colaboradoresIds = Array.from(document.querySelectorAll('#ft-colaboradores input:checked')).map((el) => Number(el.value));

  if (!descripcion) { toast('La descripción es obligatoria', 'err'); return; }
  if (!colaboradoresIds.length) { toast('Selecciona al menos un colaborador ejecutor', 'err'); return; }

  screenLoad(true, 'Creando trabajo…');
  const res = await crearTrabajo({ descripcion, tipo, colaboradoresIds });
  screenLoad(false);

  if (!res.ok) { toast(res.error || 'No se pudo crear el trabajo', 'err'); return; }
  toast(`Trabajo creado: ${res.id}`, 'ok');
  CM('m-trabajo');
  rTrabajos();
}

export async function cerrarTrabajoUI(id) {
  if (!confirm(`¿Cerrar el trabajo ${id}? Podrás seguir consultando su historial, pero ya no aparecerá como abierto.`)) return;
  const res = await cerrarTrabajo(id);
  if (!res.ok) { toast(res.error || 'No se pudo cerrar', 'err'); return; }
  toast('Trabajo cerrado', 'ok');
  rTrabajos();
}
