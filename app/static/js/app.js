// ============ Página principal ============
var EMOCIONES = {};   // var: también la usa el modo sin conexión (window.EMOCIONES)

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
    cargarResumen();
    cargarEntradas();
    cargarRacha(true);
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

async function mostrarRespuesta(c) {
  const caja = $("#respuestaEmocion");
  caja.style.setProperty("--c", c.color);
  caja.innerHTML = `
    <h3>Te sientes ${c.nombre.toLowerCase()}</h3>
    <p>${c.que_es}</p>
    <ul>${c.consejos.slice(0, 3).map(x => `<li>${x}</li>`).join("")}</ul>`;
  caja.classList.remove("oculto");
  // En un día bajo, recordarle algo bueno que escribió antes
  if (c.valor <= 2) {
    try {
      const r = await api("/api/gratitud/recuerdo");
      if (r) caja.insertAdjacentHTML("beforeend", `
        <div class="recuerdo-mini"><strong>Algo bueno que escribiste el ${fechaBonita(r.dia)}:</strong>
        <p>${escaparHTML(r.cosa)}</p></div>`);
    } catch { /* sin recuerdos */ }
  }
}

// ---------- Racha ----------
async function cargarRacha(avisar = false) {
  try {
    const r = await api("/api/emociones/racha");
    const badge = $("#rachaBadge");
    if (r.actual > 0) {
      badge.textContent = r.actual === 1 ? "Llevas 1 día registrando tus emociones" : `Llevas ${r.actual} días seguidos registrando tus emociones`;
      badge.classList.remove("oculto");
    } else badge.classList.add("oculto");
    if (avisar) {
      const nueva = r.medallas.find(m => m.dias === r.actual);
      toast(nueva ? `Ganaste la medalla "${nueva.nombre}"` : `Racha: ${r.actual} ${r.actual === 1 ? "día" : "días"}`);
    }
    window.dispatchEvent(new CustomEvent("racha", { detail: r }));
  } catch { /* sin datos */ }
}

$("#guardarEmocion").addEventListener("click", async () => {
  if (!emocionElegida) return;
  try {
    const { consejo } = await api("/api/emociones", {
      method: "POST",
      body: JSON.stringify({ emocion: emocionElegida, intensidad: $("#intensidad").value }),
    });
    mostrarRespuesta(consejo);
    cargarResumen();
    cargarRacha(true);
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

let ETIQUETAS = {};
$$("#etiquetasNota .etiqueta").forEach(b => b.addEventListener("click", () => {
  const activa = b.getAttribute("aria-pressed") === "true";
  b.setAttribute("aria-pressed", String(!activa));
}));
const etiquetasElegidas = () => $$("#etiquetasNota .etiqueta[aria-pressed=true]").map(b => b.dataset.etiqueta);

$("#guardarDiario").addEventListener("click", async () => {
  const texto = $("#textoDiario").value.trim();
  if (!texto) return toast("Escribe algo antes de guardar");
  try {
    await api("/api/entradas", {
      method: "POST",
      body: JSON.stringify({ texto, emocion: $("#emocionDiario").value, etiquetas: etiquetasElegidas() }),
    });
    $("#textoDiario").value = "";
    $$("#etiquetasNota .etiqueta").forEach(b => b.setAttribute("aria-pressed", "false"));
    toast(navigator.onLine ? "Guardado en tu diario" : "Guardado en este dispositivo. Se enviará al volver internet");
    cargarEntradas();
  } catch (e) { toast(e.message); }
});

// ----- Buscador del diario -----
function filtrosBusqueda() {
  const f = new FormData($("#buscador"));
  const p = new URLSearchParams();
  for (const [k, v] of f) if (v) p.set(k, v);
  return p;
}
$("#buscador").addEventListener("submit", e => { e.preventDefault(); cargarEntradas(); });
$("#limpiarBusqueda").addEventListener("click", () => { $("#buscador").reset(); cargarEntradas(); });

function resaltar(texto, palabra) {
  const seguro = escaparHTML(texto);
  if (!palabra) return seguro;
  const p = escaparHTML(palabra).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return seguro.replace(new RegExp(p, "gi"), m => `<mark>${m}</mark>`);
}

async function cargarEntradas() {
  try {
    const filtros = filtrosBusqueda();
    const buscando = [...filtros.keys()].length > 0;
    let entradas = await api("/api/entradas" + (buscando ? "?" + filtros : ""));
    if (!buscando) {
      // Notas escritas sin internet que todavía no se envían
      const pendientes = (await Pendientes.lista("/api/entradas")).reverse()
        .map(p => ({ ...p.cuerpo, id: null, etiquetas: p.cuerpo.etiquetas || [], pendiente: true }));
      entradas = [...pendientes, ...entradas];
    }
    const lista = $("#listaEntradas");
    $("#infoBusqueda").textContent = buscando ? `${entradas.length} ${entradas.length === 1 ? "nota encontrada" : "notas encontradas"}` : "";
    if (!entradas.length) {
      lista.innerHTML = buscando
        ? `<p class="vacio">No encontramos notas con esos filtros.</p>`
        : `<p class="vacio">Aún no hay notas.<br>Tu primera página te espera.</p>`;
      return;
    }
    lista.innerHTML = entradas.map(e => {
      const c = EMOCIONES[e.emocion];
      return `<article class="entrada" style="--c:${c ? c.color : "var(--lavanda)"}">
        <div class="entrada-cabecera"><span>${c ? c.emoji + " " + c.nombre + " · " : ""}${e.fecha}</span>
        ${e.pendiente ? `<span class="pendiente-chip">Sin enviar</span>` : `<button class="borrar" data-id="${e.id}" title="Borrar" aria-label="Borrar nota">✕</button>`}</div>
        <p>${resaltar(e.texto, filtros.get("q"))}</p>
        ${e.etiquetas?.length ? `<div class="etiquetas-nota">${e.etiquetas.map(t => `<span class="etiqueta mini">${escaparHTML(ETIQUETAS[t] || t)}</span>`).join("")}</div>` : ""}
        </article>`;
    }).join("");
  } catch (e) { toast(e.message); }
}
$("#listaEntradas").addEventListener("click", async e => {
  const b = e.target.closest(".borrar");
  if (!b || !confirm("¿Borrar esta nota?")) return;
  await api(`/api/entradas/${b.dataset.id}`, { method: "DELETE" });
  cargarEntradas();
});

// ---------- 3 cosas buenas ----------
async function cargarGratitud() {
  try {
    const hoy = await api("/api/gratitud/hoy");
    $$("#formGratitud input").forEach((inp, i) => (inp.value = hoy.cosas[i] || ""));
    otroRecuerdo();
  } catch { /* sin datos */ }
}
async function otroRecuerdo() {
  try {
    const r = await api("/api/gratitud/recuerdo");
    const caja = $("#recuerdoGratitud");
    caja.style.opacity = 0;
    setTimeout(() => {
      caja.innerHTML = r ? `${escaparHTML(r.cosa)}<cite>${fechaBonita(r.dia)}</cite>`
                         : "Cuando guardes tus primeras cosas buenas, aparecerán aquí.";
      caja.style.opacity = 1;
    }, 400);
  } catch { /* sin datos */ }
}
$("#formGratitud").addEventListener("submit", async e => {
  e.preventDefault();
  const cosas = $$("#formGratitud input").map(i => i.value.trim());
  try {
    await api("/api/gratitud", { method: "POST", body: JSON.stringify({ cosas }) });
    toast("Guardado. Qué bonito día tuvo cosas buenas.");
    if (!$("#listaGratitud").classList.contains("oculto")) verGratitud(true);
  } catch (err) { toast(err.message); }
});
$("#otroRecuerdo").addEventListener("click", otroRecuerdo);
async function verGratitud(forzar = false) {
  const lista = $("#listaGratitud");
  if (!forzar && !lista.classList.contains("oculto")) { lista.classList.add("oculto"); $("#verGratitud").textContent = "Ver todas"; return; }
  const dias = await api("/api/gratitud");
  lista.innerHTML = dias.length
    ? dias.map(d => `<div class="gratitud-dia"><strong>${fechaBonita(d.dia)}</strong><ul>${d.cosas.map(c => `<li>${escaparHTML(c)}</li>`).join("")}</ul></div>`).join("")
    : `<p class="vacio pequeno">Aún no guardas cosas buenas.</p>`;
  lista.classList.remove("oculto");
  $("#verGratitud").textContent = "Ocultar";
}
$("#verGratitud").addEventListener("click", () => verGratitud());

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
  try { ETIQUETAS = await api("/api/entradas/etiquetas"); } catch {}
  cargarResumen();
  cargarEntradas();
  cargarGratitud();
  cargarRacha();
  preguntarComoEstas();
  window.addEventListener("pendientes-enviados", () => { cargarEntradas(); cargarResumen(); cargarRacha(); cargarGratitud(); });
  if (new URLSearchParams(location.search).get("verificado")) {
    toast("Correo confirmado. Bienvenido a Refugio Amigo");
    history.replaceState(null, "", "/");
  }
})();
