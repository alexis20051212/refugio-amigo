"""API de emociones e historial."""
from datetime import date

from flask import Blueprint, jsonify, request, send_file, session

from ..datos.emociones import EMOCIONES
from ..seguridad import limitar, login_requerido, usuario_actual
from ..servicios import analisis_service, emociones_service as servicio
from ..servicios.pdf_service import generar_pdf_mes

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
    consejo = servicio.registrar(session["uid"], d.get("emocion"), d.get("intensidad", 5), d.get("nota"), d.get("fecha"))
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


@bp.get("/emociones/semana")
@login_requerido
def semana():
    return jsonify(analisis_service.resumen_usuario(session["uid"]))


@bp.get("/emociones/etiquetas")
@login_requerido
def etiquetas():
    return jsonify(analisis_service.etiquetas_usuario(session["uid"]))


@bp.get("/historial")
@login_requerido
def historial():
    mes = request.args.get("mes") or date.today().strftime("%Y-%m")
    return jsonify(servicio.historial_mes(session["uid"], mes))


@bp.get("/emociones/racha")
@login_requerido
def racha():
    return jsonify(servicio.racha(session["uid"]))


@bp.get("/emociones/exportar/pdf")
@login_requerido
@limitar(10, 60)
def exportar_pdf():
    mes = request.args.get("mes") or date.today().strftime("%Y-%m")
    pdf = generar_pdf_mes(usuario_actual(), mes)
    return send_file(pdf, mimetype="application/pdf", as_attachment=True,
                     download_name=f"refugio-amigo-{mes}.pdf")
