// src/services/ajuste.service.js
// Diferencia entre conteo físico y stock del sistema — siempre trazada,
// nunca se corrige en silencio (Análisis Funcional §9, punto 52).
import { apiCall } from '../core/api.js';

export async function registrarAjuste({ materialId, ubicacionId, cantidadReal, motivo }) {
  return apiCall('fn_registrar_ajuste_inventario', {
    p_material_id: materialId,
    p_ubicacion_id: ubicacionId,
    p_cantidad_real: cantidadReal,
    p_motivo: motivo,
  });
}
