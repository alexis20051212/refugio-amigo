// ============ Refugio Amigo · app nativa (todo se guarda en el celular) ============
import { BD, Ajustes, exportarTodo, importarTodo, borrarTodo } from "./db.js";
import {
  EMOCIONES, ETIQUETAS, diaISO, fechaHora, racha, resumenSemana, historialMes, tendencia, buscarNotas,
} from "./logica.js";
import {
  esNativo, programarRecordatorios, alTocarNotificacion, compartirArchivo, alBotonAtras, salirDeApp, alPausarYVolver,
  probarNotificacion, proximoRecordatorio, alarmasExactasPermitidas, abrirAjusteAlarmasExactas, estadoPermisoNotificaciones,
} from "./nativo.js";
import { TEMAS, buscarVideos, leerClave, guardarClave, urlBusquedaYoutube, urlVideoYoutube, urlEmbed } from "./videos.js";
import { tienePin, guardarPin, quitarPin, verificarPin } from "./pin.js";
import { generarPdfMes } from "./pdf.js";
import {
  iniciarCuidado, pintarReto, pintarCartas, abrirCartaPorUuid, pintarAnalisis, pintarSync, sincronizarEnSilencio,
} from "./cuidado.js";

// Helpers globales que vienen de comun.js: toast, escaparHTML, fechaBonita, cicloRespiracion
const q = (s, c = document) => c.querySelector(s);
const qa = (s, c = document) => [...c.querySelectorAll(s)];
const esc = t => escaparHTML(t);
window.EMOCIONES = EMOCIONES;          // la usa jardin.js
// El mandala se guarda con el menú de compartir de Android
window.guardarImagenJuego = async (dataUrl, nombre) => {
  try { await compartirArchivo(nombre, dataUrl.split(",")[1], "image/png", true); }
  catch (e) { if (!/cancel/i.test(e?.message || "")) toast("No se pudo guardar la imagen"); }
};

let registros = [], entradas = [], gratitud = [], perfil = null;

async function recargar() {
  [registros, entradas, gratitud] = await Promise.all([BD.todos("registros"), BD.todos("entradas"), BD.todos("gratitud")]);
  perfil = await Ajustes.leer("perfil");
}
const registradoHoy = () => registros.some(r => r.fecha.startsWith(diaISO()));

// ===================== Navegación por pestañas =====================
const PANTALLAS = ["inicio", "diario", "calma", "juegos", "perfil"];
function mostrar(nombre) {
  if (!PANTALLAS.includes(nombre)) nombre = "inicio";
  qa(".pantalla").forEach(p => (p.hidden = p.dataset.pantalla !== nombre));
  qa(".barra-tabs [data-ir]").forEach(b => b.classList.toggle("activo", b.dataset.ir === nombre));
  window.scrollTo({ top: 0 });
  if (nombre === "perfil") pintarPerfil();
  if (nombre === "calma") pintarVideos();
}
const irA = nombre => { if (location.hash !== "#" + nombre) location.hash = nombre; else mostrar(nombre); };
window.addEventListener("hashchange", () => mostrar(location.hash.slice(1)));
document.addEventListener("click", e => { const b = e.target.closest("[data-ir]"); if (b) irA(b.dataset.ir); });

// ===================== Inicio =====================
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
q("#otraFrase").addEventListener("click", () => {
  const p = q("#fraseAmiga"); p.style.opacity = 0;
  setTimeout(() => { iFrase = (iFrase + 1) % FRASES.length; p.textContent = FRASES[iFrase]; p.style.opacity = 1; }, 450);
});

function pintarSaludo() {
  const h = new Date().getHours();
  const nombre = perfil?.nombre || "";
  q("#saludo").textContent = `${h < 12 ? "Buenos días" : h < 19 ? "Buenas tardes" : "Buenas noches"}${nombre ? ", " + nombre : ""}`;
  q("#saludoCheckin").textContent = `Hola${nombre ? ", " + nombre : ""}`;
}

function botonesEmocion(contenedor, clase) {
  contenedor.innerHTML = Object.entries(EMOCIONES).map(([k, e]) =>
    `<button class="${clase}" data-emocion="${k}" style="--c:${e.color}"><span class="emoji">${e.emoji}</span><span>${e.nombre}</span></button>`).join("");
}
botonesEmocion(q("#emocionesGrid"), "emocion-btn");
botonesEmocion(q("#checkinGrid"), "checkin-op");

let emocionElegida = null;
q("#emocionesGrid").addEventListener("click", e => {
  const b = e.target.closest(".emocion-btn"); if (!b) return;
  qa(".emocion-btn").forEach(x => x.classList.toggle("elegida", x === b));
  emocionElegida = b.dataset.emocion; q("#guardarEmocion").disabled = false;
});
q("#intensidad").addEventListener("input", e => (q("#valorIntensidad").textContent = e.target.value));

async function registrarEmocion(emocion, intensidad, nota = "") {
  const fecha = fechaHora();
  await BD.agregar("registros", { emocion, intensidad: Number(intensidad), fecha });
  if (nota.trim()) await BD.agregar("entradas", { texto: nota.trim().slice(0, 5000), emocion, etiquetas: [], fecha });
  await recargar();
  mostrarRespuesta(EMOCIONES[emocion]);
  pintarResumen(); pintarRacha(true); pintarEntradas();
  reprogramar();
}

q("#guardarEmocion").addEventListener("click", () => emocionElegida && registrarEmocion(emocionElegida, q("#intensidad").value));

function mostrarRespuesta(c) {
  const caja = q("#respuestaEmocion");
  caja.style.setProperty("--c", c.color);
  caja.innerHTML = `<h3>Te sientes ${c.nombre.toLowerCase()}</h3><p>${c.que_es}</p>
    <ul>${c.consejos.slice(0, 3).map(x => `<li>${x}</li>`).join("")}</ul>`;
  if (c.valor <= 2) {
    const r = recuerdoAlAzar();
    if (r) caja.insertAdjacentHTML("beforeend", `<div class="recuerdo-mini"><strong>Algo bueno que escribiste el ${fechaBonita(r.dia)}:</strong><p>${esc(r.cosa)}</p></div>`);
  }
  caja.classList.remove("oculto");
  caja.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function pintarResumen() {
  const datos = resumenSemana(registros);
  const filas = Object.entries(datos).filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  const max = Math.max(1, ...filas.map(f => f[1]));
  q("#barrasResumen").innerHTML = filas.length ? filas.map(([k, n]) => `<div class="barra-fila"><span>${EMOCIONES[k].emoji} ${EMOCIONES[k].nombre}</span>
      <div class="barra-fondo"><div class="barra-relleno" style="width:${(n / max) * 100}%;background:${EMOCIONES[k].color}"></div></div><span>${n}</span></div>`).join("")
    : `<p class="vacio">Esta semana aún no registras emociones.</p>`;
}

function pintarRacha(avisar = false) {
  const r = racha(registros);
  const badge = q("#rachaBadge");
  badge.textContent = r.actual === 1 ? "Llevas 1 día registrando tus emociones" : `Llevas ${r.actual} días seguidos registrando tus emociones`;
  badge.classList.toggle("oculto", !r.actual);
  if (avisar) {
    const m = r.medallas.find(x => x.dias === r.actual);
    toast(m ? `Ganaste la medalla "${m.nombre}"` : `Racha: ${r.actual} ${r.actual === 1 ? "día" : "días"}`);
  }
  window.dispatchEvent(new CustomEvent("racha", { detail: r }));
  return r;
}

// ----- Pregunta diaria -----
let emocionCheckin = null;
q("#checkinGrid").addEventListener("click", e => {
  const b = e.target.closest(".checkin-op"); if (!b) return;
  qa(".checkin-op").forEach(x => x.classList.toggle("elegida", x === b));
  emocionCheckin = b.dataset.emocion;
  q("#checkinExtra").classList.remove("oculto"); q("#checkinGuardar").disabled = false;
});
q("#checkinIntensidad").addEventListener("input", e => (q("#checkinValor").textContent = e.target.value));
q("#checkinLuego").addEventListener("click", () => { sessionStorage.setItem("checkinSaltado", diaISO()); cerrarModal("#modalCheckin"); });
q("#checkinGuardar").addEventListener("click", async () => {
  cerrarModal("#modalCheckin");
  await registrarEmocion(emocionCheckin, q("#checkinIntensidad").value, q("#checkinNota").value);
  q("#checkinNota").value = "";
});
function preguntarComoEstas(forzar = false) {
  if (registradoHoy() || (!forzar && sessionStorage.getItem("checkinSaltado") === diaISO())) return;
  setTimeout(() => abrirModal("#modalCheckin"), 500);
}

// ----- Respirar 1 minuto -----
let pararModal = null, cuentaModal = null;
q("#respiraYa").addEventListener("click", () => {
  abrirModal("#modalRespira");
  let s = 60; q("#tiempoModal").textContent = s + " s";
  pararModal = cicloRespiracion(q("#burbujaModal"), q("#textoModal"));
  cuentaModal = setInterval(() => {
    s--; q("#tiempoModal").textContent = s > 0 ? s + " s" : "Muy bien.";
    if (s <= 0) { clearInterval(cuentaModal); pararModal(); }
  }, 1000);
});
function cerrarRespira() { cerrarModal("#modalRespira"); pararModal?.(); clearInterval(cuentaModal); }
q("#cerrarModal").addEventListener("click", cerrarRespira);

// ===================== Modales =====================
const abrirModal = s => q(s).classList.remove("oculto");
const cerrarModal = s => q(s).classList.add("oculto");
const modalAbierto = () => qa(".modal").find(m => !m.classList.contains("oculto") && m.id !== "modalBienvenida");

// ===================== Diario =====================
qa(".segmentado [data-sub]").forEach(b => b.addEventListener("click", () => {
  qa(".segmentado [data-sub]").forEach(x => { x.classList.toggle("activo", x === b); x.setAttribute("aria-pressed", String(x === b)); });
  qa("[data-sub-panel]").forEach(p => (p.hidden = p.dataset.subPanel !== b.dataset.sub));
}));

q("#etiquetasNota").innerHTML = Object.entries(ETIQUETAS).map(([k, n]) => `<button type="button" class="etiqueta" data-etiqueta="${k}" aria-pressed="false">${n}</button>`).join("");
q("#etiquetasNota").addEventListener("click", e => {
  const b = e.target.closest(".etiqueta"); if (b) b.setAttribute("aria-pressed", String(b.getAttribute("aria-pressed") !== "true"));
});
q("#emocionDiario").insertAdjacentHTML("beforeend", Object.entries(EMOCIONES).map(([k, e]) => `<option value="${k}">${e.emoji} ${e.nombre}</option>`).join(""));
q("#filtroEtiqueta").insertAdjacentHTML("beforeend", Object.entries(ETIQUETAS).map(([k, n]) => `<option value="${k}">${n}</option>`).join(""));

const SUGERENCIAS = ["¿Qué es lo que más ocupa tu mente hoy?", "¿Qué pequeña cosa salió bien hoy?",
  "¿Qué le dirías a un amigo que se siente como tú?", "¿Qué te gustaría soltar esta noche?",
  "¿Qué necesitas en este momento?", "Escribe una carta a alguien, aunque nunca la envíes."];
let iSug = 0;
q("#otraSugerencia").addEventListener("click", () => { iSug = (iSug + 1) % SUGERENCIAS.length; q("#sugerencia").textContent = SUGERENCIAS[iSug]; });

q("#soltar").addEventListener("click", () => {
  const t = q("#textoDiario");
  if (!t.value.trim()) return toast("Escribe primero lo que quieras soltar");
  t.classList.add("soltando");
  setTimeout(() => { t.value = ""; t.classList.remove("soltando"); toast("Lo dejaste ir. Respira hondo."); }, 1400);
});

q("#guardarDiario").addEventListener("click", async () => {
  const texto = q("#textoDiario").value.trim();
  if (!texto) return toast("Escribe algo antes de guardar");
  const etiquetas = qa("#etiquetasNota .etiqueta[aria-pressed=true]").map(b => b.dataset.etiqueta);
  await BD.agregar("entradas", { texto: texto.slice(0, 5000), emocion: q("#emocionDiario").value || null, etiquetas, fecha: fechaHora() });
  q("#textoDiario").value = "";
  qa("#etiquetasNota .etiqueta").forEach(b => b.setAttribute("aria-pressed", "false"));
  await recargar(); pintarEntradas(); toast("Guardado en tu diario");
});

function filtros() {
  const f = Object.fromEntries(new FormData(q("#buscador")));
  return Object.fromEntries(Object.entries(f).filter(([, v]) => v));
}
q("#buscador").addEventListener("submit", e => { e.preventDefault(); pintarEntradas(); });
q("#limpiarBusqueda").addEventListener("click", () => { q("#buscador").reset(); pintarEntradas(); });

function resaltar(texto, palabra) {
  const seguro = esc(texto);
  if (!palabra) return seguro;
  const p = esc(palabra).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return seguro.replace(new RegExp(p, "gi"), m => `<mark>${m}</mark>`);
}

function tarjetaNota(n, palabra = "", conBorrar = true) {
  const c = EMOCIONES[n.emocion];
  return `<article class="entrada" style="--c:${c ? c.color : "var(--lavanda)"}">
    <div class="entrada-cabecera"><span>${c ? c.emoji + " " + c.nombre + " · " : ""}${n.fecha}</span>
    ${conBorrar ? `<button class="borrar" data-id="${n.id}" aria-label="Borrar nota">✕</button>` : ""}</div>
    <p>${resaltar(n.texto, palabra)}</p>
    ${n.etiquetas?.length ? `<div class="etiquetas-nota">${n.etiquetas.map(t => `<span class="etiqueta mini">${esc(ETIQUETAS[t] || t)}</span>`).join("")}</div>` : ""}
  </article>`;
}

function pintarEntradas() {
  const f = filtros();
  const buscando = Object.keys(f).length > 0;
  const lista = buscarNotas(entradas, f).slice(0, buscando ? 100 : 30);
  q("#infoBusqueda").textContent = buscando ? `${lista.length} ${lista.length === 1 ? "nota encontrada" : "notas encontradas"}` : "";
  q("#listaEntradas").innerHTML = lista.length ? lista.map(n => tarjetaNota(n, f.q)).join("")
    : `<p class="vacio">${buscando ? "No encontramos notas con esos filtros." : "Aún no hay notas.<br>Tu primera página te espera."}</p>`;
}
q("#listaEntradas").addEventListener("click", async e => {
  const b = e.target.closest(".borrar");
  if (!b || !confirm("¿Borrar esta nota?")) return;
  await BD.borrar("entradas", Number(b.dataset.id));
  await recargar(); pintarEntradas();
});

// ----- Gratitud -----
function recuerdoAlAzar() {
  const pasados = gratitud.filter(g => g.dia !== diaISO() && g.cosas.some(Boolean));
  if (!pasados.length) return null;
  const g = pasados[Math.floor(Math.random() * pasados.length)];
  const cosas = g.cosas.filter(Boolean);
  return { dia: g.dia, cosa: cosas[Math.floor(Math.random() * cosas.length)] };
}
function pintarGratitud() {
  const hoy = gratitud.find(g => g.dia === diaISO());
  qa("#formGratitud input").forEach((inp, i) => (inp.value = hoy?.cosas[i] || ""));
  otroRecuerdo();
  const dias = [...gratitud].filter(g => g.cosas.some(Boolean)).sort((a, b) => b.dia.localeCompare(a.dia));
  q("#listaGratitud").innerHTML = dias.map(d => `<div class="gratitud-dia"><strong>${fechaBonita(d.dia)}</strong>
    <ul>${d.cosas.filter(Boolean).map(c => `<li>${esc(c)}</li>`).join("")}</ul></div>`).join("");
}
function otroRecuerdo() {
  const r = recuerdoAlAzar(), caja = q("#recuerdoGratitud");
  caja.innerHTML = r ? `${esc(r.cosa)}<cite>${fechaBonita(r.dia)}</cite>` : "Cuando guardes tus primeras cosas buenas, aparecerán aquí.";
}
q("#otroRecuerdo").addEventListener("click", otroRecuerdo);
q("#formGratitud").addEventListener("submit", async e => {
  e.preventDefault();
  const cosas = qa("#formGratitud input").map(i => i.value.trim().slice(0, 200));
  if (!cosas.some(Boolean)) return toast("Escribe al menos una cosa buena");
  await BD.guardar("gratitud", { dia: diaISO(), cosas });
  await recargar(); pintarGratitud(); toast("Guardado. Qué bonito día tuvo cosas buenas.");
});

// ===================== Calma: guía de emociones =====================
q("#guiaChips").innerHTML = Object.entries(EMOCIONES).map(([k, c]) => `<button class="chip" data-e="${k}">${c.nombre}</button>`).join("");
function mostrarGuia(k) {
  const c = EMOCIONES[k];
  qa("#guiaChips .chip").forEach(ch => ch.classList.toggle("activo", ch.dataset.e === k));
  const d = q("#guiaDetalle");
  d.style.setProperty("--c", c.color);
  d.innerHTML = `<div><h3>${c.emoji} ${c.nombre}</h3><p>${c.que_es}</p><h4>¿Cómo lo notas?</h4>
    <ul>${c.senales.map(s => `<li>${s}</li>`).join("")}</ul></div>
    <div><h4>¿Qué puedes hacer?</h4><ul>${c.consejos.map(s => `<li>${s}</li>`).join("")}</ul></div>`;
}
q("#guiaChips").addEventListener("click", e => { const b = e.target.closest(".chip"); if (b) mostrarGuia(b.dataset.e); });
mostrarGuia("ansioso");

// ===================== Calma: videos =====================
let temaVideo = "guiada";
q("#temasVideo").innerHTML = Object.entries(TEMAS).map(([k, t]) => `<button class="chip ${k === temaVideo ? "activo" : ""}" data-tema="${k}">${t.nombre}</button>`).join("");
q("#temasVideo").addEventListener("click", e => {
  const b = e.target.closest(".chip"); if (!b) return;
  temaVideo = b.dataset.tema;
  qa("#temasVideo .chip").forEach(x => x.classList.toggle("activo", x === b));
  pintarVideos();
});
const enlaceExterno = url => esNativo ? `href="${url}"` : `href="${url}" target="_blank" rel="noopener"`;

async function pintarVideos() {
  const grid = q("#videosGrid"), aviso = q("#avisoVideos");
  const clave = await leerClave();
  if (!clave) {
    aviso.innerHTML = `Agrega tu clave de YouTube en <button class="enlace-boton" data-ir="perfil">Perfil</button> para ver los videos aquí. Mientras, ábrelos en YouTube:`;
    grid.innerHTML = `<div class="lista-youtube">${Object.entries(TEMAS).map(([k, t]) =>
      `<a ${enlaceExterno(urlBusquedaYoutube(k))}>${t.nombre}: ${t.busqueda}</a>`).join("")}</div>`;
    return;
  }
  aviso.textContent = navigator.onLine ? "" : "Sin internet: se muestran los últimos videos guardados, pero para verlos necesitas conexión.";
  grid.innerHTML = Array.from({ length: 3 }, () => `<div class="esqueleto"></div>`).join("");
  try {
    const videos = await buscarVideos(temaVideo, clave);
    grid.innerHTML = videos.length ? videos.map(v => `<button class="video-card" data-id="${esc(v.id)}">
        <div class="mini" style="background-image:url('${esc(v.miniatura)}')"></div>
        <div class="info"><h4>${esc(v.titulo)}</h4><small>${esc(v.canal)}</small></div></button>`).join("")
      : `<p class="vacio">No encontramos videos de este tema.</p>`;
  } catch (err) {
    grid.innerHTML = `<p class="vacio">${esc(err.message)}</p>
      <div class="lista-youtube"><a ${enlaceExterno(urlBusquedaYoutube(temaVideo))}>Buscar "${TEMAS[temaVideo].nombre}" en YouTube</a></div>`;
  }
}
q("#videosGrid").addEventListener("click", e => {
  const b = e.target.closest(".video-card"); if (!b) return;
  if (!navigator.onLine) return toast("Necesitas internet para ver videos");
  detenerTodo?.();
  q("#iframeVideo").src = urlEmbed(b.dataset.id);
  const a = q("#abrirEnYoutube");
  a.href = urlVideoYoutube(b.dataset.id);
  if (!esNativo) { a.target = "_blank"; a.rel = "noopener"; }
  abrirModal("#modalVideo");
});
function cerrarVideo() { q("#iframeVideo").src = "about:blank"; cerrarModal("#modalVideo"); }
q("#cerrarVideo").addEventListener("click", cerrarVideo);
q("#abrirEnYoutube").addEventListener("click", () => setTimeout(cerrarVideo, 300));
window.addEventListener("online", () => { if (!q('[data-pantalla="calma"]').hidden) pintarVideos(); });

// ===================== Perfil =====================
function pintarDatosPerfil() {
  q("#nombrePerfil").textContent = perfil?.nombre || "Tu nombre";
  q("#bioPerfil").textContent = perfil?.bio || "Escribe algo sobre ti…";
  const boton = q("#cambiarFoto");
  boton.querySelector("img")?.remove();
  q("#inicial").textContent = (perfil?.nombre || "R")[0].toUpperCase();
  q("#inicial").hidden = !!perfil?.foto;
  if (perfil?.foto) boton.insertAdjacentHTML("afterbegin", `<img src="${perfil.foto}" alt="Foto de perfil">`);
}
q("#editarPerfil").addEventListener("click", () => {
  const f = q("#formPerfil");
  f.nombre.value = perfil?.nombre || ""; f.bio.value = perfil?.bio || "";
  q("#vistaDatos").classList.add("oculto"); f.classList.remove("oculto"); f.nombre.focus();
});
q("#cancelarPerfil").addEventListener("click", () => { q("#formPerfil").classList.add("oculto"); q("#vistaDatos").classList.remove("oculto"); });
q("#formPerfil").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, nombre = f.nombre.value.trim().slice(0, 60);
  if (!nombre) return toast("Tu nombre no puede quedar vacío");
  perfil = { ...perfil, nombre, bio: f.bio.value.trim().slice(0, 200) };
  await Ajustes.escribir("perfil", perfil);
  q("#cancelarPerfil").click(); pintarDatosPerfil(); pintarSaludo(); toast("Perfil guardado");
});

// Foto: se recorta en cuadrado de 400 px con canvas (así también se quitan los datos de ubicación de la foto)
q("#cambiarFoto").addEventListener("click", () => q("#inputFoto").click());
q("#inputFoto").addEventListener("change", async e => {
  const archivo = e.target.files[0]; e.target.value = "";
  if (!archivo) return;
  if (!archivo.type.startsWith("image/")) return toast("Elige una imagen");
  try {
    const img = await createImageBitmap(archivo);
    const lado = Math.min(img.width, img.height);
    const c = Object.assign(document.createElement("canvas"), { width: 400, height: 400 });
    c.getContext("2d").drawImage(img, (img.width - lado) / 2, (img.height - lado) / 2, lado, lado, 0, 0, 400, 400);
    perfil = { ...perfil, foto: c.toDataURL("image/jpeg", 0.85) };
    await Ajustes.escribir("perfil", perfil);
    pintarDatosPerfil(); toast("Foto actualizada");
  } catch { toast("No se pudo abrir esa imagen"); }
});

let grafica = null, diasGrafica = 30;
function pintarGrafica() {
  if (typeof Chart === "undefined") return;
  const serie = tendencia(registros, diasGrafica);
  const css = getComputedStyle(document.documentElement), v = n => css.getPropertyValue(n).trim();
  const ETQ = { 1: "Bajo", 2: "Regular", 3: "Medio", 4: "Bien", 5: "Muy bien" };
  grafica?.destroy();
  grafica = new Chart(q("#graficaAnimo"), {
    type: "line",
    data: {
      labels: serie.map(p => { const [, m, d] = p.dia.split("-"); return `${+d}/${+m}`; }),
      datasets: [{ data: serie.map(p => p.valor), borderColor: v("--lavanda-fuerte"), backgroundColor: "rgba(163,139,212,.18)",
        fill: true, tension: .4, spanGaps: true, clip: false, pointRadius: serie.map(p => (p.valor == null ? 0 : 4)),
        pointBackgroundColor: v("--superficie"), pointBorderColor: v("--lavanda-fuerte"), pointBorderWidth: 2 }],
    },
    options: {
      responsive: true, maintainAspectRatio: false, layout: { padding: { top: 10, right: 8 } },
      plugins: { legend: { display: false }, tooltip: { displayColors: false, callbacks: { label: c => "Ánimo: " + ETQ[Math.round(c.parsed.y)] } } },
      scales: {
        y: { min: 1, max: 5, ticks: { stepSize: 1, color: v("--texto-suave"), callback: x => ETQ[x] || "" }, grid: { color: v("--borde") }, border: { display: false } },
        x: { ticks: { color: v("--texto-suave"), maxTicksLimit: 6, maxRotation: 0 }, grid: { display: false }, border: { display: false } },
      },
    },
  });
}
qa("#rangoDias button").forEach(b => b.addEventListener("click", () => {
  qa("#rangoDias button").forEach(x => x.classList.toggle("activo", x === b));
  diasGrafica = Number(b.dataset.dias); pintarGrafica();
}));
document.addEventListener("tema-cambiado", () => { if (!q('[data-pantalla="perfil"]').hidden) pintarGrafica(); });

function pintarEstadisticas(r) {
  const conteo = {};
  registros.forEach(x => (conteo[x.emocion] = (conteo[x.emocion] || 0) + 1));
  const total = registros.length;
  const frecuente = Object.entries(conteo).sort((a, b) => b[1] - a[1])[0]?.[0];
  q("#statDias").textContent = r.total_dias;
  q("#statRegistros").textContent = total;
  q("#statNotas").textContent = entradas.length;
  q("#statFrecuente").textContent = frecuente ? `${EMOCIONES[frecuente].emoji} ${EMOCIONES[frecuente].nombre}` : "—";

  q("#rachaActual").textContent = r.actual;
  q("#rachaTitulo").textContent = r.actual ? (r.hoy ? "Hoy ya te registraste" : "Registra hoy para no perder tu racha") : "Empieza tu racha hoy";
  q("#rachaSub").textContent = r.siguiente
    ? `Te faltan ${r.siguiente.dias - r.actual} ${r.siguiente.dias - r.actual === 1 ? "día" : "días"} para la medalla "${r.siguiente.nombre}". Tu mejor racha: ${r.mejor} ${r.mejor === 1 ? "día" : "días"}.`
    : `Ganaste todas las medallas. Tu mejor racha: ${r.mejor} días.`;
  q("#medallas").innerHTML = r.medallas.map(m => `<div class="medalla ${m.ganada ? "ganada" : ""}">
    <div class="medalla-circulo"><span>${m.dias}</span></div><strong>${m.nombre}</strong>
    <small>${m.ganada ? m.descripcion : `Se gana con ${m.dias} días seguidos`}</small></div>`).join("");

  q("#distribucion").innerHTML = total ? Object.entries(EMOCIONES).map(([k, c]) => ({ c, n: conteo[k] || 0 }))
    .sort((a, b) => b.n - a.n).map(({ c, n }) => `<div class="dist-item" style="--c:${c.color}"><span class="emoji">${c.emoji}</span>
      <div class="dist-info"><div class="dist-fila"><span>${c.nombre}</span><span>${Math.round((n / total) * 100)}%</span></div>
      <div class="barra-fondo"><div class="barra-relleno" style="width:${(n / total) * 100}%;background:${c.color}"></div></div></div></div>`).join("")
    : `<p class="vacio">Cuando registres cómo te sientes, aquí verás qué emociones aparecen más.</p>`;
}

// ----- Calendario -----
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const p2 = n => String(n).padStart(2, "0");
let mesActual = new Date(), historial = {}, diaSeleccionado = null;
const claveMes = () => `${mesActual.getFullYear()}-${p2(mesActual.getMonth() + 1)}`;

function pintarCalendario() {
  const a = mesActual.getFullYear(), m = mesActual.getMonth();
  q("#tituloMes").textContent = `${MESES[m]} ${a}`;
  historial = historialMes(registros, entradas, gratitud, claveMes());
  const primero = (new Date(a, m, 1).getDay() + 6) % 7, total = new Date(a, m + 1, 0).getDate(), hoy = diaISO();
  let html = "<span></span>".repeat(primero);
  for (let d = 1; d <= total; d++) {
    const iso = `${a}-${p2(m + 1)}-${p2(d)}`, dia = historial[iso];
    const cuenta = {};
    dia?.emociones.forEach(e => (cuenta[e.emocion] = (cuenta[e.emocion] || 0) + 1));
    const principal = Object.entries(cuenta).sort((x, y) => y[1] - x[1])[0]?.[0];
    const c = principal && EMOCIONES[principal];
    html += `<button class="cal-dia ${iso === hoy ? "hoy" : ""} ${c ? "con-datos" : ""} ${iso === diaSeleccionado ? "seleccionado" : ""}"
      data-dia="${iso}" ${c ? `style="--c:${c.color}"` : ""}><span class="num">${d}</span>
      ${c ? `<span class="cal-emoji">${c.emoji}</span>` : ""}${dia?.notas.length ? `<span class="cal-nota"></span>` : ""}</button>`;
  }
  q("#calGrid").innerHTML = html;
  if (!diaSeleccionado || !diaSeleccionado.startsWith(claveMes())) {
    const con = Object.keys(historial).sort();
    mostrarDia(historial[hoy] ? hoy : con[con.length - 1] || null);
  } else mostrarDia(diaSeleccionado);
}
function mostrarDia(iso) {
  diaSeleccionado = iso;
  qa(".cal-dia").forEach(b => b.classList.toggle("seleccionado", b.dataset.dia === iso));
  const cont = q("#contenidoDia");
  if (!iso) { q("#tituloDia").textContent = q("#tituloMes").textContent; cont.innerHTML = `<p class="vacio">No hay registros este mes.</p>`; return; }
  q("#tituloDia").textContent = fechaBonita(iso);
  const d = historial[iso];
  if (!d) { cont.innerHTML = `<p class="vacio">Este día no registraste nada.</p>`; return; }
  cont.innerHTML =
    (d.emociones.length ? `<h3>Cómo te sentiste</h3><ol class="linea-tiempo">${d.emociones.map(e => { const c = EMOCIONES[e.emocion];
      return `<li style="--c:${c.color}"><span class="lt-hora">${e.hora}</span><span class="lt-punto"></span>
      <span class="lt-texto">${c.emoji} ${c.nombre} <small>intensidad ${e.intensidad}/10</small></span></li>`; }).join("")}</ol>` : "") +
    (d.gratitud?.length ? `<h3>Cosas buenas de ese día</h3><ul class="lista-gratitud">${d.gratitud.map(g => `<li>${esc(g)}</li>`).join("")}</ul>` : "") +
    (d.notas.length ? `<h3>Lo que escribiste</h3>${d.notas.map(n => tarjetaNota({ ...n, fecha: n.hora }, "", false)).join("")}`
      : `<p class="vacio pequeno">Este día no escribiste en tu diario.</p>`);
}
q("#calGrid").addEventListener("click", e => { const b = e.target.closest(".cal-dia"); if (b) mostrarDia(b.dataset.dia); });
q("#mesAnterior").addEventListener("click", () => { mesActual.setMonth(mesActual.getMonth() - 1, 1); pintarCalendario(); });
q("#mesSiguiente").addEventListener("click", () => { mesActual.setMonth(mesActual.getMonth() + 1, 1); pintarCalendario(); });

q("#exportarPdf").addEventListener("click", async () => {
  try {
    toast("Preparando tu PDF…");
    const b64 = generarPdfMes({ nombre: perfil?.nombre || "Refugio Amigo", registros, entradas, gratitud, mes: claveMes() });
    await compartirArchivo(`refugio-amigo-${claveMes()}.pdf`, b64, "application/pdf", true);
  } catch (e) { if (!/cancel/i.test(e?.message || "")) toast("No se pudo crear el PDF"); }
});

function pintarPerfil() {
  pintarDatosPerfil();
  pintarEstadisticas(racha(registros));
  pintarAnalisis();
  pintarGrafica();
  pintarCalendario();
  pintarAjustes();
  pintarSync();
}

// ----- Recordatorio (notificación local) -----
async function reprogramar(pedirPermiso = false) {
  const conf = await Ajustes.leer("recordatorio", { activo: false, hora: "20:00" });
  return programarRecordatorios(conf, registradoHoy(), pedirPermiso);
}
const DIAS_SEMANA = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
async function pintarEstadoRecordatorio() {
  const caja = q("#estadoRecordatorio");
  const conf = await Ajustes.leer("recordatorio", { activo: false, hora: "20:00" });
  if (!esNativo) { caja.innerHTML = `<span>Las notificaciones funcionan en la app de Android.</span>`; return; }
  if (!conf.activo) { caja.innerHTML = `<span>El recordatorio está desactivado.</span>`; q("#permitirExactas").classList.add("oculto"); return; }
  const permiso = await estadoPermisoNotificaciones();
  const exactas = await alarmasExactasPermitidas();
  const prox = await proximoRecordatorio();
  const lineas = [];
  lineas.push(permiso === "granted" ? `<span class="ok">Notificaciones permitidas</span>`
    : `<span class="alerta">Las notificaciones están bloqueadas. Actívalas en Ajustes del celular → Apps → Refugio Amigo → Notificaciones.</span>`);
  lineas.push(exactas ? `<span class="ok">Alarmas exactas permitidas</span>`
    : `<span class="alerta">Android puede retrasar el recordatorio. Toca "Permitir alarmas exactas".</span>`);
  q("#permitirExactas").classList.toggle("oculto", exactas);
  if (prox) {
    const hoy = diaISO(), dia = diaISO(prox);
    const cuando = dia === hoy ? "hoy" : dia === diaISO(new Date(Date.now() + 864e5)) ? "mañana" : "el " + DIAS_SEMANA[prox.getDay()];
    lineas.push(`<span>Próximo recordatorio: <strong>${cuando} a las ${conf.hora}</strong></span>`);
  }
  if (registradoHoy()) lineas.push(`<span>Hoy ya registraste tu emoción, por eso hoy no se envía. Para verlo ahora, toca "Probar notificación".</span>`);
  caja.innerHTML = lineas.join("");
}
q("#probarNotificacion").addEventListener("click", async () => {
  try { await probarNotificacion(); toast("Llegará en 5 segundos. Puedes salir de la app para verla."); setTimeout(pintarEstadoRecordatorio, 1000); }
  catch (err) { toast(err.message); }
});
q("#permitirExactas").addEventListener("click", async () => {
  await abrirAjusteAlarmasExactas();
  toast('Activa "Permitir alarmas y recordatorios" y regresa a la app');
});

q("#formRecordatorio").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, conf = { activo: f.activo.checked, hora: f.hora.value || "20:00" };
  await Ajustes.escribir("recordatorio", conf);
  if (!esNativo) return toast(conf.activo ? "Guardado. Las notificaciones funcionan en la app de Android." : "Recordatorio desactivado");
  try {
    await reprogramar(true);
    toast(conf.activo ? `Te recordaremos a las ${conf.hora}` : "Recordatorio desactivado");
    if (conf.activo && !(await alarmasExactasPermitidas()) &&
        confirm('Para que el recordatorio llegue a tiempo, Android necesita el permiso "Alarmas y recordatorios". ¿Abrir el ajuste?')) {
      await abrirAjusteAlarmasExactas();
    }
  } catch (err) {
    f.activo.checked = false;
    await Ajustes.escribir("recordatorio", { ...conf, activo: false });
    toast(err.message);
  }
  pintarEstadoRecordatorio();
});

// ----- Clave de YouTube -----
async function pintarClave() {
  const clave = await leerClave();
  q("#formYoutube").clave.value = clave;
  q("#estadoClave").textContent = clave ? "Clave guardada. Los videos se ven dentro de la app." : "Sin clave: los videos se abren en YouTube.";
}
q("#formYoutube").addEventListener("submit", async e => {
  e.preventDefault();
  const clave = e.target.clave.value.trim();
  if (clave && !/^[A-Za-z0-9_\-]{30,60}$/.test(clave)) return toast("Esa clave no parece válida. Empieza con AIza…");
  await guardarClave(clave);
  pintarClave();
  if (!clave) return toast("Clave quitada");
  try { await buscarVideos("guiada", clave, true); toast("Clave guardada y funcionando"); }
  catch (err) { toast(err.message); }
});
q("#quitarClave").addEventListener("click", async () => { await guardarClave(""); pintarClave(); toast("Clave quitada"); });
document.addEventListener("click", e => {
  const b = e.target.closest(".ver-pass"); if (!b) return;
  const i = b.previousElementSibling; const ver = i.type === "password";
  i.type = ver ? "text" : "password"; b.textContent = ver ? "Ocultar" : "Ver";
  b.setAttribute("aria-label", ver ? "Ocultar clave" : "Ver clave");
});

// ----- PIN, respaldo y borrar -----
async function pintarAjustes() {
  const conf = await Ajustes.leer("recordatorio", { activo: false, hora: "20:00" });
  q("#formRecordatorio").activo.checked = conf.activo;
  q("#formRecordatorio").hora.value = conf.hora;
  const pin = await tienePin();
  q("#estadoPin").textContent = pin ? "Activado: se pide al abrir la app" : "Desactivado";
  q("#configurarPin").textContent = pin ? "Quitar PIN" : "Activar PIN";
  pintarEstadoRecordatorio();
  pintarClave();
}
q("#configurarPin").addEventListener("click", async () => {
  if (await tienePin()) {
    if (!confirm("¿Quitar el PIN? La app se abrirá sin pedirlo.")) return;
    await quitarPin(); pintarAjustes(); return toast("PIN desactivado");
  }
  pedirPinNuevo();
});
q("#exportarRespaldo").addEventListener("click", async () => {
  try {
    const datos = await exportarTodo();
    await compartirArchivo(`refugio-amigo-respaldo-${diaISO()}.json`, JSON.stringify(datos), "application/json");
  } catch (e) { if (!/cancel/i.test(e?.message || "")) toast("No se pudo crear la copia"); }
});
q("#importarRespaldo").addEventListener("click", () => q("#inputRespaldo").click());
q("#inputRespaldo").addEventListener("change", async e => {
  const archivo = e.target.files[0]; e.target.value = "";
  if (!archivo) return;
  if (!confirm("Cargar esta copia reemplazará lo que hay en este celular. ¿Continuar?")) return;
  try {
    await importarTodo(JSON.parse(await archivo.text()));
    await recargar(); refrescarTodo(); toast("Copia cargada");
  } catch (err) { toast(err.message || "Ese archivo no se pudo leer"); }
});
q("#borrarTodo").addEventListener("click", async () => {
  if (!confirm("¿Borrar TODO lo que guardaste en esta app? No se puede deshacer.")) return;
  if (!confirm("Última confirmación: se borrarán tus notas, emociones, cosas buenas y ajustes.")) return;
  await borrarTodo(); await programarRecordatorios({ activo: false }, false).catch(() => {});
  location.hash = ""; location.reload();
});

// ===================== Bloqueo con PIN =====================
let pinEscrito = "", modoPin = "abrir", pinNuevo = "", alDesbloquear = null;
q("#teclado").innerHTML = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "", "0", "⌫"]
  .map(t => t ? `<button type="button" data-t="${t}" aria-label="${t === "⌫" ? "Borrar" : t}">${t}</button>` : "<span></span>").join("");
const puntos = () => (q("#pinPuntos").innerHTML = Array.from({ length: 6 }, (_, i) => `<span class="${i < pinEscrito.length ? "lleno" : ""}"></span>`).join(""));

function bloquear(fn) {
  modoPin = "abrir"; pinEscrito = ""; alDesbloquear = fn || null;
  q("#tituloPin").textContent = "Escribe tu PIN"; q("#errorPin").textContent = "";
  q("#olvidePin").hidden = false;
  puntos(); q("#bloqueo").classList.remove("oculto");
}
function pedirPinNuevo() {
  modoPin = "nuevo"; pinEscrito = ""; pinNuevo = "";
  q("#tituloPin").textContent = "Elige un PIN de 4 a 6 números"; q("#errorPin").textContent = "";
  q("#olvidePin").hidden = true;
  puntos(); q("#bloqueo").classList.remove("oculto");
  if (!q("#cancelarPinNuevo")) q("#olvidePin").insertAdjacentHTML("afterend", `<button class="enlace-boton centro" id="cancelarPinNuevo">Cancelar</button>`);
  q("#cancelarPinNuevo").hidden = false;
}
document.addEventListener("click", e => { if (e.target.id === "cancelarPinNuevo") { e.target.hidden = true; q("#bloqueo").classList.add("oculto"); } });

async function confirmarPin() {
  if (modoPin === "abrir") {
    if (await verificarPin(pinEscrito)) {
      q("#bloqueo").classList.add("oculto"); const fn = alDesbloquear; alDesbloquear = null; fn?.();
    } else { q("#errorPin").textContent = "PIN incorrecto"; pinEscrito = ""; puntos(); }
  } else if (modoPin === "nuevo") {
    if (pinEscrito.length < 4) { q("#errorPin").textContent = "Usa al menos 4 números"; return; }
    pinNuevo = pinEscrito; pinEscrito = ""; modoPin = "repetir";
    q("#tituloPin").textContent = "Repite tu PIN"; q("#errorPin").textContent = ""; puntos();
  } else {
    if (pinEscrito !== pinNuevo) { q("#errorPin").textContent = "No coincide. Elige uno de nuevo."; pedirPinNuevo(); return; }
    await guardarPin(pinNuevo);
    q("#bloqueo").classList.add("oculto"); q("#cancelarPinNuevo") && (q("#cancelarPinNuevo").hidden = true);
    pintarAjustes(); toast("PIN activado");
  }
}
q("#teclado").addEventListener("click", e => {
  const t = e.target.closest("button")?.dataset.t; if (!t) return;
  q("#errorPin").textContent = "";
  if (t === "⌫") pinEscrito = pinEscrito.slice(0, -1);
  else if (pinEscrito.length < 6) pinEscrito += t;
  puntos();
  // Al abrir se comprueba en cuanto el PIN tiene la longitud guardada (se prueba de 4 a 6)
  if (modoPin === "abrir" && pinEscrito.length >= 4) {
    const intento = pinEscrito;
    verificarPin(intento).then(ok => {
      if (intento !== pinEscrito) return;                 // ya siguió escribiendo
      if (ok) confirmarPin();
      else if (intento.length === 6) { q("#errorPin").textContent = "PIN incorrecto"; pinEscrito = ""; puntos(); }
    });
  }
  if (modoPin !== "abrir" && pinEscrito.length === 6) confirmarPin();
});
// Botón "Listo" para PIN de 4 o 5 números al crearlo
q("#teclado").insertAdjacentHTML("afterend", `<button class="btn btn-principal pin-listo" id="pinListo">Listo</button>`);
q("#pinListo").addEventListener("click", confirmarPin);
q("#olvidePin").addEventListener("click", async () => {
  if (!confirm("Por seguridad, el PIN no se puede recuperar. La única forma de entrar es borrar todos los datos de la app. ¿Borrar todo?")) return;
  await borrarTodo(); location.reload();
});

let pausadoDesde = null;
alPausarYVolver(
  () => { pausadoDesde = Date.now(); },
  async () => {
    if (pausadoDesde && Date.now() - pausadoDesde > 60 * 1000 && await tienePin()) bloquear();
    pausadoDesde = null;
    await recargar(); pintarRacha(); pintarReto(); pintarCartas();
    reprogramar().catch(() => {});
    sincronizarEnSilencio().catch(() => {});
    if (location.hash === "#perfil") pintarEstadoRecordatorio();
  }
);

// ===================== Botón atrás de Android =====================
alBotonAtras(() => {
  if (!q("#bloqueo").classList.contains("oculto")) { if (modoPin !== "abrir") q("#bloqueo").classList.add("oculto"); return; }
  const dialogo = document.querySelector("dialog[open]");
  if (dialogo) { dialogo.close(); return; }
  const m = modalAbierto();
  if (m) { m.id === "modalRespira" ? cerrarRespira() : m.id === "modalVideo" ? cerrarVideo() : cerrarModal("#" + m.id); return; }
  const actual = location.hash.slice(1) || "inicio";
  if (actual !== "inicio") irA("inicio"); else salirDeApp();
});

alTocarNotificacion(e => {
  const carta = e?.notification?.extra?.carta;
  if (carta) {                                   // aviso de una carta al futuro
    irA("diario");
    document.querySelector('.segmentado [data-sub="cartas"]')?.click();
    abrirCartaPorUuid(carta);
    return;
  }
  irA("inicio"); preguntarComoEstas(true);
});

// ===================== Primer uso y arranque =====================
q("#formBienvenida").addEventListener("submit", async e => {
  e.preventDefault();
  const nombre = e.target.nombre.value.trim().slice(0, 60);
  if (!nombre) return;
  perfil = { nombre, bio: "", foto: null, creado: diaISO() };
  await Ajustes.escribir("perfil", perfil);
  cerrarModal("#modalBienvenida");
  pintarSaludo(); preguntarComoEstas();
});

function refrescarTodo() {
  pintarSaludo(); pintarResumen(); pintarRacha(); pintarEntradas(); pintarGratitud();
  pintarReto(); pintarCartas();
  if (location.hash === "#perfil") pintarPerfil();
}

iniciarCuidado({
  datos: () => ({ registros, entradas, gratitud }),
  alSincronizar: async () => { await recargar(); refrescarTodo(); reprogramar().catch(() => {}); },
});

(async () => {
  await recargar();
  mostrar(location.hash.slice(1) || "inicio");
  refrescarTodo();
  const arrancar = () => (perfil ? preguntarComoEstas() : abrirModal("#modalBienvenida"));
  if (await tienePin()) bloquear(arrancar); else arrancar();
  reprogramar().catch(() => {});
  sincronizarEnSilencio().catch(() => {});
})();
