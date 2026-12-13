// ============ Exportar el mes a PDF (jsPDF, se genera en el celular) ============
import { jsPDF } from "jspdf";
import { EMOCIONES, ETIQUETAS, historialMes } from "./logica.js";

const MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const LAVANDA = [163, 139, 212], TEXTO = [74, 68, 88], SUAVE = [138, 131, 152];

// Quita caracteres que la fuente del PDF no puede dibujar (emojis)
const limpio = t => [...(t || "")].filter(c => c === "\n" || (c.codePointAt(0) >= 32 && c.codePointAt(0) <= 255) || "–—‘’“”…€".includes(c)).join("");

export function generarPdfMes({ nombre, registros, entradas, gratitud, mes }) {
  const datos = historialMes(registros, entradas, gratitud, mes);
  const [anio, num] = mes.split("-").map(Number);
  const doc = new jsPDF({ unit: "mm", format: "letter" });
  const M = 20, ANCHO = doc.internal.pageSize.getWidth() - M * 2, ALTO = doc.internal.pageSize.getHeight();
  let y = M;

  const pie = () => {
    doc.setFontSize(8); doc.setTextColor(...SUAVE);
    doc.text("Refugio Amigo · Documento personal y confidencial", M, ALTO - 10);
    doc.text(`Página ${doc.getNumberOfPages()}`, M + ANCHO, ALTO - 10, { align: "right" });
  };
  const espacio = alto => { if (y + alto > ALTO - 20) { pie(); doc.addPage(); y = M; } };
  const parrafo = (texto, { tam = 10, color = TEXTO, negrita = false, sangria = 0, interlineado = 5 } = {}) => {
    doc.setFont("helvetica", negrita ? "bold" : "normal"); doc.setFontSize(tam); doc.setTextColor(...color);
    for (const linea of doc.splitTextToSize(limpio(texto), ANCHO - sangria)) {
      espacio(interlineado); doc.text(linea, M + sangria, y); y += interlineado;
    }
  };

  // Encabezado
  doc.setFont("helvetica", "bold"); doc.setFontSize(22); doc.setTextColor(...LAVANDA);
  doc.text("Mi historial emocional", M + ANCHO / 2, y + 4, { align: "center" }); y += 12;
  parrafo(`${nombre} · ${MESES[num - 1][0].toUpperCase() + MESES[num - 1].slice(1)} ${anio} · generado el ${new Date().toLocaleDateString("es-MX")}`,
    { color: SUAVE, tam: 10 });
  y += 4;

  // Resumen
  const conteo = {};
  Object.values(datos).forEach(d => d.emociones.forEach(e => (conteo[e.emocion] = (conteo[e.emocion] || 0) + 1)));
  const total = Object.values(conteo).reduce((a, b) => a + b, 0);
  const prom = Object.values(datos).map(d => d.promedio).filter(Boolean);
  parrafo("Resumen del mes", { tam: 14, negrita: true, interlineado: 8 });
  [["Días con registro", Object.values(datos).filter(d => d.emociones.length).length],
   ["Emociones anotadas", total],
   ["Notas en el diario", Object.values(datos).reduce((a, d) => a + d.notas.length, 0)],
   ["Ánimo promedio (1 a 5)", prom.length ? (prom.reduce((a, b) => a + b, 0) / prom.length).toFixed(1) : "Sin datos"]]
    .forEach(([k, v], i) => {
      espacio(7);
      if (i % 2 === 0) { doc.setFillColor(247, 243, 252); doc.rect(M, y - 5, 120, 7, "F"); }
      doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...TEXTO); doc.text(String(k), M + 2, y);
      doc.setFont("helvetica", "bold"); doc.text(String(v), M + 118, y, { align: "right" }); y += 7;
    });
  y += 4;

  if (total) {
    parrafo("Emociones del mes", { tam: 14, negrita: true, interlineado: 8 });
    Object.entries(conteo).sort((a, b) => b[1] - a[1]).forEach(([k, n]) => {
      espacio(8);
      const e = EMOCIONES[k], pct = n / total;
      doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...TEXTO);
      doc.text(e.nombre, M, y);
      doc.setFillColor(241, 236, 247); doc.roundedRect(M + 35, y - 3.5, 90, 4, 2, 2, "F");
      const [r, g, b] = e.color.match(/\w\w/g).map(h => parseInt(h, 16));
      doc.setFillColor(r, g, b); doc.roundedRect(M + 35, y - 3.5, Math.max(4, 90 * pct), 4, 2, 2, "F");
      doc.text(`${n} (${Math.round(pct * 100)}%)`, M + 130, y);
      y += 8;
    });
    y += 2;
  }

  // Día por día
  parrafo("Día por día", { tam: 14, negrita: true, interlineado: 8 });
  const dias = Object.keys(datos).sort();
  if (!dias.length) parrafo("Este mes no hay registros.");
  for (const dia of dias) {
    const d = datos[dia], f = new Date(...dia.split("-").map((x, i) => (i === 1 ? x - 1 : +x)));
    espacio(14); y += 2;
    parrafo(`${DIAS[f.getDay()][0].toUpperCase() + DIAS[f.getDay()].slice(1)} ${f.getDate()} de ${MESES[f.getMonth()]}`,
      { tam: 12, negrita: true, color: LAVANDA, interlineado: 6 });
    if (d.emociones.length) parrafo("Cómo me sentí: " + d.emociones.map(e => `${e.hora} ${EMOCIONES[e.emocion]?.nombre || e.emocion} (${e.intensidad}/10)`).join(" · "));
    if (d.gratitud?.length) parrafo("Cosas buenas: " + d.gratitud.join("; "));
    for (const n of d.notas) {
      const cab = [n.hora, EMOCIONES[n.emocion]?.nombre, (n.etiquetas || []).map(t => ETIQUETAS[t] || t).join(", ")].filter(Boolean).join(" · ");
      y += 1; parrafo(cab, { tam: 8, color: SUAVE, sangria: 4, interlineado: 4 });
      parrafo(n.texto, { sangria: 4 });
    }
  }

  y += 6;
  parrafo("Este documento es personal. Si lo compartes con un profesional de la salud, puede ayudarle a entender cómo te has sentido. En México, la Línea de la Vida atiende gratis las 24 horas en el 800 911 2000.",
    { tam: 9, color: SUAVE, interlineado: 4.5 });
  pie();
  return doc.output("datauristring").split(",")[1];   // base64
}
