// src/services/entrada.service.js
import { apiCall } from '../core/api.js';

// items: [{ materialId, ubicacionId, cantidad, costoUnitario }]
export async function registrarEntradaCompra({ numeroFactura, proveedorId, recibidoPor, items }) {
  return apiCall('fn_registrar_entrada_compra', {
    p_numero_factura: numeroFactura,
    p_proveedor_id: proveedorId ?? null,
    p_recibido_por: recibidoPor,
    p_items: items.map((it) => ({
      material_id: it.materialId,
      ubicacion_id: it.ubicacionId,
      cantidad: it.cantidad,
      costo_unitario: it.costoUnitario,
    })),
  });
}

export async function registrarEntradaSobrante({ materialId, ubicacionId, cantidad, trabajoId, recibidoPor }) {
  return apiCall('fn_registrar_entrada_sobrante', {
    p_material_id: materialId,
    p_ubicacion_id: ubicacionId,
    p_cantidad: cantidad,
    p_trabajo_id: trabajoId ?? null,
    p_recibido_por: recibidoPor,
  });
}
