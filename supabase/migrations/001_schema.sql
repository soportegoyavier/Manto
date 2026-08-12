-- 001_schema.sql — Esquema base de Inventario Mantenimiento
-- Proyecto Supabase propio y separado del de Zaiko (ver Arquitectura Técnica v1 §1).
-- RLS queda habilitado pero permisivo por diseño — el gate real de acceso es
-- la Edge Function inventario-mantenimiento-api + REVOKE/GRANT (ver 004_revoke_grant.sql),
-- exactamente el mismo principio que supabase-guardian documenta para Zaiko.

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- ── Catálogos base ──────────────────────────────────────────────
CREATE TABLE categorias (
  id      SMALLSERIAL PRIMARY KEY,
  prefijo TEXT NOT NULL UNIQUE,        -- 'ELE', 'PLO', 'FER'…
  nombre  TEXT NOT NULL,
  activo  BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE subcategorias (
  id           SERIAL PRIMARY KEY,
  categoria_id SMALLINT NOT NULL REFERENCES categorias(id),
  nombre       TEXT NOT NULL,
  activo       BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (categoria_id, nombre)
);
CREATE INDEX idx_subcategorias_categoria ON subcategorias(categoria_id);

CREATE TABLE ubicaciones (
  id     SMALLSERIAL PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,         -- 'BODEGA', 'TALLER'…
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE proveedores (
  id     SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

-- Copia local de referencia — sin login. No hay FK cruzada posible hacia la
-- tabla colaboradores de Zaiko: son proyectos Supabase distintos (ver
-- Arquitectura Técnica v1 §13, Integración futura con Zaiko).
CREATE TABLE colaboradores (
  id     SERIAL PRIMARY KEY,
  nombre TEXT NOT NULL,
  activo BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE usuarios (
  id            SERIAL PRIMARY KEY,
  nombre        TEXT NOT NULL,
  email         TEXT NOT NULL UNIQUE,   -- excluido de la regla de mayúsculas
  password_hash TEXT NOT NULL,          -- excluido de la regla de mayúsculas
  rol           TEXT NOT NULL DEFAULT 'ADMIN',
  activo        BOOLEAN NOT NULL DEFAULT TRUE,
  creado_en     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ── Secuencia de IDs legibles (ver fn_generar_id en 002) ─────────
CREATE TABLE secuencias_id (
  prefijo       TEXT PRIMARY KEY,
  ultimo_numero INT NOT NULL DEFAULT 0
);

-- ── Materiales y stock por ubicación ─────────────────────────────
CREATE TABLE materiales (
  id                     TEXT PRIMARY KEY,        -- 'ELE-0001'
  nombre                 TEXT NOT NULL,
  categoria_id           SMALLINT NOT NULL REFERENCES categorias(id),
  subcategoria_id        INT REFERENCES subcategorias(id),
  especificacion         TEXT,                    -- texto libre: "1/2 pulgada", "18W 6500K"
  unidad_medida          TEXT NOT NULL,           -- UNIDAD|GALON|LITRO|METRO|ROLLO|PLIEGO|CAJA|CUÑETE|KIT|PAR|PAQUETE|BULTO
  proveedor_habitual_id  INT REFERENCES proveedores(id),
  stock_minimo           NUMERIC(12,2) NOT NULL DEFAULT 0,
  costo_referencia       NUMERIC(12,2),           -- último costo registrado — usado para valorización
  estado                 TEXT NOT NULL DEFAULT 'ACTIVO',  -- ACTIVO|DESCONTINUADO
  creado_en              TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_materiales_categoria ON materiales(categoria_id);
CREATE INDEX idx_materiales_nombre ON materiales USING gin (nombre gin_trgm_ops);

CREATE TABLE material_stock (
  material_id  TEXT NOT NULL REFERENCES materiales(id),
  ubicacion_id SMALLINT NOT NULL REFERENCES ubicaciones(id),
  cantidad     NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (cantidad >= 0),
  PRIMARY KEY (material_id, ubicacion_id)
);

-- ── Trabajos (entidad nueva — no existía antes de este proyecto) ─
CREATE TABLE trabajos (
  id             TEXT PRIMARY KEY,       -- 'TRA-0001'
  descripcion    TEXT NOT NULL,
  tipo           TEXT,                    -- ELECTRICO|PLOMERIA|PINTURA|GENERAL…
  estado         TEXT NOT NULL DEFAULT 'ABIERTO',  -- ABIERTO|CERRADO
  fecha_apertura TIMESTAMPTZ NOT NULL DEFAULT now(),
  fecha_cierre   TIMESTAMPTZ
);

CREATE TABLE trabajo_colaboradores (
  trabajo_id     TEXT NOT NULL REFERENCES trabajos(id),
  colaborador_id INT NOT NULL REFERENCES colaboradores(id),
  PRIMARY KEY (trabajo_id, colaborador_id)
);

-- ── Entradas, salidas, bajas y ajustes ────────────────────────────
CREATE TABLE entradas (
  id                        TEXT PRIMARY KEY,      -- 'ENT-0001'
  tipo                      TEXT NOT NULL CHECK (tipo IN ('COMPRA','SOBRANTE_TRABAJO')),
  numero_factura            TEXT,                   -- solo COMPRA
  proveedor_id              INT REFERENCES proveedores(id),
  proveedor_mismo_habitual  BOOLEAN,                -- auditoría: se usó el proveedor de siempre o uno distinto
  recibido_por              TEXT NOT NULL,
  trabajo_id                TEXT REFERENCES trabajos(id),  -- solo SOBRANTE_TRABAJO
  fecha                     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE entrada_detalle (
  id             SERIAL PRIMARY KEY,
  entrada_id     TEXT NOT NULL REFERENCES entradas(id),
  material_id    TEXT NOT NULL REFERENCES materiales(id),
  ubicacion_id   SMALLINT NOT NULL REFERENCES ubicaciones(id),
  cantidad       NUMERIC(12,2) NOT NULL CHECK (cantidad > 0),
  costo_unitario NUMERIC(12,2)           -- NULL en SOBRANTE_TRABAJO
);
CREATE INDEX idx_entrada_detalle_material ON entrada_detalle(material_id);
CREATE INDEX idx_entrada_detalle_entrada ON entrada_detalle(entrada_id);

CREATE TABLE salidas (
  id                          TEXT PRIMARY KEY,  -- 'SAL-0001'
  material_id                 TEXT NOT NULL REFERENCES materiales(id),
  ubicacion_id                SMALLINT NOT NULL REFERENCES ubicaciones(id),
  cantidad                    NUMERIC(12,2) NOT NULL CHECK (cantidad > 0),
  colaborador_solicitante_id  INT NOT NULL REFERENCES colaboradores(id),
  trabajo_id                  TEXT REFERENCES trabajos(id),
  motivo_libre                TEXT,               -- solo si trabajo_id es NULL
  fecha                       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_salidas_material ON salidas(material_id);
CREATE INDEX idx_salidas_colaborador ON salidas(colaborador_solicitante_id);
CREATE INDEX idx_salidas_trabajo ON salidas(trabajo_id);

CREATE TABLE bajas_consumibles (
  id            TEXT PRIMARY KEY,   -- 'BAJ-0001'
  material_id   TEXT NOT NULL REFERENCES materiales(id),
  ubicacion_id  SMALLINT NOT NULL REFERENCES ubicaciones(id),
  cantidad      NUMERIC(12,2) NOT NULL CHECK (cantidad > 0),
  motivo        TEXT NOT NULL,
  reportado_por TEXT NOT NULL,
  fecha         TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_bajas_material ON bajas_consumibles(material_id);

CREATE TABLE ajustes_inventario (
  id               TEXT PRIMARY KEY,  -- 'AJU-0001'
  material_id      TEXT NOT NULL REFERENCES materiales(id),
  ubicacion_id     SMALLINT NOT NULL REFERENCES ubicaciones(id),
  cantidad_sistema NUMERIC(12,2) NOT NULL,
  cantidad_real    NUMERIC(12,2) NOT NULL,
  motivo           TEXT NOT NULL,
  fecha            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX idx_ajustes_material ON ajustes_inventario(material_id);

-- ── Herramientas básicas (tablas propias, ver Análisis Funcional §8) ─
CREATE TABLE herramientas (
  id        TEXT PRIMARY KEY,    -- 'HTA-0001'
  nombre    TEXT NOT NULL,
  categoria TEXT,
  estado    TEXT NOT NULL DEFAULT 'DISPONIBLE'
    CHECK (estado IN ('DISPONIBLE','ASIGNADA','EN_MANTENIMIENTO','DADA_DE_BAJA','PERDIDA'))
);

CREATE TABLE asignaciones_herramienta (
  id                  TEXT PRIMARY KEY,  -- 'ASG-0001'
  herramienta_id      TEXT NOT NULL REFERENCES herramientas(id),
  colaborador_id      INT NOT NULL REFERENCES colaboradores(id),
  fecha_entrega       TIMESTAMPTZ NOT NULL DEFAULT now(),
  fecha_devolucion    TIMESTAMPTZ,
  estado              TEXT NOT NULL DEFAULT 'ACTIVA'
    CHECK (estado IN ('ACTIVA','DEVUELTA','CERRADA_POR_BAJA')),
  motivo_baja         TEXT,
  atribuible_mal_uso  BOOLEAN
);
CREATE INDEX idx_asignaciones_herramienta ON asignaciones_herramienta(herramienta_id);
CREATE INDEX idx_asignaciones_colaborador ON asignaciones_herramienta(colaborador_id);

-- ── RLS: habilitado pero permisivo — el gate real es la Edge Function ─
DO $$
DECLARE t TEXT;
BEGIN
  FOR t IN SELECT unnest(ARRAY[
    'categorias','subcategorias','ubicaciones','proveedores','colaboradores','usuarios',
    'secuencias_id','materiales','material_stock','trabajos','trabajo_colaboradores',
    'entradas','entrada_detalle','salidas','bajas_consumibles','ajustes_inventario',
    'herramientas','asignaciones_herramienta'
  ]) LOOP
    EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', t);
  END LOOP;
END $$;
