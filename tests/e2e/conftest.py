"""
Pruebas de pantallas (de punta a punta) con Playwright: abren un navegador de verdad
contra la página corriendo en un hilo, y contra la app del celular compilada (app-android/www).

Para correrlas en tu computadora:
    pip install -r requirements-pruebas.txt
    playwright install chromium
    pytest tests/e2e
"""
import functools
import http.server
import threading

import pytest

playwright = pytest.importorskip("playwright.sync_api", reason="Instala requirements-pruebas.txt para las pruebas de pantallas")
from werkzeug.serving import make_server  # noqa: E402

from app import create_app  # noqa: E402
from app.seguridad import limitador  # noqa: E402

from ayudas_e2e import RAIZ  # noqa: E402


@pytest.fixture(scope="session")
def servidor(tmp_path_factory):
    carpeta = tmp_path_factory.mktemp("e2e")
    app = create_app("pruebas", DB_PATH=str(carpeta / "e2e.db"), CARPETA_FOTOS=str(carpeta / "fotos"))
    srv = make_server("127.0.0.1", 0, app, threaded=True)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{srv.server_port}"
    srv.shutdown()


@pytest.fixture(scope="session")
def servidor_app():
    """Sirve la app del celular ya compilada (npm run build en app-android)."""
    www = RAIZ / "app-android" / "www"
    if not (www / "js" / "app.js").exists():
        pytest.skip("Compila la app primero: cd app-android && npm run build")
    manejador = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(www))
    manejador.log_message = lambda *a: None
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), manejador)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{srv.server_port}"
    srv.shutdown()


@pytest.fixture(scope="session")
def navegador():
    with playwright.sync_playwright() as p:
        b = p.chromium.launch()
        yield b
        b.close()


@pytest.fixture
def pagina(navegador):
    limitador.reiniciar()
    # bypass_csp solo sirve para poder inyectar axe-core en la revisión de accesibilidad
    # reduced_motion: sin animaciones de entrada, así la revisión de contraste ve los colores finales
    ctx = navegador.new_context(viewport={"width": 1280, "height": 900}, bypass_csp=True, locale="es-MX",
                                reduced_motion="reduce")
    pg = ctx.new_page()
    pg.errores = []
    pg.on("pageerror", lambda e: pg.errores.append(str(e)))
    yield pg
    ctx.close()
