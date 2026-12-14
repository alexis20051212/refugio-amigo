// ============ Jardín emocional: la planta crece con cada día que registras ============
// Escucha el evento "racha" (patrón Observer) que mandan la página o la app.
const SVG_NS = "http://www.w3.org/2000/svg";
let ultimaRacha = null;

function etapaJardin(n) {
  if (n === 0) return ["Semilla", "Registra cómo te sientes hoy para plantarla."];
  if (n < 3) return ["Brote", `${3 - n === 1 ? "Falta 1 día" : `Faltan ${3 - n} días`} para tu primera flor.`];
  const faltan = m => `${m === 1 ? "Falta 1 día" : `Faltan ${m} días`}`;
  if (n < 7) return ["Plántula con flor", `${faltan(7 - n)} para que sea una planta grande.`];
  if (n < 14) return ["Planta", `${faltan(14 - n)} para que lleguen las mariposas.`];
  if (n < 30) return ["Planta floreciente", `${faltan(30 - n)} para que salga el sol en tu jardín.`];
  return ["Jardín en plenitud", "Tu constancia hizo crecer algo hermoso."];
}

function dibujarJardin(r) {
  const svg = document.getElementById("jardin");
  if (!svg) return;
  const n = r.total_dias;
  const colores = (r.recientes.length ? r.recientes : ["tranquilo"]).map(e => EMOCIONES[e]?.color || "#C9B8E8");
  const alto = n === 0 ? 0 : Math.min(40 + n * 9, 175);
  const base = 238;
  const tope = base - alto;
  let html = "";

  if (n >= 30) html += `<g class="sol"><circle cx="250" cy="50" r="22"/>${[0, 45, 90, 135, 180, 225, 270, 315].map(a => `<line x1="250" y1="50" x2="${250 + Math.cos(a * Math.PI / 180) * 36}" y2="${50 + Math.sin(a * Math.PI / 180) * 36}"/>`).join("")}</g>`;

  if (n === 0) {
    html += `<ellipse class="semilla" cx="150" cy="232" rx="9" ry="6"/>`;
  } else {
    html += `<path class="tallo" d="M150 ${base} C ${150 - 12} ${base - alto * 0.4}, ${150 + 14} ${base - alto * 0.7}, 150 ${tope}" pathLength="1"/>`;
    const hojas = Math.min(n, 12);
    for (let i = 0; i < hojas; i++) {
      const y = base - 18 - (i * (alto - 30)) / Math.max(hojas, 1);
      const lado = i % 2 === 0 ? -1 : 1;
      html += `<g class="hoja" style="--i:${i}" transform="translate(150 ${y.toFixed(1)}) scale(${lado} 1)">
        <path d="M0 0 C 10 -14, 30 -14, 38 -4 C 28 4, 12 6, 0 0 Z"/><path class="vena" d="M2 -1 C 14 -6, 24 -6, 34 -4"/></g>`;
    }
    const flores = n >= 3 ? Math.min(1 + Math.floor((n - 3) / 3), 6) : 0;
    const posiciones = [[150, tope], [118, tope + 34], [182, tope + 30], [104, tope + 72], [196, tope + 66], [150, tope + 50]];
    for (let i = 0; i < flores; i++) {
      const [x, y] = posiciones[i];
      const c = colores[i % colores.length];
      if (i > 0) html += `<path class="rama" d="M150 ${y + 14} Q ${(150 + x) / 2} ${y + 10}, ${x} ${y}"/>`;
      html += `<g class="flor" style="--i:${i}" transform="translate(${x} ${y})">
        ${[0, 72, 144, 216, 288].map(a => `<ellipse rx="7" ry="12" fill="${c}" transform="rotate(${a}) translate(0 -10)"/>`).join("")}
        <circle r="6" class="centro-flor"/></g>`;
    }
    if (n >= 14) html += `<g class="mariposa" transform="translate(70 90)"><ellipse rx="10" ry="7" cx="-8" fill="${colores[0]}"/><ellipse rx="10" ry="7" cx="8" fill="${colores[1 % colores.length]}"/><rect x="-1.5" y="-8" width="3" height="16" rx="1.5"/></g>`;
  }
  html += `<ellipse class="tierra" cx="150" cy="${base + 2}" rx="56" ry="9"/>
    <path class="maceta" d="M92 ${base} L208 ${base} L196 290 L104 290 Z"/>
    <rect class="maceta-borde" x="86" y="${base - 4}" width="128" height="14" rx="7"/>`;
  svg.innerHTML = html;

  const [etapa, siguiente] = etapaJardin(n);
  document.getElementById("jardinTexto").innerHTML =
    `<strong>${etapa}</strong> · ${n} ${n === 1 ? "día" : "días"} cuidándote en total.<br><span>${siguiente}</span>`;
}

window.addEventListener("racha", e => { ultimaRacha = e.detail; dibujarJardin(e.detail); });


// Al abrir la pestaña del jardín, la planta vuelve a crecer con su animación
document.querySelector('.tab[data-juego="jardin"]')?.addEventListener("click", () => {
  if (ultimaRacha) dibujarJardin(ultimaRacha);
});
