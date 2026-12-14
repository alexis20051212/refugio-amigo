"""API de cartas a tu yo del futuro."""
from datetime import date

from flask import Blueprint, jsonify, request, session

from ..repositorios import CartaRepositorio
from ..seguridad import limitar, login_requerido
from ..servicios import cartas_service as servicio
from ..servicios.auth_service import ErrorServicio

bp = Blueprint("cartas", __name__, url_prefix="/api/cartas")


@bp.get("")
@login_requerido
def lista():
    return jsonify(servicio.lista(session["uid"]))


@bp.get("/nuevas")
@login_requerido
def nuevas():
    return jsonify({"nuevas": CartaRepositorio.contar_nuevas(session["uid"], date.today().isoformat())})


@bp.post("")
@login_requerido
@limitar(10, 60)
def crear():
    d = request.get_json(silent=True) or {}
    abrir = servicio.crear(session["uid"], d.get("texto"), d.get("meses"))
    return jsonify({"ok": True, "abrir": abrir}), 201


@bp.post("/<int:carta_id>/leida")
@login_requerido
def leida(carta_id):
    if not CartaRepositorio.marcar_leida(session["uid"], carta_id, date.today().isoformat()):
        raise ErrorServicio("No encontramos esa carta", 404)
    return jsonify({"ok": True})


@bp.delete("/<int:carta_id>")
@login_requerido
def borrar(carta_id):
    if not CartaRepositorio.borrar(session["uid"], carta_id):
        raise ErrorServicio("No encontramos esa carta", 404)
    return jsonify({"ok": True})
