"""API de retos de autocuidado."""
from flask import Blueprint, jsonify, request, session

from ..seguridad import limitar, login_requerido
from ..servicios import retos_service as servicio

bp = Blueprint("retos", __name__, url_prefix="/api/retos")


@bp.get("/hoy")
@login_requerido
def hoy():
    return jsonify(servicio.estado(session["uid"]))


@bp.post("/hoy")
@login_requerido
@limitar(30, 60)
def marcar():
    d = request.get_json(silent=True) or {}
    fecha = d.get("fecha")
    return jsonify(servicio.marcar(session["uid"], d.get("cumplido", True), fecha[:10] if isinstance(fecha, str) else None))


@bp.post("/hoy/cambiar")
@login_requerido
@limitar(10, 60)
def cambiar():
    return jsonify(servicio.cambiar(session["uid"]))
