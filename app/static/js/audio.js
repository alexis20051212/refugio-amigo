// ============ Mezclador de sonidos generados con Web Audio API ============
// No necesita archivos ni internet: todo se sintetiza en el navegador.
let ctx = null;
const activos = {}; // sonido -> { gain, detener }

function contexto() {
  if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function bufferRuido(tipo = "blanco", seg = 4) {
  const c = contexto();
  const buf = c.createBuffer(1, c.sampleRate * seg, c.sampleRate);
  const d = buf.getChannelData(0);
  let ultimo = 0;
  for (let i = 0; i < d.length; i++) {
    const blanco = Math.random() * 2 - 1;
    if (tipo === "marron") {
      ultimo = (ultimo + 0.02 * blanco) / 1.02;
      d[i] = ultimo * 3.5;
    } else d[i] = blanco;
  }
  return buf;
}

function fuenteRuido(tipo) {
  const s = contexto().createBufferSource();
  s.buffer = bufferRuido(tipo);
  s.loop = true;
  return s;
}

function lfo(frecuencia, cantidad, destino, base) {
  const c = contexto();
  const o = c.createOscillator();
  const g = c.createGain();
  o.frequency.value = frecuencia;
  g.gain.value = cantidad;
  destino.value = base;
  o.connect(g).connect(destino);
  o.start();
  return o;
}

const GENERADORES = {
  lluvia(salida) {
    const c = contexto();
    const r = fuenteRuido("blanco");
    const hp = c.createBiquadFilter(); hp.type = "highpass"; hp.frequency.value = 900;
    const lp = c.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 7000;
    const g = c.createGain(); g.gain.value = 0.35;
    r.connect(hp).connect(lp).connect(g).connect(salida);
    r.start();
    return () => r.stop();
  },
  olas(salida) {
    const c = contexto();
    const r = fuenteRuido("marron");
    const lp = c.createBiquadFilter(); lp.type = "lowpass";
    const g = c.createGain();
    const o1 = lfo(0.09, 0.45, g.gain, 0.5);       // las olas suben y bajan
    const o2 = lfo(0.09, 500, lp.frequency, 800);
    r.connect(lp).connect(g).connect(salida);
    r.start();
    return () => { r.stop(); o1.stop(); o2.stop(); };
  },
  viento(salida) {
    const c = contexto();
    const r = fuenteRuido("blanco");
    const bp = c.createBiquadFilter(); bp.type = "bandpass"; bp.Q.value = 1.2;
    const g = c.createGain();
    const o1 = lfo(0.05, 350, bp.frequency, 500);
    const o2 = lfo(0.13, 0.12, g.gain, 0.2);
    r.connect(bp).connect(g).connect(salida);
    r.start();
    return () => { r.stop(); o1.stop(); o2.stop(); };
  },
  marron(salida) {
    const r = fuenteRuido("marron");
    r.connect(salida);
    r.start();
    return () => r.stop();
  },
  cuenco(salida) {
    // Golpe de cuenco cada 9 s con armónicos que se desvanecen
    const c = contexto();
    const tocar = () => {
      const t = c.currentTime;
      [[220, 0.5], [440 * 1.003, 0.25], [660 * 0.998, 0.15], [880 * 1.01, 0.08]].forEach(([f, v]) => {
        const o = c.createOscillator(); o.type = "sine"; o.frequency.value = f;
        const g = c.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(v, t + 0.05);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 8);
        o.connect(g).connect(salida);
        o.start(t); o.stop(t + 8.2);
      });
    };
    tocar();
    const id = setInterval(tocar, 9000);
    return () => clearInterval(id);
  },
  pads(salida) {
    // Acordes suaves que cambian lentamente (Do - La m - Fa - Sol)
    const c = contexto();
    const acordes = [[261.6, 329.6, 392], [220, 261.6, 329.6], [174.6, 220, 261.6], [196, 246.9, 293.7]];
    let i = 0;
    const tocar = () => {
      const t = c.currentTime;
      acordes[i % acordes.length].forEach(f => {
        const o = c.createOscillator(); o.type = "triangle"; o.frequency.value = f / 2;
        const g = c.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.12, t + 2.5);
        g.gain.linearRampToValueAtTime(0, t + 7.5);
        o.connect(g).connect(salida);
        o.start(t); o.stop(t + 7.6);
      });
      i++;
    };
    tocar();
    const id = setInterval(tocar, 6000);
    return () => clearInterval(id);
  },
};

function iniciarSonido(card) {
  const c = contexto();
  const nombre = card.dataset.sonido;
  const gain = c.createGain();
  gain.gain.value = 0;
  gain.gain.linearRampToValueAtTime(card.querySelector(".vol").value / 100, c.currentTime + 2); // entrada suave
  gain.connect(c.destination);
  activos[nombre] = { gain, detener: GENERADORES[nombre](gain) };
  card.classList.add("sonando");
  card.querySelector(".btn-play").textContent = "❚❚";
}

function detenerSonido(card) {
  const nombre = card.dataset.sonido;
  const s = activos[nombre];
  if (!s) return;
  const c = contexto();
  s.gain.gain.cancelScheduledValues(c.currentTime);
  s.gain.gain.setValueAtTime(s.gain.gain.value, c.currentTime);
  s.gain.gain.linearRampToValueAtTime(0, c.currentTime + 1.5); // salida suave
  setTimeout(() => { s.detener(); s.gain.disconnect(); }, 1600);
  delete activos[nombre];
  card.classList.remove("sonando");
  card.querySelector(".btn-play").textContent = "▶";
}

document.querySelectorAll(".audio-card").forEach(card => {
  card.querySelector(".btn-play").addEventListener("click", () =>
    activos[card.dataset.sonido] ? detenerSonido(card) : iniciarSonido(card));
  card.querySelector(".vol").addEventListener("input", e => {
    const s = activos[card.dataset.sonido];
    if (s) s.gain.gain.setTargetAtTime(e.target.value / 100, contexto().currentTime, 0.2);
  });
});

function detenerTodo() {
  document.querySelectorAll(".audio-card.sonando").forEach(detenerSonido);
  window.reproductorFS?.pause();
  document.querySelectorAll("#sonidosLista .btn-play").forEach(b => b.textContent = "▶");
  clearInterval(window._temporizador);
  document.getElementById("tiempoRestante").textContent = "";
  document.querySelectorAll(".temporizador .chip").forEach(c => c.classList.remove("activo"));
}
document.getElementById("pararTodo").addEventListener("click", detenerTodo);

document.querySelectorAll(".temporizador .chip").forEach(chip => chip.addEventListener("click", () => {
  clearInterval(window._temporizador);
  document.querySelectorAll(".temporizador .chip").forEach(c => c.classList.remove("activo"));
  chip.classList.add("activo");
  let seg = chip.dataset.min * 60;
  const mostrar = () => {
    document.getElementById("tiempoRestante").textContent =
      `${Math.floor(seg / 60)}:${String(seg % 60).padStart(2, "0")}`;
  };
  mostrar();
  window._temporizador = setInterval(() => {
    seg--; mostrar();
    if (seg <= 0) { detenerTodo(); toast("Fin de tu momento de calma"); }
  }, 1000);
}));
