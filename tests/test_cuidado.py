"""
Pruebas de: retos de autocuidado, cartas al futuro, resumen semanal,
relación etiquetas-emociones y sincronización con la app.
"""
import sqlite3
from datetime import date, timedelta

import pytest

from app import create_app
from app.datos.emociones import RETOS
from app.seguridad import limitador
from app.servicios.analisis_service import patrones_etiquetas, resumen_semanal
from app.servicios.cartas_service import sumar_meses
from app.servicios.retos_service import fnv, reto_propuesto

from test_seguridad import SEGURA, registrar, token_de_sesion


@pytest.fixture
def app(tmp_path):
    limitador.reiniciar()
    return create_app("pruebas", DB_PATH=str(tmp_path / "t.db"), CARPETA_FOTOS=str(tmp_path / "fotos"))


@pytest.fixture
def cliente(app):
    c = app.test_client()
    registrar(c)
    return c


def enviar(c, metodo, url, datos=None):
    return getattr(c, metodo)(url, json=datos, headers={"X-CSRF-Token": token_de_sesion(c)})


# ---------------- Retos ----------------
def test_fnv_igual_que_en_la_app():
    # Mismos valores que calcula src/analisis.js (fnv("2026-12-14"))
    assert fnv("") == 0x811C9DC5
    assert fnv("a") == 0xE40C292C
    assert reto_propuesto("2026-12-14") in {r["id"] for r in RETOS}


def test_reto_cumplir_y_medalla(cliente):
    r = cliente.get("/api/retos/hoy").get_json()
    assert r["cumplido"] is False and r["cambios_restantes"] == 2 and r["total"] == 0
    r = enviar(cliente, "post", "/api/retos/hoy", {"cumplido": True}).get_json()
    assert r["cumplido"] and r["total"] == 1
    assert r["medalla_nueva"]["nombre"] == "Primer paso"
    assert r["medallas"][0]["ganada"]
    # Marcarlo otra vez no suma de nuevo
    r = enviar(cliente, "post", "/api/retos/hoy", {"cumplido": True}).get_json()
    assert r["total"] == 1 and not r.get("medalla_nueva")
    # Deshacer
    assert enviar(cliente, "post", "/api/retos/hoy", {"cumplido": False}).get_json()["total"] == 0


def test_reto_cambiar_maximo_dos_veces(cliente):
    antes = cliente.get("/api/retos/hoy").get_json()["reto"]["id"]
    r1 = enviar(cliente, "post", "/api/retos/hoy/cambiar").get_json()
    assert r1["reto"]["id"] != antes and r1["cambios_restantes"] == 1
    assert enviar(cliente, "post", "/api/retos/hoy/cambiar").status_code == 200
    r3 = enviar(cliente, "post", "/api/retos/hoy/cambiar")
    assert r3.status_code == 400 and "2 veces" in r3.get_json()["error"]


# ---------------- Cartas ----------------
def test_sumar_meses_fin_de_mes():
    assert sumar_meses(date(2026, 1, 31), 1) == date(2026, 2, 28)
    assert sumar_meses(date(2026, 8, 31), 6) == date(2027, 2, 28)
    assert sumar_meses(date(2026, 12, 14), 3) == date(2027, 3, 14)


def test_carta_no_se_lee_antes_de_tiempo(app, cliente):
    assert enviar(cliente, "post", "/api/cartas", {"texto": "Hola futuro yo", "meses": 2}).status_code == 400
    r = enviar(cliente, "post", "/api/cartas", {"texto": "Hola futuro yo", "meses": 3})
    assert r.status_code == 201
    datos = cliente.get("/api/cartas").get_json()
    assert datos["listas"] == [] and len(datos["pendientes"]) == 1
    assert "texto" not in datos["pendientes"][0]                 # el texto no sale antes de tiempo
    carta_id = datos["pendientes"][0]["id"]
    assert enviar(cliente, "post", f"/api/cartas/{carta_id}/leida").status_code == 404
    # Simulamos que ya pasó el tiempo
    with sqlite3.connect(app.config["DB_PATH"]) as db:
        db.execute("UPDATE cartas SET abrir = ?", ((date.today() - timedelta(days=1)).isoformat(),))
    datos = cliente.get("/api/cartas").get_json()
    assert datos["listas"][0]["texto"] == "Hola futuro yo" and datos["nuevas"] == 1
    assert cliente.get("/api/cartas/nuevas").get_json()["nuevas"] == 1
    assert enviar(cliente, "post", f"/api/cartas/{carta_id}/leida").status_code == 200
    assert cliente.get("/api/cartas/nuevas").get_json()["nuevas"] == 0


def test_correo_cuando_la_carta_esta_lista(app, cliente, capsys):
    from app.servicios.recordatorios import avisar_cartas
    enviar(cliente, "post", "/api/cartas", {"texto": "Secreto", "meses": 1})
    with sqlite3.connect(app.config["DB_PATH"]) as db:
        db.execute("UPDATE cartas SET abrir = ?", (date.today().isoformat(),))
        db.execute("UPDATE usuarios SET verificado = 1")
    capsys.readouterr()
    assert avisar_cartas(app) == 1
    salida = capsys.readouterr().out
    assert "carta" in salida.lower() and "Secreto" not in salida      # el correo no incluye el texto
    assert avisar_cartas(app) == 0                                    # no se avisa dos veces


# ---------------- Resumen semanal ----------------
def test_resumen_semanal_compara_semanas_y_dias():
    hoy = date(2026, 12, 14)                     # lunes
    reg = []
    for i in range(7, 14):                       # semana anterior: triste
        reg.append(("triste", f"{hoy - timedelta(days=i)} 10:00"))
    for i in range(0, 7):                        # esta semana: feliz salvo el lunes
        reg.append(("feliz" if (hoy - timedelta(days=i)).weekday() != 0 else "triste", f"{hoy - timedelta(days=i)} 10:00"))
    for i in range(14, 42):                      # más semanas para los días: lunes difíciles, sábados buenos
        d = hoy - timedelta(days=i)
        reg.append(("ansioso" if d.weekday() == 0 else "feliz" if d.weekday() == 5 else "tranquilo", f"{d} 10:00"))
    r = resumen_semanal(reg, [str(hoy)], [str(hoy), str(hoy - timedelta(days=1))], hoy)
    texto = " ".join(r["frases"])
    assert r["datos"]["tono"] == "mejor"
    assert "mejor que la semana pasada" in texto
    assert "7 de 7 días" in texto
    assert "feliz" in texto
    assert "Los lunes suelen ser tus días más difíciles" in texto
    assert "1 reto de autocuidado" in texto and "2 días" in texto


def test_resumen_sin_registros():
    r = resumen_semanal([], [], [], date(2026, 12, 14))
    assert "no registraste" in r["frases"][0] and r["datos"]["tono"] == "sin_datos"


def test_patrones_de_etiquetas():
    entradas = [("ansioso", ["escuela"], "2026-12-01 10:00"), ("ansioso", ["escuela"], "2026-12-02 10:00"),
                ("tranquilo", ["escuela"], "2026-12-03 10:00"), ("feliz", ["amigos"], "2026-12-04 10:00"),
                (None, ["amigos"], "2026-12-05 10:00"), ("feliz", ["amigos", "escuela"], "2026-12-06 10:00"),
                ("triste", ["familia"], "2026-12-07 10:00")]
    registros = [("feliz", "2026-12-05 09:00")]   # la nota sin emoción toma la del día
    p = {x["etiqueta"]: x for x in patrones_etiquetas(entradas, registros)}
    assert set(p) == {"escuela", "amigos"}        # familia tiene menos de 3 notas
    assert p["escuela"]["frase"].startswith("Cuando escribes sobre escuela, sueles sentirte ansioso")
    assert p["amigos"]["emocion"] == "feliz" and "más bonitos" in p["amigos"]["frase"]


def test_rutas_de_analisis(cliente):
    enviar(cliente, "post", "/api/emociones", {"emocion": "feliz", "intensidad": 7})
    r = cliente.get("/api/emociones/semana").get_json()
    assert r["datos"]["dias"] == 1 and r["frases"]
    assert cliente.get("/api/emociones/etiquetas").get_json()["patrones"] == []


# ---------------- Sincronización ----------------
APP = {"Origin": "https://localhost"}


def conectar(c, password=SEGURA):
    return c.post("/api/sync/conectar", json={"correo": "ana@correo.com", "password": password, "dispositivo": "Pixel"},
                  headers=APP)


def sync(c, token, datos):
    return c.post("/api/sync", json=datos, headers={**APP, "Authorization": f"Bearer {token}"})


def test_sync_conectar_y_cors(app):
    c = app.test_client()
    registrar(c)
    otro = app.test_client()                      # la app no tiene cookie de sesión
    assert conectar(otro, "mala").status_code == 401
    r = conectar(otro)
    assert r.status_code == 201 and r.headers["Access-Control-Allow-Origin"] == "https://localhost"
    token = r.get_json()["token"]
    with sqlite3.connect(app.config["DB_PATH"]) as db:
        assert db.execute("SELECT token_hash FROM tokens_api").fetchone()[0] != token   # solo el hash
    # Un origen desconocido no recibe permiso CORS
    r = otro.post("/api/sync/conectar", json={}, headers={"Origin": "https://malo.com"})
    assert "Access-Control-Allow-Origin" not in r.headers
    # Sin token o con token falso: 401
    assert otro.post("/api/sync", json={}).status_code == 401
    assert sync(otro, "falso", {}).status_code == 401
    # El perfil web ve el celular conectado
    assert enviar(c, "get", "/api/perfil/dispositivos").get_json()[0]["dispositivo"] == "Pixel"


def test_sync_ida_y_vuelta(app):
    web = app.test_client()
    registrar(web)
    celular = app.test_client()
    token = conectar(celular).get_json()["token"]

    # Lo de la web llega al celular
    enviar(web, "post", "/api/entradas", {"texto": "Nota desde la web", "etiquetas": ["escuela"]})
    enviar(web, "post", "/api/gratitud", {"cosas": ["Café rico"]})
    r = sync(celular, token, {"desde": ""}).get_json()
    assert [e["texto"] for e in r["cambios"]["entradas"]] == ["Nota desde la web"]
    assert r["cambios"]["entradas"][0]["etiquetas"] == ["escuela"]
    assert r["cambios"]["gratitud"][0]["cosas"][0] == "Café rico"
    cursor = r["cursor"]

    # Lo del celular llega a la web
    uuid = "0f1e2d3c4b5a69788796a5b4c3d2e1f0"
    ahora = "2026-12-14 10:00:00"
    cambios = {
        "registros": [{"uuid": "a" * 32, "emocion": "tranquilo", "intensidad": 6, "fecha": "2026-12-14 09:59", "actualizado": ahora}],
        "entradas": [{"uuid": uuid, "texto": "Nota del celular", "emocion": "feliz", "etiquetas": ["amigos", "inventada"],
                      "fecha": "2026-12-14 10:00", "actualizado": ahora}],
        "retos": [{"dia": "2026-12-14", "reto": "agua", "cumplido": True, "cambios": 0, "actualizado": ahora}],
        "cartas": [{"uuid": "b" * 32, "texto": "Para mí", "creada": "2026-12-14 10:00", "abrir": "2027-03-14",
                    "leida": False, "actualizado": ahora}],
    }
    r = sync(celular, token, {"desde": cursor, "cambios": cambios}).get_json()
    assert r["aplicados"] == 4 and r["rechazados"] == 0
    notas = [e["texto"] for e in enviar(web, "get", "/api/entradas").get_json()]
    assert "Nota del celular" in notas
    nota = next(e for e in enviar(web, "get", "/api/entradas").get_json() if e["texto"] == "Nota del celular")
    assert nota["etiquetas"] == ["amigos"]                       # la etiqueta inventada se descarta
    assert len(enviar(web, "get", "/api/cartas").get_json()["pendientes"]) == 1

    # Mandar lo mismo otra vez no duplica nada
    sync(celular, token, {"desde": r["cursor"], "cambios": cambios})
    assert [e["texto"] for e in enviar(web, "get", "/api/entradas").get_json()].count("Nota del celular") == 1

    # Un cambio viejo no pisa uno nuevo
    viejo = dict(cambios["entradas"][0], texto="Versión vieja", actualizado="2026-12-13 08:00:00")
    sync(celular, token, {"desde": "", "cambios": {"entradas": [viejo]}})
    assert "Versión vieja" not in [e["texto"] for e in enviar(web, "get", "/api/entradas").get_json()]

    # Borrar en la web llega al celular como "borrado"
    cursor = sync(celular, token, {"desde": ""}).get_json()["cursor"]
    enviar(web, "delete", f"/api/entradas/{nota['id']}")
    r = sync(celular, token, {"desde": cursor}).get_json()
    assert {"tipo": "entradas", "clave": uuid} == {k: r["cambios"]["borrados"][0][k] for k in ("tipo", "clave")}

    # Borrar en el celular borra en la web
    sync(celular, token, {"desde": "", "borrados": [{"tipo": "cartas", "clave": "b" * 32, "fecha": "2026-12-14 11:00:00"}]})
    assert enviar(web, "get", "/api/cartas").get_json()["pendientes"] == []


def test_sync_primera_vez_incluye_datos_viejos(app):
    """Lo que se guardó antes de que existiera la sincronización (servidor vacío) también llega al celular."""
    web = app.test_client()
    registrar(web)
    with sqlite3.connect(app.config["DB_PATH"]) as db:
        db.execute("""INSERT INTO entradas (usuario_id, texto, fecha, uuid, actualizado, servidor)
                      VALUES (1, 'Nota vieja', '2026-01-01 10:00', 'e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0', '2026-01-01 10:00:00', '')""")
    celular = app.test_client()
    token = conectar(celular).get_json()["token"]
    r = sync(celular, token, {"desde": ""}).get_json()
    assert [e["texto"] for e in r["cambios"]["entradas"]] == ["Nota vieja"]


def test_migracion_da_uuid_a_datos_existentes(tmp_path):
    """Una base de datos de antes (sin columnas de sincronización) se actualiza sola."""
    ruta = tmp_path / "vieja.db"
    with sqlite3.connect(ruta) as db:
        db.executescript("""
            CREATE TABLE usuarios (id INTEGER PRIMARY KEY, nombre TEXT, correo TEXT UNIQUE, password_hash TEXT, foto TEXT,
              bio TEXT, creado TEXT, intentos_fallidos INTEGER DEFAULT 0, bloqueado_hasta TEXT, sesion_version INTEGER DEFAULT 1);
            CREATE TABLE entradas (id INTEGER PRIMARY KEY, usuario_id INTEGER, texto TEXT, emocion TEXT, fecha TEXT);
            CREATE TABLE registros (id INTEGER PRIMARY KEY, usuario_id INTEGER, emocion TEXT, intensidad INTEGER, fecha TEXT);
            CREATE TABLE gratitud (id INTEGER PRIMARY KEY, usuario_id INTEGER, dia TEXT, cosa1 TEXT, cosa2 TEXT, cosa3 TEXT,
              UNIQUE(usuario_id, dia));
            INSERT INTO usuarios (id, nombre, correo, password_hash, creado) VALUES (1, 'Ana', 'a@a.com', 'x', '2026-01-01');
            INSERT INTO entradas (usuario_id, texto, fecha) VALUES (1, 'uno', '2026-01-01 10:00'), (1, 'dos', '2026-01-02 10:00');
            INSERT INTO registros (usuario_id, emocion, intensidad, fecha) VALUES (1, 'feliz', 5, '2026-01-01 10:00');
            INSERT INTO gratitud (usuario_id, dia, cosa1, cosa2, cosa3) VALUES (1, '2026-01-01', 'a', '', '');
        """)
    create_app("pruebas", DB_PATH=str(ruta))
    with sqlite3.connect(ruta) as db:
        uuids = [f[0] for f in db.execute("SELECT uuid FROM entradas")]
        assert len(set(uuids)) == 2 and all(len(u) == 32 for u in uuids)
        assert db.execute("SELECT actualizado FROM registros").fetchone()[0] == "2026-01-01 10:00:00"
        assert db.execute("SELECT actualizado FROM gratitud").fetchone()[0] == "2026-01-01 00:00:00"


def test_sync_rechaza_datos_invalidos(app):
    web = app.test_client()
    registrar(web)
    celular = app.test_client()
    token = conectar(celular).get_json()["token"]
    malos = {
        "registros": [{"uuid": "no-es-uuid", "emocion": "feliz", "fecha": "2026-12-14 10:00", "actualizado": "2026-12-14 10:00:00"},
                      {"uuid": "c" * 32, "emocion": "inventada", "fecha": "2026-12-14 10:00", "actualizado": "2026-12-14 10:00:00"}],
        "entradas": [{"uuid": "d" * 32, "texto": "x" * 6000, "fecha": "2026-12-14 10:00", "actualizado": "2026-12-14 10:00:00"}],
        "usuarios": [{"id": 1, "correo": "hack@x.com"}],         # tipo que no existe: se ignora
    }
    r = sync(celular, token, {"desde": "", "cambios": malos}).get_json()
    assert r["aplicados"] == 0 and r["rechazados"] == 3
    assert sync(celular, token, {"desde": "'; DROP TABLE usuarios;--"}).status_code == 400


def test_cambiar_contrasena_desconecta_la_app(app):
    web = app.test_client()
    registrar(web)
    celular = app.test_client()
    token = conectar(celular).get_json()["token"]
    nueva = "Otra-Clave#Muy91Larga"
    r = enviar(web, "post", "/api/auth/cambiar-password", {"actual": SEGURA, "nueva": nueva})
    assert r.status_code == 200
    assert sync(celular, token, {"desde": ""}).status_code == 401


def test_datos_de_la_app_al_dia():
    """Si cambias app/datos/emociones.py, corre: python exportar_datos_app.py"""
    import json
    from exportar_datos_app import DESTINO, datos
    assert json.loads(DESTINO.read_text(encoding="utf-8")) == json.loads(json.dumps(datos()))


def test_app_y_web_calculan_lo_mismo(tmp_path):
    """La app (src/analisis.js) y la web (Python) deben dar las mismas frases con los mismos datos."""
    import json
    import random
    import shutil
    import subprocess
    from pathlib import Path

    from app.datos.emociones import EMOCIONES, ETIQUETAS

    raiz = Path(__file__).parent.parent / "app-android"
    esbuild = raiz / "node_modules" / ".bin" / "esbuild"
    if not shutil.which("node") or not esbuild.exists():
        pytest.skip("Hace falta Node y las dependencias de la app (npm install en app-android)")
    salida = tmp_path / "comparar.cjs"
    subprocess.run([str(esbuild), str(raiz / "scripts" / "comparar-analisis.mjs"), "--bundle", "--platform=node",
                    f"--outfile={salida}", "--log-level=error"], check=True)

    from app.servicios.cartas_service import sumar_meses
    azar = random.Random(7)
    for caso in range(15):
        hoy = date(2026, 12, 14) - timedelta(days=caso * 3)
        dias = [hoy - timedelta(days=i) for i in range(56) if azar.random() < 0.7]
        registros = [(azar.choice(list(EMOCIONES)), f"{d} {azar.randint(7, 22):02d}:00") for d in dias for _ in range(azar.randint(1, 2))]
        entradas = [(azar.choice(list(EMOCIONES) + [None]), azar.sample(list(ETIQUETAS), azar.randint(1, 2)), f"{d} 21:00")
                    for d in dias if azar.random() < 0.6]
        retos = [str(d) for d in dias[:5]]
        gratitud = [str(d) for d in dias[2:6]]
        textos = [str(hoy - timedelta(days=i)) for i in range(5)] + ["", "a", "ñandú"]
        meses = [(str(hoy - timedelta(days=i * 11)), n) for i in range(6) for n in (1, 3, 6)]
        entrada = {"registros": registros, "entradas": entradas, "retos": retos, "gratitud": gratitud,
                   "hoy": str(hoy), "textos": textos, "meses": meses}
        r = json.loads(subprocess.run(["node", str(salida)], input=json.dumps(entrada), capture_output=True,
                                      text=True, check=True).stdout)
        assert r["resumen"] == resumen_semanal(registros, retos, gratitud, hoy)["frases"], caso
        desde = str(hoy - timedelta(days=120))
        esperado = [p["frase"] for p in patrones_etiquetas([e for e in entradas if e[2][:10] >= desde], registros)]
        assert r["patrones"] == esperado, caso
        assert r["fnv"] == [fnv(t) for t in textos]
        assert r["retos"] == [reto_propuesto(t) for t in textos]
        assert r["meses"] == [str(sumar_meses(date.fromisoformat(d), n)) for d, n in meses]
