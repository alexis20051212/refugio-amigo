"""
Recordatorio diario: "¿Cómo te sientes hoy?".
Un hilo en segundo plano revisa cada minuto qué usuarios tienen el recordatorio
activo, ya pasó su hora, hoy no han registrado su emoción y hoy no se les ha avisado.
"""
import logging
import os
import threading
import time
from datetime import datetime

from ..db import conexion_directa
from .auth_service import plantilla_correo
from .correo import crear_enviador

log = logging.getLogger("recordatorios")
_iniciado = False


def pendientes(conn, ahora=None):
    ahora = ahora or datetime.now()
    hoy = ahora.date().isoformat()
    return conn.execute(
        """SELECT u.id, u.nombre, u.correo FROM usuarios u
           WHERE u.recordatorio_activo = 1 AND u.verificado = 1
             AND u.recordatorio_hora <= ?
             AND (u.ultimo_recordatorio IS NULL OR u.ultimo_recordatorio < ?)
             AND NOT EXISTS (SELECT 1 FROM registros r
                             WHERE r.usuario_id = u.id AND substr(r.fecha, 1, 10) = ?)""",
        (ahora.strftime("%H:%M"), hoy, hoy),
    ).fetchall()


def enviar_pendientes(app, ahora=None):
    conn = conexion_directa(app)
    enviados = 0
    try:
        hoy = (ahora or datetime.now()).date().isoformat()
        enviador = crear_enviador(app.config)
        for u in pendientes(conn, ahora):
            texto = (f"Hola {u['nombre']}:\n\n¿Cómo te sientes hoy? Tómate un minuto para registrarlo.\n\n"
                     f"{app.config['URL_BASE']}\n\nPuedes desactivar este recordatorio en tu perfil.")
            html = plantilla_correo(u["nombre"], ["¿Cómo te sientes hoy? Tómate un minuto para registrarlo."],
                                    "Registrar cómo me siento", app.config["URL_BASE"],
                                    "Puedes desactivar este recordatorio en tu perfil.")
            try:
                enviador.enviar(u["correo"], "¿Cómo te sientes hoy?", texto, html)
                enviados += 1
            except Exception:  # noqa: BLE001
                log.exception("No se pudo enviar el recordatorio id=%s", u["id"])
                continue
            # Se marca aunque falle el siguiente, para no mandar dos veces el mismo día
            conn.execute("UPDATE usuarios SET ultimo_recordatorio = ? WHERE id = ?", (hoy, u["id"]))
            conn.commit()
    finally:
        conn.close()
    if enviados:
        log.info("Recordatorios enviados: %s", enviados)
    return enviados


def cartas_por_avisar(conn, hoy):
    return conn.execute(
        """SELECT c.id, u.nombre, u.correo FROM cartas c JOIN usuarios u ON u.id = c.usuario_id
           WHERE c.abrir <= ? AND c.avisada = 0 AND c.leida = 0 AND u.verificado = 1""",
        (hoy,),
    ).fetchall()


def avisar_cartas(app, ahora=None):
    """Manda un correo cuando una carta al futuro ya se puede abrir (sin incluir el texto)."""
    conn = conexion_directa(app)
    enviados = 0
    try:
        hoy = (ahora or datetime.now()).date().isoformat()
        enviador = crear_enviador(app.config)
        for c in cartas_por_avisar(conn, hoy):
            parrafo = "Hace un tiempo te escribiste una carta y hoy ya la puedes abrir. Te está esperando en Refugio Amigo."
            texto = f"Hola {c['nombre']}:\n\n{parrafo}\n\n{app.config['URL_BASE']}"
            html = plantilla_correo(c["nombre"], [parrafo], "Abrir mi carta", app.config["URL_BASE"] + "/#cuidarte")
            try:
                enviador.enviar(c["correo"], "Tienes una carta de tu yo del pasado", texto, html)
                enviados += 1
            except Exception:  # noqa: BLE001
                log.exception("No se pudo avisar de la carta id=%s", c["id"])
                continue
            conn.execute("UPDATE cartas SET avisada = 1 WHERE id = ?", (c["id"],))
            conn.commit()
    finally:
        conn.close()
    return enviados


def iniciar(app):
    """Arranca el hilo una sola vez (con el recargador de Flask solo en el proceso que atiende)."""
    global _iniciado
    if _iniciado or not app.config.get("RECORDATORIOS_ACTIVOS") or app.config.get("TESTING"):
        return
    if app.config.get("MODO_TAREAS") == "externo":
        log.info("Recordatorios en modo externo: los dispara /tareas/ejecutar (GitHub Actions)")
        return
    if app.debug and os.environ.get("WERKZEUG_RUN_MAIN") != "true":
        return
    _iniciado = True

    def ciclo():
        while True:
            try:
                enviar_pendientes(app)
                avisar_cartas(app)
            except Exception:  # noqa: BLE001
                log.exception("Error al revisar recordatorios")
            time.sleep(60)

    threading.Thread(target=ciclo, name="recordatorios", daemon=True).start()
    log.info("Recordatorio diario activado (revisa cada minuto)")
