// src/services/proveedor.service.js
import { apiCall } from '../core/api.js';

export async function listarProveedores() {
  return apiCall('fn_listar_proveedores');
}
export async function crearProveedor(nombre) {
  return apiCall('fn_upsert_proveedor', { p_id: null, p_nombre: nombre });
}
export async function editarProveedor(id, nombre) {
  return apiCall('fn_upsert_proveedor', { p_id: id, p_nombre: nombre });
}
