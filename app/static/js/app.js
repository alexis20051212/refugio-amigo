// ============ Página principal ============
let EMOCIONES = {};

// ---------- Resaltar la sección visible ----------
const observador = new IntersectionObserver(entradas => {
  entradas.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add("visible");
      $$("#nav a").forEach(a => a.classList.toggle("activo", a.getAttribute("href") === "#" + e.target.id));
    }
  });
}, { threshold: 0.2 });
$$(".seccion").forEach(s => observador.observe(s));

// ---------- Saludo y frases de amistad ----------
const nombre = document.body.dataset.nombre;
const hora = new Date().getHours();
$("#saludo").textContent = `${hora < 12 ? "Buenos días" : hora < 19 ? "Buenas tardes" : "Buenas noches"}, ${nombre}`;

const FRASES = [
  "Un amigo es alguien que conoce la canción de tu corazón.",
  "No tienes que tenerlo todo resuelto para merecer cariño.",
  "Está bien no estar bien. Aquí no tienes que fingir.",
  "Respira. Hoy hiciste lo mejor que pudiste, y eso basta.",
  "Pedir ayuda también es una forma de ser valiente.",
  "Eres más fuerte de lo que crees y no estás solo.",
  "Los días nublados también pasan.",
  "Trátate como tratarías a tu mejor amigo.",
];
let iFrase = 0;
$("#otraFrase").addEventListener("click", () => {
  const p = $("#fraseAmiga");
  p.style.opacity = 0;
  setTimeout(() => {
    iFrase = (iFrase + 1) % FRASES.length;
    p.textContent = FRASES[iFrase];
    p.style.opacity = 1;
  }, 500);
});

// ---------- Pregunta diaria al abrir la página ----------
let emocionCheckin = null;
async function preguntarComoEstas() {
  try {
    const { registrado } = await api("/api/emociones/hoy");
    const yaSeSalto = sessionStorage.getItem("checkinSaltado") === new Date().toDateString();
    if (!registrado && !yaSeSalto) setTimeout(() => $("#modalCheckin").classList.remove("oculto"), 600);
  } catch { /* sin conexión */ }
}
$$(".checkin-op").forEach(b => b.addEventListener("click", () => {
  $$(".checkin-op").forEach(x => x.classList.remove("elegida"));
  b.classList.add("elegida");
  emocionCheckin = b.dataset.emocion;
  $("#checkinExtra").classList.remove("oculto");
  $("#checkinGuardar").disabled = false;
}));
$("#checkinIntensidad").addEventListener("input", e => ($("#checkinValor").textContent = e.target.value));
$("#checkinLuego").addEventListener("click", () => {
  try { sessionStorage.setItem("checkinSaltado", new Date().toDateString()); } catch {}
  $("#modalCheckin").classList.add("oculto");
});
$("#checkinGuardar").addEventListener("click", async () => {
  try {
    const { consejo } = await api("/api/emociones", {
      method: "POST",
      body: JSON.stringify({
        emocion: emocionCheckin,
        intensidad: $("#checkinIntensidad").value,
        nota: $("#checkinNota").value,
      }),
    });
    $("#modalCheckin").classList.add("oculto");
    mostrarRespuesta(consejo);
    toast("Gracias por contarme cómo estás");
    cargarResumen();
    cargarEntradas();
  } catch (e) { toast(e.message); }
});

// ---------- Termómetro emocional ----------
let emocionElegida = null;
$$(".emocion-btn").forEach(b => b.addEventListener("click", () => {
  $$(".emocion-btn").forEach(x => x.classList.remove("elegida"));
  b.classList.add("elegida");
  emocionElegida = b.dataset.emocion;
  $("#guardarEmocion").disabled = false;
}));
$("#intensidad").addEventListener("input", e => ($("#valorIntensidad").textContent = e.target.value));

function mostrarRespuesta(c) {
  const caja = $("#respuestaEmocion");
  caja.style.setProperty("--c", c.color);
  caja.innerHTML = `
    <h3>Te sientes ${c.nombre.toLowerCase()}</h3>
    <p>${c.que_es}</p>
    <ul>${c.consejos.slice(0, 3).map(x => `<li>${x}</li>`).join("")}</ul>`;
  caja.classList.remove("oculto");
}

$("#guardarEmocion").addEventListener("click", async () => {
  if (!emocionElegida) return;
  try {
    const { consejo } = await api("/api/emociones", {
      method: "POST",
      body: JSON.stringify({ emocion: emocionElegida, intensidad: $("#intensidad").value }),
    });
    mostrarRespuesta(consejo);
    toast("Registrado en tu historial");
    cargarResumen();
  } catch (e) { toast(e.message); }
});

async function cargarResumen() {
  try {
    const datos = await api("/api/emociones/resumen");
    const max = Math.max(1, ...Object.values(datos));
    const filas = Object.entries(datos).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
    if (!filas.length) {
      $("#barrasResumen").innerHTML = `<p class="vacio">Esta semana aún no registras emociones.</p>`;
      return;
    }
    $("#barrasResumen").innerHTML = filas.map(([k, n]) => {
      const c = EMOCIONES[k];
      return `<div class="barra-fila">
        <span>${c.emoji} ${c.nombre}</span>
        <div class="barra-fondo"><div class="barra-relleno" style="width:0;background:${c.color}" data-w="${(n / max) * 100}"></div></div>
        <span>${n}</span></div>`;
    }).join("");
    requestAnimationFrame(() => $$(".barra-relleno").forEach(b => (b.style.width = b.dataset.w + "%")));
  } catch { /* sin datos */ }
}

// ---------- Diario ----------
const SUGERENCIAS = [
  "¿Qué es lo que más ocupa tu mente hoy?",
  "¿Qué pequeña cosa salió bien hoy?",
  "¿Qué le dirías a un amigo que se siente como tú?",
  "¿Qué te gustaría soltar esta noche?",
  "¿Qué necesitas en este momento?",
  "Escribe una carta a alguien, aunque nunca la envíes.",
];
let iSug = 0;
$("#otraSugerencia").addEventListener("click", () => {
  iSug = (iSug + 1) % SUGERENCIAS.length;
  $("#sugerencia").textContent = SUGERENCIAS[iSug];
});

$("#soltar").addEventListener("click", () => {
  const t = $("#textoDiario");
  if (!t.value.trim()) return toast("Escribe primero lo que quieras soltar");
  t.classList.add("soltando");
  setTimeout(() => {
    t.value = "";
    t.classList.remove("soltando");
    toast("Lo dejaste ir. Respira hondo.");
  }, 1400);
});

$("#guardarDiario").addEventListener("click", async () => {
  const texto = $("#textoDiario").value.trim();
  if (!texto) return toast("Escribe algo antes de guardar");
  try {
    await api("/api/entradas", {
      method: "POST",
      body: JSON.stringify({ texto, emocion: $("#emocionDiario").value }),
    });
    $("#textoDiario").value = "";
    toast("Guardado en tu diario");
    cargarEntradas();
  } catch (e) { toast(e.message); }
});

async function cargarEntradas() {
  try {
    const entradas = await api("/api/entradas");
    const lista = $("#listaEntradas");
    if (!entradas.length) {
      lista.innerHTML = `<p class="vacio">Aún no hay notas.<br>Tu primera página te espera.</p>`;
      return;
    }
    lista.innerHTML = entradas.map(e => {
      const c = EMOCIONES[e.emocion];
      return `<article class="entrada" style="--c:${c ? c.color : "var(--lavanda)"}">
        <div class="entrada-cabecera"><span>${c ? c.emoji + " " + c.nombre + " · " : ""}${e.fecha}</span>
        <button class="borrar" data-id="${e.id}" title="Borrar" aria-label="Borrar nota">✕</button></div>
        <p>${escaparHTML(e.texto)}</p></article>`;
    }).join("");
  } catch (e) { toast(e.message); }
}
$("#listaEntradas").addEventListener("click", async e => {
  const b = e.target.closest(".borrar");
  if (!b || !confirm("¿Borrar esta nota?")) return;
  await api(`/api/entradas/${b.dataset.id}`, { method: "DELETE" });
  cargarEntradas();
});

// ---------- Guía de emociones ----------
function mostrarGuia(clave) {
  const c = EMOCIONES[clave];
  $$("#guiaChips .chip").forEach(ch => ch.classList.toggle("activo", ch.dataset.e === clave));
  const d = $("#guiaDetalle");
  d.style.setProperty("--c", c.color);
  d.innerHTML = `
    <div><h3>${c.emoji} ${c.nombre}</h3><p>${c.que_es}</p>
      <h4>¿Cómo lo notas?</h4><ul>${c.senales.map(s => `<li>${s}</li>`).join("")}</ul></div>
    <div><h4>¿Qué puedes hacer?</h4><ul>${c.consejos.map(s => `<li>${s}</li>`).join("")}</ul></div>`;
}

// ---------- Respiración rápida (modal) ----------
let pararModal = null, cuentaModal = null;
$("#respiraYa").addEventListener("click", () => {
  $("#modalRespira").classList.remove("oculto");
  let s = 60;
  $("#tiempoModal").textContent = s + " s";
  pararModal = cicloRespiracion($("#burbujaModal"), $("#textoModal"));
  cuentaModal = setInterval(() => {
    s--;
    $("#tiempoModal").textContent = s > 0 ? s + " s" : "Muy bien.";
    if (s <= 0) { clearInterval(cuentaModal); pararModal(); }
  }, 1000);
});
$("#cerrarModal").addEventListener("click", () => {
  $("#modalRespira").classList.add("oculto");
  pararModal && pararModal();
  clearInterval(cuentaModal);
});

// ---------- Arranque ----------
(async () => {
  try {
    EMOCIONES = await api("/api/emociones/catalogo");
    $("#guiaChips").innerHTML = Object.entries(EMOCIONES)
      .map(([k, c]) => `<button class="chip" data-e="${k}">${c.nombre}</button>`).join("");
    $$("#guiaChips .chip").forEach(ch => ch.addEventListener("click", () => mostrarGuia(ch.dataset.e)));
    mostrarGuia("ansioso");
  } catch { toast("No se pudo conectar con el servidor"); }
  cargarResumen();
  cargarEntradas();
  preguntarComoEstas();
})();
