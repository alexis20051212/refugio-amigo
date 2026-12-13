"""
Política de contraseñas seguras.
Cada regla es un objeto independiente (patrón Strategy / Specification):
para agregar una regla nueva solo se añade a la lista REGLAS.
"""
import hashlib
import logging
import re

import requests

log = logging.getLogger("seguridad")

LONGITUD_MINIMA = 12
LONGITUD_MAXIMA = 128

# Contraseñas que aparecen en casi todas las listas de filtraciones
COMUNES = {
    "123456789012", "contraseña123", "contrasena123", "password1234", "qwertyuiop12",
    "iloveyou1234", "admin1234567", "teamo1234567", "mexico123456", "aguascalientes",
    "123456789abc", "abc123456789", "passw0rd1234", "1q2w3e4r5t6y", "qwerty123456",
    "holamundo123", "princesa1234", "superman1234", "futbol123456", "america12345",
}
SECUENCIAS = ["0123456789", "abcdefghijklmnopqrstuvwxyz", "qwertyuiop", "asdfghjkl", "zxcvbnm"]


def _tiene_secuencia(p, largo=4):
    p = p.lower()
    for s in SECUENCIAS:
        for i in range(len(s) - largo + 1):
            trozo = s[i:i + largo]
            if trozo in p or trozo[::-1] in p:
                return True
    return False


class Regla:
    mensaje = ""

    def cumple(self, password, contexto):
        raise NotImplementedError


class Longitud(Regla):
    mensaje = f"Usa entre {LONGITUD_MINIMA} y {LONGITUD_MAXIMA} caracteres"
    def cumple(self, p, c): return LONGITUD_MINIMA <= len(p) <= LONGITUD_MAXIMA


class Minuscula(Regla):
    mensaje = "Incluye al menos una letra minúscula"
    def cumple(self, p, c): return bool(re.search(r"[a-zñáéíóú]", p))


class Mayuscula(Regla):
    mensaje = "Incluye al menos una letra mayúscula"
    def cumple(self, p, c): return bool(re.search(r"[A-ZÑÁÉÍÓÚ]", p))


class Numero(Regla):
    mensaje = "Incluye al menos un número"
    def cumple(self, p, c): return bool(re.search(r"\d", p))


class Simbolo(Regla):
    mensaje = "Incluye al menos un símbolo (por ejemplo ! ? # $ % &)"
    def cumple(self, p, c): return bool(re.search(r"[^A-Za-z0-9ñÑáéíóúÁÉÍÓÚ\s]", p))


class SinRepeticiones(Regla):
    mensaje = "No repitas el mismo carácter 3 veces seguidas"
    def cumple(self, p, c): return not re.search(r"(.)\1\1", p)


class SinSecuencias(Regla):
    mensaje = "Evita secuencias como 1234, abcd o qwer"
    def cumple(self, p, c): return not _tiene_secuencia(p)


class NoComun(Regla):
    mensaje = "Esa contraseña es demasiado común"
    def cumple(self, p, c): return p.lower() not in COMUNES


class SinDatosPersonales(Regla):
    mensaje = "No uses tu nombre ni tu correo en la contraseña"

    def cumple(self, p, c):
        p = p.lower()
        partes = [c.get("nombre", ""), c.get("correo", "").split("@")[0]]
        palabras = [w for parte in partes for w in re.split(r"[\s._\-+]+", parte.lower()) if len(w) >= 3]
        return not any(w in p for w in palabras)


REGLAS = [Longitud(), Minuscula(), Mayuscula(), Numero(), Simbolo(),
          SinRepeticiones(), SinSecuencias(), NoComun(), SinDatosPersonales()]


def esta_filtrada(password):
    """
    Revisa si la contraseña apareció en filtraciones públicas (Have I Been Pwned).
    Usa k-anonimato: solo se envían los primeros 5 caracteres del hash SHA-1,
    así la contraseña nunca sale de tu servidor.
    Si el servicio no responde, no bloquea el registro.
    """
    sha1 = hashlib.sha1(password.encode("utf-8")).hexdigest().upper()
    prefijo, sufijo = sha1[:5], sha1[5:]
    try:
        r = requests.get(f"https://api.pwnedpasswords.com/range/{prefijo}",
                         headers={"Add-Padding": "true"}, timeout=3)
        r.raise_for_status()
    except requests.RequestException:
        log.warning("No se pudo consultar Have I Been Pwned; se omite la verificación")
        return False
    for linea in r.text.splitlines():
        h, _, veces = linea.partition(":")
        if h == sufijo and int(veces or 0) > 0:
            return True
    return False


def validar_password(password, nombre="", correo="", revisar_filtraciones=False):
    """Devuelve la lista de problemas. Lista vacía = contraseña aceptada."""
    password = password or ""
    contexto = {"nombre": nombre or "", "correo": correo or ""}
    errores = [r.mensaje for r in REGLAS if not r.cumple(password, contexto)]
    if not errores and revisar_filtraciones and esta_filtrada(password):
        errores.append("Esta contraseña apareció en filtraciones de datos. Elige otra.")
    return errores
