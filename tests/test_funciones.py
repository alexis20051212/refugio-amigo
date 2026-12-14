"""
Pruebas de las funciones nuevas: verificación de correo, recordatorio, racha,
etiquetas y buscador, gratitud, PDF, panel de administrador, PWA y migración.
"""
import re
import sqlite3
from datetime import date, datetime, timedelta

import pytest

from app import create_app
from app.seguridad import limitador
from app.servicios.emociones_service import calcular_racha

from test_seguridad import SEGURA, csrf, post, registrar, token_de_sesion


@pytest.fixture
def app(tmp_path):
    limitador.reiniciar()
    return create_app("pruebas", DB_PATH=str(tmp_path / "t.db"), CARPETA_FOTOS=str(tmp_path / "fotos"),
                      ADMIN_CORREOS=["admin@correo.com"])


@pytest.fixture
def cliente(app):
    return app.test_client()


def con_token(c, metodo, url, **kw):
    return getattr(c, metodo)(url, headers={"X-CSRF-Token": token_de_sesion(c)}, **kw)


# ---------------- Verificación de correo ----------------
def test_registro_pide_verificar_correo(app, capsys):
    app.config["VERIFICAR_CORREO"] = True
    c = app.test_client()
    assert registrar(c).status_code == 201
    # Sin verificar no puede usar la app
    assert c.get("/api/entradas").status_code == 403
    assert c.get("/").headers["Location"].endswith("/verificar-pendiente")
    token = re.search(r"/verificar/([\w\-]+)", capsys.readouterr().out).group(1)
    r = c.get(f"/verificar/{token}")
    assert r.status_code == 302 and "verificado=1" in r.headers["Location"]
    assert c.get("/api/entradas").status_code == 200
    # El enlace no sirve dos veces
    assert c.get(f"/verificar/{token}").status_code == 400


def test_reenviar_verificacion(app, capsys):
    app.config["VERIFICAR_CORREO"] = True
    c = app.test_client()
    registrar(c)
    capsys.readouterr()
    assert con_token(c, "post", "/api/auth/reenviar-verificacion").status_code == 200
    assert "/verificar/" in capsys.readouterr().out


# ---------------- Recordatorio ----------------
def test_recordatorio_solo_a_quien_no_ha_registrado(app, cliente, capsys):
    from app.servicios.recordatorios import enviar_pendientes
    registrar(cliente)
    con_token(cliente, "put", "/api/perfil/recordatorio", json={"activo": True, "hora": "08:00"})
    capsys.readouterr()
    nueve = datetime.combine(date.today(), datetime.min.time()).replace(hour=9)
    assert enviar_pendientes(app, nueve) == 1
    assert "¿Cómo te sientes hoy?" in capsys.readouterr().out
    assert enviar_pendientes(app, nueve) == 0            # no se repite el mismo día


def test_recordatorio_no_llega_si_ya_registro(app, cliente):
    from app.servicios.recordatorios import enviar_pendientes
    registrar(cliente)
    con_token(cliente, "put", "/api/perfil/recordatorio", json={"activo": True, "hora": "00:00"})
    con_token(cliente, "post", "/api/emociones", json={"emocion": "feliz", "intensidad": 6})
    assert enviar_pendientes(app, datetime.now().replace(hour=23, minute=59)) == 0


def test_hora_de_recordatorio_valida(cliente):
    registrar(cliente)
    assert con_token(cliente, "put", "/api/perfil/recordatorio", json={"activo": True, "hora": "25:99"}).status_code == 400


# ---------------- Racha ----------------
def test_calculo_de_racha():
    hoy = date(2026, 12, 12)
    dias = [(hoy - timedelta(days=i)).isoformat() for i in (0, 1, 2, 5, 6, 7, 8, 9)]
    assert calcular_racha(sorted(dias), hoy) == (3, 5)
    # Si hoy aún no registra, la racha de ayer sigue viva
    assert calcular_racha(sorted(d for d in dias if d != hoy.isoformat()), hoy) == (2, 5)
    assert calcular_racha([], hoy) == (0, 0)


def test_racha_y_medallas(cliente):
    registrar(cliente)
    con_token(cliente, "post", "/api/emociones", json={"emocion": "tranquilo"})
    r = cliente.get("/api/emociones/racha").get_json()
    assert r["actual"] == 1 and r["hoy"] is True and r["siguiente"]["dias"] == 3
    assert [m["dias"] for m in r["medallas"]] == [3, 7, 30]


# ---------------- Etiquetas y buscador ----------------
def test_etiquetas_y_busqueda(cliente):
    registrar(cliente)
    con_token(cliente, "post", "/api/entradas", json={"texto": "Examen de cálculo mañana", "etiquetas": ["escuela", "falsa"]})
    con_token(cliente, "post", "/api/entradas", json={"texto": "Comida con mi abuela", "etiquetas": ["familia"]})
    con_token(cliente, "post", "/api/entradas", json={"texto": "100% cansado_hoy"})
    assert cliente.get("/api/entradas?etiqueta=escuela").get_json()[0]["etiquetas"] == ["escuela"]
    assert len(cliente.get("/api/entradas?q=abuela").get_json()) == 1
    assert len(cliente.get("/api/entradas?q=%25").get_json()) == 1      # el % se busca literal
    hoy = date.today().isoformat()
    assert len(cliente.get(f"/api/entradas?desde={hoy}&hasta={hoy}").get_json()) == 3
    assert cliente.get("/api/entradas?etiqueta=<script>").status_code == 400


# ---------------- Gratitud ----------------
def test_gratitud_un_registro_por_dia(cliente):
    registrar(cliente)
    con_token(cliente, "post", "/api/gratitud", json={"cosas": ["Café rico", "", "Sol"]})
    con_token(cliente, "post", "/api/gratitud", json={"cosas": ["Café rico", "Mensaje bonito", "Sol"]})
    hoy = cliente.get("/api/gratitud/hoy").get_json()
    assert hoy["cosas"] == ["Café rico", "Mensaje bonito", "Sol"]
    assert len(cliente.get("/api/gratitud").get_json()) == 1
    assert con_token(cliente, "post", "/api/gratitud", json={"cosas": ["", ""]}).status_code == 400


# ---------------- PDF ----------------
def test_exportar_pdf(cliente):
    registrar(cliente)
    con_token(cliente, "post", "/api/emociones", json={"emocion": "feliz", "nota": "Día <b>bonito</b> & tranquilo 🌸"})
    con_token(cliente, "post", "/api/gratitud", json={"cosas": ["Mi perro"]})
    r = cliente.get(f"/api/emociones/exportar/pdf?mes={date.today():%Y-%m}")
    assert r.status_code == 200 and r.mimetype == "application/pdf"
    assert r.data[:4] == b"%PDF" and "attachment" in r.headers["Content-Disposition"]
    assert cliente.get("/api/emociones/exportar/pdf?mes=nada").status_code == 400


# ---------------- Administrador ----------------
def test_panel_admin_solo_para_admins(app):
    normal, admin = app.test_client(), app.test_client()
    registrar(normal, "ana@correo.com")
    con_token(normal, "post", "/api/entradas", json={"texto": "secreto de ana"})
    assert normal.get("/admin").status_code == 404
    assert normal.get("/api/admin/estadisticas").status_code == 404
    registrar(admin, "admin@correo.com", nombre="Admin")
    r = admin.get("/api/admin/estadisticas")
    assert r.status_code == 200
    assert r.get_json()["totales"]["usuarios"] == 2
    assert "secreto" not in r.get_data(as_text=True)          # nunca devuelve textos
    assert admin.get("/admin").status_code == 200


# ---------------- PWA ----------------
def test_archivos_de_la_app_instalable(cliente):
    sw = cliente.get("/sw.js")
    assert sw.status_code == 200 and sw.headers["Service-Worker-Allowed"] == "/"
    assert "/api/" in sw.get_data(as_text=True)                # documenta que no guarda la API
    assert cliente.get("/manifest.webmanifest").get_json()["display"] == "standalone"
    assert cliente.get("/offline").status_code == 200


# ---------------- Migración de una base de datos vieja ----------------
def test_migracion_conserva_datos(tmp_path):
    ruta = tmp_path / "vieja.db"
    db = sqlite3.connect(ruta)
    db.executescript("""
        CREATE TABLE usuarios (id INTEGER PRIMARY KEY AUTOINCREMENT, nombre TEXT NOT NULL, correo TEXT NOT NULL UNIQUE,
          password_hash TEXT NOT NULL, foto TEXT, bio TEXT DEFAULT '', creado TEXT NOT NULL,
          intentos_fallidos INTEGER NOT NULL DEFAULT 0, bloqueado_hasta TEXT, sesion_version INTEGER NOT NULL DEFAULT 1);
        CREATE TABLE entradas (id INTEGER PRIMARY KEY AUTOINCREMENT, usuario_id INTEGER NOT NULL, texto TEXT NOT NULL,
          emocion TEXT, fecha TEXT NOT NULL);
        INSERT INTO usuarios (nombre, correo, password_hash, creado) VALUES ('Ana', 'ana@correo.com', 'x', '2026-12-01 10:00');
        INSERT INTO entradas (usuario_id, texto, fecha) VALUES (1, 'nota vieja', '2026-12-01 10:00');
    """)
    db.commit(); db.close()
    create_app("pruebas", DB_PATH=str(ruta))
    db = sqlite3.connect(ruta)
    assert db.execute("SELECT verificado FROM usuarios").fetchone()[0] == 1     # cuentas viejas quedan verificadas
    assert db.execute("SELECT texto, etiquetas FROM entradas").fetchone() == ("nota vieja", "")
    db.close()


# ---------------- Sin conexión ----------------
def test_fecha_de_lo_escrito_sin_conexion():
    from app.servicios.emociones_service import fecha_sin_conexion
    hace_rato = (datetime.now() - timedelta(hours=3)).strftime("%Y-%m-%d %H:%M")
    assert fecha_sin_conexion(hace_rato) == hace_rato
    assert fecha_sin_conexion("2020-01-01 10:00") is None                      # muy vieja
    futuro = (datetime.now() + timedelta(days=1)).strftime("%Y-%m-%d %H:%M")
    assert fecha_sin_conexion(futuro) is None                                   # del futuro
    assert fecha_sin_conexion("<script>") is None


def test_sincronizar_conserva_la_fecha(cliente):
    registrar(cliente)
    ayer = (datetime.now() - timedelta(days=1)).strftime("%Y-%m-%d 21:15")
    con_token(cliente, "post", "/api/entradas", json={"texto": "Escrito sin internet", "fecha": ayer})
    con_token(cliente, "post", "/api/emociones", json={"emocion": "cansado", "fecha": ayer})
    con_token(cliente, "post", "/api/gratitud", json={"cosas": ["Algo bueno"], "fecha": ayer})
    assert cliente.get("/api/entradas").get_json()[0]["fecha"] == ayer
    dias = cliente.get(f"/api/historial?mes={ayer[:7]}").get_json()
    assert dias[ayer[:10]]["emociones"][0]["hora"] == "21:15"
    assert dias[ayer[:10]]["gratitud"] == ["Algo bueno"]


def test_token_csrf_fresco(cliente):
    registrar(cliente)
    t = cliente.get("/api/auth/csrf").get_json()["csrf"]
    assert t == token_de_sesion(cliente)
    assert cliente.post("/api/entradas", json={"texto": "x"}, headers={"X-CSRF-Token": t}).status_code == 201


def test_service_worker_no_guarda_lo_que_no_debe(cliente):
    sw = cliente.get("/sw.js").get_data(as_text=True)
    assert "/api/emociones/exportar" in sw and "/api/auth/csrf" in sw
    assert "refugio-estaticos-v5" in sw
