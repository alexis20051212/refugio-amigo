"""Funciones de ayuda para las pruebas de pantallas."""
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[2]
AXE = (RAIZ / "tests" / "vendor" / "axe.min.js").read_text(encoding="utf-8")
CONTRASENA = "Nube-Tranquila#58Zq"

_contador = iter(range(10_000))


def crear_cuenta(pg, servidor, nombre="Alexis"):
    """Crea una cuenta desde la pantalla de registro, como lo haría una persona."""
    correo = f"persona{next(_contador)}@correo.com"
    pg.goto(servidor + "/login")
    pg.click('[data-vista="registro"]')
    f = pg.locator("#formRegistro")
    f.locator('[name="nombre"]').fill(nombre)
    f.locator('[name="correo"]').fill(correo)
    f.locator('[name="password"]').fill(CONTRASENA)
    f.locator('[name="password2"]').fill(CONTRASENA)
    f.locator('[name="acepta"]').check()
    f.locator('button[type="submit"]').click()
    pg.wait_for_url(servidor + "/")
    return correo


def revisar_accesibilidad(pg):
    """Corre axe-core (reglas WCAG 2.1 A y AA) y devuelve los problemas encontrados."""
    pg.add_script_tag(content=AXE)
    r = pg.evaluate("axe.run(document, {runOnly: {type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']}})")
    return [f"{v['id']} ({v['impact']}): {v['help']} -> {[n['target'][0] for n in v['nodes'][:3]]}" for v in r["violations"]]
