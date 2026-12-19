-- Categorías: el gasto guarda el id (estable). Renombrar = cambiar solo "nombre".
-- Quitar una categoría = archivarla (archivada = 1); los gastos viejos se conservan.
CREATE TABLE IF NOT EXISTS categorias (
  id        TEXT PRIMARY KEY,
  nombre    TEXT NOT NULL,
  color     TEXT NOT NULL,
  orden     INTEGER NOT NULL DEFAULT 0,
  archivada INTEGER NOT NULL DEFAULT 0
);

-- Gastos: monto en céntimos (enteros) para evitar errores de decimales.
CREATE TABLE IF NOT EXISTS gastos (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  fecha        TEXT NOT NULL,                 -- 'YYYY-MM-DD'
  monto_cent   INTEGER NOT NULL CHECK (monto_cent > 0),
  cat          TEXT NOT NULL REFERENCES categorias(id),
  nota         TEXT NOT NULL DEFAULT '',
  origen       TEXT NOT NULL DEFAULT 'manual', -- luego: 'yape' (registro automático)
  codigo_op    TEXT,                           -- luego: código de operación de Yape
  creado       TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS idx_gastos_fecha ON gastos(fecha);
CREATE INDEX IF NOT EXISTS idx_gastos_cat ON gastos(cat);
CREATE UNIQUE INDEX IF NOT EXISTS idx_gastos_codigo_op ON gastos(codigo_op) WHERE codigo_op IS NOT NULL;

INSERT OR IGNORE INTO categorias (id, nombre, color, orden) VALUES
  ('comida',        'Comida',            '#f59e0b', 1),
  ('moto',          'Moto y transporte', '#4c8dff', 2),
  ('salidas',       'Salidas',           '#b58cf5', 3),
  ('gym',           'Gimnasio',          '#34c98a', 4),
  ('ropa',          'Ropa',              '#ef6b5b', 5),
  ('cuidado',       'Cuidado personal',  '#2dd4d4', 6),
  ('suscripciones', 'Suscripciones',     '#f472b6', 7),
  ('otros',         'Otros',             '#9aa1b0', 8);
