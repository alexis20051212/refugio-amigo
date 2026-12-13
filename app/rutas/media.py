"""API de videos y sonidos (YouTube, Freesound, Pixabay)."""
from flask import Blueprint, current_app, jsonify, request

from ..seguridad import limitar, login_requerido
from ..servicios.proveedores_media import crear_proveedores

bp = Blueprint("media", __name__, url_prefix="/api")


def _proveedores():
    if "proveedores" not in current_app.extensions:
        current_app.extensions["proveedores"] = crear_proveedores(current_app.config)
    return current_app.extensions["proveedores"]


@bp.get("/media/estado")
@login_requerido
def estado():
    return jsonify({
        "youtube": _proveedores()["videos"].configurado,
        "freesound": _proveedores()["sonidos"].configurado,
        "pixabay": _proveedores()["fondos"].configurado,
    })


@bp.get("/videos")
@login_requerido
@limitar(30, 60)
def videos():
    return jsonify(_proveedores()["videos"].buscar(request.args.get("tema", "guiada")))


@bp.get("/sonidos")
@login_requerido
@limitar(30, 60)
def sonidos():
    return jsonify(_proveedores()["sonidos"].buscar(request.args.get("tema", "lluvia")))


@bp.get("/fondos")
@login_requerido
@limitar(30, 60)
def fondos():
    return jsonify(_proveedores()["fondos"].buscar(request.args.get("q", "calm nature")))
