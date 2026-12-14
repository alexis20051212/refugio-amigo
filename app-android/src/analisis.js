// ============ Retos, cartas, resumen semanal y etiquetas (igual que en la web) ============
// Es la misma lógica que app/servicios/retos_service.py, cartas_service.py y analisis_service.py.
import datos from "./datos.json";
import { diaISO, sumarDias } from "./logica.js";

const EMOCIONES = datos.emociones, ETIQUETAS = datos.etiquetas;
export const RETOS = datos.retos;
export const MEDALLAS_RETOS = datos.medallas_retos;
const DIAS_PLURAL = datos.dias_plural;
export const MAX_CAMBIOS = 2;
const RETOS_POR_ID = Object.fromEntries(RETOS.map(r => [r.id, r]));

// ---------- Retos ----------
export function fnv(texto) {
  let h = 0x811c9dc5;
  for (const b of new TextEncoder().encode(texto)) { h ^= b; h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}
export const retoPropuesto = dia => RETOS[fnv(dia) % RETOS.length].id;

export function estadoReto(retos, dia = diaISO()) {
  const fila = retos.find(r => r.dia === dia);
  const id = fila && RETOS_POR_ID[fila.reto] ? fila.reto : retoPropuesto(dia);
  const total = retos.filter(r => r.cumplido).length;
  return {
    dia, reto: RETOS_POR_ID[id], cumplido: !!fila?.cumplido, cambios: fila?.cambios || 0,
    cambios_restantes: MAX_CAMBIOS - (fila?.cambios || 0), total,
    medallas: MEDALLAS_RETOS.map(m => ({ ...m, ganada: total >= m.retos })),
    siguiente: MEDALLAS_RETOS.find(m => total < m.retos) || null,
  };
}
export function otroReto(actual) {
  const opciones = RETOS.filter(r => r.id !== actual);
  return opciones[Math.floor(Math.random() * opciones.length)].id;
}

// ---------- Cartas ----------
export function sumarMeses(iso, meses) {
  const [a, m, d] = iso.split("-").map(Number);
  const total = m - 1 + meses, anio = a + Math.floor(total / 12), mes = (total % 12) + 1;
  const ultimo = new Date(anio, mes, 0).getDate();
  return `${anio}-${String(mes).padStart(2, "0")}-${String(Math.min(d, ultimo)).padStart(2, "0")}`;
}
export function diasEntre(desde, hasta) {
  const f = s => { const [a, m, d] = s.split("-").map(Number); return Date.UTC(a, m - 1, d); };
  return Math.round((f(hasta) - f(desde)) / 86400000);
}

// ---------- Resumen semanal ----------
const valor = e => EMOCIONES[e]?.valor ?? null;
const promedio = v => (v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 100) / 100 : null);
const masComun = lista => {
  const c = {};
  lista.forEach(x => (c[x] = (c[x] || 0) + 1));
  // En empate gana el que apareció primero (igual que Counter.most_common en Python)
  return Object.entries(c).reduce((m, x) => (x[1] > m[1] ? x : m));
};
const diaSemana = iso => { const [a, m, d] = iso.split("-").map(Number); return (new Date(a, m - 1, d).getDay() + 6) % 7; };

export function resumenSemanal(registros, diasRetos, diasGratitud, hoy = diaISO()) {
  const inicio = sumarDias(hoy, -6), inicioAnt = sumarDias(hoy, -13);
  const esta = registros.filter(r => r.fecha.slice(0, 10) >= inicio && r.fecha.slice(0, 10) <= hoy && EMOCIONES[r.emocion]);
  const anterior = registros.filter(r => r.fecha.slice(0, 10) >= inicioAnt && r.fecha.slice(0, 10) < inicio && EMOCIONES[r.emocion]);
  const retos = new Set(diasRetos.filter(d => d >= inicio && d <= hoy)).size;
  const gratitud = new Set(diasGratitud.filter(d => d >= inicio && d <= hoy)).size;
  const datosR = {
    desde: inicio, hasta: hoy, dias: new Set(esta.map(r => r.fecha.slice(0, 10))).size,
    promedio: promedio(esta.map(r => valor(r.emocion))), promedio_anterior: promedio(anterior.map(r => valor(r.emocion))),
    retos, gratitud, frecuente: null, tono: "sin_datos",
  };
  if (!esta.length) {
    const frases = ["Esta semana no registraste cómo te sentiste. Cuando lo hagas, aquí verás tu resumen."];
    if (retos) frases.push(`Aun así cumpliste ${retos} ${retos === 1 ? "reto" : "retos"} de autocuidado. ¡Bien!`);
    return { frases, datos: datosR };
  }
  const frases = [];
  const p = datosR.promedio, pa = datosR.promedio_anterior;
  if (pa == null) { datosR.tono = "inicio"; frases.push("Esta es tu primera semana con registros. ¡Qué buen comienzo!"); }
  else if (p - pa >= 0.4) { datosR.tono = "mejor"; frases.push("Esta semana tu ánimo estuvo mejor que la semana pasada."); }
  else if (pa - p >= 0.4) { datosR.tono = "bajo"; frases.push("Esta semana tu ánimo estuvo más bajo que la semana pasada. Está bien tener semanas así; sé amable contigo."); }
  else { datosR.tono = "igual"; frases.push("Tu ánimo estuvo parecido al de la semana pasada."); }
  frases.push(`Registraste cómo te sentías ${datosR.dias} de 7 días.`);
  const [emocion, veces] = masComun(esta.map(r => r.emocion));
  datosR.frecuente = { emocion, veces };
  frases.push(`La emoción que más apareció fue ${EMOCIONES[emocion].nombre.toLowerCase()} (${veces} ${veces === 1 ? "vez" : "veces"}).`);

  const porDia = {}, fechas = {};
  registros.filter(r => EMOCIONES[r.emocion] && r.fecha.slice(0, 10) >= sumarDias(hoy, -55)).forEach(r => {
    const d = diaSemana(r.fecha.slice(0, 10));
    (porDia[d] ||= []).push(valor(r.emocion));
    (fechas[d] ||= new Set()).add(r.fecha.slice(0, 10));
  });
  const proms = Object.fromEntries(Object.entries(porDia).filter(([d]) => fechas[d].size >= 2)
    .map(([d, v]) => [d, v.reduce((a, b) => a + b, 0) / v.length]));
  const claves = Object.keys(proms);
  if (claves.length >= 3) {
    const peor = claves.reduce((a, b) => (proms[b] < proms[a] ? b : a));
    const mejor = claves.reduce((a, b) => (proms[b] > proms[a] ? b : a));
    if (proms[mejor] - proms[peor] >= 0.5) {
      frases.push(`Los ${DIAS_PLURAL[peor]} suelen ser tus días más difíciles y los ${DIAS_PLURAL[mejor]}, tus mejores días.`);
    }
  }
  if (retos) frases.push(`Cumpliste ${retos} ${retos === 1 ? "reto" : "retos"} de autocuidado.`);
  if (gratitud) frases.push(`Anotaste cosas buenas ${gratitud} ${gratitud === 1 ? "día" : "días"}.`);
  return { frases, datos: datosR };
}

// ---------- Etiquetas y emociones ----------
export const MIN_NOTAS_ETIQUETA = 3;
export function patronesEtiquetas(entradas, registros, hoy = diaISO()) {
  const desde = sumarDias(hoy, -120);
  const delDia = {};
  registros.filter(r => EMOCIONES[r.emocion]).forEach(r => (delDia[r.fecha.slice(0, 10)] ||= []).push(r.emocion));
  const porEtiqueta = {};
  entradas.filter(n => n.fecha.slice(0, 10) >= desde && (n.etiquetas || []).length).forEach(n => {
    let emocion = EMOCIONES[n.emocion] ? n.emocion : null;
    if (!emocion && delDia[n.fecha.slice(0, 10)]) emocion = masComun(delDia[n.fecha.slice(0, 10)])[0];
    if (!emocion) return;
    n.etiquetas.forEach(et => { if (ETIQUETAS[et]) (porEtiqueta[et] ||= []).push(emocion); });
  });
  const general = promedio(Object.values(porEtiqueta).flat().map(valor));
  return Object.entries(porEtiqueta).filter(([, l]) => l.length >= MIN_NOTAS_ETIQUETA).map(([et, lista]) => {
    const [emocion, veces] = masComun(lista);
    const prom = promedio(lista.map(valor)), nombre = ETIQUETAS[et];
    let frase = veces / lista.length >= 0.4
      ? `Cuando escribes sobre ${nombre.toLowerCase()}, sueles sentirte ${EMOCIONES[emocion].nombre.toLowerCase()}.`
      : `Tus notas sobre ${nombre.toLowerCase()} tienen emociones muy variadas.`;
    if (general != null && prom - general >= 0.6) frase += " Suelen ser de tus días más bonitos.";
    else if (general != null && general - prom >= 0.6) frase += " Suelen ser días más difíciles que tu promedio.";
    return { etiqueta: et, nombre, notas: lista.length, emocion, veces, promedio: prom, frase };
  }).sort((a, b) => b.notas - a.notas);
}
