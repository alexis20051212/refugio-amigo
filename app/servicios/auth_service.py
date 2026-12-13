"""
Capa de servicio (Service Layer) para cuentas: registro, inicio de sesión,
bloqueo por intentos, recuperación y cambio de contraseña.
Las rutas solo llaman a estas funciones; aquí está la lógica de negocio.
"""
import hashlib
import logging
import re
import secrets
from datetime import datetime, timedelta

from flask import current_app
from werkzeug.security import check_password_hash, generate_password_hash

from ..repositorios import TokenRepositorio, UsuarioRepositorio
from .correo import EnviadorConsola, crear_enviador
from .politica_password import validar_password

log = logging.getLogger("seguridad")
CORREO_RE = re.compile(r"^[^@\s]{1,64}@[^@\s]+\.[^@\s]{2,}$")

# Hash de relleno: si el correo no existe igual se calcula un hash,
# así el tiempo de respuesta no revela qué correos están registrados.
_HASH_FALSO = generate_password_hash(secrets.token_hex(16), method="scrypt")


class ErrorServicio(Exception):
    def __init__(self, mensaje, codigo=400, detalles=None):
        super().__init__(mensaje)
        self.mensaje, self.codigo, self.detalles = mensaje, codigo, detalles or []


def _hash(password):
    return generate_password_hash(password, method="scrypt")   # scrypt: lento a propósito, con sal única


def _hash_token(token):
    return hashlib.sha256(token.encode()).hexdigest()


def normalizar_correo(correo):
    return (correo or "").strip().lower()[:254]


# ---------------- Registro ----------------
def registrar(nombre, correo, password):
    nombre = (nombre or "").strip()[:60]
    correo = normalizar_correo(correo)
    if not nombre:
        raise ErrorServicio("Escribe tu nombre")
    if not CORREO_RE.match(correo):
        raise ErrorServicio("Escribe un correo válido")
    errores = validar_password(password, nombre, correo, current_app.config["VERIFICAR_FILTRACIONES"])
    if errores:
        raise ErrorServicio("La contraseña no es lo bastante segura", detalles=errores)
    if UsuarioRepositorio.por_correo(correo):
        raise ErrorServicio("No se pudo crear la cuenta con ese correo. Si ya tienes una, inicia sesión.", 409)
    uid = UsuarioRepositorio.crear(nombre, correo, _hash(password))
    log.info("Cuenta creada id=%s", uid)
    return UsuarioRepositorio.por_id(uid)


# ---------------- Inicio de sesión ----------------
def autenticar(correo, password):
    cfg = current_app.config
    u = UsuarioRepositorio.por_correo(normalizar_correo(correo))
    if not u:
        check_password_hash(_HASH_FALSO, password or "")
        raise ErrorServicio("Correo o contraseña incorrectos", 401)

    if u["bloqueado_hasta"] and u["bloqueado_hasta"] > datetime.now().isoformat(timespec="seconds"):
        restante = datetime.fromisoformat(u["bloqueado_hasta"]) - datetime.now()
        minutos = max(1, int(restante.total_seconds() // 60) + 1)
        raise ErrorServicio(f"Demasiados intentos. Espera {minutos} min o recupera tu contraseña.", 429)

    if not check_password_hash(u["password_hash"], password or ""):
        intentos = u["intentos_fallidos"] + 1
        bloquear = None
        if intentos >= cfg["MAX_INTENTOS_LOGIN"]:
            bloquear = (datetime.now() + timedelta(minutes=cfg["MINUTOS_BLOQUEO"])).isoformat(timespec="seconds")
            log.warning("Cuenta bloqueada por intentos id=%s", u["id"])
        UsuarioRepositorio.registrar_fallo(u["id"], bloquear)
        restantes = cfg["MAX_INTENTOS_LOGIN"] - intentos
        extra = f" Te quedan {restantes} intentos." if 0 < restantes <= 2 else ""
        raise ErrorServicio("Correo o contraseña incorrectos." + extra, 401)

    UsuarioRepositorio.limpiar_fallos(u["id"])
    log.info("Inicio de sesión id=%s", u["id"])
    return u


# ---------------- Recuperación ----------------
def solicitar_recuperacion(correo):
    """
    Siempre termina "bien" aunque el correo no exista,
    para no revelar quién tiene cuenta (evita enumeración de usuarios).
    """
    u = UsuarioRepositorio.por_correo(normalizar_correo(correo))
    if not u:
        return
    token = secrets.token_urlsafe(32)                       # 256 bits aleatorios
    minutos = current_app.config["MINUTOS_TOKEN_RECUPERACION"]
    expira = (datetime.now() + timedelta(minutes=minutos)).isoformat(timespec="seconds")
    TokenRepositorio.crear(u["id"], _hash_token(token), expira)
    enlace = f"{current_app.config['URL_BASE']}/restablecer/{token}"
    texto = (
        f"Hola {u['nombre']}:\n\n"
        f"Recibimos una solicitud para cambiar tu contraseña de Refugio Amigo.\n"
        f"Abre este enlace en los próximos {minutos} minutos:\n\n{enlace}\n\n"
        "Si no fuiste tú, ignora este correo: tu contraseña sigue igual."
    )
    html = (
        f"<div style='font-family:sans-serif;color:#4A4458;max-width:480px'>"
        f"<h2 style='color:#A38BD4'>Refugio Amigo</h2><p>Hola {u['nombre']}:</p>"
        f"<p>Recibimos una solicitud para cambiar tu contraseña. El enlace vence en {minutos} minutos.</p>"
        f"<p><a href='{enlace}' style='background:#A38BD4;color:#fff;padding:12px 22px;border-radius:999px;"
        f"text-decoration:none;display:inline-block'>Crear nueva contraseña</a></p>"
        f"<p style='color:#8A8398;font-size:13px'>Si no fuiste tú, ignora este correo.</p></div>"
    )
    try:
        enviador = crear_enviador(current_app.config)
        enviador.enviar(u["correo"], "Recupera tu contraseña", texto, html)
        if isinstance(enviador, EnviadorConsola):
            log.info("Enlace de recuperación mostrado en la terminal (no se envió correo real) id=%s", u["id"])
        else:
            log.info("Correo de recuperación enviado por SMTP id=%s", u["id"])
    except Exception:  # noqa: BLE001 - no revelar el error al usuario
        log.exception("No se pudo enviar el correo de recuperación")


def token_valido(token):
    return TokenRepositorio.vigente(_hash_token(token or "")) is not None


def restablecer(token, nueva):
    fila = TokenRepositorio.vigente(_hash_token(token or ""))
    if not fila:
        raise ErrorServicio("El enlace no es válido o ya venció. Pide uno nuevo.", 400)
    u = UsuarioRepositorio.por_id(fila["usuario_id"])
    errores = validar_password(nueva, u["nombre"], u["correo"], current_app.config["VERIFICAR_FILTRACIONES"])
    if errores:
        raise ErrorServicio("La contraseña no es lo bastante segura", detalles=errores)
    if check_password_hash(u["password_hash"], nueva):
        raise ErrorServicio("Usa una contraseña diferente a la anterior")
    UsuarioRepositorio.cambiar_password(u["id"], _hash(nueva))
    TokenRepositorio.marcar_usado(fila["id"])
    log.info("Contraseña restablecida id=%s", u["id"])
    return UsuarioRepositorio.por_id(u["id"])


def cambiar_password(uid, actual, nueva):
    u = UsuarioRepositorio.por_id(uid)
    if not check_password_hash(u["password_hash"], actual or ""):
        raise ErrorServicio("Tu contraseña actual no es correcta", 401)
    errores = validar_password(nueva, u["nombre"], u["correo"], current_app.config["VERIFICAR_FILTRACIONES"])
    if errores:
        raise ErrorServicio("La contraseña nueva no es lo bastante segura", detalles=errores)
    if actual == nueva:
        raise ErrorServicio("La contraseña nueva debe ser diferente")
    UsuarioRepositorio.cambiar_password(uid, _hash(nueva))
    log.info("Contraseña cambiada id=%s", uid)
    return UsuarioRepositorio.por_id(uid)
