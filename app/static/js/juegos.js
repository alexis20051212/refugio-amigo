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
