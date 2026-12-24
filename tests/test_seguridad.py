"""
Pruebas automáticas.  Ejecuta:  python -m pytest -v
"""
import io
import re

import pytest
from PIL import Image

from app import create_app
from app.seguridad import limitador
from app.servicios.politica_password import validar_password

SEGURA = "Lluvia-Tranquila#58Zq"


@pytest.fixture
def app(tmp_path):
    limitador.reiniciar()
    return create_app("pruebas", DB_PATH=str(tmp_path / "t.db"), CARPETA_FOTOS=str(tmp_path / "fotos"))


@pytest.fixture
def cliente(app):
    return app.test_client()


def csrf(cliente):
    html = cliente.get("/login").get_data(as_text=True)
    return re.search(r'name="csrf-token" content="([^"]+)"', html).group(1)


def post(cliente, url, datos, token=None):
    return cliente.post(url, json=datos, headers={"X-CSRF-Token": token or csrf(cliente)})


def registrar(cliente, correo="ana@correo.com", password=SEGURA, nombre="Ana"):
    return post(cliente, "/api/auth/registro", {"nombre": nombre, "correo": correo, "password": password, "acepta": True})


def token_de_sesion(cliente):
    with cliente.session_transaction() as s:
        return s["csrf"]


# ---------------- Política de contraseñas ----------------
@pytest.mark.parametrize("débil", ["corta1!A", "sinmayusculas123!", "SINMINUSCULAS123!", "SinNumeros!!Ab",
                                   "SinSimbolos123Ab", "Aaaa111!!!bbbX", "Abcd1234!Segura", "Contraseña123"])
def test_rechaza_contrasenas_debiles(débil):
    assert validar_password(débil)


def test_rechaza_nombre_en_contrasena():
    assert validar_password("Alexis#Fuerte58Zq", nombre="Alexis")


def test_acepta_contrasena_segura():
    assert validar_password(SEGURA, "Ana", "ana@correo.com") == []


# ---------------- Registro e inicio de sesión ----------------
def test_registro_y_login(cliente):
    assert registrar(cliente).status_code == 201
    cliente.post("/salir", data={"csrf_token": token_de_sesion(cliente)})
    r = post(cliente, "/api/auth/login", {"correo": "ANA@correo.com ", "password": SEGURA})
    assert r.status_code == 200


def test_registro_con_contrasena_debil_da_detalles(cliente):
    r = registrar(cliente, password="hola123")
    assert r.status_code == 400 and r.get_json()["detalles"]


def test_contrasena_guardada_con_hash(app, cliente):
    registrar(cliente)
    with app.app_context():
        from app.repositorios import UsuarioRepositorio
        h = UsuarioRepositorio.por_correo("ana@correo.com")["password_hash"]
    assert h.startswith("scrypt:") and SEGURA not in h


def test_bloqueo_tras_5_intentos(cliente):
    registrar(cliente)
    cliente.post("/salir", data={"csrf_token": token_de_sesion(cliente)})
    t = csrf(cliente)
    for _ in range(5):
        post(cliente, "/api/auth/login", {"correo": "ana@correo.com", "password": "Equivocada#99xZ"}, t)
    r = post(cliente, "/api/auth/login", {"correo": "ana@correo.com", "password": SEGURA}, t)
    assert r.status_code == 429


def test_mismo_mensaje_si_el_correo_no_existe(cliente):
    registrar(cliente)
    cliente.post("/salir", data={"csrf_token": token_de_sesion(cliente)})
    t = csrf(cliente)
    a = post(cliente, "/api/auth/login", {"correo": "ana@correo.com", "password": "Mala#Clave77x"}, t).get_json()
    b = post(cliente, "/api/auth/login", {"correo": "nadie@correo.com", "password": "Mala#Clave77x"}, t).get_json()
    assert a["error"].split(".")[0] == b["error"].split(".")[0]


# ---------------- CSRF y acceso ----------------
def test_csrf_obligatorio(cliente):
    r = cliente.post("/api/auth/login", json={"correo": "x@x.com", "password": "x"})
    assert r.status_code == 403


def test_api_protegida_sin_sesion(cliente):
    assert cliente.get("/api/entradas").status_code == 401
    assert cliente.get("/").status_code == 302


def test_no_puedes_borrar_notas_de_otra_persona(app):
    a, b = app.test_client(), app.test_client()
    registrar(a, "ana@correo.com")
    nota = post(a, "/api/entradas", {"texto": "privado"}, token_de_sesion(a)).get_json()
    registrar(b, "beto@correo.com", nombre="Beto")
    r = b.delete(f"/api/entradas/{nota['id']}", headers={"X-CSRF-Token": token_de_sesion(b)})
    assert r.status_code == 404
    assert len(a.get("/api/entradas").get_json()) == 1
    assert b.get("/api/entradas").get_json() == []


# ---------------- Recuperación ----------------
def test_recuperacion_completa(app, cliente, capsys):
    registrar(cliente)
    cliente.post("/salir", data={"csrf_token": token_de_sesion(cliente)})
    r = post(cliente, "/api/auth/recuperar", {"correo": "ana@correo.com"})
    assert r.status_code == 200
    token = re.search(r"/restablecer/([\w\-]+)", capsys.readouterr().out).group(1)

    nueva = "Olas-Suaves$73Wk"
    t = csrf(cliente)
    assert post(cliente, "/api/auth/restablecer", {"token": token, "password": nueva}, t).status_code == 200
    # El enlace no se puede usar dos veces
    t = token_de_sesion(cliente)
    assert post(cliente, "/api/auth/restablecer", {"token": token, "password": "Otra-Clave$91Xy"}, t).status_code == 400
    # La contraseña vieja ya no sirve
    cliente.post("/salir", data={"csrf_token": token_de_sesion(cliente)})
    t = csrf(cliente)
    assert post(cliente, "/api/auth/login", {"correo": "ana@correo.com", "password": SEGURA}, t).status_code == 401
    assert post(cliente, "/api/auth/login", {"correo": "ana@correo.com", "password": nueva}, t).status_code == 200


def test_recuperacion_no_revela_cuentas(cliente):
    r1 = post(cliente, "/api/auth/recuperar", {"correo": "nadie@correo.com"}).get_json()
    assert r1["ok"] is True


def test_cambio_de_password_cierra_otras_sesiones(app):
    pc, cel = app.test_client(), app.test_client()
    registrar(pc)
    post(cel, "/api/auth/login", {"correo": "ana@correo.com", "password": SEGURA})
    assert cel.get("/api/entradas").status_code == 200
    r = post(pc, "/api/auth/cambiar-password", {"actual": SEGURA, "nueva": "Bosque!Verde42Mx"}, token_de_sesion(pc))
    assert r.status_code == 200
    assert cel.get("/api/entradas").status_code == 401
    assert pc.get("/api/entradas").status_code == 200


# ---------------- Fotos ----------------
def test_foto_valida_y_privada(app):
    a, b = app.test_client(), app.test_client()
    registrar(a)
    buf = io.BytesIO()
    Image.new("RGB", (800, 600), "pink").save(buf, "PNG")
    buf.seek(0)
    r = a.post("/api/perfil/foto", data={"foto": (buf, "yo.png")},
               headers={"X-CSRF-Token": token_de_sesion(a)}, content_type="multipart/form-data")
    url = r.get_json()["foto"]
    assert a.get(url).status_code == 200
    registrar(b, "beto@correo.com", nombre="Beto")
    assert b.get(url).status_code == 404


def test_foto_falsa_rechazada(cliente):
    registrar(cliente)
    falsa = io.BytesIO(b"<?php echo 'hola'; ?>")
    r = cliente.post("/api/perfil/foto", data={"foto": (falsa, "foto.jpg")},
                     headers={"X-CSRF-Token": token_de_sesion(cliente)}, content_type="multipart/form-data")
    assert r.status_code == 400


# ---------------- Cabeceras ----------------
def test_cabeceras_de_seguridad(cliente):
    r = cliente.get("/login")
    assert "default-src 'self'" in r.headers["Content-Security-Policy"]
    assert r.headers["X-Frame-Options"] == "DENY"
    assert r.headers["X-Content-Type-Options"] == "nosniff"
    assert r.headers["Cache-Control"] == "no-store"


def test_limite_de_peticiones(cliente):
    t = csrf(cliente)
    codigos = [post(cliente, "/api/auth/recuperar", {"correo": "a@a.com"}, t).status_code for _ in range(4)]
    assert codigos[-1] == 429
