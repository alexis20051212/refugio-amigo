"""
Proveedores de video y audio con los patrones Adapter + Strategy.
Cada API (YouTube, Freesound, Pixabay) responde con un formato distinto.
Cada proveedor "adapta" esa respuesta a un formato propio y simple,
así el frontend no depende de cómo responde cada API.
Todas las respuestas pasan por una caché de 24 h (Pixabay lo pide y ahorra cuota).
"""
import time

import requests

from .auth_service import ErrorServicio


class Cache:
    """Caché sencilla en memoria con tiempo de vida."""
    def __init__(self, segundos=24 * 3600, maximo=200):
        self.segundos, self.maximo, self._datos = segundos, maximo, {}

    def obtener(self, clave):
        item = self._datos.get(clave)
        return item[1] if item and item[0] > time.time() else None

    def guardar(self, clave, valor):
        if len(self._datos) >= self.maximo:
            self._datos.pop(next(iter(self._datos)))
        self._datos[clave] = (time.time() + self.segundos, valor)


_cache = Cache()


class ProveedorMedia:
    nombre = ""
    variable_env = ""

    def __init__(self, clave):
        self.clave = clave

    @property
    def configurado(self):
        return bool(self.clave)

    def _pedir(self, url, params, headers=None):
        llave = url + str(sorted(params.items()))
        if (en_cache := _cache.obtener(llave)) is not None:
            return en_cache
        try:
            r = requests.get(url, params=params, headers=headers or {}, timeout=10)
            r.raise_for_status()
        except requests.RequestException:
            raise ErrorServicio(f"No se pudo conectar con {self.nombre}. Intenta más tarde.", 502)
        datos = r.json()
        _cache.guardar(llave, datos)
        return datos

    def buscar(self, tema):
        if not self.configurado:
            raise ErrorServicio(f"Falta {self.variable_env} en .env", 503)
        return self._adaptar(self._consultar(tema))

    def _consultar(self, tema):
        raise NotImplementedError

    def _adaptar(self, datos):
        raise NotImplementedError


class YouTubeProveedor(ProveedorMedia):
    nombre, variable_env = "YouTube", "YOUTUBE_API_KEY"
    TEMAS = {
        "guiada": "meditación guiada en español",
        "respiracion": "ejercicio de respiración para calmar la ansiedad",
        "dormir": "meditación para dormir profundamente",
        "ansiedad": "meditación para la ansiedad en español",
        "musica": "música relajante para meditar",
        "naturaleza": "sonidos de la naturaleza relajantes",
    }

    def _consultar(self, tema):
        return self._pedir("https://www.googleapis.com/youtube/v3/search", {
            "part": "snippet", "q": self.TEMAS.get(tema, self.TEMAS["guiada"]), "type": "video",
            "videoEmbeddable": "true", "safeSearch": "strict", "relevanceLanguage": "es",
            "maxResults": 9, "key": self.clave,
        })

    def _adaptar(self, datos):
        return [{
            "id": it["id"]["videoId"],
            "titulo": it["snippet"]["title"],
            "canal": it["snippet"]["channelTitle"],
            "miniatura": it["snippet"]["thumbnails"].get("high", it["snippet"]["thumbnails"]["default"])["url"],
        } for it in datos.get("items", []) if it.get("id", {}).get("videoId")]


class FreesoundProveedor(ProveedorMedia):
    nombre, variable_env = "Freesound", "FREESOUND_API_KEY"
    TEMAS = {"lluvia": "rain", "olas": "ocean waves", "bosque": "forest birds",
             "fuego": "fireplace crackling", "rio": "river stream", "cuencos": "singing bowl"}

    def _consultar(self, tema):
        return self._pedir("https://freesound.org/apiv2/search/", {
            "query": self.TEMAS.get(tema, "rain"), "filter": "duration:[30 TO 600]", "sort": "rating_desc",
            "fields": "id,name,username,duration,license,previews", "page_size": 8,
        }, headers={"Authorization": f"Token {self.clave}"})

    def _adaptar(self, datos):
        return [{
            "id": s["id"], "nombre": s["name"], "autor": s["username"],
            "duracion": round(s.get("duration", 0)), "licencia": s.get("license", ""),
            "audio": s["previews"]["preview-hq-mp3"],
        } for s in datos.get("results", [])]


class PixabayProveedor(ProveedorMedia):
    nombre, variable_env = "Pixabay", "PIXABAY_API_KEY"

    def _consultar(self, tema):
        return self._pedir("https://pixabay.com/api/videos/", {
            "key": self.clave, "q": (tema or "calm nature")[:100], "category": "nature",
            "safesearch": "true", "per_page": 9,
        })

    def _adaptar(self, datos):
        salida = []
        for h in datos.get("hits", []):
            v = h["videos"].get("small") or h["videos"]["tiny"]
            salida.append({"id": h["id"], "autor": h["user"], "pagina": h["pageURL"],
                           "video": v["url"], "miniatura": v.get("thumbnail", "")})
        return salida


def crear_proveedores(config):
    """Fábrica: un proveedor por tipo de contenido."""
    return {
        "videos": YouTubeProveedor(config.get("YOUTUBE_API_KEY")),
        "sonidos": FreesoundProveedor(config.get("FREESOUND_API_KEY")),
        "fondos": PixabayProveedor(config.get("PIXABAY_API_KEY")),
    }
