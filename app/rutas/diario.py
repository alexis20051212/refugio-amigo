"""API del diario: notas con etiquetas y buscador."""
import re

from flask import Blueprint, jsonify, request, session

from ..datos.emociones import EMOCIONES, ETIQUETAS
from ..repositorios import EntradaRepositorio
from ..seguridad import limitar, login_requerido
from ..servicios.auth_service import ErrorServicio
from ..servicios.emociones_service import fecha_sin_conexion

bp = Blueprint("diario", __name__, url_prefix="/api/entradas")
FECHA = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def _fila(f):
    d = dict(f)
    d["etiquetas"] = [e for e in (d.get("etiquetas") or "").split(",") if e]
    return d


@bp.get("")
@login_requerido
def listar():
    """Sin filtros devuelve las últimas notas. Con ?q=&etiqueta=&desde=&hasta= busca."""
    q = (request.args.get("q") or "").strip()[:100]
    etiqueta = request.args.get("etiqueta") or ""
    desde = request.args.get("desde") or ""
    hasta = request.args.get("hasta") or ""
    if etiqueta and etiqueta not in ETIQUETAS:
        raise ErrorServicio("Etiqueta no válida")
    if any(x and not FECHA.match(x) for x in (desde, hasta)):
        raise ErrorServicio("Fecha no válida")
    if q or etiqueta or desde or hasta:
        filas = EntradaRepositorio.buscar(session["uid"], q, etiqueta, desde, hasta)
    else:
        filas = EntradaRepositorio.recientes(session["uid"])
    return jsonify([_fila(f) for f in filas])


@bp.get("/etiquetas")
@login_requerido
def etiquetas():
    return jsonify(ETIQUETAS)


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
    etiquetas = ",".join(e for e in dict.fromkeys(d.get("etiquetas") or []) if e in ETIQUETAS)
    nota = EntradaRepositorio.crear(session["uid"], texto, emocion, fecha_sin_conexion(d.get("fecha")), etiquetas)
    return jsonify(_fila(nota)), 201


@bp.delete("/<int:entrada_id>")
@login_requerido
def borrar(entrada_id):
    if not EntradaRepositorio.borrar(session["uid"], entrada_id):
        raise ErrorServicio("No encontramos esa nota", 404)
    return jsonify({"ok": True})
