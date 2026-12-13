"""
Patrón Repository: todo el SQL vive aquí.
Las rutas y los servicios piden datos a los repositorios y no saben que existe SQLite.
Todas las consultas usan parámetros (?) para evitar inyección SQL, y siempre filtran
por usuario_id para que nadie pueda leer o borrar datos de otra persona.
"""
from datetime import datetime

from .db import get_db


def ahora():
    return datetime.now().strftime("%Y-%m-%d %H:%M")


class UsuarioRepositorio:
    @staticmethod
    def por_id(uid):
        return get_db().execute("SELECT * FROM usuarios WHERE id = ?", (uid,)).fetchone()

    @staticmethod
    def por_correo(correo):
        return get_db().execute("SELECT * FROM usuarios WHERE correo = ?", (correo,)).fetchone()

    @staticmethod
    def crear(nombre, correo, password_hash):
        db = get_db()
        cur = db.execute(
            "INSERT INTO usuarios (nombre, correo, password_hash, creado) VALUES (?, ?, ?, ?)",
            (nombre, correo, password_hash, ahora()),
        )
        db.commit()
        return cur.lastrowid

    @staticmethod
    def actualizar_perfil(uid, nombre, bio):
        db = get_db()
        db.execute("UPDATE usuarios SET nombre = ?, bio = ? WHERE id = ?", (nombre, bio, uid))
        db.commit()

    @staticmethod
    def actualizar_foto(uid, foto):
        db = get_db()
        db.execute("UPDATE usuarios SET foto = ? WHERE id = ?", (foto, uid))
        db.commit()

    @staticmethod
    def cambiar_password(uid, password_hash):
        """Cambia la contraseña y sube sesion_version: así se cierran las sesiones abiertas en otros equipos."""
        db = get_db()
        db.execute(
            """UPDATE usuarios SET password_hash = ?, sesion_version = sesion_version + 1,
               intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = ?""",
            (password_hash, uid),
        )
        db.commit()

    @staticmethod
    def registrar_fallo(uid, bloquear_hasta=None):
        db = get_db()
        db.execute(
            "UPDATE usuarios SET intentos_fallidos = intentos_fallidos + 1, bloqueado_hasta = ? WHERE id = ?",
            (bloquear_hasta, uid),
        )
        db.commit()

    @staticmethod
    def limpiar_fallos(uid):
        db = get_db()
        db.execute("UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = ?", (uid,))
        db.commit()


class TokenRepositorio:
    @staticmethod
    def crear(uid, token_hash, expira):
        db = get_db()
        # Solo un enlace válido a la vez: invalida los anteriores
        db.execute("UPDATE tokens_recuperacion SET usado = 1 WHERE usuario_id = ?", (uid,))
        db.execute(
            "INSERT INTO tokens_recuperacion (usuario_id, token_hash, expira) VALUES (?, ?, ?)",
            (uid, token_hash, expira),
        )
        db.commit()

    @staticmethod
    def vigente(token_hash):
        return get_db().execute(
            "SELECT * FROM tokens_recuperacion WHERE token_hash = ? AND usado = 0 AND expira > ?",
            (token_hash, datetime.now().isoformat(timespec="seconds")),
        ).fetchone()

    @staticmethod
    def marcar_usado(token_id):
        db = get_db()
        db.execute("UPDATE tokens_recuperacion SET usado = 1 WHERE id = ?", (token_id,))
        db.commit()


class EntradaRepositorio:
    @staticmethod
    def recientes(uid, limite=30):
        return get_db().execute(
            "SELECT id, texto, emocion, fecha FROM entradas WHERE usuario_id = ? ORDER BY fecha DESC, id DESC LIMIT ?",
            (uid, limite),
        ).fetchall()

    @staticmethod
    def crear(uid, texto, emocion, fecha=None):
        fecha = fecha or ahora()
        db = get_db()
        cur = db.execute(
            "INSERT INTO entradas (usuario_id, texto, emocion, fecha) VALUES (?, ?, ?, ?)",
            (uid, texto, emocion, fecha),
        )
        db.commit()
        return {"id": cur.lastrowid, "texto": texto, "emocion": emocion, "fecha": fecha}

    @staticmethod
    def borrar(uid, entrada_id):
        db = get_db()
        cur = db.execute("DELETE FROM entradas WHERE id = ? AND usuario_id = ?", (entrada_id, uid))
        db.commit()
        return cur.rowcount > 0

    @staticmethod
    def del_mes(uid, mes):
        return get_db().execute(
            "SELECT id, texto, emocion, fecha FROM entradas WHERE usuario_id = ? AND substr(fecha, 1, 7) = ? ORDER BY fecha",
            (uid, mes),
        ).fetchall()

    @staticmethod
    def contar(uid):
        return get_db().execute("SELECT COUNT(*) FROM entradas WHERE usuario_id = ?", (uid,)).fetchone()[0]


class RegistroRepositorio:
    @staticmethod
    def crear(uid, emocion, intensidad, fecha=None):
        fecha = fecha or ahora()
        db = get_db()
        db.execute(
            "INSERT INTO registros (usuario_id, emocion, intensidad, fecha) VALUES (?, ?, ?, ?)",
            (uid, emocion, intensidad, fecha),
        )
        db.commit()
        return fecha

    @staticmethod
    def contar_del_dia(uid, dia):
        return get_db().execute(
            "SELECT COUNT(*) FROM registros WHERE usuario_id = ? AND substr(fecha, 1, 10) = ?", (uid, dia)
        ).fetchone()[0]

    @staticmethod
    def conteo_desde(uid, desde):
        return get_db().execute(
            "SELECT emocion, COUNT(*) AS n FROM registros WHERE usuario_id = ? AND fecha >= ? GROUP BY emocion",
            (uid, desde),
        ).fetchall()

    @staticmethod
    def del_mes(uid, mes):
        return get_db().execute(
            "SELECT emocion, intensidad, fecha FROM registros WHERE usuario_id = ? AND substr(fecha, 1, 7) = ? ORDER BY fecha",
            (uid, mes),
        ).fetchall()

    @staticmethod
    def desde(uid, desde):
        return get_db().execute(
            "SELECT emocion, fecha FROM registros WHERE usuario_id = ? AND fecha >= ?", (uid, desde)
        ).fetchall()

    @staticmethod
    def estadisticas(uid):
        db = get_db()
        total = db.execute("SELECT COUNT(*) FROM registros WHERE usuario_id = ?", (uid,)).fetchone()[0]
        dias = db.execute(
            "SELECT COUNT(DISTINCT substr(fecha, 1, 10)) FROM registros WHERE usuario_id = ?", (uid,)
        ).fetchone()[0]
        conteo = db.execute(
            "SELECT emocion, COUNT(*) AS n FROM registros WHERE usuario_id = ? GROUP BY emocion ORDER BY n DESC",
            (uid,),
        ).fetchall()
        return total, dias, conteo
