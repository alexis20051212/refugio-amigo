"""Derechos ARCO: descargar todos tus datos y borrar tu cuenta."""
import logging
import os

from flask import current_app
from werkzeug.security import check_password_hash

from ..db import get_db
from ..repositorios import ahora
from .auth_service import ErrorServicio

log = logging.getLogger(__name__)

# Tabla -> columnas que se exportan (nunca hashes ni tokens)
_TABLAS = {
    "registros": "fecha, emocion, intensidad",
    "entradas": "fecha, emocion, texto, etiquetas",
    "gratitud": "dia, cosa1, cosa2, cosa3",
    "retos": "dia, reto, cumplido",
    "cartas": "creada, abrir, texto, leida",
}


def _filas(sql, params):
    return [dict(f) for f in get_db().execute(sql, params).fetchall()]


def _columnas_existentes(tabla, columnas):
    reales = {f["name"] for f in get_db().execute(f"PRAGMA table_info({tabla})")}
    return ", ".join(c.strip() for c in columnas.split(",") if c.strip() in reales)


def exportar(uid):
    u = get_db().execute("SELECT * FROM usuarios WHERE id = ?", (uid,)).fetchone()
    datos = {
        "exportado": ahora(),
        "aplicacion": "Refugio Amigo",
        "cuenta": {
            "nombre": u["nombre"], "correo": u["correo"], "bio": u["bio"] or "",
            "creada": u["creado"], "acepto_terminos": u["acepto_terminos"],
            "recordatorio": {"activo": bool(u["recordatorio_activo"]), "hora": u["recordatorio_hora"]},
            "tiene_foto": bool(u["foto"]),
        },
    }
    for tabla, columnas in _TABLAS.items():
        cols = _columnas_existentes(tabla, columnas)
        orden = cols.split(",")[0]
        datos[tabla] = _filas(f"SELECT {cols} FROM {tabla} WHERE usuario_id = ? ORDER BY {orden}", (uid,))
    return datos


def borrar_cuenta(uid, password):
    db = get_db()
    u = db.execute("SELECT * FROM usuarios WHERE id = ?", (uid,)).fetchone()
    if not u:
        raise ErrorServicio("La cuenta no existe", 404)
    if not check_password_hash(u["password_hash"], password or ""):
        raise ErrorServicio("La contraseña no es correcta", 400)

    # Las demás tablas se borran solas (ON DELETE CASCADE)
    db.execute("DELETE FROM usuarios WHERE id = ?", (uid,))
    db.commit()

    if u["foto"]:
        ruta = os.path.join(current_app.config["CARPETA_FOTOS"], os.path.basename(u["foto"]))
        try:
            os.remove(ruta)
        except FileNotFoundError:
            pass
    log.info("Cuenta borrada por su dueño id=%s", uid)
