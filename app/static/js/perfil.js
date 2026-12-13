// ============ Pantalla de perfil ============
let EMOCIONES = {};
let grafica = null;
let mesActual = new Date();      // mes que se ve en el calendario
let historialMes = {};           // datos del mes cargado
let diaSeleccionado = null;

const ETIQUETAS_ANIMO = { 1: "Bajo", 2: "Regular", 3: "Medio", 4: "Bien", 5: "Muy bien" };

// ---------- Foto de perfil ----------
$("#cambiarFoto").addEventListener("click", () => $("#inputFoto").click());
$("#inputFoto").addEventListener("change", async e => {
  const archivo = e.target.files[0];
  if (!archivo) return;
  if (archivo.size > 3 * 1024 * 1024) return toast("La imagen pesa más de 3 MB");
  const datos = new FormData();
  datos.append("foto", archivo);
  const boton = $("#cambiarFoto");
  boton.classList.add("cargando");
  try {
    const { foto } = await api("/api/perfil/foto", { method: "POST", body: datos });
    boton.querySelector("#inicial")?.remove();
    let img = $("#fotoPerfil");
    if (!img) {
      img = document.createElement("img");
      img.id = "fotoPerfil"; img.alt = "Foto de perfil";
      boton.prepend(img);
    }
    img.src = foto;
    // también la del menú
    const mini = $(".nav-perfil .avatar");
    mini.innerHTML = `<img src="${foto}" alt="">`;
    toast("Foto actualizada");
  } catch (err) { toast(err.message); }
  boton.classList.remove("cargando");
  e.target.value = "";
});

// ---------- Editar nombre y bio ----------
$("#editarPerfil").addEventListener("click", () => {
  $("#vistaDatos").classList.add("oculto");
  $("#formPerfil").classList.remove("oculto");
  $("#formPerfil [name=nombre]").focus();
});
$("#cancelarPerfil").addEventListener("click", () => {
  $("#formPerfil").classList.add("oculto");
  $("#vistaDatos").classList.remove("oculto");
});
$("#formPerfil").addEventListener("submit", async e => {
  e.preventDefault();
  const f = new FormData(e.target);
  try {
    await api("/api/perfil", { method: "PUT", body: JSON.stringify({ nombre: f.get("nombre"), bio: f.get("bio") }) });
    $("#nombrePerfil").textContent = f.get("nombre").trim();
    $("#bioPerfil").textContent = f.get("bio").trim() || "Escribe algo sobre ti…";
    $("#cancelarPerfil").click();
    toast("Perfil guardado");
  } catch (err) { toast(err.message); }
});

// ---------- Estadísticas y distribución ----------
async function cargarPerfil() {
  const p = await api("/api/perfil");
  const s = p.estadisticas;
  $("#statDias").textContent = s.dias;
  $("#statRegistros").textContent = s.registros;
  $("#statNotas").textContent = s.notas;
  $("#statFrecuente").textContent = s.frecuente ? `${EMOCIONES[s.frecuente].emoji} ${EMOCIONES[s.frecuente].nombre}` : "—";

  const total = Object.values(s.conteo).reduce((a, b) => a + b, 0);
  if (!total) {
    $("#distribucion").innerHTML = `<p class="vacio">Cuando registres cómo te sientes, aquí verás qué emociones aparecen más.</p>`;
    return;
  }
  $("#distribucion").innerHTML = Object.entries(EMOCIONES)
    .map(([k, c]) => ({ k, c, n: s.conteo[k] || 0 }))
    .sort((a, b) => b.n - a.n)
    .map(({ c, n }) => `
      <div class="dist-item" style="--c:${c.color}">
        <span class="emoji">${c.emoji}</span>
        <div class="dist-info">
          <div class="dist-fila"><span>${c.nombre}</span><span>${Math.round((n / total) * 100)}%</span></div>
          <div class="barra-fondo"><div class="barra-relleno" style="width:${(n / total) * 100}%;background:${c.color}"></div></div>
        </div>
      </div>`).join("");
}

// ---------- Gráfica del ánimo ----------
async function cargarGrafica(dias) {
  if (typeof Chart === "undefined") { $(".grafica-caja").innerHTML = `<p class="vacio">No se pudo cargar la gráfica (revisa tu conexión).</p>`; return; }
  const serie = await api(`/api/emociones/tendencia?dias=${dias}`);
  const etiquetas = serie.map(p => {
    const [, m, d] = p.dia.split("-");
    return `${Number(d)}/${Number(m)}`;
  });
  const valores = serie.map(p => p.valor);
  const ctx = $("#graficaAnimo").getContext("2d");
  const degradado = ctx.createLinearGradient(0, 0, 0, 260);
  degradado.addColorStop(0, "rgba(163, 139, 212, 0.35)");
  degradado.addColorStop(1, "rgba(191, 227, 214, 0.05)");

  if (grafica) grafica.destroy();
  grafica = new Chart(ctx, {
    type: "line",
    data: {
      labels: etiquetas,
      datasets: [{
        data: valores,
        borderColor: "#A38BD4",
        backgroundColor: degradado,
        fill: true,
        tension: 0.4,
        spanGaps: true,
        pointRadius: valores.map(v => (v == null ? 0 : 4)),
        pointBackgroundColor: "#fff",
        pointBorderColor: "#A38BD4",
        pointBorderWidth: 2,
        clip: false,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      animation: { duration: 1200, easing: "easeOutQuart" },
      layout: { padding: { top: 10, bottom: 6, right: 8 } },
      plugins: {
        legend: { display: false },
        tooltip: {
          backgroundColor: "#fff", titleColor: "#4A4458", bodyColor: "#8A8398",
          borderColor: "#EEE7F6", borderWidth: 1, padding: 10, displayColors: false,
          callbacks: { label: c => "Ánimo: " + ETIQUETAS_ANIMO[Math.round(c.parsed.y)] },
        },
      },
      scales: {
        y: {
          min: 1, max: 5,
          ticks: { stepSize: 1, color: "#8A8398", callback: v => ETIQUETAS_ANIMO[v] || "" },
          grid: { color: "rgba(201, 184, 232, 0.25)" }, border: { display: false },
        },
        x: { ticks: { color: "#8A8398", maxTicksLimit: 6, maxRotation: 0 }, grid: { display: false }, border: { display: false } },
      },
    },
  });
}
$$("#rangoDias button").forEach(b => b.addEventListener("click", () => {
  $$("#rangoDias button").forEach(x => x.classList.remove("activo"));
  b.classList.add("activo");
  cargarGrafica(b.dataset.dias);
}));

// ---------- Calendario ----------
const MESES = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const pad = n => String(n).padStart(2, "0");
const isoDia = (a, m, d) => `${a}-${pad(m + 1)}-${pad(d)}`;

function emocionPrincipal(dia) {
  if (!dia?.emociones.length) return null;
  const cuenta = {};
  dia.emociones.forEach(e => (cuenta[e.emocion] = (cuenta[e.emocion] || 0) + 1));
  return Object.entries(cuenta).sort((a, b) => b[1] - a[1])[0][0];
}

async function cargarMes() {
  const a = mesActual.getFullYear(), m = mesActual.getMonth();
  $("#tituloMes").textContent = `${MESES[m]} ${a}`;
  historialMes = await api(`/api/historial?mes=${a}-${pad(m + 1)}`);

  const primerDia = (new Date(a, m, 1).getDay() + 6) % 7; // lunes = 0
  const diasMes = new Date(a, m + 1, 0).getDate();
  const hoy = new Date();
  const hoyIso = isoDia(hoy.getFullYear(), hoy.getMonth(), hoy.getDate());

  let html = "<span></span>".repeat(primerDia);
  for (let d = 1; d <= diasMes; d++) {
    const iso = isoDia(a, m, d);
    const dia = historialMes[iso];
    const principal = emocionPrincipal(dia);
    const c = principal ? EMOCIONES[principal] : null;
    const tieneNotas = dia?.notas.length > 0;
    html += `<button class="cal-dia ${iso === hoyIso ? "hoy" : ""} ${c ? "con-datos" : ""} ${iso === diaSeleccionado ? "seleccionado" : ""}"
      data-dia="${iso}" ${c ? `style="--c:${c.color}"` : ""} aria-label="${fechaBonita(iso)}">
      <span class="num">${d}</span>
      ${c ? `<span class="cal-emoji">${c.emoji}</span>` : ""}
      ${tieneNotas ? `<span class="cal-nota" title="Tiene notas"></span>` : ""}
    </button>`;
  }
  $("#calGrid").innerHTML = html;

  // Al abrir: muestra hoy, o el último día con datos del mes
  if (!diaSeleccionado || !diaSeleccionado.startsWith(`${a}-${pad(m + 1)}`)) {
    const conDatos = Object.keys(historialMes).sort();
    const inicial = historialMes[hoyIso] ? hoyIso : conDatos[conDatos.length - 1];
    if (inicial) mostrarDia(inicial);
    else {
      $("#tituloDia").textContent = `${MESES[m]} ${a}`;
      $("#contenidoDia").innerHTML = `<p class="vacio">No hay registros este mes.</p>`;
    }
  }
}

function mostrarDia(iso) {
  diaSeleccionado = iso;
  $$(".cal-dia").forEach(b => b.classList.toggle("seleccionado", b.dataset.dia === iso));
  const dia = historialMes[iso];
  $("#tituloDia").textContent = fechaBonita(iso);
  const cont = $("#contenidoDia");
  if (!dia) {
    cont.innerHTML = `<p class="vacio">Este día no registraste nada.</p>`;
    return;
  }
  const emociones = dia.emociones.length
    ? `<h3>Cómo te sentiste</h3>
       <ol class="linea-tiempo">${dia.emociones.map(e => {
         const c = EMOCIONES[e.emocion];
         return `<li style="--c:${c.color}">
           <span class="lt-hora">${e.hora}</span>
           <span class="lt-punto"></span>
           <span class="lt-texto">${c.emoji} ${c.nombre} <small>intensidad ${e.intensidad}/10</small></span>
         </li>`;
       }).join("")}</ol>`
    : "";
  const notas = dia.notas.length
    ? `<h3>Lo que escribiste</h3>${dia.notas.map(n => {
        const c = EMOCIONES[n.emocion];
        return `<article class="entrada" style="--c:${c ? c.color : "var(--lavanda)"}">
          <div class="entrada-cabecera"><span>${c ? c.emoji + " " + c.nombre + " · " : ""}${n.hora}</span></div>
          <p>${escaparHTML(n.texto)}</p></article>`;
      }).join("")}`
    : `<p class="vacio pequeno">Este día no escribiste en tu diario.</p>`;
  cont.innerHTML = emociones + notas;
  cont.style.animation = "none"; cont.offsetHeight; cont.style.animation = "";
}

$("#calGrid").addEventListener("click", e => {
  const b = e.target.closest(".cal-dia");
  if (b) mostrarDia(b.dataset.dia);
});
$("#mesAnterior").addEventListener("click", () => { mesActual.setMonth(mesActual.getMonth() - 1, 1); cargarMes(); });
$("#mesSiguiente").addEventListener("click", () => { mesActual.setMonth(mesActual.getMonth() + 1, 1); cargarMes(); });

// ---------- Cambiar contraseña ----------
const formCambio = $("#formCambio");
const medidorCambio = ContrasenaSegura.conectar({
  input: formCambio.nueva,
  confirmar: formCambio.nueva2,
  nombre: () => $("#nombrePerfil").textContent,
  contenedor: $("#medidorCambio"),
});
$("#abrirCambio").addEventListener("click", () => {
  formCambio.classList.remove("oculto");
  $("#abrirCambio").classList.add("oculto");
  formCambio.actual.focus();
});
$("#cancelarCambio").addEventListener("click", () => {
  formCambio.reset();
  formCambio.classList.add("oculto");
  $("#abrirCambio").classList.remove("oculto");
  formCambio.querySelector(".error").innerHTML = "";
  medidorCambio.esValida();
});
formCambio.addEventListener("submit", async e => {
  e.preventDefault();
  const error = formCambio.querySelector(".error");
  if (!medidorCambio.esValida()) return ContrasenaSegura.mostrarErrores(error, "La contraseña nueva todavía no cumple todas las reglas");
  if (formCambio.nueva.value !== formCambio.nueva2.value) return ContrasenaSegura.mostrarErrores(error, "Las contraseñas nuevas no coinciden");
  try {
    await api("/api/auth/cambiar-password", {
      method: "POST",
      body: JSON.stringify({ actual: formCambio.actual.value, nueva: formCambio.nueva.value }),
    });
    // La sesión se renovó: recargamos para tomar el nuevo token CSRF
    toast("Contraseña actualizada");
    setTimeout(() => location.reload(), 900);
  } catch (err) { ContrasenaSegura.mostrarErrores(error, err.message, err.detalles); }
});

// ---------- Arranque ----------
(async () => {
  try {
    EMOCIONES = await api("/api/emociones/catalogo");
    await Promise.all([cargarPerfil(), cargarGrafica(30), cargarMes()]);
  } catch (e) { toast(e.message); }
})();
