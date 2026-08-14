// src/views/materiales.view.js — Catálogo de materiales: consulta y edición
// de metadatos únicamente. Un material nace cuando entra físicamente por
// primera vez, así que la creación vive en entrada.view.js (registrarla ahí
// reutiliza abrirNuevoMaterial()/guardarMaterial() de este mismo archivo) —
// esta vista nunca ofrece un botón de alta directa.

import { DB } from '../core/state.js';
import { listarMateriales, crearMaterial, editarMaterial, darDeBajaMaterial } from '../services/material.service.js';
import { listarCategorias, listarSubcategorias } from '../services/categoria.service.js';
import { esc, empty, bdg, debounce } from '../utils/dom.utils.js';
import { fmtNum } from '../utils/format.utils.js';
import { openModal, CM, toast, screenLoad } from '../utils/modal.utils.js';

let _editandoId = null;
let _onMaterialCreado = null; // callback opcional para cuando se crea desde otra vista (ver entrada.view.js)
let _filtroTexto = '';

export async function rMateriales() {
  const main = document.getElementById('main-view');
  main.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px">
        <h2 style="margin:0;font-size:16px">Catálogo de materiales</h2>
      </div>
      <p style="color:var(--muted);font-size:12.5px;margin:0 0 12px">
        Solo consulta y edición de datos — un material nuevo se registra desde <strong>Entradas</strong> al recibir su primer lote.
      </p>
      <div class="search-box">
        <svg class="icon"><use href="#ic-search"></use></svg>
        <input id="fm-buscar" type="text" placeholder="Buscar por nombre o ID…" value="${esc(_filtroTexto)}" oninput="buscarMateriales(this.value)">
      </div>
      <table>
        <thead><tr><th>ID</th><th>Nombre</th><th>Especificación</th><th>Unidad</th><th>Stock total</th><th>Estado</th><th></th></tr></thead>
        <tbody id="tb-materiales"><tr><td colspan="7" class="empty">Cargando…</td></tr></tbody>
      </table>
    </div>`;

  screenLoad(true, 'Cargando materiales…');
  const [resMat, resCat] = await Promise.all([listarMateriales({ texto: _filtroTexto || null }), listarCategorias()]);
  screenLoad(false);

  if (!resMat.ok) { toast(resMat.error || 'Error cargando materiales', 'err'); return; }
  DB.materiales = resMat.data || [];
  DB.categorias = (resCat.data) || [];

  _pintarTabla();
  _llenarSelectCategorias();
}

async function _buscar(texto) {
  _filtroTexto = texto;
  const res = await listarMateriales({ texto: texto || null });
  if (!res.ok) { toast(res.error || 'Error buscando materiales', 'err'); return; }
  DB.materiales = res.data || [];
  _pintarTabla();
}
export const buscarMateriales = debounce(_buscar, 300);

function _pintarTabla() {
  const tb = document.getElementById('tb-materiales');
  if (!DB.materiales.length) { tb.innerHTML = empty(7, 'No hay materiales registrados todavía'); return; }
  tb.innerHTML = DB.materiales.map((m) => `
    <tr>
      <td><code>${esc(m.id)}</code></td>
      <td>${esc(m.nombre)}</td>
      <td>${esc(m.especificacion || '—')}</td>
      <td>${esc(m.unidad_medida)}</td>
      <td>${fmtNum(m.stock_total)}</td>
      <td>${bdg(m.estado)}</td>
      <td><button class="btn sec" onclick="editarMaterialUI('${m.id}')">Editar</button></td>
    </tr>
  `).join('');
}

function _llenarSelectCategorias() {
  const sel = document.getElementById('fm-categoria');
  sel.innerHTML = DB.categorias.map((c) => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('');
  sel.onchange = _llenarSelectSubcategorias;
  _llenarSelectSubcategorias();
}

async function _llenarSelectSubcategorias() {
  const catId = document.getElementById('fm-categoria').value;
  const sel = document.getElementById('fm-subcategoria');
  sel.innerHTML = '<option value="">— Ninguna —</option>';
  if (!catId) return;
  const res = await listarSubcategorias(Number(catId));
  if (res.ok) sel.innerHTML += (res.data || []).map((s) => `<option value="${s.id}">${esc(s.nombre)}</option>`).join('');
}

// onCreado(idNuevoMaterial) — si se pasa, guardarMaterial() lo llama en vez
// de refrescar esta vista (así Entradas puede crear un material sin perder
// el formulario de entrada que tiene abierto).
export function abrirNuevoMaterial(onCreado) {
  _editandoId = null;
  _onMaterialCreado = onCreado || null;
  document.getElementById('m-material-title').textContent = 'Nuevo material';
  document.getElementById('fm-nombre').value = '';
  document.getElementById('fm-especificacion').value = '';
  document.getElementById('fm-unidad').value = 'UNIDAD';
  document.getElementById('fm-stock-minimo').value = '0';
  openModal('m-material');
}

export function editarMaterialUI(id) {
  const m = DB.materiales.find((x) => x.id === id);
  if (!m) return;
  _editandoId = id;
  _onMaterialCreado = null;
  document.getElementById('m-material-title').textContent = 'Editar ' + id;
  document.getElementById('fm-nombre').value = m.nombre;
  document.getElementById('fm-categoria').value = m.categoria_id;
  _llenarSelectSubcategorias().then(() => {
    document.getElementById('fm-subcategoria').value = m.subcategoria_id || '';
  });
  document.getElementById('fm-especificacion').value = m.especificacion || '';
  document.getElementById('fm-unidad').value = m.unidad_medida;
  document.getElementById('fm-stock-minimo').value = m.stock_minimo;
  openModal('m-material');
}

export async function guardarMaterial() {
  const payload = {
    nombre: document.getElementById('fm-nombre').value.trim(),
    categoriaId: Number(document.getElementById('fm-categoria').value),
    subcategoriaId: document.getElementById('fm-subcategoria').value || null,
    especificacion: document.getElementById('fm-especificacion').value.trim() || null,
    unidadMedida: document.getElementById('fm-unidad').value,
    stockMinimo: Number(document.getElementById('fm-stock-minimo').value) || 0,
  };
  if (!payload.nombre || !payload.categoriaId) { toast('Nombre y categoría son obligatorios', 'err'); return; }

  screenLoad(true, 'Guardando…');
  const res = _editandoId ? await editarMaterial(_editandoId, payload) : await crearMaterial(payload);
  screenLoad(false);

  if (!res.ok) { toast(res.error || 'No se pudo guardar', 'err'); return; }
  toast(_editandoId ? 'Material actualizado' : `Material creado: ${res.id}`, 'ok');
  CM('m-material');

  if (!_editandoId && _onMaterialCreado) {
    const cb = _onMaterialCreado;
    _onMaterialCreado = null;
    cb(res.id);
  } else {
    rMateriales();
  }
}
