"""Páginas HTML."""
import os

from flask import (Blueprint, abort, current_app, redirect, render_template,
                   send_from_directory, session, url_for)

from ..datos.emociones import EMOCIONES
from ..seguridad import login_requerido, usuario_actual
from ..servicios import auth_service

bp = Blueprint("paginas", __name__)


def _foto_url(u):
    return url_for("paginas.foto", nombre=u["foto"]) if u and u["foto"] else None


@bp.route("/")
@login_requerido
def inicio():
    u = usuario_actual()
    return render_template("index.html", emociones=EMOCIONES, usuario=u, foto=_foto_url(u))


@bp.route("/perfil")
@login_requerido
def perfil():
    u = usuario_actual()
    return render_template("perfil.html", emociones=EMOCIONES, usuario=u, foto=_foto_url(u))


@bp.route("/login")
def login():
    if usuario_actual():
        return redirect(url_for("paginas.inicio"))
    return render_template("auth.html")


@bp.route("/restablecer/<token>")
def restablecer(token):
    return render_template("restablecer.html", token=token, valido=auth_service.token_valido(token))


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
