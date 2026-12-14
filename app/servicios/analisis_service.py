"""
Resumen semanal y relación entre etiquetas y emociones.
Las funciones de cálculo son puras (reciben listas y devuelven frases), así se prueban fácil
y la app del celular usa exactamente la misma lógica (src/analisis.js).
"""
from collections import Counter, defaultdict
from datetime import date, timedelta

from ..datos.emociones import DIAS_PLURAL, EMOCIONES, ETIQUETAS
from ..repositorios import EntradaRepositorio, GratitudRepositorio, RegistroRepositorio, RetoRepositorio

UMBRAL_CAMBIO = 0.4        # diferencia de ánimo (escala 1 a 5) para decir "mejor" o "más bajo"
UMBRAL_DIA = 0.5           # diferencia entre el mejor y el peor día de la semana
MIN_NOTAS_ETIQUETA = 3


def _promedio(valores):
    return round(sum(valores) / len(valores), 2) if valores else None


def _valor(emocion):
    return EMOCIONES[emocion]["valor"] if emocion in EMOCIONES else None


def resumen_semanal(registros, dias_retos, dias_gratitud, hoy):
    """
    registros: [(emocion, "AAAA-MM-DD HH:MM"), ...] de las últimas 8 semanas.
    dias_retos / dias_gratitud: días ("AAAA-MM-DD") con reto cumplido / cosas buenas.
    """
    inicio = (hoy - timedelta(days=6)).isoformat()
    inicio_ant = (hoy - timedelta(days=13)).isoformat()
    hoy_iso = hoy.isoformat()
    esta = [(e, f) for e, f in registros if inicio <= f[:10] <= hoy_iso and e in EMOCIONES]
    anterior = [(e, f) for e, f in registros if inicio_ant <= f[:10] < inicio and e in EMOCIONES]
    retos = sum(1 for d in set(dias_retos) if inicio <= d <= hoy_iso)
    gratitud = sum(1 for d in set(dias_gratitud) if inicio <= d <= hoy_iso)

    datos = {"desde": inicio, "hasta": hoy_iso, "dias": len({f[:10] for _, f in esta}),
             "promedio": _promedio([_valor(e) for e, _ in esta]),
             "promedio_anterior": _promedio([_valor(e) for e, _ in anterior]),
             "retos": retos, "gratitud": gratitud, "frecuente": None, "tono": "sin_datos"}
    if not esta:
        frases = ["Esta semana no registraste cómo te sentiste. Cuando lo hagas, aquí verás tu resumen."]
        if retos:
            frases.append(f"Aun así cumpliste {retos} {'reto' if retos == 1 else 'retos'} de autocuidado. ¡Bien!")
        return {"frases": frases, "datos": datos}

    frases = []
    p, pa = datos["promedio"], datos["promedio_anterior"]
    if pa is None:
        datos["tono"] = "inicio"
        frases.append("Esta es tu primera semana con registros. ¡Qué buen comienzo!")
    elif p - pa >= UMBRAL_CAMBIO:
        datos["tono"] = "mejor"
        frases.append("Esta semana tu ánimo estuvo mejor que la semana pasada.")
    elif pa - p >= UMBRAL_CAMBIO:
        datos["tono"] = "bajo"
        frases.append("Esta semana tu ánimo estuvo más bajo que la semana pasada. Está bien tener semanas así; sé amable contigo.")
    else:
        datos["tono"] = "igual"
        frases.append("Tu ánimo estuvo parecido al de la semana pasada.")

    frases.append(f"Registraste cómo te sentías {datos['dias']} de 7 días.")
    emocion, veces = Counter(e for e, _ in esta).most_common(1)[0]
    datos["frecuente"] = {"emocion": emocion, "veces": veces}
    frases.append(f"La emoción que más apareció fue {EMOCIONES[emocion]['nombre'].lower()} "
                  f"({veces} {'vez' if veces == 1 else 'veces'}).")

    # Días de la semana: promedio por día, contando solo días que tengan al menos 2 fechas distintas
    por_dia = defaultdict(list)
    fechas_por_dia = defaultdict(set)
    hace_8_semanas = (hoy - timedelta(days=55)).isoformat()
    for e, f in registros:
        if e in EMOCIONES and f[:10] >= hace_8_semanas:
            d = date.fromisoformat(f[:10])
            por_dia[d.weekday()].append(_valor(e))
            fechas_por_dia[d.weekday()].add(f[:10])
    # De lunes a domingo, así un empate se resuelve igual que en la app
    promedios = {k: sum(por_dia[k]) / len(por_dia[k]) for k in sorted(por_dia) if len(fechas_por_dia[k]) >= 2}
    if len(promedios) >= 3:
        peor = min(promedios, key=promedios.get)
        mejor = max(promedios, key=promedios.get)
        if promedios[mejor] - promedios[peor] >= UMBRAL_DIA:
            frases.append(f"Los {DIAS_PLURAL[peor]} suelen ser tus días más difíciles y "
                          f"los {DIAS_PLURAL[mejor]}, tus mejores días.")
            datos["dia_dificil"], datos["dia_mejor"] = peor, mejor

    if retos:
        frases.append(f"Cumpliste {retos} {'reto' if retos == 1 else 'retos'} de autocuidado.")
    if gratitud:
        frases.append(f"Anotaste cosas buenas {gratitud} {'día' if gratitud == 1 else 'días'}.")
    return {"frases": frases, "datos": datos}


def patrones_etiquetas(entradas, registros):
    """
    entradas: [(emocion o None, ["escuela", ...], "AAAA-MM-DD HH:MM"), ...]
    registros: [(emocion, fecha)] para saber cómo te sentías el día de una nota sin emoción.
    """
    del_dia = defaultdict(list)
    for e, f in registros:
        if e in EMOCIONES:
            del_dia[f[:10]].append(e)
    por_etiqueta = defaultdict(list)
    for emocion, etiquetas, fecha in entradas:
        if emocion not in EMOCIONES:
            dia = del_dia.get(fecha[:10])
            emocion = Counter(dia).most_common(1)[0][0] if dia else None
        if not emocion:
            continue
        for et in etiquetas:
            if et in ETIQUETAS:
                por_etiqueta[et].append(emocion)

    todas = [_valor(e) for lista in por_etiqueta.values() for e in lista]
    general = _promedio(todas)
    resultado = []
    for et, lista in por_etiqueta.items():
        if len(lista) < MIN_NOTAS_ETIQUETA:
            continue
        emocion, veces = Counter(lista).most_common(1)[0]
        promedio = _promedio([_valor(e) for e in lista])
        nombre = ETIQUETAS[et]
        if veces / len(lista) >= 0.4:
            frase = f"Cuando escribes sobre {nombre.lower()}, sueles sentirte {EMOCIONES[emocion]['nombre'].lower()}."
        else:
            frase = f"Tus notas sobre {nombre.lower()} tienen emociones muy variadas."
        if general is not None and promedio - general >= 0.6:
            frase += " Suelen ser de tus días más bonitos."
        elif general is not None and general - promedio >= 0.6:
            frase += " Suelen ser días más difíciles que tu promedio."
        resultado.append({"etiqueta": et, "nombre": nombre, "notas": len(lista), "emocion": emocion,
                          "veces": veces, "promedio": promedio, "frase": frase})
    resultado.sort(key=lambda x: -x["notas"])
    return resultado


# ---------- Versiones con datos del usuario ----------
def resumen_usuario(uid, hoy=None):
    hoy = hoy or date.today()
    desde = (hoy - timedelta(days=55)).isoformat()
    registros = [(r["emocion"], r["fecha"]) for r in RegistroRepositorio.desde(uid, desde)]
    semana = (hoy - timedelta(days=6)).isoformat()
    return resumen_semanal(registros, RetoRepositorio.dias_cumplidos_desde(uid, semana),
                           GratitudRepositorio.dias_desde(uid, semana), hoy)


def etiquetas_usuario(uid, hoy=None):
    hoy = hoy or date.today()
    desde = (hoy - timedelta(days=120)).isoformat()
    entradas = [(e["emocion"], [x for x in (e["etiquetas"] or "").split(",") if x], e["fecha"])
                for e in EntradaRepositorio.con_etiquetas_desde(uid, desde)]
    registros = [(r["emocion"], r["fecha"]) for r in RegistroRepositorio.desde(uid, desde)]
    patrones = patrones_etiquetas(entradas, registros)
    return {"patrones": patrones, "minimo": MIN_NOTAS_ETIQUETA}
