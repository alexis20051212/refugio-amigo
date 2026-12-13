// ============ Funciones compartidas por todas las páginas ============
const $ = (s, c = document) => c.querySelector(s);
const $$ = (s, c = document) => [...c.querySelectorAll(s)];

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("ver");
  clearTimeout(t._t);
  t._t = setTimeout(() => t.classList.remove("ver"), 2800);
}

function escaparHTML(txt) {
  const d = document.createElement("div");
  d.textContent = txt ?? "";
  return d.innerHTML;
}

// Token CSRF: el servidor rechaza cualquier POST/PUT/DELETE que no lo traiga
window.CSRF = document.querySelector('meta[name="csrf-token"]')?.content || "";

async function api(url, opciones = {}, reintento = true) {
  const esForm = opciones.body instanceof FormData;
  const headers = { "X-CSRF-Token": window.CSRF };
  if (!esForm) headers["Content-Type"] = "application/json";
  let r;
  try {
    r = await fetch(url, { ...opciones, headers, credentials: "same-origin" });
  } catch {
    // Sin internet: el diario, las emociones y la gratitud se guardan para enviarlos después
    if (typeof Pendientes !== "undefined" && Pendientes.sePuedeGuardar(url, opciones)) {
      return Pendientes.guardar(url, opciones);
    }
    throw new Error("Sin conexión. Esto necesita internet.");
  }
  if (r.status === 401) { location.href = "/login"; throw new Error("Inicia sesión"); }
  const datos = await r.json().catch(() => ({}));
  // La página pudo quedar abierta mucho tiempo o venir de la caché: renovamos el token y reintentamos una vez
  if (r.status === 403 && reintento && !datos.verificar) {
    try {
      const t = await fetch("/api/auth/csrf", { credentials: "same-origin", cache: "no-store" }).then(x => x.json());
      window.CSRF = t.csrf;
      return api(url, opciones, false);
    } catch { /* seguimos con el error original */ }
  }
  if (!r.ok) throw Object.assign(new Error(datos.error || "Algo salió mal"), { detalles: datos.detalles || [] });
  return datos;
}

// Fechas en español: "sábado 12 de diciembre"
function fechaBonita(iso) {
  const [a, m, d] = iso.split("-").map(Number);
  return new Date(a, m - 1, d).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" });
}

// Menú del celular
$("#menuBtn")?.addEventListener("click", () => {
  $("#nav").classList.toggle("abierto");
  $("#menuBtn").classList.toggle("abierto");
});
$$("#nav a").forEach(a => a.addEventListener("click", () => {
  $("#nav").classList.remove("abierto");
  $("#menuBtn")?.classList.remove("abierto");
}));

// Ciclo de respiración 4 s inhala · 4 s sostén · 6 s exhala
// Si recibe un globo, solo se infla el cuerpo (el hilo se queda en su lugar).
function cicloRespiracion(burbuja, texto, alTerminarCiclo) {
  const objetivo = burbuja.querySelector(".globo-cuerpo") || burbuja;
  const esGlobo = objetivo !== burbuja;
  const fases = [
    { t: "Inhala…", d: 4000, s: esGlobo ? 1.35 : 1.6 },
    { t: "Sostén", d: 4000, s: esGlobo ? 1.38 : 1.6 },
    { t: "Exhala…", d: 6000, s: esGlobo ? 0.8 : 1 },
  ];
  let i = 0, timer = null, activo = true;
  burbuja.classList.add("respirando");
  const paso = () => {
    if (!activo) return;
    const f = fases[i];
    texto.textContent = f.t;
    objetivo.style.transitionDuration = f.d + "ms";
    objetivo.style.transform = `scale(${f.s})`;
    timer = setTimeout(() => {
      i = (i + 1) % fases.length;
      if (i === 0 && alTerminarCiclo) alTerminarCiclo();
      paso();
    }, f.d);
  };
  paso();
  return () => {
    activo = false;
    clearTimeout(timer);
    burbuja.classList.remove("respirando");
    objetivo.style.transitionDuration = "1200ms";
    objetivo.style.transform = "";
  };
}
