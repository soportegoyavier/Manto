// app.js — Orquestador principal. Mismo "module bridge" que Zaiko: este
// archivo importa todo lo real de src/**, y al final expone a window lo que
// index.html necesita para los onclick/onchange inline (ver
// architecture-guardian). Mucho más pequeño que el de Zaiko porque el
// alcance de este proyecto, por ahora, también lo es.

import { login, logout, restoreSession } from './src/core/auth.js';
import { CM } from './src/utils/modal.utils.js';
import { cerrarMaterialPickerList } from './src/utils/dom.utils.js';
import { rMateriales, abrirNuevoMaterial, editarMaterialUI, guardarMaterial, buscarMateriales } from './src/views/materiales.view.js';
import {
  rCatalogos, toggleSubcategorias,
  abrirCategoria, guardarCategoria,
  abrirSubcategoria, guardarSubcategoria,
  agregarSimple, editarSimple,
} from './src/views/catalogos.view.js';
import {
  rEntradas, agregarItemCompra, actualizarItemCompra, quitarItemCompra,
  nuevoMaterialDesdeEntrada, guardarEntradaCompra, guardarEntradaSobrante,
  filtrarPickerCompra, filtrarPickerSobrante,
} from './src/views/entradas.view.js';
import {
  rTrabajos, filtrarTrabajos, toggleHistorialTrabajo,
  abrirTrabajo, guardarTrabajo, cerrarTrabajoUI,
} from './src/views/trabajos.view.js';
import {
  rSalidas, actualizarColaboradoresPorTrabajo, mostrarMotivoLibre,
  agregarItemSalida, actualizarItemSalida, quitarItemSalida, guardarSalidaUI,
  filtrarPickerSalida,
} from './src/views/salidas.view.js';
import {
  rHerramientas, filtrarHerramientas, abrirHerramienta, guardarHerramienta,
  abrirAsignarHerramienta, guardarAsignacionHerramienta, devolverHerramientaUI,
  abrirBajaHerramienta, guardarBajaHerramienta,
} from './src/views/herramientas.view.js';
import {
  rReportes, cargarStockBajo, cargarValorInventario,
  consultarValorMesActual, consultarValorAnioActual,
  consultarHistorialMaterial, consultarHistorialColaborador, consultarHistorialTrabajo,
  exportarHistorialExcel,
} from './src/views/reportes.view.js';

const VISTAS = {
  materiales: rMateriales,
  entradas: rEntradas,
  salidas: rSalidas,
  trabajos: rTrabajos,
  herramientas: rHerramientas,
  reportes: rReportes,
  catalogos: rCatalogos,
};

const TITULOS = {
  materiales: 'Materiales', entradas: 'Entradas', salidas: 'Salidas', trabajos: 'Trabajos',
  herramientas: 'Herramientas', reportes: 'Reportes', catalogos: 'Catálogos',
};

const SIDEBAR_COLLAPSE_KEY = 'inv_mant_sidebar_collapsed';

function _rVistaPendiente(nombre) {
  document.getElementById('main-view').innerHTML =
    `<div class="card"><p class="empty">Vista "${nombre}" — siguiente paso del desarrollo, no implementada todavía.</p></div>`;
}

export function go(vista) {
  document.querySelectorAll('#main-nav button').forEach((b) => b.classList.remove('on'));
  const btn = Array.from(document.querySelectorAll('#main-nav button')).find((b) => b.getAttribute('onclick') === `go('${vista}')`);
  if (btn) btn.classList.add('on');

  const titulo = document.getElementById('view-title');
  if (titulo) titulo.textContent = TITULOS[vista] || '';

  _cerrarSidebarMobile();
  (VISTAS[vista] || (() => {}))();
}

// Colapsar/expandir en escritorio — se recuerda entre sesiones.
export function toggleSidebar() {
  const sb = document.getElementById('sidebar');
  sb.classList.toggle('collapsed');
  localStorage.setItem(SIDEBAR_COLLAPSE_KEY, sb.classList.contains('collapsed') ? '1' : '0');
}

// Drawer off-canvas en móvil — el botón hamburguesa del header lo abre/cierra.
export function toggleSidebarMobile() {
  document.getElementById('sidebar').classList.toggle('mobile-open');
  document.getElementById('sidebar-scrim').classList.toggle('on');
}

function _cerrarSidebarMobile() {
  document.getElementById('sidebar').classList.remove('mobile-open');
  document.getElementById('sidebar-scrim').classList.remove('on');
}

function _mostrarApp() {
  document.getElementById('login-screen').classList.add('off');
  document.getElementById('app-shell').classList.add('on');
  if (localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === '1') {
    document.getElementById('sidebar').classList.add('collapsed');
  }
  go('materiales');
}

export async function doLogin() {
  const email = document.getElementById('li-email').value.trim();
  const pass = document.getElementById('li-pass').value;
  const err = document.getElementById('login-err');
  const btn = document.getElementById('btn-login');
  err.textContent = '';

  if (!email || !pass) { err.textContent = 'Correo y contraseña son obligatorios'; return; }

  btn.disabled = true;
  btn.textContent = 'Ingresando…';
  try {
    const res = await login(email, pass);
    if (!res.ok) { err.textContent = res.error || 'No se pudo iniciar sesión'; return; }
    _mostrarApp();
  } finally {
    btn.disabled = false;
    btn.textContent = 'Ingresar';
  }
}

export function doLogout() {
  logout();
}

// Combobox de material (Entradas/Salidas): pickerId codifica a qué vista/fila
// pertenece ('compra-3', 'salida-5', 'sobrante') — un solo punto de despacho
// para no repetir el filtrado/pintado en cada vista (ver dom.utils.js).
export function filtrarMaterialPicker(pickerId, texto) {
  const [tipo, idx] = pickerId.split('-');
  if (tipo === 'compra') filtrarPickerCompra(Number(idx), texto);
  else if (tipo === 'salida') filtrarPickerSalida(Number(idx), texto);
  else if (tipo === 'sobrante') filtrarPickerSobrante(texto);
}

export function cerrarMaterialPicker(pickerId) {
  cerrarMaterialPickerList(pickerId);
}

// Restaurar sesión guardada al recargar la página.
if (restoreSession()) _mostrarApp();

// ── Module bridge: exposición a onclick/onchange inline de index.html ──
Object.assign(window, {
  doLogin, doLogout, go, CM, toggleSidebar, toggleSidebarMobile,
  filtrarMaterialPicker, cerrarMaterialPicker,
  abrirNuevoMaterial, editarMaterialUI, guardarMaterial, buscarMateriales,
  toggleSubcategorias, abrirCategoria, guardarCategoria,
  abrirSubcategoria, guardarSubcategoria, agregarSimple, editarSimple,
  agregarItemCompra, actualizarItemCompra, quitarItemCompra,
  nuevoMaterialDesdeEntrada, guardarEntradaCompra, guardarEntradaSobrante,
  filtrarTrabajos, toggleHistorialTrabajo, abrirTrabajo, guardarTrabajo, cerrarTrabajoUI,
  actualizarColaboradoresPorTrabajo, mostrarMotivoLibre,
  agregarItemSalida, actualizarItemSalida, quitarItemSalida, guardarSalidaUI,
  filtrarHerramientas, abrirHerramienta, guardarHerramienta,
  abrirAsignarHerramienta, guardarAsignacionHerramienta, devolverHerramientaUI,
  abrirBajaHerramienta, guardarBajaHerramienta,
  cargarStockBajo, cargarValorInventario,
  consultarValorMesActual, consultarValorAnioActual,
  consultarHistorialMaterial, consultarHistorialColaborador, consultarHistorialTrabajo,
  exportarHistorialExcel,
});
