"""Retos de autocuidado: uno al día, se puede cambiar 2 veces y al cumplirlos se ganan medallas."""
import random
import re
from datetime import date

from ..datos.emociones import MEDALLAS_RETOS, RETOS
from ..repositorios import RetoRepositorio
from .auth_service import ErrorServicio

RETOS_POR_ID = {r["id"]: r for r in RETOS}
MAX_CAMBIOS = 2
DIA = re.compile(r"^\d{4}-\d{2}-\d{2}$")


def fnv(texto):
    """Hash FNV-1a de 32 bits. La app usa el mismo, así la web y el celular proponen el mismo reto ese día."""
    h = 0x811C9DC5
    for b in texto.encode():
        h ^= b
        h = (h * 0x01000193) & 0xFFFFFFFF
    return h


def reto_propuesto(dia):
    return RETOS[fnv(dia) % len(RETOS)]["id"]


def _dia(valor):
    hoy = date.today()
    if valor and DIA.match(valor):
        d = date.fromisoformat(valor)
        if 0 <= (hoy - d).days <= 7:     # se puede marcar sin internet y mandarlo días después
            return valor
    return hoy.isoformat()


def _actual(uid, dia):
    fila = RetoRepositorio.del_dia(uid, dia)
    if fila and fila["reto"] in RETOS_POR_ID:
        return fila["reto"], bool(fila["cumplido"]), fila["cambios"]
    return reto_propuesto(dia), False, 0


def medallas(total):
    return {
        "medallas": [{**m, "ganada": total >= m["retos"]} for m in MEDALLAS_RETOS],
        "siguiente": next((m for m in MEDALLAS_RETOS if total < m["retos"]), None),
    }


def estado(uid, dia=None):
    dia = dia or date.today().isoformat()
    reto, cumplido, cambios = _actual(uid, dia)
    total = RetoRepositorio.total_cumplidos(uid)
    return {"dia": dia, "reto": RETOS_POR_ID[reto], "cumplido": cumplido,
            "cambios_restantes": MAX_CAMBIOS - cambios, "total": total, **medallas(total)}


def marcar(uid, cumplido=True, dia=None):
    dia = _dia(dia)
    reto, antes, cambios = _actual(uid, dia)
    total_antes = RetoRepositorio.total_cumplidos(uid)
    RetoRepositorio.guardar(uid, dia, reto, bool(cumplido), cambios)
    datos = estado(uid, dia)
    if cumplido and not antes:
        datos["medalla_nueva"] = next((m for m in MEDALLAS_RETOS if total_antes < m["retos"] <= datos["total"]), None)
    return datos


def cambiar(uid):
    dia = date.today().isoformat()
    reto, cumplido, cambios = _actual(uid, dia)
    if cumplido:
        raise ErrorServicio("Ya cumpliste el reto de hoy. ¡Bien hecho!")
    if cambios >= MAX_CAMBIOS:
        raise ErrorServicio("Ya cambiaste el reto 2 veces hoy. Inténtalo con este.")
    nuevo = random.choice([r["id"] for r in RETOS if r["id"] != reto])
    RetoRepositorio.guardar(uid, dia, nuevo, False, cambios + 1)
    return estado(uid, dia)
