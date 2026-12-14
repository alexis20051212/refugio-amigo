// ============ App: reto del día, cartas al futuro, resumen semanal y sincronización ============
import { BD } from "./db.js";
import { diaISO, fechaHora, EMOCIONES } from "./logica.js";
import { estadoReto, otroReto, sumarMeses, diasEntre, resumenSemanal, patronesEtiquetas, MEDALLAS_RETOS } from "./analisis.js";
import { leerConexion, conectar, desconectar, sincronizar } from "./sync.js";
import { programarCartas } from "./nativo.js";

const q = (s, c = document) => c.querySelector(s);
const esc = t => escaparHTML(t);
let datos = () => ({ registros: [], entradas: [], gratitud: [] });
let alSincronizar = async () => {};

export function iniciarCuidado(opciones) {
  datos = opciones.datos;
  alSincronizar = opciones.alSincronizar;
}

// ===================== Reto del día =====================
let reto = null, retos = [];

function pintarMedallasRetos(medallas) {
  q("#medallasRetos").innerHTML = medallas.map(m => `
    <div class="medalla ${m.ganada ? "ganada" : ""}">
      <div class="medalla-circulo" aria-hidden="true"><span>${m.retos}</span></div>
      <strong>${m.nombre}</strong>
      <small>${m.ganada ? m.descripcion : `Se gana con ${m.retos} ${m.retos === 1 ? "reto" : "retos"}`}</small>
    </div>`).join("");
}

export async function pintarReto() {
  retos = await BD.todos("retos");
  reto = estadoReto(retos);
  q("#retoTipo").textContent = reto.reto.tipo;
  q("#retoTexto").textContent = reto.reto.texto;
  q("#retoTotal").textContent = reto.total ? `${reto.total} ${reto.total === 1 ? "reto cumplido" : "retos cumplidos"}` : "";
  const b = q("#retoCumplir");
  b.textContent = reto.cumplido ? "Cumplido ✓" : "¡Lo cumplí!";
  b.setAttribute("aria-pressed", String(reto.cumplido));
  b.classList.toggle("cumplido", reto.cumplido);
  q("#retoCard").classList.toggle("hecho", reto.cumplido);
  const c = q("#retoCambiar");
  c.disabled = reto.cumplido || reto.cambios_restantes <= 0;
  c.textContent = reto.cambios_restantes > 0 ? `Otro reto (${reto.cambios_restantes})` : "Sin cambios hoy";
  q("#retoSiguiente").textContent = reto.siguiente
    ? `Te faltan ${reto.siguiente.retos - reto.total} para la medalla "${reto.siguiente.nombre}".`
    : "¡Tienes todas las medallas de retos!";
  pintarMedallasRetos(reto.medallas);
}

q("#retoCumplir").addEventListener("click", async () => {
  if (!reto) return;
  const cumplido = !reto.cumplido, antes = reto.total;
  await BD.guardar("retos", { dia: reto.dia, reto: reto.reto.id, cumplido, cambios: reto.cambios });
  await pintarReto();
  const medalla = cumplido && MEDALLAS_RETOS.find(m => antes < m.retos && m.retos <= reto.total);
  if (medalla) toast(`¡Ganaste la medalla "${medalla.nombre}"!`);
  else if (cumplido) toast("¡Bien hecho! Cuidarte también cuenta.");
});
q("#retoCambiar").addEventListener("click", async () => {
  if (!reto || reto.cumplido || reto.cambios_restantes <= 0) return;
  await BD.guardar("retos", { dia: reto.dia, reto: otroReto(reto.reto.id), cumplido: false, cambios: reto.cambios + 1 });
  pintarReto();
});

// ===================== Cartas al futuro =====================
const dialogo = q("#dialogoCarta");
let cartaAbierta = null;
const fechaCorta = iso => {
  const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
};

export async function pintarCartas() {
  const cartas = await BD.todos("cartas");
  const hoy = diaISO();
  const listas = cartas.filter(c => c.abrir <= hoy).sort((a, b) => b.abrir.localeCompare(a.abrir));
  const pendientes = cartas.filter(c => c.abrir > hoy).sort((a, b) => a.abrir.localeCompare(b.abrir));
  const nuevas = listas.filter(c => !c.leida).length;
  const aviso = q("#cartaAviso");
  aviso.classList.toggle("oculto", !nuevas);
  aviso.textContent = nuevas === 1 ? "Tienes una carta de tu yo del pasado lista para abrir."
    : `Tienes ${nuevas} cartas de tu yo del pasado listas para abrir.`;
  q("#listaCartas").innerHTML = listas.map(c => `
      <button type="button" class="carta-item ${c.leida ? "" : "nueva"}" data-uuid="${c.uuid}">
        <span class="carta-icono" aria-hidden="true">✉</span>
        <span><strong>${c.leida ? "Carta abierta" : "Carta lista para abrir"}</strong>
        <small>La escribiste el ${fechaCorta(c.creada)}</small></span>
      </button>`).join("") + pendientes.map(c => {
    const faltan = diasEntre(hoy, c.abrir);
    return `<div class="carta-item"><span class="carta-icono" aria-hidden="true">🔒</span>
        <span><strong>Se abre el ${fechaCorta(c.abrir)}</strong>
        <small>Faltan ${faltan} ${faltan === 1 ? "día" : "días"} · escrita el ${fechaCorta(c.creada)}</small></span></div>`;
  }).join("");
  q("#listaCartas").querySelectorAll("button[data-uuid]").forEach(b =>
    b.addEventListener("click", () => abrirCarta(cartas.find(c => c.uuid === b.dataset.uuid))));
  // Señal en la pestaña Diario cuando hay cartas nuevas
  document.querySelector('.barra-tabs [data-ir="diario"]')?.classList.toggle("con-aviso", nuevas > 0);
  programarCartas(cartas).catch(() => {});
  return nuevas;
}

async function abrirCarta(c) {
  if (!c) return;
  cartaAbierta = c;
  q("#fechaCarta").textContent = `La escribiste el ${fechaCorta(c.creada)}.`;
  q("#textoCarta").textContent = c.texto;
  dialogo.showModal();
  if (!c.leida) { await BD.guardar("cartas", { ...c, leida: true }); pintarCartas(); }
}
export function abrirCartaPorUuid(uuid) {
  BD.obtener("cartas", uuid).then(c => c && c.abrir <= diaISO() && abrirCarta(c));
}
q("#cerrarCarta").addEventListener("click", () => dialogo.close());
dialogo.addEventListener("click", e => { if (e.target === dialogo) dialogo.close(); });
q("#borrarCarta").addEventListener("click", async () => {
  if (!cartaAbierta || !confirm("¿Borrar esta carta? No se puede deshacer.")) return;
  await BD.borrar("cartas", cartaAbierta.uuid);
  dialogo.close(); pintarCartas(); toast("Carta borrada");
});
q("#formCarta").addEventListener("submit", async e => {
  e.preventDefault();
  const texto = q("#cartaTexto").value.trim().slice(0, 5000);
  if (!texto) { toast("Escribe tu carta antes de guardarla"); q("#cartaTexto").focus(); return; }
  const meses = Number(new FormData(e.target).get("meses"));
  const abrir = sumarMeses(diaISO(), meses);
  await BD.agregar("cartas", { texto, creada: fechaHora(), abrir, leida: false });
  q("#cartaTexto").value = "";
  toast(`Carta guardada. Podrás abrirla el ${fechaCorta(abrir)}.`);
  const cartas = await BD.todos("cartas");
  programarCartas(cartas, true).catch(() => {});
  pintarCartas();
});

// ===================== Resumen semanal y etiquetas =====================
export async function pintarAnalisis() {
  const { registros, entradas, gratitud } = datos();
  retos = await BD.todos("retos");
  const r = resumenSemanal(registros, retos.filter(x => x.cumplido).map(x => x.dia),
    gratitud.filter(g => g.cosas.some(Boolean)).map(g => g.dia));
  q("#rangoSemana").textContent = `Del ${fechaBonita(r.datos.desde)} al ${fechaBonita(r.datos.hasta)}`;
  q("#resumenSemana").dataset.tono = r.datos.tono;
  q("#frasesSemana").innerHTML = r.frases.map(f => `<li>${esc(f)}</li>`).join("");

  const patrones = patronesEtiquetas(entradas, registros);
  q("#patrones").innerHTML = patrones.length ? patrones.map(p => {
    const c = EMOCIONES[p.emocion] || {};
    return `<div class="patron" style="--c:${c.color || "var(--lavanda)"}">
      <span class="emoji" aria-hidden="true">${c.emoji || ""}</span>
      <div><strong>${esc(p.nombre)}</strong> <small>· ${p.notas} notas</small><p>${esc(p.frase)}</p></div></div>`;
  }).join("") : `<p class="vacio pequeno">Usa etiquetas en tu diario (por ejemplo Escuela o Amigos).
      Cuando tengas al menos 3 notas con la misma etiqueta, aquí verás qué emociones aparecen.</p>`;
}

// ===================== Sincronización (opcional) =====================
export async function pintarSync() {
  const s = await leerConexion();
  const conectado = !!s?.token;
  q("#formSync").classList.toggle("oculto", conectado);
  q("#estadoSync").classList.toggle("oculto", !conectado);
  if (s && !conectado) {
    q("#formSync").servidor.value = s.servidor;
    q("#formSync").correo.value = s.correo || "";
  }
  if (conectado) {
    const cuando = s.ultima ? new Date(s.ultima).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" }) : "todavía no";
    q("#textoSync").innerHTML = `Conectado como <strong>${esc(s.nombre)}</strong> (${esc(s.correo)}) en ${esc(new URL(s.servidor).host)}.<br>
      Última sincronización: ${esc(cuando)}`;
  }
}

async function ejecutarSync(silencioso = false) {
  const boton = q("#sincronizarAhora");
  boton.disabled = true; boton.textContent = "Sincronizando…";
  try {
    const r = await sincronizar();
    await alSincronizar();
    if (!silencioso) toast(r.recibidos || r.enviados ? `Listo: ${r.enviados} enviados, ${r.recibidos} recibidos` : "Todo está al día");
  } catch (e) {
    if (!silencioso || e.status === 401) toast(e.message);
  } finally {
    boton.disabled = false; boton.textContent = "Sincronizar ahora";
    pintarSync();
  }
}

q("#formSync").addEventListener("submit", async e => {
  e.preventDefault();
  const f = e.target, boton = f.querySelector("button[type=submit]");
  boton.disabled = true; boton.textContent = "Conectando…";
  try {
    const r = await conectar(f.servidor.value, f.correo.value.trim(), f.password.value);
    f.password.value = "";
    await alSincronizar();
    toast(`Cuenta conectada: ${r.enviados} enviados, ${r.recibidos} recibidos`);
  } catch (err) { toast(err.message); }
  finally { boton.disabled = false; boton.textContent = "Conectar y sincronizar"; pintarSync(); }
});
q("#sincronizarAhora").addEventListener("click", () => ejecutarSync());
q("#desconectarSync").addEventListener("click", async () => {
  if (!confirm("¿Desconectar tu cuenta? Tus datos se quedan en este celular.")) return;
  await desconectar(); pintarSync(); toast("Cuenta desconectada");
});

// Sincronización automática: al abrir, al volver y unos segundos después de cada cambio
let espera = null;
export async function sincronizarEnSilencio() {
  const s = await leerConexion();
  if (s?.token && navigator.onLine) await ejecutarSync(true);
}
window.addEventListener("datos-cambiados", () => {
  clearTimeout(espera);
  espera = setTimeout(sincronizarEnSilencio, 8000);
});
