// src/views/reportes.view.js — Historial por material/colaborador/trabajo,
// stock bajo, valor de inventario y exportación a Excel (Análisis Funcional §10).

import { DB } from '../core/state.js';
import { listarMateriales } from '../services/material.service.js';
import { listarColaboradores } from '../services/colaborador.service.js';
import { listarTrabajos } from '../services/trabajo.service.js';
import { historialPorMaterial, historialPorColaborador, historialPorTrabajo, stockBajo, valorInventario } from '../services/reporte.service.js';
import { esc, empty, bdg, fd } from '../utils/dom.utils.js';
import { fmtNum, fmtMoneda } from '../utils/format.utils.js';
import { toast, screenLoad } from '../utils/modal.utils.js';

let _ultimoHistorial = null; // { titulo, filas } — para exportar exactamente lo que se ve en pantalla

export async function rReportes() {
  const main = document.getElementById('main-view');
  main.innerHTML = `
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h2 style="margin:0;font-size:16px">Materiales con stock bajo</h2>
        <button class="btn sec" onclick="cargarStockBajo()">Actualizar</button>
      </div>
      <table>
        <thead><tr><th>Material</th><th>Ubicación</th><th class="num">Stock</th><th class="num">Mínimo</th></tr></thead>
        <tbody id="tb-stock-bajo"><tr><td colspan="4" class="empty">Sin consultar todavía</td></tr></tbody>
      </table>
    </div>

    <div class="card">
      <h2 style="margin:0 0 14px;font-size:16px">Valor de inventario y gasto en compras</h2>
      <div style="display:flex;gap:12px;align-items:flex-end;margin-bottom:14px">
        <div class="fgr" style="margin-bottom:0"><label>Desde</label><input type="date" id="rv-desde"></div>
        <div class="fgr" style="margin-bottom:0"><label>Hasta</label><input type="date" id="rv-hasta"></div>
        <button class="btn sec" onclick="cargarValorInventario()">Consultar</button>
        <button class="btn sec" onclick="consultarValorMesActual()">Este mes</button>
        <button class="btn sec" onclick="consultarValorAnioActual()">Este año</button>
      </div>
      <div id="rv-resultado" class="empty">Sin consultar todavía</div>
    </div>

    <div class="card">
      <h2 style="margin:0 0 14px;font-size:16px">Historial de movimientos</h2>
      <div style="display:flex;gap:10px;flex-wrap:wrap;margin-bottom:14px">
        <select id="rh-material" style="min-width:220px"></select>
        <button class="btn sec" onclick="consultarHistorialMaterial()">Por material</button>
        <select id="rh-colaborador" style="min-width:180px"></select>
        <button class="btn sec" onclick="consultarHistorialColaborador()">Por colaborador</button>
        <select id="rh-trabajo" style="min-width:220px"></select>
        <button class="btn sec" onclick="consultarHistorialTrabajo()">Por trabajo</button>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
        <strong id="rh-titulo" style="font-size:13px;color:var(--muted)">Elige un filtro arriba</strong>
        <button class="btn sec" id="btn-exportar" onclick="exportarHistorialExcel()" disabled>⬇️ Exportar a Excel</button>
      </div>
      <table>
        <thead><tr><th>Fecha</th><th>Movimiento</th><th>Material</th><th class="num">Cantidad</th></tr></thead>
        <tbody id="tb-historial"><tr><td colspan="4" class="empty">Sin consultar todavía</td></tr></tbody>
      </table>
    </div>
  `;

  screenLoad(true, 'Cargando…');
  const [rMat, rCol, rTra] = await Promise.all([listarMateriales(), listarColaboradores(), listarTrabajos(null)]);
  screenLoad(false);

  DB.materiales = rMat.ok ? (rMat.data || []) : [];
  DB.colaboradores = rCol.ok ? (rCol.data || []) : [];
  DB.trabajos = rTra.ok ? (rTra.data || []) : [];

  document.getElementById('rh-material').innerHTML = DB.materiales.map((m) => `<option value="${m.id}">${esc(m.id)} — ${esc(m.nombre)}</option>`).join('');
  document.getElementById('rh-colaborador').innerHTML = DB.colaboradores.map((c) => `<option value="${c.id}">${esc(c.nombre)}</option>`).join('');
  document.getElementById('rh-trabajo').innerHTML = DB.trabajos.map((t) => `<option value="${t.id}">${esc(t.id)} — ${esc(t.descripcion)}</option>`).join('');

  cargarStockBajo();
}

export async function cargarStockBajo() {
  const tb = document.getElementById('tb-stock-bajo');
  tb.innerHTML = '<tr><td colspan="4" class="empty">Cargando…</td></tr>';
  const res = await stockBajo();
  if (!res.ok) { tb.innerHTML = empty(4, res.error || 'Error al cargar'); return; }
  const filas = res.data || [];
  if (!filas.length) { tb.innerHTML = empty(4, 'Ningún material está por debajo de su stock mínimo'); return; }
  tb.innerHTML = filas.map((f) => `
    <tr>
      <td><code>${esc(f.material_id)}</code> ${esc(f.nombre)}</td>
      <td>${esc(f.ubicacion)}</td>
      <td class="num">${fmtNum(f.cantidad)}</td>
      <td class="num">${fmtNum(f.stock_minimo)}</td>
    </tr>
  `).join('');
}

function _rangoMesActual() {
  const now = new Date();
  const desde = new Date(now.getFullYear(), now.getMonth(), 1);
  const hasta = new Date(now.getFullYear(), now.getMonth() + 1, 0);
  return [desde.toISOString().slice(0, 10), hasta.toISOString().slice(0, 10)];
}
function _rangoAnioActual() {
  const now = new Date();
  return [`${now.getFullYear()}-01-01`, `${now.getFullYear()}-12-31`];
}

export function consultarValorMesActual() {
  const [d, h] = _rangoMesActual();
  document.getElementById('rv-desde').value = d;
  document.getElementById('rv-hasta').value = h;
  cargarValorInventario();
}
export function consultarValorAnioActual() {
  const [d, h] = _rangoAnioActual();
  document.getElementById('rv-desde').value = d;
  document.getElementById('rv-hasta').value = h;
  cargarValorInventario();
}

export async function cargarValorInventario() {
  const desde = document.getElementById('rv-desde').value || null;
  const hasta = document.getElementById('rv-hasta').value || null;
  const el = document.getElementById('rv-resultado');
  el.textContent = 'Consultando…';
  const res = await valorInventario(desde, hasta);
  if (!res.ok) { el.textContent = res.error || 'Error al consultar'; return; }
  el.innerHTML = `
    <div class="kpi-row">
      <div class="kpi"><div class="kpi-label">Valor actual del inventario</div><div class="kpi-value">${fmtMoneda(res.valor_actual_inventario)}</div></div>
      <div class="kpi"><div class="kpi-label">Gasto en compras del periodo</div><div class="kpi-value">${fmtMoneda(res.gasto_compras_periodo)}</div></div>
    </div>
  `;
}

function _pintarHistorial(titulo, filas) {
  _ultimoHistorial = { titulo, filas };
  document.getElementById('rh-titulo').textContent = titulo;
  document.getElementById('btn-exportar').disabled = !filas.length;
  const tb = document.getElementById('tb-historial');
  if (!filas.length) { tb.innerHTML = empty(4, 'Sin movimientos'); return; }
  tb.innerHTML = filas.map((m) => `
    <tr>
      <td>${fd(m.fecha)}</td>
      <td>${bdg(m.tipo_movimiento)}</td>
      <td><code>${esc(m.material_id || m.referencia || m.id || '—')}</code></td>
      <td class="num">${m.cantidad === null || m.cantidad === undefined ? '—' : fmtNum(m.cantidad)}</td>
    </tr>
  `).join('');
}

export async function consultarHistorialMaterial() {
  const id = document.getElementById('rh-material').value;
  if (!id) return;
  screenLoad(true, 'Consultando historial…');
  const res = await historialPorMaterial(id);
  screenLoad(false);
  if (!res.ok) { toast(res.error || 'Error al consultar', 'err'); return; }
  _pintarHistorial(`Historial de ${id}`, res.data || []);
}

export async function consultarHistorialColaborador() {
  const id = Number(document.getElementById('rh-colaborador').value);
  if (!id) return;
  const nombre = (DB.colaboradores.find((c) => c.id === id) || {}).nombre || id;
  screenLoad(true, 'Consultando historial…');
  const res = await historialPorColaborador(id);
  screenLoad(false);
  if (!res.ok) { toast(res.error || 'Error al consultar', 'err'); return; }
  _pintarHistorial(`Historial de ${nombre}`, res.data || []);
}

export async function consultarHistorialTrabajo() {
  const id = document.getElementById('rh-trabajo').value;
  if (!id) return;
  screenLoad(true, 'Consultando historial…');
  const res = await historialPorTrabajo(id);
  screenLoad(false);
  if (!res.ok) { toast(res.error || 'Error al consultar', 'err'); return; }
  _pintarHistorial(`Historial de ${id}`, res.data || []);
}

export function exportarHistorialExcel() {
  if (!_ultimoHistorial || !_ultimoHistorial.filas.length) return;
  if (typeof XLSX === 'undefined') { toast('La librería de Excel no cargó — revisa tu conexión', 'err'); return; }

  const filas = _ultimoHistorial.filas.map((m) => ({
    Fecha: fd(m.fecha),
    Movimiento: m.tipo_movimiento,
    Material: m.material_id || m.referencia || m.id || '',
    Cantidad: m.cantidad ?? '',
  }));
  const hoja = XLSX.utils.json_to_sheet(filas);
  const libro = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(libro, hoja, 'Historial');
  const nombreArchivo = `${_ultimoHistorial.titulo.replace(/[^a-z0-9]+/gi, '_')}.xlsx`;
  XLSX.writeFile(libro, nombreArchivo);
}
