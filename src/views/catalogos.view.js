// src/views/catalogos.view.js — Administración de catálogos base: categorías
// (+ subcategorías), ubicaciones, proveedores y colaboradores. Sirven como
// filtros en el resto de vistas (Materiales, Entradas, Salidas…).
//
// Ubicaciones/proveedores/colaboradores son catálogos de un solo campo
// (nombre) — se editan con prompt() en vez de un modal dedicado, mismo
// patrón liviano que ya usa Zaiko para sus catálogos simples
// (openAddCatalogo() en app.js). Categorías/subcategorías sí llevan modal
// propio porque necesitan más de un campo (prefijo + nombre).

import { DB } from '../core/state.js';
import {
  listarCategorias, crearCategoria, editarCategoria,
  listarSubcategorias, crearSubcategoria, editarSubcategoria,
} from '../services/categoria.service.js';
import { listarUbicaciones, crearUbicacion, editarUbicacion } from '../services/ubicacion.service.js';
import { listarProveedores, crearProveedor, editarProveedor } from '../services/proveedor.service.js';
import { listarColaboradores, crearColaborador, editarColaborador } from '../services/colaborador.service.js';
import { esc, empty } from '../utils/dom.utils.js';
import { openModal, CM, toast, screenLoad } from '../utils/modal.utils.js';

let _subcatAbiertaId = null;   // categoría cuya lista de subcategorías está expandida
let _editandoCategoriaId = null;
let _editandoSubcatId = null;
let _subcatCategoriaId = null; // categoría a la que pertenece la subcategoría en el modal

export async function rCatalogos() {
  const main = document.getElementById('main-view');
  main.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h2 style="margin:0;font-size:16px">Categorías</h2>
        <button class="btn" onclick="abrirCategoria(null)">+ Nueva categoría</button>
      </div>
      <table>
        <thead><tr><th style="width:90px">Prefijo</th><th>Nombre</th><th></th><th style="width:1%"></th></tr></thead>
        <tbody id="tb-categorias"><tr><td colspan="4" class="empty">Cargando…</td></tr></tbody>
      </table>
    </div>

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h2 style="margin:0;font-size:16px">Ubicaciones</h2>
        <button class="btn" onclick="agregarSimple('ubicacion')">+ Nueva</button>
      </div>
      <table><tbody id="tb-ubicaciones"><tr><td class="empty">Cargando…</td></tr></tbody></table>
    </div>

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h2 style="margin:0;font-size:16px">Proveedores</h2>
        <button class="btn" onclick="agregarSimple('proveedor')">+ Nuevo</button>
      </div>
      <table><tbody id="tb-proveedores"><tr><td class="empty">Cargando…</td></tr></tbody></table>
    </div>

    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h2 style="margin:0;font-size:16px">Colaboradores</h2>
        <button class="btn" onclick="agregarSimple('colaborador')">+ Nuevo</button>
      </div>
      <table><tbody id="tb-colaboradores"><tr><td class="empty">Cargando…</td></tr></tbody></table>
    </div>
  `;

  screenLoad(true, 'Cargando catálogos…');
  const [rCat, rUbi, rProv, rCol] = await Promise.all([
    listarCategorias(), listarUbicaciones(), listarProveedores(), listarColaboradores(),
  ]);
  screenLoad(false);

  DB.categorias = rCat.ok ? (rCat.data || []) : [];
  DB.ubicaciones = rUbi.ok ? (rUbi.data || []) : [];
  DB.proveedores = rProv.ok ? (rProv.data || []) : [];
  DB.colaboradores = rCol.ok ? (rCol.data || []) : [];

  _pintarCategorias();
  _pintarSimple('ubicaciones', 'tb-ubicaciones', 'ubicacion');
  _pintarSimple('proveedores', 'tb-proveedores', 'proveedor');
  _pintarSimple('colaboradores', 'tb-colaboradores', 'colaborador');
}

// ── Categorías + subcategorías ────────────────────────────────────
function _pintarCategorias() {
  const tb = document.getElementById('tb-categorias');
  if (!DB.categorias.length) { tb.innerHTML = empty(4, 'No hay categorías registradas'); return; }
  tb.innerHTML = DB.categorias.map((c) => `
    <tr>
      <td><code>${esc(c.prefijo)}</code></td>
      <td>${esc(c.nombre)}</td>
      <td><a href="#" onclick="toggleSubcategorias(${c.id});return false;" style="font-size:12.5px">
        ${_subcatAbiertaId === c.id ? '▾ Ocultar subcategorías' : '▸ Ver subcategorías'}
      </a></td>
      <td><button class="btn sec" onclick="abrirCategoria(${c.id})">Editar</button></td>
    </tr>
    ${_subcatAbiertaId === c.id ? _filaSubcategorias(c.id) : ''}
  `).join('');
}

function _filaSubcategorias(categoriaId) {
  return `<tr><td colspan="4" style="background:var(--bg)">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <strong style="font-size:12.5px">Subcategorías</strong>
      <button class="btn sec" style="font-size:12px;padding:5px 10px" onclick="abrirSubcategoria(${categoriaId}, null)">+ Subcategoría</button>
    </div>
    <div id="sub-list-${categoriaId}" class="empty">Cargando…</div>
  </td></tr>`;
}

export async function toggleSubcategorias(categoriaId) {
  _subcatAbiertaId = _subcatAbiertaId === categoriaId ? null : categoriaId;
  _pintarCategorias();
  if (_subcatAbiertaId === categoriaId) await _cargarSubcategorias(categoriaId);
}

async function _cargarSubcategorias(categoriaId) {
  const res = await listarSubcategorias(categoriaId);
  const el = document.getElementById(`sub-list-${categoriaId}`);
  if (!el) return;
  if (!res.ok || !(res.data || []).length) { el.innerHTML = '<span class="empty">Sin subcategorías todavía</span>'; return; }
  el.innerHTML = res.data.map((s) => `
    <div style="display:flex;justify-content:space-between;padding:4px 0;font-size:13px">
      <span>${esc(s.nombre)}</span>
      <a href="#" onclick="abrirSubcategoria(${categoriaId}, ${s.id});return false;">Editar</a>
    </div>
  `).join('');
}

export function abrirCategoria(id) {
  _editandoCategoriaId = id;
  const cat = id ? DB.categorias.find((c) => c.id === id) : null;
  document.getElementById('m-categoria-title').textContent = id ? 'Editar categoría' : 'Nueva categoría';
  document.getElementById('fc-prefijo').value = cat ? cat.prefijo : '';
  document.getElementById('fc-nombre').value = cat ? cat.nombre : '';
  openModal('m-categoria');
}

export async function guardarCategoria() {
  const prefijo = document.getElementById('fc-prefijo').value.trim().toUpperCase();
  const nombre = document.getElementById('fc-nombre').value.trim();
  if (!prefijo || !nombre) { toast('Prefijo y nombre son obligatorios', 'err'); return; }

  const res = _editandoCategoriaId
    ? await editarCategoria(_editandoCategoriaId, prefijo, nombre)
    : await crearCategoria(prefijo, nombre);
  if (!res.ok) { toast(res.error || 'No se pudo guardar', 'err'); return; }
  toast('Categoría guardada', 'ok');
  CM('m-categoria');
  rCatalogos();
}

export function abrirSubcategoria(categoriaId, id) {
  _subcatCategoriaId = categoriaId;
  _editandoSubcatId = id;
  document.getElementById('m-subcategoria-title').textContent = id ? 'Editar subcategoría' : 'Nueva subcategoría';
  document.getElementById('fs-nombre').value = '';
  openModal('m-subcategoria');
}

export async function guardarSubcategoria() {
  const nombre = document.getElementById('fs-nombre').value.trim();
  if (!nombre) { toast('El nombre es obligatorio', 'err'); return; }

  const res = _editandoSubcatId
    ? await editarSubcategoria(_editandoSubcatId, _subcatCategoriaId, nombre)
    : await crearSubcategoria(_subcatCategoriaId, nombre);
  if (!res.ok) { toast(res.error || 'No se pudo guardar', 'err'); return; }
  toast('Subcategoría guardada', 'ok');
  CM('m-subcategoria');
  await _cargarSubcategorias(_subcatCategoriaId);
}

// ── Catálogos simples de un solo campo (ubicación/proveedor/colaborador) ──
const _SIMPLE = {
  ubicacion:    { coleccion: 'ubicaciones',    crear: crearUbicacion,    editar: editarUbicacion },
  proveedor:    { coleccion: 'proveedores',    crear: crearProveedor,    editar: editarProveedor },
  colaborador:  { coleccion: 'colaboradores',  crear: crearColaborador,  editar: editarColaborador },
};

function _pintarSimple(coleccion, tbodyId, tipo) {
  const tb = document.getElementById(tbodyId);
  const items = DB[coleccion] || [];
  if (!items.length) { tb.innerHTML = empty(1, 'No hay registros todavía'); return; }
  tb.innerHTML = items.map((it) => `
    <tr>
      <td>${esc(it.nombre)}</td>
      <td style="width:1%;text-align:right"><a href="#" onclick="editarSimple('${tipo}', ${it.id}, '${esc(it.nombre).replace(/'/g, "\\'")}');return false;">Editar</a></td>
    </tr>
  `).join('');
}

export async function agregarSimple(tipo) {
  const nombre = prompt('Nombre:');
  if (!nombre || !nombre.trim()) return;
  const res = await _SIMPLE[tipo].crear(nombre.trim());
  if (!res.ok) { toast(res.error || 'No se pudo guardar', 'err'); return; }
  toast('Registrado', 'ok');
  rCatalogos();
}

export async function editarSimple(tipo, id, nombreActual) {
  const nombre = prompt('Nuevo nombre:', nombreActual);
  if (!nombre || !nombre.trim()) return;
  const res = await _SIMPLE[tipo].editar(id, nombre.trim());
  if (!res.ok) { toast(res.error || 'No se pudo guardar', 'err'); return; }
  toast('Actualizado', 'ok');
  rCatalogos();
}
