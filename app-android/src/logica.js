// ============ Lógica de emociones: racha, historial y gráfica ============
import datos from "./datos.json";

export const EMOCIONES = datos.emociones;
export const ETIQUETAS = datos.etiquetas;
export const MEDALLAS = datos.medallas;

const p2 = n => String(n).padStart(2, "0");
export const diaISO = (d = new Date()) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const fechaHora = (d = new Date()) => `${diaISO(d)} ${p2(d.getHours())}:${p2(d.getMinutes())}`;
export const sumarDias = (iso, n) => { const [a, m, d] = iso.split("-").map(Number); return diaISO(new Date(a, m - 1, d + n)); };

export function calcularRacha(diasISO, hoy = diaISO()) {
  const dias = new Set(diasISO);
  let actual = 0;
  let cursor = dias.has(hoy) ? hoy : sumarDias(hoy, -1);
  while (dias.has(cursor)) { actual++; cursor = sumarDias(cursor, -1); }
  let mejor = 0, seguidos = 0, anterior = null;
  for (const d of [...dias].sort()) {
    seguidos = anterior && sumarDias(anterior, 1) === d ? seguidos + 1 : 1;
    mejor = Math.max(mejor, seguidos);
    anterior = d;
  }
  return { actual, mejor };
}

export function racha(registros) {
  const dias = [...new Set(registros.map(r => r.fecha.slice(0, 10)))].sort();
  const { actual, mejor } = calcularRacha(dias);
  return {
    actual, mejor,
    total_dias: dias.length,
    hoy: dias.includes(diaISO()),
    medallas: MEDALLAS.map(m => ({ ...m, ganada: mejor >= m.dias })),
    siguiente: MEDALLAS.find(m => actual < m.dias) || null,
    recientes: [...registros].sort((a, b) => b.fecha.localeCompare(a.fecha)).slice(0, 12).map(r => r.emocion),
  };
}

export function resumenSemana(registros) {
  const desde = sumarDias(diaISO(), -6);
  const r = Object.fromEntries(Object.keys(EMOCIONES).map(k => [k, 0]));
  registros.filter(x => x.fecha.slice(0, 10) >= desde).forEach(x => { if (x.emocion in r) r[x.emocion]++; });
  return r;
}

export function historialMes(registros, entradas, gratitud, mes) {
  const dias = {};
  const dia = d => (dias[d] ||= { emociones: [], notas: [] });
  registros.filter(r => r.fecha.startsWith(mes)).sort((a, b) => a.fecha.localeCompare(b.fecha))
    .forEach(r => dia(r.fecha.slice(0, 10)).emociones.push({ emocion: r.emocion, intensidad: r.intensidad, hora: r.fecha.slice(11, 16) }));
  entradas.filter(n => n.fecha.startsWith(mes)).sort((a, b) => a.fecha.localeCompare(b.fecha))
    .forEach(n => dia(n.fecha.slice(0, 10)).notas.push({ ...n, hora: n.fecha.slice(11, 16) }));
  gratitud.filter(g => g.dia.startsWith(mes)).forEach(g => { dia(g.dia).gratitud = g.cosas.filter(Boolean); });
  for (const d of Object.values(dias)) {
    const v = d.emociones.map(e => EMOCIONES[e.emocion]?.valor).filter(Boolean);
    d.promedio = v.length ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null;
  }
  return dias;
}

export function tendencia(registros, dias = 30) {
  const hoy = diaISO();
  const desde = sumarDias(hoy, -(dias - 1));
  const porDia = {};
  registros.filter(r => r.fecha.slice(0, 10) >= desde && EMOCIONES[r.emocion])
    .forEach(r => (porDia[r.fecha.slice(0, 10)] ||= []).push(EMOCIONES[r.emocion].valor));
  return Array.from({ length: dias }, (_, i) => {
    const d = sumarDias(desde, i), v = porDia[d];
    return { dia: d, valor: v ? +(v.reduce((a, b) => a + b, 0) / v.length).toFixed(2) : null };
  });
}

export function buscarNotas(entradas, { q = "", etiqueta = "", desde = "", hasta = "" } = {}) {
  const t = q.trim().toLowerCase();
  return entradas
    .filter(n => (!t || n.texto.toLowerCase().includes(t))
      && (!etiqueta || (n.etiquetas || []).includes(etiqueta))
      && (!desde || n.fecha.slice(0, 10) >= desde)
      && (!hasta || n.fecha.slice(0, 10) <= hasta))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.id - a.id);
}
