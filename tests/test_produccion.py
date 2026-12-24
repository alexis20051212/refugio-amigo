"""
Pruebas de lo necesario para publicar la página: tareas programadas por cron externo,
respaldos diarios, zona horaria, aviso de privacidad, aceptación de términos y
derechos ARCO (descargar datos y borrar la cuenta).
"""
import json
import os
import sqlite3
import time
from datetime import date, timedelta

import pytest

from app import create_app
from app.repositorios import CartaRepositorio, EntradaRepositorio, GratitudRepositorio
from app.seguridad import limitador
from app.servicios.respaldos import respaldo_diario

from test_seguridad import SEGURA, post, registrar, token_de_sesion

TOKEN = "token-de-pruebas-para-tareas"


@pytest.fixture
def app(tmp_path):
    limitador.reiniciar()
    return create_app("pruebas", DB_PATH=str(tmp_path / "t.db"), CARPETA_FOTOS=str(tmp_path / "fotos"))


@pytest.fixture
def cliente(app):
    return app.test_client()


def uid_de(c):
    with c.session_transaction() as s:
        return s["uid"]


# ---------------- Tareas por cron externo ----------------
def test_tareas_sin_token_o_token_incorrecto(cliente):
    assert cliente.post("/tareas/ejecutar").status_code == 401
    assert cliente.post("/tareas/ejecutar", headers={"X-Tarea-Token": "otro-token-que-no-es-el-bueno"}).status_code == 401


def test_tareas_rechaza_si_el_token_configurado_es_corto(app):
    app.config["TAREAS_TOKEN"] = "corto"
    r = app.test_client().post("/tareas/ejecutar", headers={"X-Tarea-Token": "corto"})
    assert r.status_code == 401


def test_tareas_solo_post(cliente):
    assert cliente.get("/tareas/ejecutar", headers={"X-Tarea-Token": TOKEN}).status_code == 405


def test_tareas_funciona_con_token_y_hace_respaldo(app, cliente):
    r = cliente.post("/tareas/ejecutar", headers={"X-Tarea-Token": TOKEN})
    assert r.status_code == 200
    datos = r.get_json()
    assert {"recordatorios", "cartas", "respaldo"} <= set(datos)
    assert datos["respaldo"]
    # La segunda vez del mismo día no repite el respaldo
    assert cliente.post("/tareas/ejecutar", headers={"X-Tarea-Token": TOKEN}).get_json()["respaldo"] is False


def test_modo_externo_no_inicia_hilo(tmp_path):
    limitador.reiniciar()
    app = create_app("pruebas", DB_PATH=str(tmp_path / "t.db"), MODO_TAREAS="externo", RECORDATORIOS_ACTIVOS=True)
    assert app.config["MODO_TAREAS"] == "externo"


# ---------------- Respaldos ----------------
def test_respaldo_es_una_copia_valida_y_rota(app, cliente):
    registrar(cliente)
    app.config["RESPALDOS_A_GUARDAR"] = 3
    hoy = date(2026, 12, 24)
    with app.app_context():
        rutas = [respaldo_diario(app, hoy - timedelta(days=i)) for i in range(5)]
    assert all(rutas)
    carpeta = os.path.dirname(rutas[0])
    archivos = sorted(os.listdir(carpeta))
    assert len(archivos) == 3
    assert archivos[-1] == "refugio-2026-12-24.db"
    con = sqlite3.connect(os.path.join(carpeta, archivos[-1]))
    assert con.execute("SELECT correo FROM usuarios").fetchone()[0] == "ana@correo.com"
    con.close()


# ---------------- Zona horaria ----------------
@pytest.mark.skipif(not hasattr(time, "tzset"), reason="tzset solo existe en Linux/macOS")
def test_zona_horaria_de_mexico(tmp_path):
    anterior = os.environ.get("TZ")
    try:
        limitador.reiniciar()
        create_app("pruebas", DB_PATH=str(tmp_path / "t.db"), ZONA_HORARIA="America/Mexico_City")
        assert os.environ["TZ"] == "America/Mexico_City"
        # Centro de México: UTC-6 todo el año (sin horario de verano desde 2022)
        assert time.localtime().tm_gmtoff == -6 * 3600
    finally:
        if anterior is None:
            os.environ.pop("TZ", None)
        else:
            os.environ["TZ"] = anterior
        time.tzset()


# ---------------- Páginas legales y aceptación ----------------
def test_paginas_legales_publicas(cliente):
    for url, texto in (("/privacidad", "Aviso de privacidad"), ("/terminos", "Términos de uso")):
        r = cliente.get(url)
        assert r.status_code == 200
        html = r.get_data(as_text=True)
        assert texto in html and "800 911 2000" in html


def test_pie_con_aviso_en_login(cliente):
    html = cliente.get("/login").get_data(as_text=True)
    assert "no sustituye la atención" in html and 'href="/privacidad"' in html
    assert 'name="acepta"' in html


def test_registro_exige_aceptar(cliente):
    r = post(cliente, "/api/auth/registro", {"nombre": "Ana", "correo": "ana@correo.com", "password": SEGURA})
    assert r.status_code == 400 and "aviso de privacidad" in r.get_json()["error"]
    r = post(cliente, "/api/auth/registro", {"nombre": "Ana", "correo": "ana@correo.com", "password": SEGURA, "acepta": "si"})
    assert r.status_code == 400
    assert registrar(cliente).status_code == 201


def test_registro_guarda_fecha_de_aceptacion(app, cliente):
    registrar(cliente)
    con = sqlite3.connect(app.config["DB_PATH"])
    assert con.execute("SELECT acepto_terminos FROM usuarios").fetchone()[0]
    con.close()


# ---------------- Descargar mis datos ----------------
def test_exportar_requiere_sesion(cliente):
    assert cliente.get("/api/perfil/exportar").status_code == 401


def test_exportar_trae_todo_y_nada_secreto(app, cliente):
    registrar(cliente)
    uid = uid_de(cliente)
    with app.app_context():
        EntradaRepositorio.crear(uid, "Hoy fue un buen día", "feliz", etiquetas="escuela")
        GratitudRepositorio.guardar(uid, "2026-12-24", ["el sol", "mi perro", "la cena"])
        CartaRepositorio.crear(uid, "Hola yo del futuro", "2027-12-24")
    r = cliente.get("/api/perfil/exportar")
    assert r.status_code == 200
    assert "attachment" in r.headers["Content-Disposition"]
    datos = json.loads(r.get_data(as_text=True))
    assert datos["cuenta"]["correo"] == "ana@correo.com"
    assert datos["entradas"][0]["texto"] == "Hoy fue un buen día"
    assert datos["gratitud"][0]["cosa2"] == "mi perro"
    assert datos["cartas"][0]["texto"] == "Hola yo del futuro"
    crudo = r.get_data(as_text=True)
    assert "password" not in crudo and "pbkdf2" not in crudo and "scrypt" not in crudo


# ---------------- Borrar mi cuenta ----------------
def borrar(c, **datos):
    return c.delete("/api/perfil", json=datos, headers={"X-CSRF-Token": token_de_sesion(c)})


def test_borrar_cuenta_pide_confirmacion_y_contrasena(cliente):
    registrar(cliente)
    assert borrar(cliente, password=SEGURA).status_code == 400
    assert borrar(cliente, password="incorrecta", confirmar="BORRAR").status_code == 400
    assert cliente.get("/api/perfil").status_code == 200


def test_borrar_cuenta_elimina_todo(app, cliente, tmp_path):
    registrar(cliente)
    uid = uid_de(cliente)
    with app.app_context():
        EntradaRepositorio.crear(uid, "secreto", "triste")
    os.makedirs(tmp_path / "fotos", exist_ok=True)
    (tmp_path / "fotos" / "abc.jpg").write_bytes(b"x")
    con = sqlite3.connect(app.config["DB_PATH"])
    con.execute("UPDATE usuarios SET foto = 'abc.jpg' WHERE id = ?", (uid,))
    con.commit()

    r = borrar(cliente, password=SEGURA, confirmar="borrar")
    assert r.status_code == 200
    assert not (tmp_path / "fotos" / "abc.jpg").exists()
    assert con.execute("SELECT COUNT(*) FROM usuarios").fetchone()[0] == 0
    assert con.execute("SELECT COUNT(*) FROM entradas").fetchone()[0] == 0
    con.close()
    # La sesión se cerró
    assert cliente.get("/api/perfil").status_code == 401
    # Puede volver a registrarse con el mismo correo
    limitador.reiniciar()
    assert registrar(cliente).status_code == 201
