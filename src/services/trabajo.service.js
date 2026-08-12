// src/services/trabajo.service.js
import { apiCall } from '../core/api.js';

export async function listarTrabajos(estado) {
  return apiCall('fn_listar_trabajos', { p_estado: estado ?? null });
}

export async function crearTrabajo({ descripcion, tipo, colaboradoresIds }) {
  return apiCall('fn_crear_trabajo', {
    p_descripcion: descripcion,
    p_tipo: tipo ?? null,
    p_colaboradores_ids: colaboradoresIds,
  });
}

// El cierre es manual y nunca obligatorio (Análisis Funcional §7, punto 42).
export async function cerrarTrabajo(id) {
  return apiCall('fn_cerrar_trabajo', { p_id: id });
}

export async function historialTrabajo(id) {
  return apiCall('fn_historial_trabajo', { p_trabajo_id: id });
}
