"""API de emociones e historial."""
from datetime import date

from flask import Blueprint, jsonify, request, session

from ..datos.emociones import EMOCIONES
from ..seguridad import limitar, login_requerido
from ..servicios import emociones_service as servicio

bp = Blueprint("emociones", __name__, url_prefix="/api")


@bp.get("/emociones/catalogo")
@login_requerido
def catalogo():
    return jsonify(EMOCIONES)


@bp.post("/emociones")
@login_requerido
@limitar(60, 60)
def registrar():
    d = request.get_json(silent=True) or {}
    consejo = servicio.registrar(session["uid"], d.get("emocion"), d.get("intensidad", 5), d.get("nota"))
    return jsonify({"ok": True, "consejo": consejo}), 201


@bp.get("/emociones/hoy")
@login_requerido
def hoy():
    return jsonify({"registrado": servicio.registrado_hoy(session["uid"])})


@bp.get("/emociones/resumen")
@login_requerido
def resumen():
    return jsonify(servicio.resumen_semana(session["uid"]))


@bp.get("/emociones/tendencia")
@login_requerido
def tendencia():
    return jsonify(servicio.tendencia(session["uid"], request.args.get("dias", 30)))


@bp.get("/historial")
@login_requerido
def historial():
    mes = request.args.get("mes") or date.today().strftime("%Y-%m")
    return jsonify(servicio.historial_mes(session["uid"], mes))
