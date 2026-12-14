"""
Sincronización opcional entre la app del celular y la cuenta web.

- La app se conecta una vez con correo y contraseña y recibe un token (solo guardamos su hash).
- Cada sincronización manda lo que cambió en el celular y recibe lo que cambió en el servidor
  desde la última vez ("cursor", con la hora del servidor para no depender del reloj del celular).
- Si algo se cambió en los dos lados, gana el cambio más reciente ("actualizado").
- Lo que se borra deja una "lápida" para que el otro lado también lo borre.
"""
import hashlib
import logging
import re
import secrets
from datetime import datetime, timedelta

from ..datos.emociones import EMOCIONES, ETIQUETAS
from ..repositorios import SyncRepositorio, TokenApiRepositorio, UsuarioRepositorio, marca_servidor
from . import auth_service
from .auth_service import ErrorServicio
from .retos_service import MAX_CAMBIOS, RETOS_POR_ID

log = logging.getLogger("seguridad")
UUID = re.compile(r"^[0-9a-f]{8}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{4}-?[0-9a-f]{12}$")
DIA = re.compile(r"^\d{4}-\d{2}-\d{2}$")
FECHA = re.compile(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$")
MOMENTO = re.compile(r"^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$")
CURSOR = re.compile(r"^(\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}\.\d{6})?$")
MAX_POR_TIPO = 3000


def _hash(token):
    return hashlib.sha256(token.encode()).hexdigest()


# ---------- Conexión de la app ----------
def conectar(correo, password, dispositivo):
    u = auth_service.autenticar(correo, password)
    if not u["verificado"]:
        raise ErrorServicio("Primero confirma tu correo desde la página web", 403)
    token = secrets.token_urlsafe(32)
    TokenApiRepositorio.crear(u["id"], _hash(token), (dispositivo or "Celular").strip()[:60])
    log.info("App conectada para sincronizar id=%s", u["id"])
    return {"token": token, "nombre": u["nombre"]}


def usuario_del_token(cabecera):
    """Lee "Authorization: Bearer <token>" y devuelve (usuario, fila del token) o lanza 401."""
    if not cabecera or not cabecera.startswith("Bearer "):
        raise ErrorServicio("Falta conectar la app con tu cuenta", 401)
    fila = TokenApiRepositorio.por_hash(_hash(cabecera[7:].strip()))
    u = UsuarioRepositorio.por_id(fila["usuario_id"]) if fila else None
    if not u or not u["verificado"]:
        raise ErrorServicio("La conexión con tu cuenta caducó. Vuelve a conectar la app.", 401)
    TokenApiRepositorio.usar(fila["id"])
    return u, fila


# ---------- Validación de lo que manda la app ----------
def _texto(v, maximo, obligatorio=True):
    if not isinstance(v, str):
        return None
    v = v.strip()
    if (obligatorio and not v) or len(v) > maximo:
        return None
    return v


def _validar(tipo, x):
    """Devuelve (clave, valores, actualizado) o None si el objeto no es válido."""
    if not isinstance(x, dict) or not isinstance(x.get("actualizado"), str) or not MOMENTO.match(x["actualizado"]):
        return None
    # Un reloj adelantado no debe ganar siempre: el futuro se recorta a "ahora"
    limite = (datetime.now() + timedelta(minutes=5)).strftime("%Y-%m-%d %H:%M:%S")
    actualizado = min(x["actualizado"], limite)
    if tipo in ("registros", "entradas", "cartas"):
        clave = x.get("uuid")
        if not isinstance(clave, str) or not UUID.match(clave):
            return None
    else:
        clave = x.get("dia")
        if not isinstance(clave, str) or not DIA.match(clave):
            return None

    if tipo == "registros":
        try:
            intensidad = max(1, min(10, int(x.get("intensidad", 5))))
        except (TypeError, ValueError):
            return None
        if x.get("emocion") not in EMOCIONES or not FECHA.match(str(x.get("fecha", ""))):
            return None
        return clave, {"emocion": x["emocion"], "intensidad": intensidad, "fecha": x["fecha"]}, actualizado
    if tipo == "entradas":
        texto = _texto(x.get("texto"), 5000)
        etiquetas = x.get("etiquetas") or []
        if texto is None or not FECHA.match(str(x.get("fecha", ""))) or not isinstance(etiquetas, list):
            return None
        emocion = x.get("emocion") if x.get("emocion") in EMOCIONES else None
        etiquetas = ",".join(e for e in dict.fromkeys(etiquetas) if e in ETIQUETAS)
        return clave, {"texto": texto, "emocion": emocion, "etiquetas": etiquetas, "fecha": x["fecha"]}, actualizado
    if tipo == "gratitud":
        cosas = x.get("cosas")
        if not isinstance(cosas, list):
            return None
        cosas = [(_texto(c, 200, False) or "") for c in cosas[:3]] + ["", "", ""]
        if not any(cosas):
            return None
        return clave, {"cosa1": cosas[0], "cosa2": cosas[1], "cosa3": cosas[2]}, actualizado
    if tipo == "retos":
        try:
            cambios = max(0, min(MAX_CAMBIOS, int(x.get("cambios", 0))))
        except (TypeError, ValueError):
            return None
        if x.get("reto") not in RETOS_POR_ID:
            return None
        return clave, {"reto": x["reto"], "cumplido": int(bool(x.get("cumplido"))), "cambios": cambios}, actualizado
    if tipo == "cartas":
        texto = _texto(x.get("texto"), 5000)
        if texto is None or not FECHA.match(str(x.get("creada", ""))) or not DIA.match(str(x.get("abrir", ""))):
            return None
        return clave, {"texto": texto, "creada": x["creada"], "abrir": x["abrir"], "leida": int(bool(x.get("leida")))}, actualizado
    return None


def _aplicar(uid, cambios, borrados):
    aplicados = rechazados = 0
    for tipo in SyncRepositorio.TIPOS:
        lista = cambios.get(tipo) or []
        if not isinstance(lista, list):
            continue
        for x in lista[:MAX_POR_TIPO]:
            v = _validar(tipo, x)
            if not v:
                rechazados += 1
                continue
            clave, valores, actualizado = v
            lapida = SyncRepositorio.lapida(uid, tipo, clave)
            if lapida and lapida["fecha"] >= actualizado:
                continue                              # se borró después de este cambio
            actual = SyncRepositorio.actual(tipo, uid, clave)
            if actual and actual["actualizado"] >= actualizado:
                continue                              # lo del servidor es igual o más nuevo
            SyncRepositorio.escribir(tipo, uid, clave, valores, actualizado)
            aplicados += 1
    for b in (borrados or [])[:MAX_POR_TIPO]:
        if not isinstance(b, dict) or b.get("tipo") not in SyncRepositorio.TIPOS:
            continue
        clave, fecha = str(b.get("clave", "")), str(b.get("fecha", ""))
        valida = DIA.match(clave) if b["tipo"] in ("gratitud", "retos") else UUID.match(clave)
        if not valida or not MOMENTO.match(fecha):
            continue
        actual = SyncRepositorio.actual(b["tipo"], uid, clave)
        if actual and actual["actualizado"] > fecha:
            continue                                  # se editó después de borrarlo en el celular
        SyncRepositorio.borrar(b["tipo"], uid, clave, fecha)
    SyncRepositorio.confirmar()
    return aplicados, rechazados


def _salida(tipo, f):
    d = dict(f)
    if tipo in ("registros", "entradas", "cartas"):
        d["uuid"] = d.pop("clave")
    else:
        d["dia"] = d.pop("clave")
    if tipo == "entradas":
        d["etiquetas"] = [e for e in (d["etiquetas"] or "").split(",") if e]
    elif tipo == "gratitud":
        d["cosas"] = [d.pop("cosa1"), d.pop("cosa2"), d.pop("cosa3")]
    elif tipo == "retos":
        d["cumplido"] = bool(d["cumplido"])
    elif tipo == "cartas":
        d["leida"] = bool(d["leida"])
    return d


def sincronizar(uid, datos):
    desde = datos.get("desde") or ""
    if not isinstance(desde, str) or not CURSOR.match(desde):
        raise ErrorServicio("Cursor de sincronización no válido")
    cambios = datos.get("cambios") if isinstance(datos.get("cambios"), dict) else {}
    borrados = datos.get("borrados") if isinstance(datos.get("borrados"), list) else []
    aplicados, rechazados = _aplicar(uid, cambios, borrados)
    cursor = marca_servidor()          # se toma antes de leer, así nada queda entre dos sincronizaciones
    respuesta = {tipo: [_salida(tipo, f) for f in SyncRepositorio.cambios_desde(tipo, uid, desde)]
                 for tipo in SyncRepositorio.TIPOS}
    respuesta["borrados"] = [dict(b) for b in SyncRepositorio.borrados_desde(uid, desde)]
    return {"cursor": cursor, "cambios": respuesta, "aplicados": aplicados, "rechazados": rechazados}
