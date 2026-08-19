// src/views/salidas.view.js — Registro de salidas: un movimiento completo
// (cabecera) con uno o varios materiales (detalle) — mismo patrón que
// entradas.view.js (compra multi-ítem). Un único consecutivo, una única
// fecha, un único trabajo y un único colaborador solicitante por salida.
//
// El colaborador solo puede ser uno de los asignados al trabajo elegido:
// las opciones que no pertenecen quedan visibles pero disabled (punto 4).
// Esa es solo la mitad visual — la validación real vive en el backend
// (fn_registrar_salida, ver 006_salidas_multi_item.sql), así que aunque
// esto falle o se manipule el DOM, el servidor rechaza igual.

import { DB } from '../core/state.js';
import { listarMateriales } from '../services/material.service.js';
import { listarUbicaciones } from '../services/ubicacion.service.js';
import { listarColaboradores } from '../services/colaborador.service.js';
import { listarTrabajos } from '../services/trabajo.service.js';
import { registrarSalida } from '../services/salida.service.js';
import {
  esc, materialLabel, materialPickerHTML, pintarListaMaterialPicker,
  cerrarMaterialPickerList, fijarValorMaterialPicker,
} from '../utils/dom.utils.js';
import { toast, screenLoad } from '../utils/modal.utils.js';

let _items = []; // [{ materialId, ubicacionId, cantidad, observacion }]

export async function rSalidas() {
  const main = document.getElementById('main-view');
  main.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 14px;font-size:16px">Registrar salida</h2>
      <div class="fgr"><label>Trabajo asociado (opcional)</label>
        <select id="fsa-trabajo" onchange="actualizarColaboradoresPorTrabajo()"><option value="">— Ninguno / uso general —</option></select>
      </div>
      <div class="fgr"><label>Colaborador solicitante</label><select id="fsa-colaborador"></select></div>
      <p id="fsa-colaborador-info" style="color:var(--muted);font-size:12.5px;margin:-8px 0 14px"></p>
      <div class="fgr" id="fsa-motivo-wrap"><label>Motivo (uso general, sin trabajo)</label><input id="fsa-motivo" placeholder="ej. mantenimiento rápido, uso general"></div>

      <table>
        <thead><tr><th>Material</th><th style="width:120px">Ubicación</th><th style="width:100px">Cantidad</th><th>Observación</th><th></th></tr></thead>
        <tbody id="tb-items-salida"></tbody>
      </table>
      <div style="margin:12px 0">
        <button class="btn sec" onclick="agregarItemSalida()">+ Agregar ítem</button>
      </div>
      <button class="btn" id="btn-guardar-salida" onclick="guardarSalidaUI()">Registrar salida</button>
    </div>
  `;

  screenLoad(true, 'Cargando…');
  const [rMat, rUbi, rCol, rTra] = await Promise.all([
    listarMateriales(), listarUbicaciones(), listarColaboradores(), listarTrabajos('ABIERTO'),
  ]);
  screenLoad(false);

  DB.materiales = rMat.ok ? (rMat.data || []) : [];
  DB.ubicaciones = rUbi.ok ? (rUbi.data || []) : [];
  DB.colaboradores = rCol.ok ? (rCol.data || []) : [];
  DB.trabajos = rTra.ok ? (rTra.data || []) : [];

  document.getElementById('fsa-trabajo').innerHTML += DB.trabajos.map((t) => `<option value="${t.id}">${esc(t.id)} — ${esc(t.descripcion)}</option>`).join('');

  _items = [];
  _pintarItemsSalida();
  _pintarSelectColaborador();
  mostrarMotivoLibre();
}

function _opcionesUbicacion(seleccionado) {
  return DB.ubicaciones
    .map((u) => `<option value="${u.id}" ${u.id === seleccionado ? 'selected' : ''}>${esc(u.nombre)}</option>`)
    .join('');
}

// ── Colaborador restringido al trabajo seleccionado (punto 4) ────────
function _pintarSelectColaborador() {
  const trabajoId = document.getElementById('fsa-trabajo').value;
  const trabajo = trabajoId ? DB.trabajos.find((t) => t.id === trabajoId) : null;
  const permitidos = trabajo ? new Set((trabajo.colaboradores_ids || []).map(Number)) : null; // null = sin trabajo, todos habilitados

  const sel = document.getElementById('fsa-colaborador');
  const valorPrevio = sel.value;
  sel.innerHTML = DB.colaboradores.map((c) => {
    const deshabilitado = permitidos ? !permitidos.has(c.id) : false;
    return `<option value="${c.id}" ${deshabilitado ? 'disabled' : ''}>${esc(c.nombre)}${deshabilitado ? ' — no asignado a este trabajo' : ''}</option>`;
  }).join('');

  const sigueValido = valorPrevio && (!permitidos || permitidos.has(Number(valorPrevio)));
  sel.value = sigueValido ? valorPrevio : '';

  const info = document.getElementById('fsa-colaborador-info');
  info.textContent = trabajo ? 'Solo pueden solicitar quienes fueron asignados a este trabajo.' : '';
}

export function actualizarColaboradoresPorTrabajo() {
  _pintarSelectColaborador();
  mostrarMotivoLibre();
}

export function mostrarMotivoLibre() {
  const tieneTrabajo = !!document.getElementById('fsa-trabajo').value;
  document.getElementById('fsa-motivo-wrap').style.display = tieneTrabajo ? 'none' : 'flex';
}

// Filtrado del combobox de material (llamado desde app.js vía
// filtrarMaterialPicker) — mismo patrón que entradas.view.js.
export function filtrarPickerSalida(idx, texto) {
  pintarListaMaterialPicker(`salida-${idx}`, DB.materiales, texto, (materialId) => {
    const m = DB.materiales.find((x) => x.id === materialId);
    if (!m) return;
    actualizarItemSalida(idx, 'materialId', materialId);
    fijarValorMaterialPicker(`salida-${idx}`, materialLabel(m));
    cerrarMaterialPickerList(`salida-${idx}`);
  });
}

// ── Ítems de la salida ─────────────────────────────────────────────
export function agregarItemSalida() {
  if (!DB.materiales.some((m) => m.estado === 'ACTIVO')) {
    toast('No hay materiales activos para registrar una salida', 'err');
    return;
  }
  _items.push({
    materialId: DB.materiales.find((m) => m.estado === 'ACTIVO').id,
    ubicacionId: DB.ubicaciones[0] ? DB.ubicaciones[0].id : null,
    cantidad: '',
    observacion: '',
  });
  _pintarItemsSalida();
}

function _pintarItemsSalida() {
  const tb = document.getElementById('tb-items-salida');
  if (!_items.length) {
    tb.innerHTML = '<tr><td colspan="5" class="empty">Agrega al menos un ítem</td></tr>';
    return;
  }
  tb.innerHTML = _items.map((it, idx) => `
    <tr>
      <td>${materialPickerHTML(`salida-${idx}`, DB.materiales.find((m) => m.id === it.materialId))}</td>
      <td><select onchange="actualizarItemSalida(${idx}, 'ubicacionId', Number(this.value))">${_opcionesUbicacion(it.ubicacionId)}</select></td>
      <td><input type="number" step="0.01" value="${esc(it.cantidad)}" oninput="actualizarItemSalida(${idx}, 'cantidad', this.value)"></td>
      <td><input value="${esc(it.observacion)}" placeholder="opcional" oninput="actualizarItemSalida(${idx}, 'observacion', this.value)"></td>
      <td><button class="btn sec" onclick="quitarItemSalida(${idx})">✕</button></td>
    </tr>
  `).join('');
}

export function actualizarItemSalida(idx, campo, valor) {
  if (!_items[idx]) return;
  _items[idx][campo] = valor;
}

export function quitarItemSalida(idx) {
  _items.splice(idx, 1);
  _pintarItemsSalida();
}

export async function guardarSalidaUI() {
  const trabajoId = document.getElementById('fsa-trabajo').value || null;
  const colaboradorSolicitanteId = Number(document.getElementById('fsa-colaborador').value) || null;
  const motivoLibre = document.getElementById('fsa-motivo').value.trim();

  if (!colaboradorSolicitanteId) { toast('Selecciona el colaborador solicitante', 'err'); return; }
  if (!trabajoId && !motivoLibre) { toast('Indica un trabajo o un motivo de uso general', 'err'); return; }
  if (!_items.length) { toast('Agrega al menos un ítem', 'err'); return; }
  for (const it of _items) {
    if (!it.cantidad || Number(it.cantidad) <= 0) { toast('Cada ítem necesita una cantidad mayor a cero', 'err'); return; }
  }

  const btn = document.getElementById('btn-guardar-salida');
  btn.disabled = true;
  screenLoad(true, 'Registrando salida…');
  const res = await registrarSalida({
    colaboradorSolicitanteId, trabajoId, motivoLibre,
    items: _items.map((it) => ({
      materialId: it.materialId,
      ubicacionId: it.ubicacionId,
      cantidad: Number(it.cantidad),
      observacion: it.observacion.trim() || null,
    })),
  });
  screenLoad(false);
  btn.disabled = false;

  if (!res.ok) { toast(res.error || 'No se pudo registrar la salida', 'err'); return; }
  toast(`Salida registrada: ${res.id} (${_items.length} ítem${_items.length === 1 ? '' : 's'})`, 'ok');
  rSalidas();
}
