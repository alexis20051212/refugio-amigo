"""API de "3 cosas buenas de hoy"."""
import random
import re
from datetime import date

from flask import Blueprint, jsonify, request, session

from ..repositorios import GratitudRepositorio
from ..seguridad import limitar, login_requerido
from ..servicios.auth_service import ErrorServicio
from ..servicios.emociones_service import fecha_sin_conexion

bp = Blueprint("gratitud", __name__, url_prefix="/api/gratitud")


def _dict(f):
    return {"dia": f["dia"], "cosas": [c for c in (f["cosa1"], f["cosa2"], f["cosa3"]) if c]}


@bp.get("")
@login_requerido
def lista():
    return jsonify([_dict(f) for f in GratitudRepositorio.lista(session["uid"])])


@bp.get("/hoy")
@login_requerido
def hoy():
    f = GratitudRepositorio.del_dia(session["uid"], date.today().isoformat())
    return jsonify(_dict(f) if f else {"dia": date.today().isoformat(), "cosas": []})


@bp.get("/recuerdo")
@login_requerido
def recuerdo():
    """Una cosa buena al azar de días anteriores, para leer en un día difícil."""
    filas = [f for f in GratitudRepositorio.lista(session["uid"], 365) if f["dia"] != date.today().isoformat()]
    if not filas:
        return jsonify(None)
    f = random.choice(filas)
    return jsonify({"dia": f["dia"], "cosa": random.choice(_dict(f)["cosas"])})


@bp.post("")
@login_requerido
@limitar(30, 60)
def guardar():
    d = request.get_json(silent=True) or {}
    cosas = [(c or "").strip()[:200] for c in (d.get("cosas") or [])][:3]
    if not any(cosas):
        raise ErrorServicio("Escribe al menos una cosa buena")
    fecha = fecha_sin_conexion(d.get("fecha"))
    GratitudRepositorio.guardar(session["uid"], fecha[:10] if fecha else date.today().isoformat(), cosas)
    return jsonify({"ok": True}), 201


@bp.delete("/<dia>")
@login_requerido
def borrar(dia):
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", dia):
        raise ErrorServicio("Fecha no válida")
    GratitudRepositorio.borrar(session["uid"], dia)
    return jsonify({"ok": True})
