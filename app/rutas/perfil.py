"""API del perfil."""
import re

from flask import Blueprint, jsonify, request, session, url_for

from ..repositorios import EntradaRepositorio, RegistroRepositorio, TokenApiRepositorio, UsuarioRepositorio
from ..seguridad import limitar, login_requerido, usuario_actual
from ..servicios.auth_service import ErrorServicio
from ..servicios.fotos_service import guardar_foto

bp = Blueprint("perfil", __name__, url_prefix="/api/perfil")


@bp.get("")
@login_requerido
def ver():
    u = usuario_actual()
    total, dias, conteo = RegistroRepositorio.estadisticas(u["id"])
    return jsonify({
        "nombre": u["nombre"], "correo": u["correo"], "bio": u["bio"] or "",
        "foto": url_for("paginas.foto", nombre=u["foto"]) if u["foto"] else None,
        "desde": u["creado"][:10],
        "recordatorio": {"activo": bool(u["recordatorio_activo"]), "hora": u["recordatorio_hora"]},
        "estadisticas": {
            "notas": EntradaRepositorio.contar(u["id"]), "registros": total, "dias": dias,
            "frecuente": conteo[0]["emocion"] if conteo else None,
            "conteo": {f["emocion"]: f["n"] for f in conteo},
        },
    })


@bp.put("")
@login_requerido
def editar():
    d = request.get_json(silent=True) or {}
    nombre = (d.get("nombre") or "").strip()[:60]
    if not nombre:
        raise ErrorServicio("Tu nombre no puede quedar vacío")
    UsuarioRepositorio.actualizar_perfil(session["uid"], nombre, (d.get("bio") or "").strip()[:200])
    return jsonify({"ok": True})


@bp.put("/recordatorio")
@login_requerido
def recordatorio():
    d = request.get_json(silent=True) or {}
    hora = d.get("hora") or "20:00"
    if not re.match(r"^([01]\d|2[0-3]):[0-5]\d$", hora):
        raise ErrorServicio("Hora no válida")
    UsuarioRepositorio.actualizar_recordatorio(session["uid"], bool(d.get("activo")), hora)
    return jsonify({"ok": True})


@bp.post("/foto")
@login_requerido
@limitar(10, 600)
def foto():
    nombre = guardar_foto(session["uid"], request.files.get("foto"))
    return jsonify({"ok": True, "foto": url_for("paginas.foto", nombre=nombre)})


@bp.get("/dispositivos")
@login_requerido
def dispositivos():
    """Celulares conectados para sincronizar."""
    return jsonify([dict(f) for f in TokenApiRepositorio.lista(session["uid"])])


@bp.delete("/dispositivos/<int:token_id>")
@login_requerido
def desconectar_dispositivo(token_id):
    TokenApiRepositorio.borrar(session["uid"], token_id=token_id)
    return jsonify({"ok": True})
