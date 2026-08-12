// src/views/herramientas.view.js — Herramientas básicas asignadas de forma
// personal: 1 herramienta = 1 responsable a la vez (Análisis Funcional §8).
// Tablas propias, independientes del motor Activos+Préstamos de Zaiko.

import { DB } from '../core/state.js';
import { listarColaboradores } from '../services/colaborador.service.js';
import {
  listarHerramientas, crearHerramienta, asignarHerramienta,
  devolverHerramienta, darDeBajaHerramienta,
} from '../services/herramienta.service.js';
import { esc, empty, bdg } from '../utils/dom.utils.js';
import { openModal, CM, toast, screenLoad } from '../utils/modal.utils.js';

let _filtroEstado = null;
let _herramientaEnAccion = null;

export async function rHerramientas() {
  const main = document.getElementById('main-view');
  main.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h2 style="margin:0;font-size:16px">Herramientas</h2>
        <button class="btn" onclick="abrirHerramienta()">+ Nueva herramienta</button>
      </div>
      <div style="display:flex;gap:6px;margin-bottom:12px">
        <button class="btn ${_filtroEstado === null ? '' : 'sec'}" onclick="filtrarHerramientas(null)">Todas</button>
        <button class="btn ${_filtroEstado === 'DISPONIBLE' ? '' : 'sec'}" onclick="filtrarHerramientas('DISPONIBLE')">Disponibles</button>
        <button class="btn ${_filtroEstado === 'ASIGNADA' ? '' : 'sec'}" onclick="filtrarHerramientas('ASIGNADA')">Asignadas</button>
      </div>
      <table>
        <thead><tr><th style="width:90px">ID</th><th>Nombre</th><th>Categoría</th><th>Estado</th><th>Responsable</th><th></th></tr></thead>
        <tbody id="tb-herramientas"><tr><td colspan="6" class="empty">Cargando…</td></tr></tbody>
      </table>
    </div>
  `;

  screenLoad(true, 'Cargando herramientas…');
  const [rHta, rCol] = await Promise.all([listarHerramientas(_filtroEstado), listarColaboradores()]);
  screenLoad(false);

  DB.herramientas = rHta.ok ? (rHta.data || []) : [];
  DB.colaboradores = rCol.ok ? (rCol.data || []) : [];

  _pintarTabla();
}

export function filtrarHerramientas(estado) {
  _filtroEstado = estado;
  rHerramientas();
}

function _pintarTabla() {
  const tb = document.getElementById('tb-herramientas');
  if (!DB.herramientas.length) { tb.innerHTML = empty(6, 'No hay herramientas para este filtro'); return; }
  tb.innerHTML = DB.herramientas.map((h) => `
    <tr>
      <td><code>${esc(h.id)}</code></td>
      <td>${esc(h.nombre)}</td>
      <td>${esc(h.categoria || '—')}</td>
      <td>${bdg(h.estado)}</td>
      <td>${h.asignado_a_nombre ? `${esc(h.asignado_a_nombre)} <code>#${h.asignado_a_id}</code>` : bdg('SIN ASIGNAR')}</td>
      <td style="white-space:nowrap">
        ${h.estado === 'DISPONIBLE' ? `<button class="btn sec" onclick="abrirAsignarHerramienta('${h.id}')">Asignar</button>` : ''}
        ${h.estado === 'ASIGNADA' ? `<button class="btn sec" onclick="devolverHerramientaUI('${h.asignacion_id}', '${h.id}')">Devolver</button>` : ''}
        ${h.estado === 'DISPONIBLE' || h.estado === 'ASIGNADA' ? `<button class="btn sec" onclick="abrirBajaHerramienta('${h.id}')">Dar de baja</button>` : ''}
      </td>
    </tr>
  `).join('');
}

export function abrirHerramienta() {
  document.getElementById('fh-nombre').value = '';
  document.getElementById('fh-categoria').value = '';
  openModal('m-herramienta');
}

export async function guardarHerramienta() {
  const nombre = document.getElementById('fh-nombre').value.trim();
  const categoria = document.getElementById('fh-categoria').value.trim() || null;
  if (!nombre) { toast('El nombre es obligatorio', 'err'); return; }

  const res = await crearHerramienta(nombre, categoria);
  if (!res.ok) { toast(res.error || 'No se pudo guardar', 'err'); return; }
  toast(`Herramienta creada: ${res.id}`, 'ok');
  CM('m-herramienta');
  rHerramientas();
}

export function abrirAsignarHerramienta(herramientaId) {
  _herramientaEnAccion = herramientaId;
  document.getElementById('fa-colaborador').innerHTML = DB.colaboradores.map((c) => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('');
  openModal('m-asignar-herramienta');
}

export async function guardarAsignacionHerramienta() {
  const colaboradorId = Number(document.getElementById('fa-colaborador').value);
  const res = await asignarHerramienta(_herramientaEnAccion, colaboradorId);
  if (!res.ok) { toast(res.error || 'No se pudo asignar', 'err'); return; }
  toast('Herramienta asignada', 'ok');
  CM('m-asignar-herramienta');
  rHerramientas();
}

export async function devolverHerramientaUI(asignacionId, herramientaId) {
  if (!confirm(`¿Registrar la devolución de ${herramientaId}?`)) return;
  const res = await devolverHerramienta(asignacionId);
  if (!res.ok) { toast(res.error || 'No se pudo registrar la devolución', 'err'); return; }
  toast('Devolución registrada', 'ok');
  rHerramientas();
}

export function abrirBajaHerramienta(herramientaId) {
  _herramientaEnAccion = herramientaId;
  document.getElementById('fb-motivo').value = '';
  document.getElementById('fb-mal-uso').checked = false;
  openModal('m-baja-herramienta');
}

export async function guardarBajaHerramienta() {
  const motivo = document.getElementById('fb-motivo').value.trim();
  const atribuibleMalUso = document.getElementById('fb-mal-uso').checked;
  if (!motivo) { toast('El motivo es obligatorio', 'err'); return; }

  const res = await darDeBajaHerramienta(_herramientaEnAccion, motivo, atribuibleMalUso);
  if (!res.ok) { toast(res.error || 'No se pudo dar de baja', 'err'); return; }
  toast('Herramienta dada de baja', 'ok');
  CM('m-baja-herramienta');
  rHerramientas();
}
