"""
Copia el catálogo de emociones, etiquetas, medallas y retos a la app del celular
(app-android/src/datos.json), así las dos usan una sola fuente: app/datos/emociones.py.

Uso:  python exportar_datos_app.py
"""
import json
from pathlib import Path

from app.datos.emociones import DIAS_PLURAL, EMOCIONES, ETIQUETAS, MEDALLAS, MEDALLAS_RETOS, RETOS

DESTINO = Path(__file__).parent / "app-android" / "src" / "datos.json"


def datos():
    return {"emociones": EMOCIONES, "etiquetas": ETIQUETAS, "medallas": MEDALLAS,
            "retos": RETOS, "medallas_retos": MEDALLAS_RETOS, "dias_plural": DIAS_PLURAL}


if __name__ == "__main__":
    DESTINO.write_text(json.dumps(datos(), ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"Listo: {DESTINO}")
