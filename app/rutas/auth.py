"""API de cuentas: registro, inicio de sesión, recuperación y cambio de contraseña."""
from flask import Blueprint, jsonify, request, session

from ..seguridad import iniciar_sesion, limitar, login_requerido, sesion_requerida, token_csrf, usuario_actual
from ..servicios import auth_service
from ..servicios.politica_password import validar_password

bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def _json():
    return request.get_json(silent=True) or {}


@bp.post("/registro")
@limitar(5, 3600)                     # 5 cuentas por hora por IP
def registro():
    d = _json()
    u = auth_service.registrar(d.get("nombre"), d.get("correo"), d.get("password"), d.get("acepta"))
    iniciar_sesion(u)
    return jsonify({"ok": True}), 201


@bp.post("/login")
@limitar(10, 300)                     # 10 intentos cada 5 min por IP (además del bloqueo por cuenta)
def login():
    d = _json()
    u = auth_service.autenticar(d.get("correo"), d.get("password"))
    iniciar_sesion(u, d.get("recordar", True))
    return jsonify({"ok": True})


@bp.post("/validar-password")
@limitar(60, 60)
def validar():
    """El medidor del navegador consulta aquí las mismas reglas que usa el servidor."""
    d = _json()
    return jsonify({"errores": validar_password(d.get("password"), d.get("nombre"), d.get("correo"))})


@bp.post("/recuperar")
@limitar(3, 900)                      # 3 solicitudes cada 15 min por IP
def recuperar():
    auth_service.solicitar_recuperacion(_json().get("correo"))
    # Mismo mensaje exista o no la cuenta
    return jsonify({"ok": True, "mensaje": "Si ese correo tiene cuenta, te enviamos un enlace para crear una nueva contraseña."})


@bp.post("/restablecer")
@limitar(10, 900)
def restablecer():
    d = _json()
    u = auth_service.restablecer(d.get("token"), d.get("password"))
    iniciar_sesion(u)
    return jsonify({"ok": True})


@bp.post("/cambiar-password")
@login_requerido
@limitar(5, 900)
def cambiar_password():
    d = _json()
    u = auth_service.cambiar_password(session["uid"], d.get("actual"), d.get("nueva"))
    iniciar_sesion(u)                 # renueva esta sesión; las demás quedan cerradas
    return jsonify({"ok": True})


@bp.post("/reenviar-verificacion")
@sesion_requerida
@limitar(3, 900)
def reenviar_verificacion():
    u = usuario_actual()
    if not u["verificado"]:
        auth_service.enviar_verificacion(u)
    return jsonify({"ok": True, "mensaje": "Te enviamos un nuevo enlace. Revisa tu correo (y la carpeta de spam)."})


@bp.get("/csrf")
def csrf():
    """Token CSRF fresco para enviar lo que se guardó sin conexión.
    Otros sitios no pueden leer esta respuesta (el navegador bloquea lecturas entre sitios)."""
    return jsonify({"csrf": token_csrf()})
