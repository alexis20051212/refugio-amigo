"""
Punto de entrada para servidores de producción (PythonAnywhere, Gunicorn, etc.).
En PythonAnywhere, el archivo WSGI de la pestaña Web solo necesita:

    import sys
    sys.path.insert(0, "/home/TU_USUARIO/refugio-amigo")
    from wsgi import application
"""
import os

from dotenv import load_dotenv

CARPETA = os.path.dirname(os.path.abspath(__file__))
load_dotenv(os.path.join(CARPETA, ".env"))          # el .env junto a este archivo, sin importar desde dónde se ejecute
os.environ.setdefault("ENTORNO", "produccion")

from app import create_app  # noqa: E402

application = create_app()
