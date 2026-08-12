// src/services/categoria.service.js
import { apiCall } from '../core/api.js';

export async function listarCategorias() {
  return apiCall('fn_listar_categorias');
}
export async function crearCategoria(prefijo, nombre) {
  return apiCall('fn_upsert_categoria', { p_id: null, p_prefijo: prefijo, p_nombre: nombre });
}
export async function editarCategoria(id, prefijo, nombre) {
  return apiCall('fn_upsert_categoria', { p_id: id, p_prefijo: prefijo, p_nombre: nombre });
}
export async function listarSubcategorias(categoriaId) {
  return apiCall('fn_listar_subcategorias', { p_categoria_id: categoriaId ?? null });
}
export async function crearSubcategoria(categoriaId, nombre) {
  return apiCall('fn_upsert_subcategoria', { p_id: null, p_categoria_id: categoriaId, p_nombre: nombre });
}
export async function editarSubcategoria(id, categoriaId, nombre) {
  return apiCall('fn_upsert_subcategoria', { p_id: id, p_categoria_id: categoriaId, p_nombre: nombre });
}
