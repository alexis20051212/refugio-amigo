"""
Conexión a SQLite: una conexión por petición, guardada en flask.g.
Incluye migraciones sencillas para que las bases de datos que ya existen
reciban las columnas nuevas sin perder información.
"""
import os
import sqlite3

from flask import current_app, g

ESQUEMA = """
CREATE TABLE IF NOT EXISTS usuarios (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    nombre TEXT NOT NULL,
    correo TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    foto TEXT,
    bio TEXT DEFAULT '',
    creado TEXT NOT NULL,
    intentos_fallidos INTEGER NOT NULL DEFAULT 0,
    bloqueado_hasta TEXT,
    sesion_version INTEGER NOT NULL DEFAULT 1,  -- al cambiar la contraseña sube y cierra las otras sesiones
    verificado INTEGER NOT NULL DEFAULT 0,
    recordatorio_activo INTEGER NOT NULL DEFAULT 0,
    recordatorio_hora TEXT NOT NULL DEFAULT '20:00',
    ultimo_recordatorio TEXT
);
CREATE TABLE IF NOT EXISTS tokens_recuperacion (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,            -- guardamos el hash, nunca el token
    expira TEXT NOT NULL,
    usado INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS tokens_verificacion (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL UNIQUE,
    expira TEXT NOT NULL,
    usado INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS entradas (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    texto TEXT NOT NULL,
    emocion TEXT,
    etiquetas TEXT NOT NULL DEFAULT '',         -- ej. "escuela,amigos"
    fecha TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS registros (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    emocion TEXT NOT NULL,
    intensidad INTEGER NOT NULL,
    fecha TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS gratitud (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    usuario_id INTEGER NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
    dia TEXT NOT NULL,                          -- AAAA-MM-DD, una por día
    cosa1 TEXT NOT NULL DEFAULT '',
    cosa2 TEXT NOT NULL DEFAULT '',
    cosa3 TEXT NOT NULL DEFAULT '',
    UNIQUE(usuario_id, dia)
);
CREATE INDEX IF NOT EXISTS idx_entradas_usuario ON entradas(usuario_id, fecha);
CREATE INDEX IF NOT EXISTS idx_registros_usuario ON registros(usuario_id, fecha);
CREATE INDEX IF NOT EXISTS idx_gratitud_usuario ON gratitud(usuario_id, dia);
"""

# (tabla, columna, definición, SQL extra que se ejecuta solo si la columna era nueva)
MIGRACIONES = [
    # Las cuentas creadas antes de existir la verificación se consideran verificadas
    ("usuarios", "verificado", "INTEGER NOT NULL DEFAULT 0", "UPDATE usuarios SET verificado = 1"),
    ("usuarios", "recordatorio_activo", "INTEGER NOT NULL DEFAULT 0", None),
    ("usuarios", "recordatorio_hora", "TEXT NOT NULL DEFAULT '20:00'", None),
    ("usuarios", "ultimo_recordatorio", "TEXT", None),
    ("entradas", "etiquetas", "TEXT NOT NULL DEFAULT ''", None),
]


def get_db():
    if "db" not in g:
        g.db = sqlite3.connect(current_app.config["DB_PATH"], timeout=10)
        g.db.row_factory = sqlite3.Row
        g.db.execute("PRAGMA foreign_keys = ON")
    return g.db


def conexion_directa(app):
    """Conexión fuera de una petición (la usa el programador de recordatorios)."""
    conn = sqlite3.connect(app.config["DB_PATH"], timeout=10)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def cerrar_db(_=None):
    db = g.pop("db", None)
    if db is not None:
        db.close()


def _migrar(db):
    for tabla, columna, definicion, extra in MIGRACIONES:
        existentes = {f["name"] for f in db.execute(f"PRAGMA table_info({tabla})")}
        if columna not in existentes:
            db.execute(f"ALTER TABLE {tabla} ADD COLUMN {columna} {definicion}")
            if extra:
                db.execute(extra)


def init_db(app):
    os.makedirs(os.path.dirname(app.config["DB_PATH"]), exist_ok=True)
    db = conexion_directa(app)
    try:
        # Primero se migran las tablas viejas y después se crea lo que falte
        tablas = {f["name"] for f in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        if "usuarios" in tablas:
            _migrar(db)
        db.executescript(ESQUEMA)
        db.commit()
    finally:
        db.close()
    app.teardown_appcontext(cerrar_db)
