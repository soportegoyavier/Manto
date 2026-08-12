// src/services/herramienta.service.js
// Herramientas básicas con tablas propias — 1 herramienta = 1 responsable
// a la vez (Análisis Funcional §4, puntos 26-27).
import { apiCall } from '../core/api.js';

export async function listarHerramientas(estado) {
  return apiCall('fn_listar_herramientas', { p_estado: estado ?? null });
}

export async function crearHerramienta(nombre, categoria) {
  return apiCall('fn_crear_herramienta', { p_nombre: nombre, p_categoria: categoria ?? null });
}

export async function asignarHerramienta(herramientaId, colaboradorId) {
  return apiCall('fn_asignar_herramienta', { p_herramienta_id: herramientaId, p_colaborador_id: colaboradorId });
}

export async function devolverHerramienta(asignacionId) {
  return apiCall('fn_devolver_herramienta', { p_asignacion_id: asignacionId });
}

// atribuibleMalUso determina si la reposición corre por cuenta del
// colaborador (Análisis Funcional §4, punto 25).
export async function darDeBajaHerramienta(herramientaId, motivo, atribuibleMalUso) {
  return apiCall('fn_dar_baja_herramienta', {
    p_herramienta_id: herramientaId,
    p_motivo: motivo,
    p_atribuible_mal_uso: !!atribuibleMalUso,
  });
}
