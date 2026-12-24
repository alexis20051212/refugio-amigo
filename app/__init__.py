"""
Patrón Application Factory: create_app() arma la aplicación según el entorno.
Así se puede crear una app para desarrollo, otra para producción y otra para pruebas.
"""
import logging
import os

from flask import Flask, jsonify

from config import CONFIGURACIONES

from . import seguridad
from .db import init_db
from .servicios.auth_service import ErrorServicio


def _zona_horaria(zona):
    """Hace que date.today() y datetime.now() usen la hora de México aunque el servidor esté en UTC."""
    import time
    if zona and hasattr(time, "tzset"):     # en Windows no existe; ahí ya se usa la hora de la computadora
        os.environ["TZ"] = zona
        time.tzset()


def _url_estatica(app):
    """url_for('static') con ?v=<huella>: cuando un archivo cambia, el navegador baja la versión nueva."""
    import hashlib
    from flask import url_for
    huellas = {}

    def estatico(nombre):
        ruta = os.path.join(app.static_folder, nombre)
        try:
            marca = os.path.getmtime(ruta)
        except OSError:
            return url_for("static", filename=nombre)
        if huellas.get(nombre, (None,))[0] != marca:
            with open(ruta, "rb") as f:
                huellas[nombre] = (marca, hashlib.sha256(f.read()).hexdigest()[:10])
        return url_for("static", filename=nombre, v=huellas[nombre][1])
    return estatico


def create_app(entorno=None, **extra):
    entorno = entorno or os.getenv("ENTORNO", "desarrollo")
    app = Flask(__name__)
    app.config.from_object(CONFIGURACIONES[entorno])
    app.config.update(extra)

    if not app.config.get("SECRET_KEY"):
        raise RuntimeError("Falta SECRET_KEY en .env (obligatoria en producción)")
    _zona_horaria(app.config.get("ZONA_HORARIA"))
    if app.config.get("DETRAS_DE_PROXY"):
        from werkzeug.middleware.proxy_fix import ProxyFix
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=1, x_proto=1, x_host=1)   # IP y https reales del visitante

    logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(name)s] %(message)s")
    init_db(app)

    log = logging.getLogger("inicio")
    if app.config.get("SMTP_HOST"):
        log.info("Correo: se enviarán correos reales con %s como %s", app.config["SMTP_HOST"], app.config["SMTP_USUARIO"])
    else:
        log.info("Correo: MODO PRUEBA. SMTP_HOST está vacío en .env; los enlaces de recuperación se mostrarán en esta terminal")

    # Seguridad global
    app.before_request(seguridad.verificar_csrf)
    app.after_request(seguridad.aplicar_cabeceras)
    app.jinja_env.globals["csrf_token"] = seguridad.token_csrf
    app.jinja_env.globals["es_admin"] = seguridad.es_admin
    app.jinja_env.globals["estatico"] = _url_estatica(app)

    # Blueprints: cada módulo maneja una parte de la app
    from .rutas import admin, auth, cartas, diario, emociones, gratitud, media, paginas, perfil, retos, sync, tareas
    for bp in (paginas.bp, auth.bp, diario.bp, emociones.bp, gratitud.bp, perfil.bp, media.bp, admin.bp,
               retos.bp, cartas.bp, sync.bp, tareas.bp):
        app.register_blueprint(bp)

    # Recordatorio diario por correo (hilo en segundo plano)
    from .servicios import recordatorios
    recordatorios.iniciar(app)

    # Errores en formato JSON para la API, sin mostrar detalles internos
    @app.errorhandler(ErrorServicio)
    def error_servicio(e):
        cuerpo = {"error": e.mensaje}
        if e.detalles:
            cuerpo["detalles"] = e.detalles
        return jsonify(cuerpo), e.codigo

    @app.errorhandler(413)
    def muy_grande(_):
        return jsonify({"error": "El archivo pesa más de 3 MB"}), 413

    @app.errorhandler(500)
    def error_interno(_):
        return jsonify({"error": "Algo salió mal. Intenta de nuevo."}), 500

    return app
