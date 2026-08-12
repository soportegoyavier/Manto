// shared/permissions.js — Única fuente de verdad de RBAC para este proyecto.
// Se comparte tal cual con la Edge Function (import relativo) y, si en algún
// momento el frontend necesita ocultar botones según permiso, también desde
// ahí — mismo patrón que shared/permissions.js en Zaiko.
//
// Hoy solo existe el rol ADMIN (un único usuario, ver Análisis Funcional §8).
// La forma ya soporta sumar roles (ej. BODEGUERO limitado a entradas/salidas)
// sin tocar la Edge Function — solo agregar entradas a ROLE_PERMISOS.

export const ROLES = {
  ADMIN: 'ADMIN',
};

export const PERMISOS = {
  MATERIALES_LEER: 'materiales.leer',
  MATERIALES_ESCRIBIR: 'materiales.escribir',
  ENTRADAS_CREAR: 'entradas.crear',
  SALIDAS_CREAR: 'salidas.crear',
  TRABAJOS_ADMINISTRAR: 'trabajos.administrar',
  HERRAMIENTAS_ADMINISTRAR: 'herramientas.administrar',
  BAJAS_CREAR: 'bajas.crear',
  AJUSTES_CREAR: 'ajustes.crear',
  REPORTES_LEER: 'reportes.leer',
};

// action -> { permiso } | { public: true }
export const ACCIONES = {
  fn_login: { public: true },

  fn_upsert_categoria: { permiso: PERMISOS.MATERIALES_ESCRIBIR },
  fn_upsert_subcategoria: { permiso: PERMISOS.MATERIALES_ESCRIBIR },
  fn_upsert_ubicacion: { permiso: PERMISOS.MATERIALES_ESCRIBIR },
  fn_upsert_proveedor: { permiso: PERMISOS.MATERIALES_ESCRIBIR },
  fn_upsert_colaborador: { permiso: PERMISOS.MATERIALES_ESCRIBIR },
  fn_upsert_material: { permiso: PERMISOS.MATERIALES_ESCRIBIR },
  fn_dar_baja_material: { permiso: PERMISOS.MATERIALES_ESCRIBIR },

  fn_registrar_entrada_compra: { permiso: PERMISOS.ENTRADAS_CREAR },
  fn_registrar_entrada_sobrante: { permiso: PERMISOS.ENTRADAS_CREAR },

  fn_registrar_salida: { permiso: PERMISOS.SALIDAS_CREAR },

  fn_registrar_baja_consumible: { permiso: PERMISOS.BAJAS_CREAR },
  fn_registrar_ajuste_inventario: { permiso: PERMISOS.AJUSTES_CREAR },

  fn_crear_trabajo: { permiso: PERMISOS.TRABAJOS_ADMINISTRAR },
  fn_cerrar_trabajo: { permiso: PERMISOS.TRABAJOS_ADMINISTRAR },

  fn_crear_herramienta: { permiso: PERMISOS.HERRAMIENTAS_ADMINISTRAR },
  fn_asignar_herramienta: { permiso: PERMISOS.HERRAMIENTAS_ADMINISTRAR },
  fn_devolver_herramienta: { permiso: PERMISOS.HERRAMIENTAS_ADMINISTRAR },
  fn_dar_baja_herramienta: { permiso: PERMISOS.HERRAMIENTAS_ADMINISTRAR },

  fn_listar_categorias: { permiso: PERMISOS.MATERIALES_LEER },
  fn_listar_subcategorias: { permiso: PERMISOS.MATERIALES_LEER },
  fn_listar_ubicaciones: { permiso: PERMISOS.MATERIALES_LEER },
  fn_listar_proveedores: { permiso: PERMISOS.MATERIALES_LEER },
  fn_listar_colaboradores: { permiso: PERMISOS.MATERIALES_LEER },
  fn_listar_trabajos: { permiso: PERMISOS.TRABAJOS_ADMINISTRAR },
  fn_listar_herramientas: { permiso: PERMISOS.HERRAMIENTAS_ADMINISTRAR },
  fn_listar_materiales: { permiso: PERMISOS.MATERIALES_LEER },
  fn_stock_bajo: { permiso: PERMISOS.MATERIALES_LEER },
  fn_valor_inventario: { permiso: PERMISOS.REPORTES_LEER },
  fn_historial_material: { permiso: PERMISOS.REPORTES_LEER },
  fn_historial_colaborador: { permiso: PERMISOS.REPORTES_LEER },
  fn_historial_trabajo: { permiso: PERMISOS.REPORTES_LEER },
};

// rol -> Set de permisos que tiene concedidos
export const ROLE_PERMISOS = {
  [ROLES.ADMIN]: new Set(Object.values(PERMISOS)),
};

export function esPublica(action) {
  return !!(ACCIONES[action] && ACCIONES[action].public);
}

export function rolTienePermiso(rol, permiso) {
  const set = ROLE_PERMISOS[rol];
  return !!(set && set.has(permiso));
}

export function puedeEjecutar(rol, action) {
  const def = ACCIONES[action];
  if (!def) return false;
  if (def.public) return true;
  return rolTienePermiso(rol, def.permiso);
}
