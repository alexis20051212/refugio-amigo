// ============ Videos y audios desde APIs externas ============
// El navegador nunca ve las claves: llama a /api/... de Flask y Flask llama a la API.

let estadoMedia = { youtube: false, freesound: false, pixabay: false };

function avisoSinClave(nombre, variable, url) {
  return `<div class="aviso-api">Para ver contenido de <strong>${nombre}</strong>, agrega
    <code>${variable}</code> en tu archivo <code>.env</code>.<br>
    Consigue la clave gratis en <a href="${url}" target="_blank" rel="noopener">${url.replace("https://", "")}</a></div>`;
}

function esqueletos(n) {
  return Array.from({ length: n }, () => `<div class="esqueleto"></div>`).join("");
}

// ---------- YouTube: meditaciones guiadas ----------
async function cargarVideos(tema) {
  const grid = document.getElementById("videosGrid");
  if (!estadoMedia.youtube) {
    grid.innerHTML = avisoSinClave("YouTube", "YOUTUBE_API_KEY", "https://console.cloud.google.com");
    return;
  }
  grid.innerHTML = esqueletos(6);
  try {
    const videos = await api(`/api/videos?tema=${encodeURIComponent(tema)}`);
    grid.innerHTML = videos.map(v => `
      <button class="video-card" data-id="${v.id}">
        <div class="mini" style="background-image:url('${v.miniatura}')"></div>
        <div class="info"><h4>${escaparHTML(v.titulo)}</h4><small>${escaparHTML(v.canal)}</small></div>
      </button>`).join("") || `<div class="aviso-api">No encontramos videos, prueba otro tema.</div>`;
  } catch (e) {
    grid.innerHTML = `<div class="aviso-api">${escaparHTML(e.message)}</div>`;
  }
}

document.querySelectorAll("#temasVideo .chip").forEach(chip => chip.addEventListener("click", () => {
  document.querySelectorAll("#temasVideo .chip").forEach(c => c.classList.remove("activo"));
  chip.classList.add("activo");
  cargarVideos(chip.dataset.tema);
}));

document.getElementById("videosGrid").addEventListener("click", e => {
  const card = e.target.closest(".video-card");
  if (!card) return;
  detenerTodo(); // pausa otros sonidos para no mezclar
  document.getElementById("iframeVideo").src =
    `https://www.youtube-nocookie.com/embed/${card.dataset.id}?autoplay=1&rel=0`;
  document.getElementById("modalVideo").classList.remove("oculto");
});
document.getElementById("cerrarVideo").addEventListener("click", () => {
  document.getElementById("iframeVideo").src = "";
  document.getElementById("modalVideo").classList.add("oculto");
});

// ---------- Freesound: sonidos reales de naturaleza ----------
async function cargarSonidos(tema) {
  const lista = document.getElementById("sonidosLista");
  if (!estadoMedia.freesound) {
    lista.innerHTML = avisoSinClave("Freesound", "FREESOUND_API_KEY", "https://freesound.org/apiv2/apply");
    return;
  }
  lista.innerHTML = esqueletos(4);
  try {
    const sonidos = await api(`/api/sonidos?tema=${encodeURIComponent(tema)}`);
    lista.innerHTML = sonidos.map(s => `
      <div class="sonido-item">
        <button class="btn-play" data-src="${s.audio}">▶</button>
        <div class="info"><strong>${escaparHTML(s.nombre)}</strong>
        <small>por ${escaparHTML(s.autor)} · ${Math.floor(s.duracion / 60)}:${String(s.duracion % 60).padStart(2, "0")}</small></div>
      </div>`).join("") || `<div class="aviso-api">No encontramos sonidos, prueba otro.</div>`;
  } catch (e) {
    lista.innerHTML = `<div class="aviso-api">${escaparHTML(e.message)}</div>`;
  }
}

const reproductor = new Audio();
reproductor.loop = true;
window.reproductorFS = reproductor;
let botonActual = null;
document.getElementById("sonidosLista").addEventListener("click", e => {
  const btn = e.target.closest(".btn-play");
  if (!btn) return;
  if (botonActual === btn && !reproductor.paused) {
    reproductor.pause(); btn.textContent = "▶"; return;
  }
  if (botonActual) botonActual.textContent = "▶";
  reproductor.src = btn.dataset.src;
  reproductor.volume = 0;
  reproductor.play();
  // entrada suave del volumen
  let v = 0; const sube = setInterval(() => { v = Math.min(0.8, v + 0.05); reproductor.volume = v; if (v >= 0.8) clearInterval(sube); }, 120);
  btn.textContent = "❚❚";
  botonActual = btn;
});

document.querySelectorAll("#temasSonido .chip").forEach(chip => chip.addEventListener("click", () => {
  document.querySelectorAll("#temasSonido .chip").forEach(c => c.classList.remove("activo"));
  chip.classList.add("activo");
  cargarSonidos(chip.dataset.tema);
}));

// ---------- Pixabay: modo inmersivo ----------
async function cargarFondos() {
  const grid = document.getElementById("fondosGrid");
  if (!estadoMedia.pixabay) {
    grid.innerHTML = avisoSinClave("Pixabay", "PIXABAY_API_KEY", "https://pixabay.com/api/docs/");
    return;
  }
  grid.innerHTML = esqueletos(3);
  try {
    const fondos = await api("/api/fondos?q=calm nature");
    grid.innerHTML = fondos.map(f => `
      <button class="fondo-btn" data-video="${f.video}" title="Video de ${escaparHTML(f.autor)}"
        style="background-image:url('${f.miniatura}')"></button>`).join("");
  } catch (e) {
    grid.innerHTML = `<div class="aviso-api">${escaparHTML(e.message)}</div>`;
  }
}

let pararInmersivo = null;
document.getElementById("fondosGrid").addEventListener("click", e => {
  const b = e.target.closest(".fondo-btn");
  if (!b) return;
  const pantalla = document.getElementById("pantallaInmersiva");
  const video = document.getElementById("videoFondo");
  video.src = b.dataset.video;
  video.play();
  pantalla.classList.remove("oculto");
  pantalla.requestFullscreen?.().catch(() => {});
  pararInmersivo = cicloRespiracion(document.getElementById("burbujaInmersiva"), document.getElementById("textoInmersivo"));
});
document.getElementById("salirInmersivo").addEventListener("click", () => {
  document.getElementById("videoFondo").pause();
  document.getElementById("pantallaInmersiva").classList.add("oculto");
  if (document.fullscreenElement) document.exitFullscreen();
  pararInmersivo && pararInmersivo();
});

// ---------- Arranque ----------
(async () => {
  try { estadoMedia = await api("/api/media/estado"); } catch { /* sin servidor */ }
  cargarVideos("guiada");
  cargarSonidos("lluvia");
  cargarFondos();
})();
