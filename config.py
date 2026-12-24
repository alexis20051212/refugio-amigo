"""
Configuración por entorno.
Patrón: cada entorno es una clase que hereda de Config y cambia solo lo necesario.
"""
import os
import secrets
from datetime import timedelta

from dotenv import load_dotenv

load_dotenv()
BASE_DIR = os.path.dirname(os.path.abspath(__file__))


class Config:
    SECRET_KEY = os.getenv("SECRET_KEY")
    DB_PATH = os.getenv("DB_PATH", os.path.join(BASE_DIR, "instance", "refugio.db"))
    CARPETA_FOTOS = os.path.join(BASE_DIR, "instance", "fotos")   # fuera de /static: las fotos no son públicas
    URL_BASE = os.getenv("URL_BASE", "http://127.0.0.1:5000")

    # Sesiones y cookies
    PERMANENT_SESSION_LIFETIME = timedelta(days=7)
    SESSION_COOKIE_HTTPONLY = True                          # JavaScript no puede leer la cookie
    SESSION_COOKIE_SAMESITE = "Lax"                         # otros sitios no envían tu cookie en POST
    SESSION_COOKIE_SECURE = os.getenv("COOKIE_SEGURA", "0") == "1"   # ponlo en 1 cuando uses HTTPS
    SESSION_COOKIE_NAME = "refugio_sesion"

    # Archivos
    MAX_CONTENT_LENGTH = 3 * 1024 * 1024                    # 3 MB por petición

    # Seguridad de cuentas
    MAX_INTENTOS_LOGIN = 5                                  # después se bloquea la cuenta...
    MINUTOS_BLOQUEO = 15                                    # ...durante 15 minutos
    MINUTOS_TOKEN_RECUPERACION = 30
    VERIFICAR_FILTRACIONES = os.getenv("VERIFICAR_FILTRACIONES", "1") == "1"  # Have I Been Pwned
    VERIFICAR_CORREO = os.getenv("VERIFICAR_CORREO", "1") == "1"   # pedir confirmar el correo al registrarse
    HORAS_TOKEN_VERIFICACION = 24

    # Correo de contacto que aparece en el aviso de privacidad
    CORREO_CONTACTO = os.getenv("CORREO_CONTACTO", "")

    # Correos con acceso al panel de administrador (separados por coma)
    ADMIN_CORREOS = [c.strip().lower() for c in os.getenv("ADMIN_CORREOS", "").split(",") if c.strip()]

    # Recordatorio diario por correo
    RECORDATORIOS_ACTIVOS = os.getenv("RECORDATORIOS_ACTIVOS", "1") == "1"
    # "hilo": un hilo del servidor revisa cada minuto (tu computadora).
    # "externo": un servicio externo (GitHub Actions) llama a /tareas/ejecutar cada 15 min (PythonAnywhere gratis).
    MODO_TAREAS = os.getenv("MODO_TAREAS", "hilo")
    TAREAS_TOKEN = os.getenv("TAREAS_TOKEN", "")            # clave secreta para /tareas/ejecutar
    RESPALDOS_A_GUARDAR = int(os.getenv("RESPALDOS_A_GUARDAR", "7"))

    # Zona horaria para "hoy", rachas y recordatorios (los servidores en internet suelen estar en UTC)
    ZONA_HORARIA = os.getenv("ZONA_HORARIA", "America/Mexico_City")

    # Correo (si SMTP_HOST está vacío, el enlace de recuperación se muestra en la terminal)
    SMTP_HOST = os.getenv("SMTP_HOST", "")
    SMTP_PUERTO = int(os.getenv("SMTP_PUERTO", "587"))
    SMTP_USUARIO = os.getenv("SMTP_USUARIO", "")
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
    CORREO_REMITENTE = os.getenv("CORREO_REMITENTE", "Refugio Amigo <no-responder@refugio.local>")

    # APIs externas
    YOUTUBE_API_KEY = os.getenv("YOUTUBE_API_KEY", "")
    FREESOUND_API_KEY = os.getenv("FREESOUND_API_KEY", "")
    PIXABAY_API_KEY = os.getenv("PIXABAY_API_KEY", "")


class DesarrolloConfig(Config):
    DEBUG = True
    # En desarrollo se permite una clave temporal; en producción es obligatoria
    SECRET_KEY = Config.SECRET_KEY or secrets.token_hex(32)


class ProduccionConfig(Config):
    DEBUG = False
    SESSION_COOKIE_SECURE = True
    PREFERRED_URL_SCHEME = "https"
    DETRAS_DE_PROXY = True            # PythonAnywhere atiende el https y nos pasa la petición


class PruebasConfig(Config):
    TESTING = True
    SECRET_KEY = "clave-solo-para-pruebas"
    VERIFICAR_FILTRACIONES = False
    VERIFICAR_CORREO = False          # las pruebas que la necesitan la activan
    RECORDATORIOS_ACTIVOS = False
    SMTP_HOST = ""
    TAREAS_TOKEN = "token-de-pruebas-para-tareas"


CONFIGURACIONES = {
    "desarrollo": DesarrolloConfig,
    "produccion": ProduccionConfig,
    "pruebas": PruebasConfig,
}
