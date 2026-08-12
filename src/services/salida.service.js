// src/services/salida.service.js
// Una salida es un movimiento completo: un único consecutivo, una única
// fecha, un único trabajo y un único colaborador solicitante, con uno o
// varios materiales dentro (cabecera + detalle, mismo patrón que entradas).
import { apiCall } from '../core/api.js';

// items: [{ materialId, ubicacionId, cantidad, observacion }]
export async function registrarSalida({ colaboradorSolicitanteId, trabajoId, motivoLibre, items }) {
  return apiCall('fn_registrar_salida', {
    p_colaborador_solicitante_id: colaboradorSolicitanteId,
    p_trabajo_id: trabajoId ?? null,
    p_motivo_libre: trabajoId ? null : motivoLibre,
    p_items: items.map((it) => ({
      material_id: it.materialId,
      ubicacion_id: it.ubicacionId,
      cantidad: it.cantidad,
      observacion: it.observacion || null,
    })),
  });
}
