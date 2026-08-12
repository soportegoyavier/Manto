// src/services/ubicacion.service.js
import { apiCall } from '../core/api.js';

export async function listarUbicaciones() {
  return apiCall('fn_listar_ubicaciones');
}
export async function crearUbicacion(nombre) {
  return apiCall('fn_upsert_ubicacion', { p_id: null, p_nombre: nombre });
}
export async function editarUbicacion(id, nombre) {
  return apiCall('fn_upsert_ubicacion', { p_id: id, p_nombre: nombre });
}
