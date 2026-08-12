// src/services/reporte.service.js
import { apiCall } from '../core/api.js';

export async function historialPorMaterial(materialId) {
  return apiCall('fn_historial_material', { p_material_id: materialId });
}
export async function historialPorColaborador(colaboradorId) {
  return apiCall('fn_historial_colaborador', { p_colaborador_id: colaboradorId });
}
export async function historialPorTrabajo(trabajoId) {
  return apiCall('fn_historial_trabajo', { p_trabajo_id: trabajoId });
}
export async function stockBajo() {
  return apiCall('fn_stock_bajo');
}
// desde/hasta en formato 'YYYY-MM-DD'; ambos opcionales (null = todo el histórico).
export async function valorInventario(desde, hasta) {
  return apiCall('fn_valor_inventario', { p_desde: desde ?? null, p_hasta: hasta ?? null });
}
