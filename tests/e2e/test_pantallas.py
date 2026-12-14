"""Pruebas de pantallas de la página web y de la app del celular."""
import re

import pytest
from playwright.sync_api import expect

from ayudas_e2e import crear_cuenta, revisar_accesibilidad

JUEGOS = ["estanque", "arena", "mandala", "cielo", "linternas", "burbujas", "lluvia", "carillon", "luciernagas",
          "arenacolor", "tinta", "arpa", "nieve", "degradado", "jabon", "pendulos", "espirografo", "playa",
          "memoria", "prado"]


def responder_pregunta_del_dia(pg, emocion="tranquilo"):
    modal = pg.locator("#modalCheckin")
    expect(modal).to_be_visible()
    modal.locator(f'.checkin-op[data-emocion="{emocion}"]').click()
    pg.click("#checkinGuardar")
    expect(modal).to_be_hidden()


# ===================== Página web =====================
def test_registro_y_pregunta_del_dia(pagina, servidor):
    crear_cuenta(pagina, servidor, "Alexis")
    expect(pagina.locator("#modalCheckin")).to_contain_text("Hola, Alexis")
    responder_pregunta_del_dia(pagina)
    expect(pagina.locator("#rachaBadge")).to_contain_text("1 día")
    assert pagina.errores == []


def test_contrasena_debil_muestra_reglas(pagina, servidor):
    pagina.goto(servidor + "/login")
    pagina.click('[data-vista="registro"]')
    pagina.fill('#formRegistro [name="password"]', "hola123")
    expect(pagina.locator("#formRegistro")).to_contain_text("12")      # pide al menos 12 caracteres


def test_diario_con_etiqueta(pagina, servidor):
    crear_cuenta(pagina, servidor)
    responder_pregunta_del_dia(pagina)
    pagina.goto(servidor + "/#diario")
    pagina.fill("#textoDiario", "Hoy hablé con mi mejor amigo y me sentí escuchado.")
    pagina.locator('.etiqueta[data-etiqueta="amigos"], .etiquetas-elegir button:has-text("Amigos")').first.click()
    pagina.click("#guardarDiario")
    expect(pagina.locator("#listaEntradas")).to_contain_text("me sentí escuchado")
    assert pagina.errores == []


def test_reto_y_carta_al_futuro(pagina, servidor):
    crear_cuenta(pagina, servidor)
    responder_pregunta_del_dia(pagina)
    pagina.goto(servidor + "/#cuidarte")
    expect(pagina.locator("#retoTexto")).not_to_have_text(re.compile("Cargando"))
    pagina.click("#retoCumplir")
    expect(pagina.locator("#retoCumplir")).to_have_attribute("aria-pressed", "true")
    expect(pagina.locator("#medallasRetos .medalla.ganada")).to_have_count(1)

    pagina.fill("#cartaTexto", "Querido yo del futuro: ojalá sigas cuidándote.")
    pagina.check('input[name="meses"][value="6"]')
    pagina.click('#formCarta button[type="submit"]')
    expect(pagina.locator("#listaCartas")).to_contain_text("Se abre el")
    # El texto no aparece en ningún lado antes de tiempo
    expect(pagina.locator("#listaCartas")).not_to_contain_text("ojalá sigas")
    assert pagina.errores == []


def test_perfil_muestra_resumen_semanal(pagina, servidor):
    crear_cuenta(pagina, servidor)
    responder_pregunta_del_dia(pagina, "feliz")
    pagina.goto(servidor + "/perfil")
    expect(pagina.locator("#frasesSemana")).to_contain_text("primera semana")
    expect(pagina.locator("#frasesSemana")).to_contain_text("feliz")
    expect(pagina.locator("#patrones")).to_contain_text("etiquetas")
    assert pagina.errores == []


def test_los_20_juegos_abren_sin_errores(pagina, servidor):
    crear_cuenta(pagina, servidor)
    responder_pregunta_del_dia(pagina)
    pagina.goto(servidor + "/#juegos")
    for juego in JUEGOS:
        pagina.click(f'.tab[data-juego="{juego}"]')
        lienzo = pagina.locator(f"#lienzo-{juego}")
        expect(lienzo).to_be_visible()
        caja = lienzo.bounding_box()
        pagina.mouse.click(caja["x"] + caja["width"] * 0.4, caja["y"] + caja["height"] * 0.6)
        pagina.wait_for_timeout(150)
    assert pagina.errores == []


@pytest.mark.parametrize("tema", ["claro", "oscuro"])
def test_accesibilidad_web(pagina, servidor, tema):
    pagina.goto(servidor + "/login")
    pagina.evaluate(f"localStorage.setItem('tema', '{tema}')")
    pagina.reload()
    assert revisar_accesibilidad(pagina) == [], "Inicio de sesión"
    crear_cuenta(pagina, servidor)
    responder_pregunta_del_dia(pagina)
    for ruta in ["/", "/perfil"]:
        pagina.goto(servidor + ruta)
        pagina.wait_for_load_state("networkidle")
        assert revisar_accesibilidad(pagina) == [], ruta


def test_navegacion_con_teclado(pagina, servidor):
    crear_cuenta(pagina, servidor)
    # Al abrirse la pregunta del día, el foco entra en la ventana
    expect(pagina.locator("#modalCheckin")).to_be_visible()
    pagina.wait_for_function("document.getElementById('modalCheckin').contains(document.activeElement)")
    responder_pregunta_del_dia(pagina)
    # Al cerrarse, el foco no se pierde
    assert pagina.evaluate("document.activeElement !== document.body")
    pagina.reload()
    pagina.keyboard.press("Tab")
    assert pagina.evaluate("document.activeElement.textContent.trim()") == "Saltar al contenido"
    pagina.keyboard.press("Enter")
    assert pagina.evaluate("document.activeElement.id") == "contenido"


# ===================== App del celular (sin servidor) =====================
@pytest.fixture
def celular(navegador):
    ctx = navegador.new_context(viewport={"width": 390, "height": 844}, bypass_csp=True, locale="es-MX",
                                reduced_motion="reduce")
    pg = ctx.new_page()
    pg.errores = []
    pg.on("pageerror", lambda e: pg.errores.append(str(e)))
    yield pg
    ctx.close()


def abrir_app(pg, url):
    pg.goto(url + "/index.html")
    pg.fill('#formBienvenida [name="nombre"]', "Alexis")
    pg.click('#formBienvenida button[type="submit"]')
    responder_pregunta_del_dia(pg)


def test_app_funciona_sola(celular, servidor_app):
    abrir_app(celular, servidor_app)
    celular.click("#retoCumplir")
    expect(celular.locator("#retoCumplir")).to_have_attribute("aria-pressed", "true")
    celular.click('.barra-tabs [data-ir="diario"]')
    celular.click('.segmentado [data-sub="cartas"]')
    celular.fill("#cartaTexto", "Hola, yo del futuro.")
    celular.click('#formCarta button[type="submit"]')
    expect(celular.locator("#listaCartas")).to_contain_text("Se abre el")
    celular.click('.barra-tabs [data-ir="perfil"]')
    expect(celular.locator("#frasesSemana")).to_contain_text("primera semana")
    expect(celular.locator("#frasesSemana")).to_contain_text("1 reto")
    assert celular.errores == []


@pytest.mark.parametrize("tema", ["claro", "oscuro"])
def test_accesibilidad_app(celular, servidor_app, tema):
    celular.goto(servidor_app + "/index.html")
    celular.evaluate(f"localStorage.setItem('tema', '{tema}')")
    abrir_app(celular, servidor_app)
    for pantalla in ["inicio", "diario", "calma", "juegos", "perfil"]:
        celular.click(f'.barra-tabs [data-ir="{pantalla}"]')
        celular.wait_for_timeout(300)
        assert revisar_accesibilidad(celular) == [], pantalla
