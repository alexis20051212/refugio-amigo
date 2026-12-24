"""Respaldo diario de la base de datos (copia consistente con la API de respaldo de SQLite)."""
import logging
import os
import sqlite3
from datetime import date

log = logging.getLogger("respaldos")


def carpeta(app):
    return os.path.join(os.path.dirname(app.config["DB_PATH"]), "respaldos")


def respaldo_diario(app, hoy=None):
    """Hace una copia por día (solo la primera vez que se llama ese día) y borra las más viejas."""
    hoy = (hoy or date.today()).isoformat()
    destino_dir = carpeta(app)
    os.makedirs(destino_dir, exist_ok=True)
    destino = os.path.join(destino_dir, f"refugio-{hoy}.db")
    if os.path.exists(destino):
        return None
    origen = sqlite3.connect(app.config["DB_PATH"], timeout=10)
    copia = sqlite3.connect(destino)
    try:
        origen.backup(copia)          # copia segura aunque alguien esté escribiendo
    finally:
        copia.close()
        origen.close()
    archivos = sorted(f for f in os.listdir(destino_dir) if f.startswith("refugio-") and f.endswith(".db"))
    for viejo in archivos[: max(0, len(archivos) - app.config.get("RESPALDOS_A_GUARDAR", 7))]:
        os.remove(os.path.join(destino_dir, viejo))
    log.info("Respaldo creado: %s", destino)
    return destino
