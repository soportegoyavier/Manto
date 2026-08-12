// src/services/colaborador.service.js
// Colaboradores de mantenimiento — solo dato de referencia, sin login
// (ver Análisis Funcional §8 y Arquitectura Técnica v1 §1).
import { apiCall } from '../core/api.js';

export async function listarColaboradores() {
  return apiCall('fn_listar_colaboradores');
}
export async function crearColaborador(nombre) {
  return apiCall('fn_upsert_colaborador', { p_id: null, p_nombre: nombre });
}
export async function editarColaborador(id, nombre) {
  return apiCall('fn_upsert_colaborador', { p_id: id, p_nombre: nombre });
}
