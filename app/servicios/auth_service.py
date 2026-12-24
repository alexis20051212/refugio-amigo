"""
Capa de servicio (Service Layer) para cuentas: registro, inicio de sesión,
bloqueo por intentos, recuperación y cambio de contraseña.
Las rutas solo llaman a estas funciones; aquí está la lógica de negocio.
"""
import hashlib
from html import escape
import logging
import re
import secrets
from datetime import datetime, timedelta

from flask import current_app
from werkzeug.security import check_password_hash, generate_password_hash

from ..repositorios import TokenRepositorio, TokenVerificacionRepositorio, UsuarioRepositorio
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


def plantilla_correo(nombre, parrafos, boton_texto=None, boton_url=None, nota=""):
    """HTML sencillo y suave para todos los correos de la app."""
    nombre = escape(nombre)          # el nombre lo escribe el usuario: se escapa para no inyectar HTML
    cuerpo = "".join(f"<p>{p}</p>" for p in parrafos)
    boton = (f"<p><a href='{boton_url}' style='background:#A38BD4;color:#fff;padding:12px 22px;"
             f"border-radius:999px;text-decoration:none;display:inline-block'>{boton_texto}</a></p>") if boton_url else ""
    pie = f"<p style='color:#8A8398;font-size:13px'>{nota}</p>" if nota else ""
    return (f"<div style='font-family:sans-serif;color:#4A4458;max-width:480px'>"
            f"<h2 style='color:#A38BD4'>Refugio Amigo</h2><p>Hola {nombre}:</p>{cuerpo}{boton}{pie}</div>")


def enviar_correo(para, asunto, texto, html):
    """Envía con la estrategia configurada. Devuelve True si se mandó por SMTP real."""
    enviador = crear_enviador(current_app.config)
    enviador.enviar(para, asunto, texto, html)
    return not isinstance(enviador, EnviadorConsola)


# ---------------- Verificación de correo ----------------
def enviar_verificacion(u):
    token = secrets.token_urlsafe(32)
    horas = current_app.config["HORAS_TOKEN_VERIFICACION"]
    expira = (datetime.now() + timedelta(hours=horas)).isoformat(timespec="seconds")
    TokenVerificacionRepositorio.crear(u["id"], _hash_token(token), expira)
    enlace = f"{current_app.config['URL_BASE']}/verificar/{token}"
    texto = (f"Hola {u['nombre']}:\n\nConfirma tu correo para empezar a usar Refugio Amigo:\n\n{enlace}\n\n"
             f"El enlace dura {horas} horas. Si no creaste una cuenta, ignora este correo.")
    html = plantilla_correo(u["nombre"], ["Gracias por crear tu cuenta. Confirma tu correo para empezar."],
                            "Confirmar mi correo", enlace,
                            f"El enlace dura {horas} horas. Si no creaste una cuenta, ignora este correo.")
    try:
        real = enviar_correo(u["correo"], "Confirma tu correo", texto, html)
        log.info("Verificación %s id=%s", "enviada por SMTP" if real else "mostrada en la terminal", u["id"])
    except Exception:  # noqa: BLE001
        log.exception("No se pudo enviar el correo de verificación")


def verificar_correo(token):
    fila = TokenVerificacionRepositorio.vigente(_hash_token(token or ""))
    if not fila:
        raise ErrorServicio("El enlace no es válido o ya venció. Pide uno nuevo.", 400)
    UsuarioRepositorio.marcar_verificado(fila["usuario_id"])
    TokenVerificacionRepositorio.marcar_usado(fila["id"])
    log.info("Correo verificado id=%s", fila["usuario_id"])
    return UsuarioRepositorio.por_id(fila["usuario_id"])


# ---------------- Registro ----------------
def registrar(nombre, correo, password, acepta=False):
    nombre = (nombre or "").strip()[:60]
    correo = normalizar_correo(correo)
    if acepta is not True:
        raise ErrorServicio("Para crear tu cuenta, acepta el aviso de privacidad y los términos de uso")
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
    u = UsuarioRepositorio.por_id(uid)
    if current_app.config["VERIFICAR_CORREO"]:
        enviar_verificacion(u)
    else:
        UsuarioRepositorio.marcar_verificado(uid)
        u = UsuarioRepositorio.por_id(uid)
    return u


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
    html = plantilla_correo(u["nombre"], [f"Recibimos una solicitud para cambiar tu contraseña. El enlace vence en {minutos} minutos."],
                            "Crear nueva contraseña", enlace, "Si no fuiste tú, ignora este correo.")
    try:
        real = enviar_correo(u["correo"], "Recupera tu contraseña", texto, html)
        if real:
            log.info("Correo de recuperación enviado por SMTP id=%s", u["id"])
        else:
            log.info("Enlace de recuperación mostrado en la terminal (no se envió correo real) id=%s", u["id"])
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
    UsuarioRepositorio.marcar_verificado(u["id"])     # abrir el enlace del correo prueba que el correo es suyo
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
