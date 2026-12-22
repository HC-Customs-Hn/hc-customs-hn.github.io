-- Base de datos del panel de precios (Cloudflare D1, enlazada al proyecto como DB).
-- Solo la estructura: los precios y costos se guardan desde hccustomshn.com/admin y nunca van en este repositorio.
CREATE TABLE IF NOT EXISTS piezas (codigo TEXT PRIMARY KEY, precio INTEGER, publico INTEGER NOT NULL DEFAULT 0, desde INTEGER NOT NULL DEFAULT 1, unidad TEXT NOT NULL DEFAULT '', costo INTEGER, minimo INTEGER, notas TEXT NOT NULL DEFAULT '', calculo TEXT, actualizado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS ajustes (id INTEGER PRIMARY KEY CHECK (id = 1), datos TEXT NOT NULL, actualizado TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS cambios (id INTEGER PRIMARY KEY, codigo TEXT NOT NULL, precio_antes INTEGER, precio INTEGER, publico INTEGER NOT NULL, cuando TEXT NOT NULL);
