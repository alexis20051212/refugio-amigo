"""API del diario."""
from flask import Blueprint, jsonify, request, session

from ..datos.emociones import EMOCIONES
from ..repositorios import EntradaRepositorio
from ..seguridad import limitar, login_requerido
from ..servicios.auth_service import ErrorServicio

bp = Blueprint("diario", __name__, url_prefix="/api/entradas")


@bp.get("")
@login_requerido
def listar():
    return jsonify([dict(f) for f in EntradaRepositorio.recientes(session["uid"])])


@bp.post("")
@login_requerido
@limitar(60, 60)
def crear():
    d = request.get_json(silent=True) or {}
    texto = (d.get("texto") or "").strip()
    if not texto:
        raise ErrorServicio("Escribe algo antes de guardar")
    if len(texto) > 5000:
        raise ErrorServicio("Máximo 5000 caracteres")
    emocion = d.get("emocion") if d.get("emocion") in EMOCIONES else None
    return jsonify(EntradaRepositorio.crear(session["uid"], texto, emocion)), 201


@bp.delete("/<int:entrada_id>")
@login_requerido
def borrar(entrada_id):
    if not EntradaRepositorio.borrar(session["uid"], entrada_id):
        raise ErrorServicio("No encontramos esa nota", 404)
    return jsonify({"ok": True})
