"""
Patrón Repository: todo el SQL vive aquí.
Las rutas y los servicios piden datos a los repositorios y no saben que existe SQLite.
Todas las consultas usan parámetros (?) para evitar inyección SQL, y siempre filtran
por usuario_id para que nadie pueda leer o borrar datos de otra persona.
"""
import uuid as _uuid
from datetime import datetime

from .db import get_db


def ahora():
    return datetime.now().strftime("%Y-%m-%d %H:%M")


def ahora_seg():
    """Momento de un cambio (para decidir qué versión gana al sincronizar)."""
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def marca_servidor():
    """Momento en que el servidor guardó algo. Con microsegundos para que el cursor de sincronización no se salte nada."""
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S.%f")


def nuevo_uuid():
    return _uuid.uuid4().hex


def _lapida(db, uid, tipo, clave, fecha=None):
    """Recuerda que algo se borró, para que la app también lo borre al sincronizar."""
    db.execute(
        """INSERT INTO borrados (usuario_id, tipo, clave, fecha, servidor) VALUES (?, ?, ?, ?, ?)
           ON CONFLICT(usuario_id, tipo, clave) DO UPDATE SET fecha = excluded.fecha, servidor = excluded.servidor""",
        (uid, tipo, clave, fecha or ahora_seg(), marca_servidor()),
    )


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
            "INSERT INTO usuarios (nombre, correo, password_hash, creado, acepto_terminos) VALUES (?, ?, ?, ?, ?)",
            (nombre, correo, password_hash, ahora(), ahora()),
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
        db.execute("DELETE FROM tokens_api WHERE usuario_id = ?", (uid,))   # la app tendrá que conectarse otra vez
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
    def marcar_verificado(uid):
        db = get_db()
        db.execute("UPDATE usuarios SET verificado = 1 WHERE id = ?", (uid,))
        db.commit()

    @staticmethod
    def actualizar_recordatorio(uid, activo, hora):
        db = get_db()
        db.execute("UPDATE usuarios SET recordatorio_activo = ?, recordatorio_hora = ? WHERE id = ?",
                   (1 if activo else 0, hora, uid))
        db.commit()

    @staticmethod
    def limpiar_fallos(uid):
        db = get_db()
        db.execute("UPDATE usuarios SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = ?", (uid,))
        db.commit()


class _TokenBase:
    """Tokens de un solo uso. Se guarda el hash, nunca el token."""
    tabla = ""

    @classmethod
    def crear(cls, uid, token_hash, expira):
        db = get_db()
        # Solo un enlace válido a la vez: invalida los anteriores
        db.execute(f"UPDATE {cls.tabla} SET usado = 1 WHERE usuario_id = ?", (uid,))
        db.execute(f"INSERT INTO {cls.tabla} (usuario_id, token_hash, expira) VALUES (?, ?, ?)",
                   (uid, token_hash, expira))
        db.commit()

    @classmethod
    def vigente(cls, token_hash):
        return get_db().execute(
            f"SELECT * FROM {cls.tabla} WHERE token_hash = ? AND usado = 0 AND expira > ?",
            (token_hash, datetime.now().isoformat(timespec="seconds")),
        ).fetchone()

    @classmethod
    def marcar_usado(cls, token_id):
        db = get_db()
        db.execute(f"UPDATE {cls.tabla} SET usado = 1 WHERE id = ?", (token_id,))
        db.commit()


class TokenRepositorio(_TokenBase):
    tabla = "tokens_recuperacion"


class TokenVerificacionRepositorio(_TokenBase):
    tabla = "tokens_verificacion"


class EntradaRepositorio:
    @staticmethod
    def recientes(uid, limite=30):
        return get_db().execute(
            "SELECT id, texto, emocion, etiquetas, fecha FROM entradas WHERE usuario_id = ? ORDER BY fecha DESC, id DESC LIMIT ?",
            (uid, limite),
        ).fetchall()

    @staticmethod
    def crear(uid, texto, emocion, fecha=None, etiquetas=""):
        fecha = fecha or ahora()
        u = nuevo_uuid()
        db = get_db()
        cur = db.execute(
            """INSERT INTO entradas (usuario_id, texto, emocion, etiquetas, fecha, uuid, actualizado, servidor)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
            (uid, texto, emocion, etiquetas, fecha, u, ahora_seg(), marca_servidor()),
        )
        db.commit()
        return {"id": cur.lastrowid, "texto": texto, "emocion": emocion, "etiquetas": etiquetas, "fecha": fecha, "uuid": u}

    @staticmethod
    def buscar(uid, texto="", etiqueta="", desde="", hasta="", limite=50):
        """Búsqueda dentro de las notas propias. LIKE con escape para que % y _ se busquen literalmente."""
        sql = "SELECT id, texto, emocion, etiquetas, fecha FROM entradas WHERE usuario_id = ?"
        params = [uid]
        if texto:
            patron = "%" + texto.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
            sql += " AND texto LIKE ? ESCAPE '\\'"
            params.append(patron)
        if etiqueta:
            sql += " AND (',' || etiquetas || ',') LIKE ?"
            params.append(f"%,{etiqueta},%")
        if desde:
            sql += " AND substr(fecha, 1, 10) >= ?"
            params.append(desde)
        if hasta:
            sql += " AND substr(fecha, 1, 10) <= ?"
            params.append(hasta)
        sql += " ORDER BY fecha DESC, id DESC LIMIT ?"
        params.append(limite)
        return get_db().execute(sql, params).fetchall()

    @staticmethod
    def borrar(uid, entrada_id):
        db = get_db()
        fila = db.execute("SELECT uuid FROM entradas WHERE id = ? AND usuario_id = ?", (entrada_id, uid)).fetchone()
        if not fila:
            return False
        db.execute("DELETE FROM entradas WHERE id = ? AND usuario_id = ?", (entrada_id, uid))
        if fila["uuid"]:
            _lapida(db, uid, "entradas", fila["uuid"])
        db.commit()
        return True

    @staticmethod
    def con_etiquetas_desde(uid, desde):
        return get_db().execute(
            "SELECT emocion, etiquetas, fecha FROM entradas WHERE usuario_id = ? AND etiquetas != '' AND fecha >= ?",
            (uid, desde),
        ).fetchall()

    @staticmethod
    def del_mes(uid, mes):
        return get_db().execute(
            "SELECT id, texto, emocion, etiquetas, fecha FROM entradas WHERE usuario_id = ? AND substr(fecha, 1, 7) = ? ORDER BY fecha",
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
            """INSERT INTO registros (usuario_id, emocion, intensidad, fecha, uuid, actualizado, servidor)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (uid, emocion, intensidad, fecha, nuevo_uuid(), ahora_seg(), marca_servidor()),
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
    def dias_registrados(uid):
        filas = get_db().execute(
            "SELECT DISTINCT substr(fecha, 1, 10) AS dia FROM registros WHERE usuario_id = ? ORDER BY dia", (uid,)
        ).fetchall()
        return [f["dia"] for f in filas]

    @staticmethod
    def recientes(uid, limite=10):
        return [f["emocion"] for f in get_db().execute(
            "SELECT emocion FROM registros WHERE usuario_id = ? ORDER BY fecha DESC, id DESC LIMIT ?", (uid, limite)
        )]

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


class GratitudRepositorio:
    @staticmethod
    def guardar(uid, dia, cosas):
        cosas = (list(cosas) + ["", "", ""])[:3]
        db = get_db()
        db.execute(
            """INSERT INTO gratitud (usuario_id, dia, cosa1, cosa2, cosa3, actualizado, servidor) VALUES (?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(usuario_id, dia) DO UPDATE SET cosa1 = excluded.cosa1, cosa2 = excluded.cosa2,
               cosa3 = excluded.cosa3, actualizado = excluded.actualizado, servidor = excluded.servidor""",
            (uid, dia, *cosas, ahora_seg(), marca_servidor()),
        )
        db.execute("DELETE FROM borrados WHERE usuario_id = ? AND tipo = 'gratitud' AND clave = ?", (uid, dia))
        db.commit()

    @staticmethod
    def del_dia(uid, dia):
        return get_db().execute("SELECT * FROM gratitud WHERE usuario_id = ? AND dia = ?", (uid, dia)).fetchone()

    @staticmethod
    def lista(uid, limite=60):
        return get_db().execute(
            "SELECT dia, cosa1, cosa2, cosa3 FROM gratitud WHERE usuario_id = ? ORDER BY dia DESC LIMIT ?", (uid, limite)
        ).fetchall()

    @staticmethod
    def del_mes(uid, mes):
        return get_db().execute(
            "SELECT dia, cosa1, cosa2, cosa3 FROM gratitud WHERE usuario_id = ? AND substr(dia, 1, 7) = ? ORDER BY dia",
            (uid, mes),
        ).fetchall()

    @staticmethod
    def borrar(uid, dia):
        db = get_db()
        db.execute("DELETE FROM gratitud WHERE usuario_id = ? AND dia = ?", (uid, dia))
        _lapida(db, uid, "gratitud", dia)
        db.commit()

    @staticmethod
    def dias_desde(uid, desde):
        return [f["dia"] for f in get_db().execute(
            "SELECT dia FROM gratitud WHERE usuario_id = ? AND dia >= ?", (uid, desde))]


class RetoRepositorio:
    @staticmethod
    def del_dia(uid, dia):
        return get_db().execute("SELECT * FROM retos WHERE usuario_id = ? AND dia = ?", (uid, dia)).fetchone()

    @staticmethod
    def guardar(uid, dia, reto, cumplido, cambios):
        db = get_db()
        db.execute(
            """INSERT INTO retos (usuario_id, dia, reto, cumplido, cambios, actualizado, servidor) VALUES (?, ?, ?, ?, ?, ?, ?)
               ON CONFLICT(usuario_id, dia) DO UPDATE SET reto = excluded.reto, cumplido = excluded.cumplido,
               cambios = excluded.cambios, actualizado = excluded.actualizado, servidor = excluded.servidor""",
            (uid, dia, reto, int(bool(cumplido)), cambios, ahora_seg(), marca_servidor()),
        )
        db.commit()

    @staticmethod
    def total_cumplidos(uid):
        return get_db().execute("SELECT COUNT(*) FROM retos WHERE usuario_id = ? AND cumplido = 1", (uid,)).fetchone()[0]

    @staticmethod
    def dias_cumplidos_desde(uid, desde):
        return [f["dia"] for f in get_db().execute(
            "SELECT dia FROM retos WHERE usuario_id = ? AND cumplido = 1 AND dia >= ?", (uid, desde))]


class CartaRepositorio:
    MAX_PENDIENTES = 50

    @staticmethod
    def crear(uid, texto, abrir):
        db = get_db()
        cur = db.execute(
            """INSERT INTO cartas (usuario_id, uuid, texto, creada, abrir, actualizado, servidor)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (uid, nuevo_uuid(), texto, ahora(), abrir, ahora_seg(), marca_servidor()),
        )
        db.commit()
        return cur.lastrowid

    @staticmethod
    def lista(uid):
        return get_db().execute(
            "SELECT id, texto, creada, abrir, leida FROM cartas WHERE usuario_id = ? ORDER BY abrir, id", (uid,)
        ).fetchall()

    @staticmethod
    def contar_pendientes(uid, hoy):
        return get_db().execute(
            "SELECT COUNT(*) FROM cartas WHERE usuario_id = ? AND abrir > ?", (uid, hoy)
        ).fetchone()[0]

    @staticmethod
    def contar_nuevas(uid, hoy):
        return get_db().execute(
            "SELECT COUNT(*) FROM cartas WHERE usuario_id = ? AND abrir <= ? AND leida = 0", (uid, hoy)
        ).fetchone()[0]

    @staticmethod
    def marcar_leida(uid, carta_id, hoy):
        db = get_db()
        cur = db.execute(
            "UPDATE cartas SET leida = 1, actualizado = ?, servidor = ? WHERE id = ? AND usuario_id = ? AND abrir <= ?",
            (ahora_seg(), marca_servidor(), carta_id, uid, hoy),
        )
        db.commit()
        return cur.rowcount > 0

    @staticmethod
    def borrar(uid, carta_id):
        db = get_db()
        fila = db.execute("SELECT uuid FROM cartas WHERE id = ? AND usuario_id = ?", (carta_id, uid)).fetchone()
        if not fila:
            return False
        db.execute("DELETE FROM cartas WHERE id = ?", (carta_id,))
        _lapida(db, uid, "cartas", fila["uuid"])
        db.commit()
        return True


class TokenApiRepositorio:
    """Tokens con los que la app del celular sincroniza. Solo se guarda el hash."""

    @staticmethod
    def crear(uid, token_hash, dispositivo):
        db = get_db()
        db.execute("INSERT INTO tokens_api (usuario_id, token_hash, dispositivo, creado) VALUES (?, ?, ?, ?)",
                   (uid, token_hash, dispositivo, ahora()))
        db.commit()

    @staticmethod
    def por_hash(token_hash):
        return get_db().execute("SELECT * FROM tokens_api WHERE token_hash = ?", (token_hash,)).fetchone()

    @staticmethod
    def usar(token_id):
        db = get_db()
        db.execute("UPDATE tokens_api SET ultimo_uso = ? WHERE id = ?", (ahora(), token_id))
        db.commit()

    @staticmethod
    def lista(uid):
        return get_db().execute(
            "SELECT id, dispositivo, creado, ultimo_uso FROM tokens_api WHERE usuario_id = ? ORDER BY id DESC", (uid,)
        ).fetchall()

    @staticmethod
    def borrar(uid, token_id=None, token_hash=None):
        db = get_db()
        if token_id is not None:
            db.execute("DELETE FROM tokens_api WHERE usuario_id = ? AND id = ?", (uid, token_id))
        elif token_hash is not None:
            db.execute("DELETE FROM tokens_api WHERE usuario_id = ? AND token_hash = ?", (uid, token_hash))
        else:
            db.execute("DELETE FROM tokens_api WHERE usuario_id = ?", (uid,))
        db.commit()


class SyncRepositorio:
    """
    SQL genérico de la sincronización. "tipo" es una de las tablas de TIPOS_SYNC;
    los nombres de tabla y columnas salen de esa lista fija, nunca de lo que manda la app.
    """
    TIPOS = {
        "registros": ("uuid", ["emocion", "intensidad", "fecha"]),
        "entradas": ("uuid", ["texto", "emocion", "etiquetas", "fecha"]),
        "gratitud": ("dia", ["cosa1", "cosa2", "cosa3"]),
        "retos": ("dia", ["reto", "cumplido", "cambios"]),
        "cartas": ("uuid", ["texto", "creada", "abrir", "leida"]),
    }

    @classmethod
    def actual(cls, tipo, uid, clave):
        col, _ = cls.TIPOS[tipo]
        return get_db().execute(f"SELECT * FROM {tipo} WHERE usuario_id = ? AND {col} = ?", (uid, clave)).fetchone()

    @staticmethod
    def lapida(uid, tipo, clave):
        return get_db().execute("SELECT * FROM borrados WHERE usuario_id = ? AND tipo = ? AND clave = ?",
                                (uid, tipo, clave)).fetchone()

    @classmethod
    def escribir(cls, tipo, uid, clave, valores, actualizado):
        col, campos = cls.TIPOS[tipo]
        db = get_db()
        servidor = marca_servidor()
        if cls.actual(tipo, uid, clave):
            sets = ", ".join(f"{c} = ?" for c in campos)
            db.execute(f"UPDATE {tipo} SET {sets}, actualizado = ?, servidor = ? WHERE usuario_id = ? AND {col} = ?",
                       [valores[c] for c in campos] + [actualizado, servidor, uid, clave])
        else:
            columnas = ["usuario_id", col, *campos, "actualizado", "servidor"]
            db.execute(f"INSERT INTO {tipo} ({', '.join(columnas)}) VALUES ({', '.join('?' * len(columnas))})",
                       [uid, clave, *[valores[c] for c in campos], actualizado, servidor])
        db.execute("DELETE FROM borrados WHERE usuario_id = ? AND tipo = ? AND clave = ?", (uid, tipo, clave))

    @classmethod
    def borrar(cls, tipo, uid, clave, fecha):
        col, _ = cls.TIPOS[tipo]
        db = get_db()
        db.execute(f"DELETE FROM {tipo} WHERE usuario_id = ? AND {col} = ?", (uid, clave))
        _lapida(db, uid, tipo, clave, fecha)

    @classmethod
    def cambios_desde(cls, tipo, uid, desde):
        col, campos = cls.TIPOS[tipo]
        return get_db().execute(
            # Con cursor vacío (primera vez) va todo, también lo guardado antes de existir la sincronización
            f"SELECT {col} AS clave, {', '.join(campos)}, actualizado FROM {tipo} WHERE usuario_id = ? AND (? = '' OR servidor > ?)",
            (uid, desde, desde),
        ).fetchall()

    @staticmethod
    def borrados_desde(uid, desde):
        return get_db().execute(
            "SELECT tipo, clave, fecha FROM borrados WHERE usuario_id = ? AND servidor > ?", (uid, desde)
        ).fetchall()

    @staticmethod
    def confirmar():
        get_db().commit()


class AdminRepositorio:
    """Solo consultas de conteos y promedios: nunca devuelve textos ni datos de una persona."""

    @staticmethod
    def totales(desde_7, desde_30):
        db = get_db()
        uno = lambda sql, *p: db.execute(sql, p).fetchone()[0]
        return {
            "usuarios": uno("SELECT COUNT(*) FROM usuarios"),
            "verificados": uno("SELECT COUNT(*) FROM usuarios WHERE verificado = 1"),
            "nuevos_30": uno("SELECT COUNT(*) FROM usuarios WHERE substr(creado, 1, 10) >= ?", desde_30),
            "activos_7": uno("SELECT COUNT(DISTINCT usuario_id) FROM registros WHERE substr(fecha, 1, 10) >= ?", desde_7),
            "registros": uno("SELECT COUNT(*) FROM registros"),
            "notas": uno("SELECT COUNT(*) FROM entradas"),
            "gratitud": uno("SELECT COUNT(*) FROM gratitud"),
            "recordatorios": uno("SELECT COUNT(*) FROM usuarios WHERE recordatorio_activo = 1"),
        }

    @staticmethod
    def emociones_desde(desde):
        return get_db().execute(
            "SELECT emocion, COUNT(*) AS n FROM registros WHERE substr(fecha, 1, 10) >= ? GROUP BY emocion", (desde,)
        ).fetchall()

    @staticmethod
    def registros_por_dia(desde):
        return get_db().execute(
            "SELECT substr(fecha, 1, 10) AS dia, emocion FROM registros WHERE substr(fecha, 1, 10) >= ?", (desde,)
        ).fetchall()

    @staticmethod
    def por_hora():
        return get_db().execute(
            "SELECT CAST(substr(fecha, 12, 2) AS INTEGER) AS hora, COUNT(*) AS n FROM registros GROUP BY hora"
        ).fetchall()
