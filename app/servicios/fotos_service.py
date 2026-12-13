"""
Fotos de perfil seguras:
- Pillow abre y vuelve a dibujar la imagen: si no es imagen real, se rechaza.
- Se limita el tamaño en píxeles (evita "bombas de descompresión").
- Al guardarla de nuevo como JPEG se eliminan los metadatos EXIF (como la ubicación GPS).
- El nombre del archivo es aleatorio y se guarda fuera de /static.
"""
import os
import secrets

from flask import current_app
from PIL import Image, UnidentifiedImageError

from ..repositorios import UsuarioRepositorio
from .auth_service import ErrorServicio

Image.MAX_IMAGE_PIXELS = 40_000_000
FORMATOS = {"JPEG", "PNG", "WEBP", "GIF"}


def guardar_foto(uid, archivo):
    if not archivo:
        raise ErrorServicio("Elige una imagen")
    try:
        img = Image.open(archivo.stream)
        if img.format not in FORMATOS:
            raise ErrorServicio("Usa una imagen JPG, PNG, WEBP o GIF")
        img.verify()
        archivo.stream.seek(0)
        img = Image.open(archivo.stream).convert("RGB")
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise ErrorServicio("El archivo no es una imagen válida")

    lado = min(img.size)
    x, y = (img.width - lado) // 2, (img.height - lado) // 2
    img = img.crop((x, y, x + lado, y + lado)).resize((400, 400), Image.LANCZOS)

    carpeta = current_app.config["CARPETA_FOTOS"]
    os.makedirs(carpeta, exist_ok=True)
    nombre = f"{secrets.token_hex(16)}.jpg"
    img.save(os.path.join(carpeta, nombre), "JPEG", quality=88)

    anterior = UsuarioRepositorio.por_id(uid)["foto"]
    UsuarioRepositorio.actualizar_foto(uid, nombre)
    if anterior:
        ruta = os.path.join(carpeta, os.path.basename(anterior))
        if os.path.exists(ruta):
            os.remove(ruta)
    return nombre
