// ============ App instalable + recordatorio con notificación del navegador ============
let instalacionPendiente = null;

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}

// Botón "Instalar app" (Chrome, Edge y Android)
window.addEventListener("beforeinstallprompt", e => {
  e.preventDefault();
  instalacionPendiente = e;
  document.querySelectorAll("[data-instalar], [data-instalar-bloque]").forEach(b => b.classList.remove("oculto"));
});
document.querySelectorAll("[data-instalar]").forEach(b => b.addEventListener("click", async () => {
  if (!instalacionPendiente) return;
  instalacionPendiente.prompt();
  await instalacionPendiente.userChoice;
  instalacionPendiente = null;
  document.querySelectorAll("[data-instalar], [data-instalar-bloque]").forEach(x => x.classList.add("oculto"));
}));
window.addEventListener("appinstalled", () => {
  document.querySelectorAll("[data-instalar], [data-instalar-bloque]").forEach(x => x.classList.add("oculto"));
});

// ---------- Recordatorio en el navegador ----------
// Funciona mientras la página o la app instalada estén abiertas (el correo funciona siempre).
const RecordatorioNavegador = (() => {
  const CLAVE = "recordatorioNavegador";
  const leer = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; } };
  const guardar = d => { try { localStorage.setItem(CLAVE, JSON.stringify(d)); } catch {} };
  const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
  const horaActual = () => new Date().toTimeString().slice(0, 5);

  async function activar(hora) {
    if (!("Notification" in window)) throw new Error("Tu navegador no permite notificaciones");
    const permiso = await Notification.requestPermission();
    if (permiso !== "granted") throw new Error("No diste permiso para mostrar notificaciones");
    guardar({ ...leer(), activo: true, hora });
  }

  function desactivar() { guardar({ ...leer(), activo: false }); }

  async function revisar() {
    const c = leer();
    if (!c.activo || !("Notification" in window) || Notification.permission !== "granted") return;
    if (horaActual() < c.hora || c.ultimo === hoy()) return;
    try {
      const r = await fetch("/api/emociones/hoy", { credentials: "same-origin" });
      if (!r.ok) return;
      const { registrado } = await r.json();
      guardar({ ...c, ultimo: hoy() });
      if (registrado) return;
      const opciones = { body: "Tómate un minuto para registrar cómo te sientes.", icon: "/static/icons/icono-192.png",
                         badge: "/static/icons/icono-192.png", tag: "recordatorio-diario" };
      const reg = await navigator.serviceWorker?.getRegistration();
      if (reg) reg.showNotification("¿Cómo te sientes hoy?", opciones);
      else new Notification("¿Cómo te sientes hoy?", opciones);
    } catch { /* sin conexión */ }
  }

  if (document.body.dataset.sesion === "1") {
    revisar();
    setInterval(revisar, 60 * 1000);
  }
  return { activar, desactivar, estado: leer };
})();
