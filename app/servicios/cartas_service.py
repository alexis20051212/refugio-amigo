"""Cartas a tu yo del futuro: el texto queda guardado y no se puede leer hasta el día elegido."""
import calendar
from datetime import date

from ..repositorios import CartaRepositorio
from .auth_service import ErrorServicio

MESES_VALIDOS = (1, 3, 6)


def sumar_meses(d, meses):
    a, m = divmod(d.month - 1 + meses, 12)
    anio, mes = d.year + a, m + 1
    return date(anio, mes, min(d.day, calendar.monthrange(anio, mes)[1]))


def crear(uid, texto, meses):
    texto = (texto or "").strip()
    if not texto:
        raise ErrorServicio("Escribe tu carta antes de guardarla")
    if len(texto) > 5000:
        raise ErrorServicio("Máximo 5000 caracteres")
    try:
        meses = int(meses)
    except (TypeError, ValueError):
        meses = 0
    if meses not in MESES_VALIDOS:
        raise ErrorServicio("Elige si se abre en 1, 3 o 6 meses")
    hoy = date.today()
    if CartaRepositorio.contar_pendientes(uid, hoy.isoformat()) >= CartaRepositorio.MAX_PENDIENTES:
        raise ErrorServicio("Ya tienes muchas cartas esperando. Espera a que se abra alguna.")
    abrir = sumar_meses(hoy, meses).isoformat()
    CartaRepositorio.crear(uid, texto, abrir)
    return abrir


def lista(uid):
    """Las cartas que todavía no llegan se devuelven sin el texto."""
    hoy = date.today()
    listas, pendientes = [], []
    for c in CartaRepositorio.lista(uid):
        abrir = date.fromisoformat(c["abrir"])
        if abrir <= hoy:
            listas.append({"id": c["id"], "texto": c["texto"], "creada": c["creada"], "abrir": c["abrir"], "leida": bool(c["leida"])})
        else:
            pendientes.append({"id": c["id"], "creada": c["creada"], "abrir": c["abrir"], "faltan": (abrir - hoy).days})
    listas.reverse()   # la más reciente primero
    return {"listas": listas, "pendientes": pendientes, "nuevas": sum(not c["leida"] for c in listas)}
