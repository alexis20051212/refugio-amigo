"""
API de sincronización para la app del celular.
No usa la cookie de sesión sino un token "Bearer", por eso no necesita CSRF
(un sitio ajeno no puede leer ni mandar ese token). Ver seguridad.cors_sync.
"""
from flask import Blueprint, jsonify, request

from ..repositorios import TokenApiRepositorio
from ..seguridad import limitar
from ..servicios import sync_service as servicio

bp = Blueprint("sync", __name__, url_prefix="/api/sync")


@bp.post("/conectar")
@limitar(5, 60)
def conectar():
    d = request.get_json(silent=True) or {}
    return jsonify(servicio.conectar(d.get("correo"), d.get("password"), d.get("dispositivo"))), 201


@bp.post("")
@limitar(30, 60)
def sincronizar():
    u, _ = servicio.usuario_del_token(request.headers.get("Authorization"))
    return jsonify(servicio.sincronizar(u["id"], request.get_json(silent=True) or {}))


@bp.post("/desconectar")
@limitar(10, 60)
def desconectar():
    u, fila = servicio.usuario_del_token(request.headers.get("Authorization"))
    TokenApiRepositorio.borrar(u["id"], token_id=fila["id"])
    return jsonify({"ok": True})
