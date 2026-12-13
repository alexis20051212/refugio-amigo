"""Servicio de emociones: registro, resumen semanal, historial por día y tendencia."""
from datetime import date, datetime, timedelta

from ..datos.emociones import EMOCIONES, MEDALLAS
from ..repositorios import EntradaRepositorio, GratitudRepositorio, RegistroRepositorio
from .auth_service import ErrorServicio


def fecha_sin_conexion(valor, dias_max=7):
    """
    Lo que se escribe sin internet llega después con la fecha en que se escribió.
    Solo se acepta si es de los últimos 7 días y no del futuro; si no, se usa la hora actual.
    """
    try:
        f = datetime.strptime((valor or "")[:16], "%Y-%m-%d %H:%M")
    except ValueError:
        return None
    ahora = datetime.now()
    if ahora - timedelta(days=dias_max) <= f <= ahora + timedelta(minutes=5):
        return f.strftime("%Y-%m-%d %H:%M")
    return None


def registrar(uid, emocion, intensidad, nota="", fecha=None):
    if emocion not in EMOCIONES:
        raise ErrorServicio("Elige una emoción")
    try:
        intensidad = max(1, min(10, int(intensidad)))
    except (TypeError, ValueError):
        intensidad = 5
    fecha = RegistroRepositorio.crear(uid, emocion, intensidad, fecha_sin_conexion(fecha))
    nota = (nota or "").strip()[:5000]
    if nota:  # si contó por qué se siente así, también va a su diario
        EntradaRepositorio.crear(uid, nota, emocion, fecha)
    return EMOCIONES[emocion]


def registrado_hoy(uid):
    return RegistroRepositorio.contar_del_dia(uid, date.today().isoformat()) > 0


def resumen_semana(uid):
    desde = (date.today() - timedelta(days=6)).isoformat()
    resumen = {k: 0 for k in EMOCIONES}
    for f in RegistroRepositorio.conteo_desde(uid, desde):
        resumen[f["emocion"]] = f["n"]
    return resumen


def historial_mes(uid, mes):
    try:
        datetime.strptime(mes, "%Y-%m")
    except (TypeError, ValueError):
        raise ErrorServicio("Mes no válido")
    dias = {}
    for r in RegistroRepositorio.del_mes(uid, mes):
        d = dias.setdefault(r["fecha"][:10], {"emociones": [], "notas": []})
        d["emociones"].append({"emocion": r["emocion"], "intensidad": r["intensidad"], "hora": r["fecha"][11:16]})
    for n in EntradaRepositorio.del_mes(uid, mes):
        d = dias.setdefault(n["fecha"][:10], {"emociones": [], "notas": []})
        d["notas"].append({"id": n["id"], "texto": n["texto"], "emocion": n["emocion"], "hora": n["fecha"][11:16],
                           "etiquetas": [e for e in (n["etiquetas"] or "").split(",") if e]})
    for g in GratitudRepositorio.del_mes(uid, mes):
        d = dias.setdefault(g["dia"], {"emociones": [], "notas": []})
        d["gratitud"] = [c for c in (g["cosa1"], g["cosa2"], g["cosa3"]) if c]
    for d in dias.values():
        valores = [EMOCIONES[e["emocion"]]["valor"] for e in d["emociones"] if e["emocion"] in EMOCIONES]
        d["promedio"] = round(sum(valores) / len(valores), 2) if valores else None
    return dias


def tendencia(uid, dias):
    try:
        dias = max(7, min(90, int(dias)))
    except (TypeError, ValueError):
        dias = 30
    desde = date.today() - timedelta(days=dias - 1)
    por_dia = {}
    for r in RegistroRepositorio.desde(uid, desde.isoformat()):
        if r["emocion"] in EMOCIONES:
            por_dia.setdefault(r["fecha"][:10], []).append(EMOCIONES[r["emocion"]]["valor"])
    serie = []
    for i in range(dias):
        dia = (desde + timedelta(days=i)).isoformat()
        vals = por_dia.get(dia)
        serie.append({"dia": dia, "valor": round(sum(vals) / len(vals), 2) if vals else None})
    return serie


def calcular_racha(dias_iso, hoy=None):
    """
    dias_iso: lista ordenada de días con registro ("AAAA-MM-DD").
    La racha actual cuenta desde hoy, o desde ayer si hoy todavía no registras (no se pierde a media mañana).
    """
    hoy = hoy or date.today()
    dias = {date.fromisoformat(d) for d in dias_iso}
    actual = 0
    cursor = hoy if hoy in dias else hoy - timedelta(days=1)
    while cursor in dias:
        actual += 1
        cursor -= timedelta(days=1)
    mejor, seguidos, anterior = 0, 0, None
    for d in sorted(dias):
        seguidos = seguidos + 1 if anterior and d - anterior == timedelta(days=1) else 1
        mejor = max(mejor, seguidos)
        anterior = d
    return actual, mejor


def racha(uid):
    dias = RegistroRepositorio.dias_registrados(uid)
    actual, mejor = calcular_racha(dias)
    return {
        "actual": actual,
        "mejor": mejor,
        "total_dias": len(dias),
        "hoy": date.today().isoformat() in dias,
        "medallas": [{**m, "ganada": mejor >= m["dias"]} for m in MEDALLAS],
        "siguiente": next((m for m in MEDALLAS if actual < m["dias"]), None),
        "recientes": RegistroRepositorio.recientes(uid, 12),
    }
