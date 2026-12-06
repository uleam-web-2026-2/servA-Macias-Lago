CREATE TABLE IF NOT EXISTS cobros (
    clave TEXT PRIMARY KEY,
    pago_id BIGINT NOT NULL,
    monto INTEGER NOT NULL,
    cupon TEXT NOT NULL DEFAULT '',
    estado TEXT NOT NULL,
    monto_cobrado INTEGER NOT NULL DEFAULT 0,
    motivo TEXT NOT NULL DEFAULT '',
    creado_en TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cobros_pago_id ON cobros (pago_id);
