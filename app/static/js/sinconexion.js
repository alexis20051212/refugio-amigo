// ============ Modo sin conexión ============
// Lo que se escribe sin internet (diario, emociones y gratitud) se guarda en IndexedDB
// y se envía solo cuando vuelve la conexión. Patrón "outbox" (bandeja de salida).
const Pendientes = (() => {
  const BD = "refugio-amigo", ALMACEN = "pendientes";
  const RUTAS = ["/api/entradas", "/api/emociones", "/api/gratitud", "/api/retos/hoy"];
  let enviando = false;

  function abrir() {
    return new Promise((ok, mal) => {
      const r = indexedDB.open(BD, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ALMACEN, { keyPath: "id", autoIncrement: true });
      r.onsuccess = () => ok(r.result);
      r.onerror = () => mal(r.error);
    });
  }
  async function operar(modo, fn) {
    const db = await abrir();
    return new Promise((ok, mal) => {
      const tx = db.transaction(ALMACEN, modo);
      const resultado = fn(tx.objectStore(ALMACEN));
      tx.oncomplete = () => { db.close(); ok(resultado?.result); };
      tx.onerror = () => { db.close(); mal(tx.error); };
    });
  }
  const todos = () => operar("readonly", s => s.getAll()).then(x => x || []);
  const borrar = id => operar("readwrite", s => s.delete(id));
  const vaciar = () => operar("readwrite", s => s.clear());

  function fechaLocal() {
    const d = new Date(), p = n => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  // ¿Esta petición se puede guardar para después?
  function sePuedeGuardar(url, opciones) {
    return (opciones.method || "GET").toUpperCase() === "POST" && RUTAS.includes(new URL(url, location.origin).pathname);
  }

  async function guardar(url, opciones) {
    const cuerpo = JSON.parse(opciones.body || "{}");
    cuerpo.fecha = fechaLocal();
    const id = await operar("readwrite", s => s.add({ url, cuerpo, creado: Date.now() }));
    actualizarAviso();
    const ruta = new URL(url, location.origin).pathname;
    // Respuesta "optimista" para que la página siga funcionando
    if (ruta === "/api/entradas") return { ...cuerpo, id: "pendiente-" + id, etiquetas: cuerpo.etiquetas || [], pendiente: true };
    if (ruta === "/api/emociones") return { ok: true, pendiente: true, consejo: (window.EMOCIONES || {})[cuerpo.emocion] || {} };
    return { ok: true, pendiente: true };
  }

  async function lista(ruta) {
    return (await todos()).filter(p => new URL(p.url, location.origin).pathname === ruta);
  }

  async function tokenFresco() {
    const r = await fetch("/api/auth/csrf", { credentials: "same-origin", cache: "no-store" });
    if (!r.ok) throw new Error("sin token");
    const { csrf } = await r.json();
    window.CSRF = csrf;
    return csrf;
  }

  async function enviar() {
    if (enviando || !navigator.onLine) return;
    const cola = await todos();
    if (!cola.length) return;
    enviando = true;
    let enviados = 0, rechazados = 0;
    try {
      let token = await tokenFresco();
      for (const p of cola) {
        const mandar = t => fetch(p.url, {
          method: "POST", credentials: "same-origin",
          headers: { "Content-Type": "application/json", "X-CSRF-Token": t },
          body: JSON.stringify(p.cuerpo),
        });
        let r = await mandar(token);
        if (r.status === 403) { token = await tokenFresco(); r = await mandar(token); }
        if (r.status === 401) break;                   // la sesión terminó: se guardan para después
        if (r.ok) { await borrar(p.id); enviados++; }
        else if (r.status >= 400 && r.status < 500 && r.status !== 429) { await borrar(p.id); rechazados++; }
        else break;                                    // error del servidor o límite: se reintenta luego
      }
    } catch { /* se cayó la conexión otra vez */ }
    enviando = false;
    actualizarAviso();
    if (enviados) {
      typeof toast === "function" && toast(`Se enviaron ${enviados} ${enviados === 1 ? "cambio guardado" : "cambios guardados"} sin conexión`);
      window.dispatchEvent(new CustomEvent("pendientes-enviados"));
    }
    if (rechazados) typeof toast === "function" && toast(`${rechazados} cambios no se pudieron guardar`);
  }

  // ---------- Aviso en pantalla ----------
  let aviso = null;
  async function actualizarAviso() {
    if (!aviso) {
      aviso = document.createElement("div");
      aviso.className = "aviso-conexion oculto";
      aviso.setAttribute("role", "status");
      document.body.appendChild(aviso);
    }
    const n = (await todos().catch(() => [])).length;
    const txtN = n ? ` · ${n} ${n === 1 ? "cambio guardado" : "cambios guardados"} para enviar` : "";
    if (!navigator.onLine) {
      aviso.textContent = "Sin conexión. Lo que escribas se guardará en este dispositivo" + txtN;
      aviso.classList.remove("oculto", "enviando");
    } else if (n) {
      aviso.textContent = "Enviando lo que guardaste sin conexión" + txtN;
      aviso.classList.remove("oculto"); aviso.classList.add("enviando");
    } else {
      aviso.classList.add("oculto");
    }
  }

  window.addEventListener("online", () => { actualizarAviso(); enviar(); });
  window.addEventListener("offline", actualizarAviso);
  document.addEventListener("DOMContentLoaded", () => {
    actualizarAviso();
    setTimeout(enviar, 1500);
    setInterval(enviar, 2 * 60 * 1000);
  });

  // ---------- Al cerrar sesión: borrar datos guardados en este dispositivo ----------
  async function limpiarTodo() {
    await vaciar().catch(() => {});
    if ("caches" in window) for (const c of ["refugio-paginas", "refugio-datos"]) await caches.delete(c);
  }
  document.addEventListener("submit", async e => {
    if (!e.target.classList.contains("form-salir") || e.target.dataset.listo) return;
    e.preventDefault();
    const n = (await todos().catch(() => [])).length;
    if (n && !confirm(`Tienes ${n} ${n === 1 ? "cambio" : "cambios"} sin enviar porque no había internet. Si sales ahora se perderán. ¿Salir de todos modos?`)) return;
    await limpiarTodo();
    e.target.dataset.listo = "1";
    e.target.submit();
  });

  return { sePuedeGuardar, guardar, lista, enviar, limpiarTodo };
})();
