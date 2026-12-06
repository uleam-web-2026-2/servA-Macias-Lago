-- Hito 3 · Esquema de bases y mínimo privilegio · DoubleLevel

---------------------------------------------------------------- API
CREATE TABLE usuarios (
    id BIGSERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    correo VARCHAR(150) NOT NULL UNIQUE,
    rol VARCHAR(20) NOT NULL DEFAULT 'jugador',
    origen_ref VARCHAR(50) NOT NULL DEFAULT ''
);

CREATE TABLE paquete_gemas (
    id BIGSERIAL PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    precio NUMERIC(10,2) NOT NULL,
    cantidad_gemas INT NOT NULL
);

CREATE TABLE pagos (
    id BIGSERIAL PRIMARY KEY,
    usuario_id BIGINT NOT NULL,
    paquete_gemas_id BIGINT NOT NULL,
    monto NUMERIC(10,2) NOT NULL CHECK (monto > 0),
    estado VARCHAR(30) NOT NULL DEFAULT 'pendiente',
    comprobante_url TEXT,
    fecha_creacion TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE solicitudes_pago (
    id BIGSERIAL PRIMARY KEY,
    pago_id BIGINT NOT NULL,
    clave VARCHAR(64) NOT NULL UNIQUE,
    monto INT NOT NULL,
    cupon VARCHAR(32) NOT NULL DEFAULT '',
    estado VARCHAR(20) NOT NULL,
    monto_cobrado INT NOT NULL DEFAULT 0,
    motivo VARCHAR(200) NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE eventos_embudo (
    id BIGSERIAL PRIMARY KEY,
    usuario_id BIGINT,
    origen VARCHAR(50) NOT NULL,
    llegada_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    registro_en TIMESTAMPTZ,
    operacion_cupon_en TIMESTAMPTZ
);

---------------------------------------------------------------- COLA
CREATE SCHEMA IF NOT EXISTS cola;
CREATE TABLE IF NOT EXISTS cola.mensajes (
    id BIGSERIAL PRIMARY KEY,
    tema TEXT NOT NULL,
    cuerpo TEXT NOT NULL,
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    procesado_en TIMESTAMPTZ
);

---------------------------------------------------------------- PAGOS
CREATE TABLE IF NOT EXISTS cobros (
    clave TEXT PRIMARY KEY,
    pago_id BIGINT NOT NULL,
    monto INTEGER NOT NULL,
    cupon TEXT NOT NULL DEFAULT '',
    estado TEXT NOT NULL,
    monto_cobrado INTEGER NOT NULL DEFAULT 0,
    motivo TEXT NOT NULL DEFAULT '',
    creado_en TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

---------------------------------------------------------------- USUARIOS (Mínimo privilegio)
CREATE ROLE api_doublelevel LOGIN PASSWORD 'CAMBIAR_EN_PRODUCCION';
CREATE ROLE pagos_cola LOGIN PASSWORD 'CAMBIAR_EN_PRODUCCION';

GRANT SELECT ON cuentas, paquete_gemas, usuarios TO api_doublelevel;
GRANT SELECT, INSERT, UPDATE, DELETE ON pagos, misions TO api_doublelevel;
GRANT SELECT, INSERT ON facturas, eventos_embudo TO api_doublelevel;
GRANT SELECT, INSERT, UPDATE ON solicitudes_pago TO api_doublelevel;
GRANT USAGE, SELECT ON SEQUENCE pagos_id_seq, misions_id_seq, facturas_id_seq, solicitudes_pago_id_seq, eventos_embudo_id_seq TO api_doublelevel;

GRANT USAGE ON SCHEMA cola TO api_doublelevel, pagos_cola;
GRANT SELECT, INSERT, UPDATE ON TABLE cola.mensajes TO api_doublelevel, pagos_cola;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA cola TO api_doublelevel, pagos_cola;