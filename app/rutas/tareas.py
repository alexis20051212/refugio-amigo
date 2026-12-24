"""
Tareas periódicas para cuando el servidor no puede tener un hilo encendido (PythonAnywhere gratis).
GitHub Actions llama a POST /tareas/ejecutar cada 15 minutos con la cabecera X-Tarea-Token.
"""
import hmac
import logging

from flask import Blueprint, current_app, jsonify, request

from ..seguridad import limitar
from ..servicios.auth_service import ErrorServicio
from ..servicios.recordatorios import avisar_cartas, enviar_pendientes
from ..servicios.respaldos import respaldo_diario

bp = Blueprint("tareas", __name__, url_prefix="/tareas")
log = logging.getLogger("tareas")


@bp.post("/ejecutar")
@limitar(10, 60)
def ejecutar():
    esperado = current_app.config.get("TAREAS_TOKEN") or ""
    recibido = request.headers.get("X-Tarea-Token", "")
    # Sin token configurado la ruta queda apagada; la comparación es de tiempo constante
    if len(esperado) < 16 or not hmac.compare_digest(esperado, recibido):
        raise ErrorServicio("No autorizado", 401)
    resultado = {"recordatorios": 0, "cartas": 0, "respaldo": None}
    if current_app.config.get("RECORDATORIOS_ACTIVOS"):
        resultado["recordatorios"] = enviar_pendientes(current_app)
        resultado["cartas"] = avisar_cartas(current_app)
    respaldo = respaldo_diario(current_app)
    resultado["respaldo"] = bool(respaldo)
    log.info("Tareas ejecutadas: %s", resultado)
    return jsonify(resultado)
