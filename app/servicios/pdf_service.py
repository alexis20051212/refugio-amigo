"""
Exportar el historial de un mes a PDF (ReportLab).
Todo el texto que escribió el usuario se escapa antes de ponerlo en un Paragraph,
porque ReportLab interpreta etiquetas tipo <b> dentro del texto.
"""
from datetime import date, datetime
from io import BytesIO
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER
from reportlab.lib.pagesizes import letter
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.platypus import (KeepTogether, Paragraph, SimpleDocTemplate,
                                Spacer, Table, TableStyle)

from ..datos.emociones import EMOCIONES, ETIQUETAS
from . import emociones_service

MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto",
         "septiembre", "octubre", "noviembre", "diciembre"]
DIAS = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"]
LAVANDA = colors.HexColor("#A38BD4")
TEXTO = colors.HexColor("#4A4458")
SUAVE = colors.HexColor("#8A8398")


def _limpio(texto):
    """Escapa el texto y quita caracteres que la fuente del PDF no puede dibujar (como emojis)."""
    texto = "".join(c for c in (texto or "") if c in "\n\t" or c.encode("cp1252", "ignore"))
    return escape(texto).replace("\n", "<br/>")


def _estilos():
    base = getSampleStyleSheet()
    return {
        "titulo": ParagraphStyle("t", parent=base["Title"], textColor=LAVANDA, fontSize=22, spaceAfter=4),
        "sub": ParagraphStyle("s", parent=base["Normal"], textColor=SUAVE, alignment=TA_CENTER, spaceAfter=14),
        "h2": ParagraphStyle("h2", parent=base["Heading2"], textColor=TEXTO, spaceBefore=12, spaceAfter=6),
        "dia": ParagraphStyle("d", parent=base["Heading3"], textColor=LAVANDA, spaceBefore=10, spaceAfter=4),
        "normal": ParagraphStyle("n", parent=base["Normal"], textColor=TEXTO, fontSize=10, leading=14),
        "nota": ParagraphStyle("nota", parent=base["Normal"], textColor=TEXTO, fontSize=10, leading=14,
                               leftIndent=10, borderPadding=6, backColor=colors.HexColor("#F7F3FC"),
                               spaceBefore=4, spaceAfter=6),
        "suave": ParagraphStyle("su", parent=base["Normal"], textColor=SUAVE, fontSize=9, leading=12),
    }


def _pie(canvas, doc):
    canvas.saveState()
    canvas.setFont("Helvetica", 8)
    canvas.setFillColor(SUAVE)
    canvas.drawString(2 * cm, 1.2 * cm, "Refugio Amigo · Documento personal y confidencial")
    canvas.drawRightString(letter[0] - 2 * cm, 1.2 * cm, f"Página {doc.page}")
    canvas.restoreState()


def generar_pdf_mes(usuario, mes):
    datos = emociones_service.historial_mes(usuario["id"], mes)   # valida el mes
    anio, num = map(int, mes.split("-"))
    e = _estilos()
    historia = [
        Paragraph("Mi historial emocional", e["titulo"]),
        Paragraph(f"{_limpio(usuario['nombre'])} · {MESES[num - 1].capitalize()} {anio} · "
                  f"generado el {datetime.now().strftime('%d/%m/%Y')}", e["sub"]),
    ]

    # ---- Resumen ----
    conteo = {}
    for d in datos.values():
        for r in d["emociones"]:
            conteo[r["emocion"]] = conteo.get(r["emocion"], 0) + 1
    total = sum(conteo.values())
    promedios = [d["promedio"] for d in datos.values() if d.get("promedio")]
    animo = round(sum(promedios) / len(promedios), 1) if promedios else None

    historia.append(Paragraph("Resumen del mes", e["h2"]))
    resumen = [
        ["Días con registro", str(sum(1 for d in datos.values() if d["emociones"]))],
        ["Emociones anotadas", str(total)],
        ["Notas en el diario", str(sum(len(d["notas"]) for d in datos.values()))],
        ["Ánimo promedio (1 a 5)", str(animo) if animo else "Sin datos"],
    ]
    t = Table(resumen, colWidths=[8 * cm, 4 * cm])
    t.setStyle(TableStyle([
        ("TEXTCOLOR", (0, 0), (-1, -1), TEXTO),
        ("FONTNAME", (1, 0), (1, -1), "Helvetica-Bold"),
        ("ROWBACKGROUNDS", (0, 0), (-1, -1), [colors.HexColor("#F7F3FC"), colors.white]),
        ("TOPPADDING", (0, 0), (-1, -1), 6), ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
    ]))
    historia.append(t)

    if conteo:
        historia.append(Paragraph("Emociones del mes", e["h2"]))
        filas = [["Emoción", "Veces", "%"]]
        estilos = [
            ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
            ("TEXTCOLOR", (0, 0), (-1, -1), TEXTO),
            ("LINEBELOW", (0, 0), (-1, 0), 1, LAVANDA),
            ("TOPPADDING", (0, 0), (-1, -1), 5), ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ]
        for i, (k, n) in enumerate(sorted(conteo.items(), key=lambda x: -x[1]), start=1):
            filas.append([EMOCIONES[k]["nombre"], str(n), f"{round(n / total * 100)}%"])
            estilos.append(("BACKGROUND", (0, i), (0, i), colors.HexColor(EMOCIONES[k]["color"])))
        t = Table(filas, colWidths=[6 * cm, 3 * cm, 3 * cm])
        t.setStyle(TableStyle(estilos))
        historia.append(t)

    # ---- Día por día ----
    historia.append(Paragraph("Día por día", e["h2"]))
    if not datos:
        historia.append(Paragraph("Este mes no hay registros.", e["normal"]))
    for dia in sorted(datos):
        d = datos[dia]
        f = date.fromisoformat(dia)
        bloque = [Paragraph(f"{DIAS[f.weekday()].capitalize()} {f.day} de {MESES[f.month - 1]}", e["dia"])]
        if d["emociones"]:
            texto = " · ".join(f"{r['hora']} {EMOCIONES[r['emocion']]['nombre']} ({r['intensidad']}/10)"
                               for r in d["emociones"] if r["emocion"] in EMOCIONES)
            bloque.append(Paragraph(f"<b>Cómo me sentí:</b> {texto}", e["normal"]))
        if d.get("gratitud"):
            cosas = "; ".join(_limpio(c) for c in d["gratitud"])
            bloque.append(Paragraph(f"<b>Cosas buenas:</b> {cosas}", e["normal"]))
        for n in d["notas"]:
            etiquetas = ", ".join(ETIQUETAS.get(x, x) for x in n.get("etiquetas", []))
            cab = n["hora"] + (f" · {EMOCIONES[n['emocion']]['nombre']}" if n["emocion"] in EMOCIONES else "")
            cab += f" · {etiquetas}" if etiquetas else ""
            bloque.append(Paragraph(f"<font color='#8A8398' size='8'>{cab}</font><br/>{_limpio(n['texto'])}", e["nota"]))
        historia.append(KeepTogether(bloque))

    historia += [
        Spacer(1, 18),
        Paragraph("Este documento es personal. Si lo compartes con un profesional de la salud, "
                  "puede ayudarle a entender cómo te has sentido. "
                  "En México, la Línea de la Vida atiende gratis las 24 horas en el 800 911 2000.", e["suave"]),
    ]

    salida = BytesIO()
    doc = SimpleDocTemplate(salida, pagesize=letter, leftMargin=2 * cm, rightMargin=2 * cm,
                            topMargin=2 * cm, bottomMargin=2 * cm,
                            title=f"Historial emocional {mes}", author="Refugio Amigo")
    doc.build(historia, onFirstPage=_pie, onLaterPages=_pie)
    salida.seek(0)
    return salida
