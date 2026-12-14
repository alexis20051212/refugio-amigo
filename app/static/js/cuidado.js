// ============ Cuídate hoy: reto de autocuidado y cartas al futuro ============
(() => {
  if (!$("#retoCard")) return;

  // ---------- Reto del día ----------
  let reto = null;

  function pintarMedallas(caja, medallas) {
    caja.innerHTML = medallas.map(m => `
      <div class="medalla ${m.ganada ? "ganada" : ""}">
        <div class="medalla-circulo" aria-hidden="true"><span>${m.retos}</span></div>
        <strong>${m.nombre}</strong>
        <small>${m.ganada ? m.descripcion : `Se gana con ${m.retos} ${m.retos === 1 ? "reto" : "retos"}`}</small>
      </div>`).join("");
  }

  function pintarReto() {
    if (!reto) return;
    $("#retoTipo").textContent = reto.reto.tipo;
    $("#retoTexto").textContent = reto.reto.texto;
    $("#retoTotal").textContent = reto.total ? `${reto.total} ${reto.total === 1 ? "reto cumplido" : "retos cumplidos"}` : "";
    const boton = $("#retoCumplir");
    boton.textContent = reto.cumplido ? "Cumplido ✓" : "¡Lo cumplí!";
    boton.setAttribute("aria-pressed", String(reto.cumplido));
    boton.classList.toggle("cumplido", reto.cumplido);
    $("#retoCard").classList.toggle("hecho", reto.cumplido);
    const cambiar = $("#retoCambiar");
    cambiar.disabled = reto.cumplido || reto.cambios_restantes <= 0;
    cambiar.textContent = reto.cambios_restantes > 0 ? `Otro reto (${reto.cambios_restantes})` : "Sin cambios hoy";
    $("#retoSiguiente").textContent = reto.siguiente
      ? `Te faltan ${reto.siguiente.retos - reto.total} para la medalla "${reto.siguiente.nombre}".`
      : "¡Tienes todas las medallas de retos!";
    pintarMedallas($("#medallasRetos"), reto.medallas);
  }

  async function cargarReto() {
    try { reto = await api("/api/retos/hoy"); pintarReto(); }
    catch { $("#retoTexto").textContent = "No se pudo cargar el reto. Revisa tu conexión."; }
  }

  $("#retoCumplir").addEventListener("click", async () => {
    if (!reto) return;
    const cumplido = !reto.cumplido;
    try {
      const r = await api("/api/retos/hoy", { method: "POST", body: JSON.stringify({ cumplido }) });
      if (r.pendiente) {                       // sin internet: se envía después
        reto.cumplido = cumplido; reto.total += cumplido ? 1 : -1;
        toast("Guardado. Se enviará cuando vuelva el internet.");
      } else {
        reto = r;
        if (r.medalla_nueva) toast(`¡Ganaste la medalla "${r.medalla_nueva.nombre}"!`);
        else if (cumplido) toast("¡Bien hecho! Cuidarte también cuenta.");
      }
      pintarReto();
    } catch (e) { toast(e.message); }
  });

  $("#retoCambiar").addEventListener("click", async () => {
    try { reto = await api("/api/retos/hoy/cambiar", { method: "POST" }); pintarReto(); }
    catch (e) { toast(e.message); }
  });

  // ---------- Cartas al futuro ----------
  const dialogo = $("#dialogoCarta");
  let cartaAbierta = null;
  const fechaCorta = iso => {
    const [a, m, d] = iso.slice(0, 10).split("-").map(Number);
    return new Date(a, m - 1, d).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
  };

  async function cargarCartas() {
    let datos;
    try { datos = await api("/api/cartas"); } catch { return; }
    const aviso = $("#cartaAviso");
    aviso.classList.toggle("oculto", !datos.nuevas);
    aviso.textContent = datos.nuevas === 1 ? "Tienes una carta de tu yo del pasado lista para abrir."
      : `Tienes ${datos.nuevas} cartas de tu yo del pasado listas para abrir.`;
    const lista = $("#listaCartas");
    if (!datos.listas.length && !datos.pendientes.length) { lista.innerHTML = ""; return; }
    lista.innerHTML = `
      ${datos.listas.map(c => `
        <button type="button" class="carta-item lista ${c.leida ? "" : "nueva"}" data-id="${c.id}">
          <span class="carta-icono" aria-hidden="true">✉</span>
          <span><strong>${c.leida ? "Carta abierta" : "Carta lista para abrir"}</strong>
          <small>La escribiste el ${fechaCorta(c.creada)}</small></span>
        </button>`).join("")}
      ${datos.pendientes.map(c => `
        <div class="carta-item">
          <span class="carta-icono" aria-hidden="true">🔒</span>
          <span><strong>Se abre el ${fechaCorta(c.abrir)}</strong>
          <small>Faltan ${c.faltan} ${c.faltan === 1 ? "día" : "días"} · escrita el ${fechaCorta(c.creada)}</small></span>
        </div>`).join("")}`;
    lista.querySelectorAll("button.carta-item").forEach(b => b.addEventListener("click", () => {
      abrirCarta(datos.listas.find(c => String(c.id) === b.dataset.id));
    }));
  }

  async function abrirCarta(c) {
    cartaAbierta = c;
    $("#fechaCarta").textContent = `La escribiste el ${fechaCorta(c.creada)}.`;
    $("#textoCarta").textContent = c.texto;
    dialogo.showModal();
    if (!c.leida) {
      try { await api(`/api/cartas/${c.id}/leida`, { method: "POST" }); cargarCartas(); } catch { /* se marcará después */ }
    }
  }
  $("#cerrarCarta").addEventListener("click", () => dialogo.close());
  dialogo.addEventListener("click", e => { if (e.target === dialogo) dialogo.close(); });   // clic fuera
  $("#borrarCarta").addEventListener("click", async () => {
    if (!cartaAbierta || !confirm("¿Borrar esta carta? No se puede deshacer.")) return;
    try { await api(`/api/cartas/${cartaAbierta.id}`, { method: "DELETE" }); dialogo.close(); cargarCartas(); toast("Carta borrada"); }
    catch (e) { toast(e.message); }
  });

  $("#formCarta").addEventListener("submit", async e => {
    e.preventDefault();
    const texto = $("#cartaTexto").value.trim();
    if (!texto) { toast("Escribe tu carta antes de guardarla"); $("#cartaTexto").focus(); return; }
    const meses = Number(new FormData(e.target).get("meses"));
    try {
      const r = await api("/api/cartas", { method: "POST", body: JSON.stringify({ texto, meses }) });
      $("#cartaTexto").value = "";
      toast(`Carta guardada. Podrás abrirla el ${fechaCorta(r.abrir)}.`);
      cargarCartas();
    } catch (err) { toast(err.message); }
  });

  cargarReto();
  cargarCartas();
  window.addEventListener("pendientes-enviados", cargarReto);
})();
