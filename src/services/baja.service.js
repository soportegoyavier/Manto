// src/services/baja.service.js
// Merma/daño/pérdida de material en bodega — distinto de una salida por
// consumo (Análisis Funcional §9).
import { apiCall } from '../core/api.js';

export async function registrarBaja({ materialId, ubicacionId, cantidad, motivo, reportadoPor }) {
  return apiCall('fn_registrar_baja_consumible', {
    p_material_id: materialId,
    p_ubicacion_id: ubicacionId,
    p_cantidad: cantidad,
    p_motivo: motivo,
    p_reportado_por: reportadoPor,
  });
}
