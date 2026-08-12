// src/services/material.service.js
import { apiCall } from '../core/api.js';

export async function listarMateriales(filtros = {}) {
  return apiCall('fn_listar_materiales', {
    p_categoria_id: filtros.categoriaId ?? null,
    p_subcategoria_id: filtros.subcategoriaId ?? null,
    p_texto: filtros.texto ?? null,
  });
}

export async function crearMaterial(m) {
  return apiCall('fn_upsert_material', {
    p_id: null,
    p_nombre: m.nombre,
    p_categoria_id: m.categoriaId,
    p_subcategoria_id: m.subcategoriaId ?? null,
    p_especificacion: m.especificacion ?? null,
    p_unidad_medida: m.unidadMedida,
    p_stock_minimo: m.stockMinimo ?? 0,
  });
}

export async function editarMaterial(id, m) {
  return apiCall('fn_upsert_material', {
    p_id: id,
    p_nombre: m.nombre,
    p_categoria_id: m.categoriaId,
    p_subcategoria_id: m.subcategoriaId ?? null,
    p_especificacion: m.especificacion ?? null,
    p_unidad_medida: m.unidadMedida,
    p_stock_minimo: m.stockMinimo ?? 0,
  });
}

export async function darDeBajaMaterial(id) {
  return apiCall('fn_dar_baja_material', { p_id: id });
}

export async function listarStockBajo() {
  return apiCall('fn_stock_bajo');
}
