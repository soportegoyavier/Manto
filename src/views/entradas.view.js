// src/views/entradas.view.js — Registro de entradas: compra (multi-ítem,
// con factura) y sobrante devuelto de un trabajo (Análisis Funcional §5).
// Aquí vive también la creación de materiales nuevos: un material nace
// cuando entra físicamente por primera vez, no antes (ver materiales.view.js).

import { DB } from '../core/state.js';
import { listarMateriales } from '../services/material.service.js';
import { listarUbicaciones } from '../services/ubicacion.service.js';
import { listarProveedores } from '../services/proveedor.service.js';
import { listarTrabajos } from '../services/trabajo.service.js';
import { registrarEntradaCompra, registrarEntradaSobrante } from '../services/entrada.service.js';
import { abrirNuevoMaterial } from './materiales.view.js';
import {
  esc, materialLabel, materialPickerHTML, pintarListaMaterialPicker,
  cerrarMaterialPickerList, fijarValorMaterialPicker,
} from '../utils/dom.utils.js';
import { toast, screenLoad } from '../utils/modal.utils.js';

let _items = []; // [{ materialId, ubicacionId, cantidad, costoUnitario }]
let _materialSobranteId = null;

export async function rEntradas() {
  const main = document.getElementById('main-view');
  main.innerHTML = `
    <div class="card">
      <h2 style="margin:0 0 14px;font-size:16px">Registrar entrada por compra</h2>
      <div class="fgr"><label>N.º de factura</label><input id="fe-factura"></div>
      <div class="fgr"><label>Proveedor</label><select id="fe-proveedor"><option value="">— Seleccionar —</option></select></div>
      <div class="fgr"><label>Recibido por</label><input id="fe-recibido" placeholder="Nombre de quien recibió"></div>

      <table>
        <thead><tr><th>Material</th><th style="width:130px">Ubicación</th><th style="width:110px">Cantidad</th><th style="width:130px">Costo unitario</th><th></th></tr></thead>
        <tbody id="tb-items-compra"></tbody>
      </table>
      <div style="display:flex;gap:8px;margin:12px 0">
        <button class="btn sec" onclick="agregarItemCompra()">+ Agregar ítem</button>
        <button class="btn sec" onclick="nuevoMaterialDesdeEntrada()">+ Material nuevo</button>
      </div>
      <button class="btn" id="btn-guardar-compra" onclick="guardarEntradaCompra()">Registrar entrada</button>
    </div>

    <div class="card">
      <h2 style="margin:0 0 14px;font-size:16px">Registrar sobrante devuelto a bodega</h2>
      <p style="color:var(--muted);font-size:12.5px;margin:-8px 0 14px">Material que sobró de un trabajo y regresa a bodega — no es una compra, no lleva factura ni costo.</p>
      <div class="fgr"><label>Material</label>${materialPickerHTML('sobrante', null)}</div>
      <div class="fgr"><label>Ubicación</label><select id="fs-ubicacion"></select></div>
      <div class="fgr"><label>Cantidad</label><input type="number" step="0.01" id="fs-cantidad"></div>
      <div class="fgr"><label>Trabajo de origen (opcional)</label><select id="fs-trabajo"><option value="">— Ninguno —</option></select></div>
      <div class="fgr"><label>Recibido por</label><input id="fs-recibido" placeholder="Nombre de quien recibió"></div>
      <button class="btn" id="btn-guardar-sobrante" onclick="guardarEntradaSobrante()">Registrar sobrante</button>
    </div>
  `;

  screenLoad(true, 'Cargando…');
  const [rMat, rUbi, rProv, rTra] = await Promise.all([
    listarMateriales(), listarUbicaciones(), listarProveedores(), listarTrabajos('ABIERTO'),
  ]);
  screenLoad(false);

  DB.materiales = rMat.ok ? (rMat.data || []) : [];
  DB.ubicaciones = rUbi.ok ? (rUbi.data || []) : [];
  DB.proveedores = rProv.ok ? (rProv.data || []) : [];
  DB.trabajos = rTra.ok ? (rTra.data || []) : [];

  _items = [];
  _materialSobranteId = null;
  _pintarItemsCompra();
  _llenarSelectProveedor();
  _llenarSelectsSobrante();
}

function _opcionesUbicacion(seleccionado) {
  return DB.ubicaciones
    .map((u) => `<option value="${u.id}" ${u.id === seleccionado ? 'selected' : ''}>${esc(u.nombre)}</option>`)
    .join('');
}

function _llenarSelectProveedor() {
  document.getElementById('fe-proveedor').innerHTML =
    '<option value="">— Seleccionar —</option>' + DB.proveedores.map((p) => `<option value="${p.id}">${esc(p.nombre)}</option>`).join('');
}

function _llenarSelectsSobrante() {
  document.getElementById('fs-ubicacion').innerHTML = _opcionesUbicacion(null);
  document.getElementById('fs-trabajo').innerHTML =
    '<option value="">— Ninguno —</option>' + DB.trabajos.map((t) => `<option value="${t.id}">${esc(t.id)} — ${esc(t.descripcion)}</option>`).join('');
}

// ── Combobox de material: filtrado (llamado desde app.js vía
// filtrarMaterialPicker) y selección — comparten el pintado genérico de
// dom.utils, cada vista solo define qué pasa al elegir un resultado.
export function filtrarPickerCompra(idx, texto) {
  pintarListaMaterialPicker(`compra-${idx}`, DB.materiales, texto, (materialId) => {
    const m = DB.materiales.find((x) => x.id === materialId);
    if (!m) return;
    actualizarItemCompra(idx, 'materialId', materialId);
    fijarValorMaterialPicker(`compra-${idx}`, materialLabel(m));
    cerrarMaterialPickerList(`compra-${idx}`);
  });
}

export function filtrarPickerSobrante(texto) {
  pintarListaMaterialPicker('sobrante', DB.materiales, texto, (materialId) => {
    const m = DB.materiales.find((x) => x.id === materialId);
    if (!m) return;
    _materialSobranteId = materialId;
    fijarValorMaterialPicker('sobrante', materialLabel(m));
    cerrarMaterialPickerList('sobrante');
  });
}

// ── Ítems de la entrada por compra ────────────────────────────────
export function agregarItemCompra(materialIdPreseleccionado) {
  if (!DB.materiales.some((m) => m.estado === 'ACTIVO')) {
    toast('No hay materiales activos todavía — crea uno con "+ Material nuevo"', 'err');
    return;
  }
  _items.push({
    materialId: materialIdPreseleccionado || DB.materiales.find((m) => m.estado === 'ACTIVO').id,
    ubicacionId: DB.ubicaciones[0] ? DB.ubicaciones[0].id : null,
    cantidad: '',
    costoUnitario: '',
  });
  _pintarItemsCompra();
}

function _pintarItemsCompra() {
  const tb = document.getElementById('tb-items-compra');
  if (!_items.length) {
    tb.innerHTML = '<tr><td colspan="5" class="empty">Agrega al menos un ítem</td></tr>';
    return;
  }
  tb.innerHTML = _items.map((it, idx) => `
    <tr>
      <td>${materialPickerHTML(`compra-${idx}`, DB.materiales.find((m) => m.id === it.materialId))}</td>
      <td><select onchange="actualizarItemCompra(${idx}, 'ubicacionId', Number(this.value))">${_opcionesUbicacion(it.ubicacionId)}</select></td>
      <td><input type="number" step="0.01" value="${esc(it.cantidad)}" oninput="actualizarItemCompra(${idx}, 'cantidad', this.value)"></td>
      <td><input type="number" step="0.01" value="${esc(it.costoUnitario)}" oninput="actualizarItemCompra(${idx}, 'costoUnitario', this.value)"></td>
      <td><button class="btn sec" onclick="quitarItemCompra(${idx})">✕</button></td>
    </tr>
  `).join('');
}

export function actualizarItemCompra(idx, campo, valor) {
  if (!_items[idx]) return;
  _items[idx][campo] = valor;
}

export function quitarItemCompra(idx) {
  _items.splice(idx, 1);
  _pintarItemsCompra();
}

// Crea un material nuevo sin perder el formulario de entrada abierto —
// al guardar, se agrega automáticamente como un ítem más de esta compra.
export function nuevoMaterialDesdeEntrada() {
  abrirNuevoMaterial(async (nuevoId) => {
    const res = await listarMateriales();
    if (res.ok) DB.materiales = res.data || [];
    agregarItemCompra(nuevoId);
    toast(`Material ${nuevoId} creado y agregado a la entrada`, 'ok');
  });
}

export async function guardarEntradaCompra() {
  const numeroFactura = document.getElementById('fe-factura').value.trim();
  const proveedorId = document.getElementById('fe-proveedor').value || null;
  const recibidoPor = document.getElementById('fe-recibido').value.trim();

  if (!numeroFactura || !recibidoPor) { toast('Factura y recibido por son obligatorios', 'err'); return; }
  if (!_items.length) { toast('Agrega al menos un ítem', 'err'); return; }
  for (const it of _items) {
    if (!it.cantidad || Number(it.cantidad) <= 0) { toast('Cada ítem necesita una cantidad mayor a cero', 'err'); return; }
  }

  const btn = document.getElementById('btn-guardar-compra');
  btn.disabled = true;
  screenLoad(true, 'Registrando entrada…');
  const res = await registrarEntradaCompra({
    numeroFactura, proveedorId, recibidoPor,
    items: _items.map((it) => ({
      materialId: it.materialId,
      ubicacionId: it.ubicacionId,
      cantidad: Number(it.cantidad),
      costoUnitario: it.costoUnitario === '' ? null : Number(it.costoUnitario),
    })),
  });
  screenLoad(false);
  btn.disabled = false;

  if (!res.ok) { toast(res.error || 'No se pudo registrar la entrada', 'err'); return; }
  toast(`Entrada registrada: ${res.id}`, 'ok');
  rEntradas();
}

// ── Sobrante devuelto de un trabajo ───────────────────────────────
export async function guardarEntradaSobrante() {
  const materialId = _materialSobranteId;
  const ubicacionId = Number(document.getElementById('fs-ubicacion').value);
  const cantidad = Number(document.getElementById('fs-cantidad').value);
  const trabajoId = document.getElementById('fs-trabajo').value || null;
  const recibidoPor = document.getElementById('fs-recibido').value.trim();

  if (!materialId || !cantidad || cantidad <= 0 || !recibidoPor) {
    toast('Material, cantidad y recibido por son obligatorios', 'err');
    return;
  }

  const btn = document.getElementById('btn-guardar-sobrante');
  btn.disabled = true;
  screenLoad(true, 'Registrando sobrante…');
  const res = await registrarEntradaSobrante({ materialId, ubicacionId, cantidad, trabajoId, recibidoPor });
  screenLoad(false);
  btn.disabled = false;

  if (!res.ok) { toast(res.error || 'No se pudo registrar el sobrante', 'err'); return; }
  toast(`Sobrante registrado: ${res.id}`, 'ok');
  rEntradas();
}
