"""Panel de administrador: SOLO estadísticas anónimas (conteos y promedios)."""
from datetime import date, timedelta

from flask import Blueprint, jsonify

from ..datos.emociones import EMOCIONES
from ..repositorios import AdminRepositorio
from ..seguridad import admin_requerido

bp = Blueprint("admin", __name__, url_prefix="/api/admin")


@bp.get("/estadisticas")
@admin_requerido
def estadisticas():
    hoy = date.today()
    desde_7 = (hoy - timedelta(days=6)).isoformat()
    desde_30 = (hoy - timedelta(days=29)).isoformat()

    por_dia = {}
    for f in AdminRepositorio.registros_por_dia(desde_30):
        if f["emocion"] in EMOCIONES:
            por_dia.setdefault(f["dia"], []).append(EMOCIONES[f["emocion"]]["valor"])
    serie = []
    for i in range(30):
        dia = (hoy - timedelta(days=29 - i)).isoformat()
        vals = por_dia.get(dia, [])
        serie.append({"dia": dia, "registros": len(vals),
                      "animo": round(sum(vals) / len(vals), 2) if vals else None})

    horas = {f["hora"]: f["n"] for f in AdminRepositorio.por_hora() if f["hora"] is not None}
    return jsonify({
        "totales": AdminRepositorio.totales(desde_7, desde_30),
        "emociones_30": {f["emocion"]: f["n"] for f in AdminRepositorio.emociones_desde(desde_30)},
        "por_dia": serie,
        "por_hora": [horas.get(h, 0) for h in range(24)],
    })
