"""
Seguridad de la aplicación web:
- Protección CSRF (token por sesión, se valida en todo POST/PUT/DELETE).
- Límite de peticiones por IP (patrón Decorator: @limitar(...)).
- @login_requerido: valida la sesión y que siga vigente.
- Cabeceras HTTP de seguridad (CSP, anti-clickjacking, etc.).
"""
import hmac
import logging
import secrets
import time
from collections import defaultdict, deque
from functools import wraps
from threading import Lock

from flask import abort, current_app, g, jsonify, redirect, request, session, url_for

from .repositorios import UsuarioRepositorio

log = logging.getLogger("seguridad")
METODOS_SEGUROS = {"GET", "HEAD", "OPTIONS"}


# ===================== Sesión =====================
def iniciar_sesion(usuario, recordar=True):
    session.clear()                       # nueva sesión: evita fijación de sesión
    session.permanent = bool(recordar)
    session["uid"] = usuario["id"]
    session["ver"] = usuario["sesion_version"]
    session["csrf"] = secrets.token_urlsafe(32)


def usuario_actual():
    """Devuelve el usuario si la sesión es válida. Se guarda en g para no consultar dos veces."""
    if "usuario" in g:
        return g.usuario
    g.usuario = None
    uid = session.get("uid")
    if uid:
        u = UsuarioRepositorio.por_id(uid)
        # Si cambió la contraseña en otro lado, esta sesión ya no es válida
        if u and u["sesion_version"] == session.get("ver"):
            g.usuario = u
        else:
            session.clear()
    return g.usuario


def es_admin(u):
    return bool(u) and u["correo"].lower() in current_app.config["ADMIN_CORREOS"]


def sesion_requerida(f):
    """Solo pide haber iniciado sesión (aunque el correo no esté verificado)."""
    @wraps(f)
    def envoltura(*args, **kwargs):
        if not usuario_actual():
            if request.path.startswith("/api/"):
                return jsonify({"error": "Tu sesión terminó. Inicia sesión de nuevo."}), 401
            return redirect(url_for("paginas.login"))
        return f(*args, **kwargs)
    return envoltura


def login_requerido(f):
    """Sesión iniciada y correo verificado."""
    @wraps(f)
    @sesion_requerida
    def envoltura(*args, **kwargs):
        if not usuario_actual()["verificado"]:
            if request.path.startswith("/api/"):
                return jsonify({"error": "Primero confirma tu correo.", "verificar": True}), 403
            return redirect(url_for("paginas.verificar_pendiente"))
        return f(*args, **kwargs)
    return envoltura


def admin_requerido(f):
    """Solo para los correos de ADMIN_CORREOS. A los demás se les responde 404 para no revelar la ruta."""
    @wraps(f)
    @login_requerido
    def envoltura(*args, **kwargs):
        if not es_admin(usuario_actual()):
            abort(404)
        return f(*args, **kwargs)
    return envoltura


# ===================== CSRF =====================
def token_csrf():
    if "csrf" not in session:
        session["csrf"] = secrets.token_urlsafe(32)
    return session["csrf"]


def verificar_csrf():
    if request.method in METODOS_SEGUROS:
        return
    if request.path.startswith(("/api/sync", "/tareas/")):
        return       # usan un token propio (Bearer o X-Tarea-Token), no la cookie: no hay CSRF posible
    enviado = request.headers.get("X-CSRF-Token") or request.form.get("csrf_token", "")
    esperado = session.get("csrf", "")
    if not esperado or not hmac.compare_digest(enviado, esperado):
        log.warning("CSRF rechazado en %s desde %s", request.path, request.remote_addr)
        if request.path.startswith("/api/"):
            return jsonify({"error": "La página caducó. Recárgala e intenta de nuevo."}), 403
        abort(403)


# ===================== Límite de peticiones =====================
class LimitadorIntentos:
    """Ventana deslizante en memoria: máximo N peticiones por clave en X segundos."""

    def __init__(self):
        self._registros = defaultdict(deque)
        self._lock = Lock()

    def permitir(self, clave, maximo, ventana):
        ahora = time.monotonic()
        with self._lock:
            cola = self._registros[clave]
            while cola and cola[0] <= ahora - ventana:
                cola.popleft()
            if len(cola) >= maximo:
                return False, int(ventana - (ahora - cola[0])) + 1
            cola.append(ahora)
            return True, 0

    def reiniciar(self):
        self._registros.clear()


limitador = LimitadorIntentos()


def limitar(maximo, ventana_seg):
    """Decorator: @limitar(5, 60) -> máximo 5 peticiones por minuto por IP en esa ruta."""
    def decorador(f):
        @wraps(f)
        def envoltura(*args, **kwargs):
            clave = f"{f.__name__}:{request.remote_addr}"
            ok, espera = limitador.permitir(clave, maximo, ventana_seg)
            if not ok:
                log.warning("Límite alcanzado en %s desde %s", f.__name__, request.remote_addr)
                r = jsonify({"error": f"Demasiados intentos. Espera {espera} segundos."})
                r.status_code = 429
                r.headers["Retry-After"] = str(espera)
                return r
            return f(*args, **kwargs)
        return envoltura
    return decorador


# ===================== Cabeceras de seguridad =====================
CSP = "; ".join([
    "default-src 'self'",
    "script-src 'self'",                     # solo scripts propios: bloquea scripts inyectados
    "style-src 'self' 'unsafe-inline'",     # inline solo para variables de color
    "font-src 'self'",
    "img-src 'self' data: blob: https://i.ytimg.com https://cdn.pixabay.com",
    "media-src 'self' blob: https://cdn.freesound.org https://freesound.org https://cdn.pixabay.com",
    "frame-src https://www.youtube-nocookie.com",
    "connect-src 'self'",
    "manifest-src 'self'",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
])


# La app del celular corre en un WebView con su propio origen; solo ella puede llamar a /api/sync
ORIGENES_APP = {"https://localhost", "http://localhost", "capacitor://localhost"}


def cors_sync(resp):
    origen = request.headers.get("Origin")
    if request.path.startswith("/api/sync") and origen in ORIGENES_APP:
        resp.headers["Access-Control-Allow-Origin"] = origen
        resp.headers["Access-Control-Allow-Headers"] = "Authorization, Content-Type"
        resp.headers["Access-Control-Allow-Methods"] = "POST, OPTIONS"
        resp.headers["Access-Control-Max-Age"] = "600"
        resp.headers["Vary"] = "Origin"
    return resp


def aplicar_cabeceras(resp):
    cors_sync(resp)
    resp.headers["Content-Security-Policy"] = CSP
    resp.headers["X-Content-Type-Options"] = "nosniff"
    resp.headers["X-Frame-Options"] = "DENY"
    resp.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    resp.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=(), payment=()"
    resp.headers["Cross-Origin-Opener-Policy"] = "same-origin"
    if request.is_secure:
        resp.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    # Las páginas y respuestas con datos personales no se guardan en caché
    if request.path.startswith("/api/") or request.path.startswith("/foto") or resp.mimetype == "text/html":
        resp.headers["Cache-Control"] = "no-store"
    return resp
