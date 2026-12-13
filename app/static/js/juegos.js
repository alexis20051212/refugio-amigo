// ============ Mini juegos emocionales ============

// ----- Pestañas -----
document.querySelectorAll(".tab").forEach(tab => tab.addEventListener("click", () => {
  document.querySelectorAll(".tab").forEach(t => t.classList.remove("activo"));
  document.querySelectorAll(".juego").forEach(j => j.classList.remove("activo"));
  tab.classList.add("activo");
  document.getElementById("juego-" + tab.dataset.juego).classList.add("activo");
}));

// ===== 1. Respira con la burbuja =====
let pararRespira = null, ciclos = 0;
const globoJuego = document.getElementById("burbujaRespira");
globoJuego.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); globoJuego.click(); } });
globoJuego.addEventListener("click", () => {
  const b = document.getElementById("burbujaRespira");
  const t = document.getElementById("textoRespira");
  if (pararRespira) {
    pararRespira(); pararRespira = null;
    t.textContent = "Toca el globo para seguir";
    return;
  }
  pararRespira = cicloRespiracion(b, t, () => {
    ciclos++;
    document.getElementById("ciclos").textContent = ciclos;
    if (ciclos % 3 === 0) toast(`${ciclos} ciclos. Tu cuerpo te lo agradece.`);
  });
});

// ===== 2. ¿Qué emoción es? =====
const SITUACIONES = [
  { s: "Ana se enteró de que su mejor amiga se va a vivir a otra ciudad.", r: "Triste", x: "Perder la cercanía con alguien querido suele provocar tristeza." },
  { s: "Luis tiene examen mañana y siente el estómago revuelto pensando que reprobará.", r: "Ansioso", x: "Preocuparse por algo que aún no pasa es ansiedad." },
  { s: "A Sofía le rompieron su proyecto a propósito.", r: "Enojado", x: "Cuando algo se siente injusto aparece el enojo." },
  { s: "Diego escucha un ruido extraño en su casa de noche.", r: "Asustado", x: "El miedo nos alerta ante un posible peligro." },
  { s: "Valeria recibió un mensaje de su amigo diciendo 'estoy orgulloso de ti'.", r: "Feliz", x: "Sentirse valorado genera alegría." },
  { s: "Marco está en la playa escuchando las olas después de terminar sus tareas.", r: "Tranquilo", x: "Sentirse seguro y sin pendientes trae calma." },
  { s: "A Paola nadie la invitó a la fiesta del grupo.", r: "Triste", x: "Sentirse excluido suele traer tristeza (y a veces enojo)." },
  { s: "Emiliano tiene que exponer frente a toda la clase en 5 minutos.", r: "Ansioso", x: "Los nervios antes de un reto son una forma de ansiedad." },
  { s: "Camila ganó el concurso de dibujo de la escuela.", r: "Feliz", x: "Lograr una meta produce alegría." },
  { s: "Iván no deja de pensar en la persona que conoció en el taller y sonríe cada vez que le escribe.", r: "Enamorado", x: "Pensar mucho en alguien y emocionarte al hablarle son señales de enamoramiento." },
  { s: "Fer recibió dos consejos opuestos y no sabe qué hacer.", r: "Confundido", x: "Cuando no tienes claro qué hacer o sentir, aparece la confusión." },
  { s: "Alguien se metió en la fila delante de Jorge sin pedir permiso.", r: "Enojado", x: "Cuando alguien cruza un límite sentimos enojo." },
];
const OPCIONES = ["Feliz", "Triste", "Enojado", "Asustado", "Ansioso", "Tranquilo", "Enamorado", "Confundido"];
let ronda = [], iRonda = 0, aciertos = 0;

function nuevaPartida() {
  ronda = [...SITUACIONES].sort(() => Math.random() - 0.5).slice(0, 6);
  iRonda = 0; aciertos = 0;
  mostrarSituacion();
}
function mostrarSituacion() {
  const q = ronda[iRonda];
  document.getElementById("progresoAdivina").style.width = (iRonda / ronda.length) * 100 + "%";
  document.getElementById("situacion").textContent = q.s;
  document.getElementById("feedback").textContent = "";
  document.getElementById("siguiente").classList.add("oculto");
  const cont = document.getElementById("opciones");
  cont.innerHTML = OPCIONES.map(o => `<button class="opcion">${o}</button>`).join("");
  cont.querySelectorAll(".opcion").forEach(btn => btn.addEventListener("click", () => responder(btn, q)));
}
function responder(btn, q) {
  const botones = document.querySelectorAll(".opcion");
  botones.forEach(b => {
    b.disabled = true;
    if (b.textContent === q.r) b.classList.add("correcta");
  });
  const bien = btn.textContent === q.r;
  if (bien) aciertos++; else btn.classList.add("incorrecta");
  document.getElementById("feedback").textContent = (bien ? "¡Así es! " : "Casi. ") + q.x;
  const sig = document.getElementById("siguiente");
  sig.textContent = iRonda === ronda.length - 1 ? "Ver resultado" : "Siguiente";
  sig.classList.remove("oculto");
}
document.getElementById("siguiente").addEventListener("click", () => {
  if (iRonda >= ronda.length) return nuevaPartida(); // botón "Jugar otra vez"
  iRonda++;
  if (iRonda < ronda.length) return mostrarSituacion();
  document.getElementById("progresoAdivina").style.width = "100%";
  document.getElementById("situacion").textContent = `Reconociste ${aciertos} de ${ronda.length} emociones`;
  document.getElementById("opciones").innerHTML = "";
  document.getElementById("feedback").textContent = "Identificar lo que sentimos es el primer paso para manejarlo.";
  const sig = document.getElementById("siguiente");
  sig.textContent = "Jugar otra vez";
});
nuevaPartida();

// ===== 3. Suelta tus preocupaciones =====
const FRASES_POP = ["Déjalo ir", "Ya no pesa tanto", "Respira", "Esto también pasará", "Eres capaz", "Un paso a la vez"];
function crearBurbuja() {
  const input = document.getElementById("preocupacion");
  const texto = input.value.trim();
  if (!texto) return toast("Escribe lo que te preocupa");
  document.getElementById("mensajeCielo").style.opacity = 0;
  const cielo = document.getElementById("cielo");
  const b = document.createElement("div");
  b.className = "burbuja-p";
  b.textContent = texto;
  b.style.left = Math.random() * (cielo.clientWidth - 130) + "px";
  b.addEventListener("click", () => {
    b.textContent = FRASES_POP[Math.floor(Math.random() * FRASES_POP.length)];
    b.classList.add("pop");
    setTimeout(() => b.remove(), 500);
  });
  b.addEventListener("animationend", e => { if (e.animationName === "subir") b.remove(); });
  cielo.appendChild(b);
  input.value = "";
}
document.getElementById("crearBurbuja").addEventListener("click", crearBurbuja);
document.getElementById("preocupacion").addEventListener("keydown", e => { if (e.key === "Enter") crearBurbuja(); });

// ===== 4. Memorama de emociones =====
const PARES = [["😊", "Feliz"], ["😢", "Triste"], ["😠", "Enojado"], ["😨", "Asustado"], ["🥰", "Enamorado"], ["😌", "Tranquilo"]];
let abiertas = [], bloqueado = false, movimientos = 0, hechas = 0;

function iniciarMemorama() {
  const cartas = PARES.flatMap(([e, n], i) => [{ v: e, p: i, emoji: true }, { v: n, p: i }])
    .sort(() => Math.random() - 0.5);
  movimientos = 0; hechas = 0; abiertas = [];
  document.getElementById("movimientos").textContent = 0;
  const tablero = document.getElementById("memorama");
  tablero.innerHTML = cartas.map(c => `
    <button class="carta" data-p="${c.p}">
      <div class="carta-int"><div class="cara frente"><span class="carta-punto"></span></div>
      <div class="cara atras ${c.emoji ? "emoji-c" : ""}">${c.v}</div></div>
    </button>`).join("");
  tablero.querySelectorAll(".carta").forEach(c => c.addEventListener("click", () => voltear(c)));
}
function voltear(carta) {
  if (bloqueado || carta.classList.contains("volteada") || carta.classList.contains("hecha")) return;
  carta.classList.add("volteada");
  abiertas.push(carta);
  if (abiertas.length < 2) return;
  movimientos++;
  document.getElementById("movimientos").textContent = movimientos;
  const [a, b] = abiertas;
  if (a.dataset.p === b.dataset.p) {
    a.classList.add("hecha"); b.classList.add("hecha");
    abiertas = []; hechas++;
    if (hechas === PARES.length) setTimeout(() => toast(`Lo lograste en ${movimientos} movimientos`), 600);
  } else {
    bloqueado = true;
    setTimeout(() => {
      a.classList.remove("volteada"); b.classList.remove("volteada");
      abiertas = []; bloqueado = false;
    }, 1000);
  }
}
document.getElementById("reiniciarMemo").addEventListener("click", iniciarMemorama);
iniciarMemorama();

// ===== 5. Jardín emocional =====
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
document.querySelector('.tab[data-juego="jardin"]')?.addEventListener("click", () => {
  if (ultimaRacha) dibujarJardin(ultimaRacha);   // vuelve a animar el crecimiento
});

// ===== 6. Rueda de emociones =====
const FAMILIAS = [
  { familia: "Feliz", color: "#F6C85F", emociones: [
    { n: "Orgulloso", d: "Satisfacción por algo que lograste o por quien eres.", e: "Terminaste un proyecto difícil.", c: "Celébralo y anota qué hiciste bien." },
    { n: "Agradecido", d: "Reconocer algo bueno que recibiste.", e: "Un amigo te ayudó sin que se lo pidieras.", c: "Díselo: dar las gracias multiplica el efecto." },
    { n: "Esperanzado", d: "Confianza en que algo bueno puede pasar.", e: "Esperas una respuesta de una empresa.", c: "Haz un paso pequeño que te acerque a eso." } ] },
  { familia: "Tranquilo", color: "#86C9A9", emociones: [
    { n: "Aliviado", d: "Se va una tensión o preocupación.", e: "Pasaste el examen que te preocupaba.", c: "Respira hondo y nota cómo se afloja tu cuerpo." },
    { n: "Satisfecho", d: "Sentir que lo que tienes o hiciste es suficiente.", e: "Una tarde tranquila después de cumplir pendientes.", c: "Disfrútalo sin buscar lo siguiente de inmediato." },
    { n: "En paz", d: "Calma profunda, sin conflicto por dentro.", e: "Caminar sin prisa al atardecer.", c: "Recuerda qué te trajo aquí para volver después." } ] },
  { familia: "Amor", color: "#F2A7BF", emociones: [
    { n: "Cariñoso", d: "Ganas de cuidar y mostrar afecto.", e: "Quieres abrazar a alguien de tu familia.", c: "Exprésalo con palabras o un detalle." },
    { n: "Admirado", d: "Valorar mucho las cualidades de alguien.", e: "Ves cómo alguien enfrenta un reto con valentía.", c: "Díselo: a todos nos gusta saber que inspiramos." },
    { n: "Conectado", d: "Sentirte parte de algo o cercano a alguien.", e: "Una plática larga con tu mejor amigo.", c: "Cuida esos espacios: te recargan." } ] },
  { familia: "Triste", color: "#7FA7D9", emociones: [
    { n: "Nostálgico", d: "Extrañar algo del pasado, con cariño y algo de tristeza.", e: "Ver fotos de cuando eras niño.", c: "Agradece lo vivido y piensa qué de eso puedes traer al presente." },
    { n: "Solo", d: "Sentir que nadie te acompaña o entiende.", e: "Todos tienen planes y tú no.", c: "Manda un mensaje a alguien de confianza, aunque sea corto." },
    { n: "Decepcionado", d: "Algo no salió como esperabas.", e: "No te escogieron para el equipo.", c: "Valida lo que sientes y separa el resultado de tu valor." } ] },
  { familia: "Asustado", color: "#A496CC", emociones: [
    { n: "Inseguro", d: "Dudar de ti o de lo que puedes hacer.", e: "Antes de hablar en público.", c: "Recuerda una vez en que sí pudiste." },
    { n: "Preocupado", d: "Pensar mucho en algo que podría salir mal.", e: "No sabes si te alcanzará el tiempo.", c: "Escribe qué depende de ti y empieza por eso." },
    { n: "Abrumado", d: "Sentir que todo es demasiado al mismo tiempo.", e: "Tienes muchas tareas para el mismo día.", c: "Haz una lista y elige solo una cosa para empezar." } ] },
  { familia: "Enojado", color: "#EA8380", emociones: [
    { n: "Frustrado", d: "Molestia porque algo no sale aunque lo intentas.", e: "El código sigue con errores después de horas.", c: "Toma una pausa de 10 minutos y vuelve con ojos frescos." },
    { n: "Celoso", d: "Miedo a perder algo o a alguien importante.", e: "Tu amigo pasa más tiempo con otra persona.", c: "Habla de lo que necesitas, sin acusar." },
    { n: "Irritado", d: "Enojo pequeño que aparece con facilidad.", e: "Todo te molesta cuando dormiste mal.", c: "Revisa si tienes hambre, sueño o cansancio." } ] },
];
const SEGMENTOS = FAMILIAS.flatMap(f => f.emociones.map(e => ({ ...e, familia: f.familia, color: f.color })));
let giroActual = 0, girando = false;

function dibujarRueda() {
  const svg = document.getElementById("rueda");
  const total = SEGMENTOS.length, ang = 360 / total, R = 150;
  const punto = (a, r) => [Math.cos((a - 90) * Math.PI / 180) * r, Math.sin((a - 90) * Math.PI / 180) * r];
  svg.innerHTML = SEGMENTOS.map((s, i) => {
    const [x1, y1] = punto(i * ang, R), [x2, y2] = punto((i + 1) * ang, R);
    const medio = i * ang + ang / 2;
    const voltear = medio > 180 ? " rotate(180)" : "";
    const tono = i % 3 === 1 ? .75 : i % 3 === 2 ? .55 : .95;
    return `<g class="segmento">
      <path d="M0 0 L${x1.toFixed(2)} ${y1.toFixed(2)} A${R} ${R} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z" fill="${s.color}" fill-opacity="${tono}"/>
      <text transform="rotate(${medio - 90}) translate(92 0)${voltear}" text-anchor="middle" dominant-baseline="middle">${s.n}</text></g>`;
  }).join("") + `<circle r="34" class="rueda-centro"/>`;
}

document.getElementById("girarRueda")?.addEventListener("click", () => {
  if (girando) return;
  girando = true;
  const svg = document.getElementById("rueda");
  const i = Math.floor(Math.random() * SEGMENTOS.length);
  const centro = i * (360 / SEGMENTOS.length) + 180 / SEGMENTOS.length;
  const destino = (360 - centro) % 360;
  giroActual += 360 * 5 + ((destino - (giroActual % 360)) + 360) % 360;
  svg.style.transform = `rotate(${giroActual}deg)`;
  document.getElementById("ruedaResultado").classList.add("oculto");
  setTimeout(() => {
    const s = SEGMENTOS[i];
    const caja = document.getElementById("ruedaResultado");
    caja.style.setProperty("--c", s.color);
    caja.innerHTML = `<p class="rueda-familia">Familia: ${s.familia}</p><h3>${s.n}</h3>
      <p>${s.d}</p><p><strong>Por ejemplo:</strong> ${s.e}</p><p><strong>Qué hacer:</strong> ${s.c}</p>
      <p class="texto-suave">¿Te has sentido así esta semana?</p>`;
    caja.classList.remove("oculto");
    girando = false;
  }, 4200);
});
if (document.getElementById("rueda")) dibujarRueda();
