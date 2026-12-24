"""Páginas HTML, verificación de correo y archivos de la app instalable (PWA)."""
import os

from flask import (Blueprint, abort, current_app, make_response, redirect,
                   render_template, send_from_directory, session, url_for)

from ..datos.emociones import EMOCIONES, ETIQUETAS
from ..seguridad import (admin_requerido, iniciar_sesion, login_requerido,
                         sesion_requerida, usuario_actual)
from ..servicios import auth_service
from ..servicios.auth_service import ErrorServicio

bp = Blueprint("paginas", __name__)


def _foto_url(u):
    return url_for("paginas.foto", nombre=u["foto"]) if u and u["foto"] else None


def _render(plantilla, **extra):
    u = usuario_actual()
    return render_template(plantilla, emociones=EMOCIONES, etiquetas=ETIQUETAS,
                           usuario=u, foto=_foto_url(u), **extra)


@bp.route("/")
@login_requerido
def inicio():
    return _render("index.html")


@bp.route("/perfil")
@login_requerido
def perfil():
    return _render("perfil.html")


@bp.route("/admin")
@admin_requerido
def admin():
    return _render("admin.html")


@bp.route("/login")
def login():
    if usuario_actual():
        return redirect(url_for("paginas.inicio"))
    return render_template("auth.html")


@bp.route("/restablecer/<token>")
def restablecer(token):
    return render_template("restablecer.html", token=token, valido=auth_service.token_valido(token))


# ---------------- Verificación de correo ----------------
@bp.route("/verificar-pendiente")
@sesion_requerida
def verificar_pendiente():
    u = usuario_actual()
    if u["verificado"]:
        return redirect(url_for("paginas.inicio"))
    return render_template("verificar.html", usuario=u, estado="pendiente")


@bp.route("/verificar/<token>")
def verificar(token):
    try:
        u = auth_service.verificar_correo(token)
    except ErrorServicio:
        return render_template("verificar.html", usuario=usuario_actual(), estado="invalido"), 400
    iniciar_sesion(u)
    return redirect(url_for("paginas.inicio", verificado=1))


@bp.post("/salir")
def salir():
    session.clear()
    return redirect(url_for("paginas.login"))


@bp.route("/foto/<nombre>")
@login_requerido
def foto(nombre):
    """Las fotos no son públicas: solo la dueña o el dueño puede verlas."""
    u = usuario_actual()
    if nombre != u["foto"]:
        abort(404)
    return send_from_directory(current_app.config["CARPETA_FOTOS"], os.path.basename(nombre))


# ---------------- App instalable (PWA) ----------------
@bp.route("/manifest.webmanifest")
def manifest():
    r = make_response(send_from_directory(current_app.static_folder, "manifest.webmanifest"))
    r.mimetype = "application/manifest+json"
    return r


@bp.route("/sw.js")
def service_worker():
    """El service worker se sirve desde la raíz para que controle toda la página."""
    r = make_response(send_from_directory(os.path.join(current_app.static_folder, "js"), "sw.js"))
    r.mimetype = "application/javascript"
    r.headers["Cache-Control"] = "no-cache"
    r.headers["Service-Worker-Allowed"] = "/"
    return r


ACTUALIZADO_LEGAL = "24 de diciembre de 2026"


@bp.route("/privacidad")
def privacidad():
    return render_template("privacidad.html", actualizado=ACTUALIZADO_LEGAL,
                           contacto=current_app.config.get("CORREO_CONTACTO"))


@bp.route("/terminos")
def terminos():
    return render_template("terminos.html", actualizado=ACTUALIZADO_LEGAL)


@bp.route("/offline")
def offline():
    return render_template("offline.html")
