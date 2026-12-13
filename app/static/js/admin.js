// ============ Panel de administrador (solo estadísticas anónimas) ============
var EMOCIONES = {};
const graficas = {};

function colores() {
  const css = getComputedStyle(document.documentElement);
  const v = n => css.getPropertyValue(n).trim();
  return { texto: v("--texto-suave"), linea: v("--lavanda-fuerte"), menta: v("--menta"), rejilla: v("--borde"), superficie: v("--superficie") };
}

function opcionesBase(c, extraY = {}) {
  return {
    responsive: true, maintainAspectRatio: false,
    plugins: { legend: { display: false } },
    scales: {
      x: { ticks: { color: c.texto, maxTicksLimit: 8, maxRotation: 0 }, grid: { display: false }, border: { display: false } },
      y: { ticks: { color: c.texto, precision: 0 }, grid: { color: c.rejilla }, border: { display: false }, ...extraY },
    },
  };
}

function grafica(id, config) {
  graficas[id]?.destroy();
  graficas[id] = new Chart(document.getElementById(id), config);
}

async function cargar() {
  const d = await api("/api/admin/estadisticas");
  const t = d.totales;
  const tarjetas = [
    [t.usuarios, "usuarios"], [t.verificados, "con correo verificado"], [t.activos_7, "activos esta semana"],
    [t.nuevos_30, "nuevos en 30 días"], [t.registros, "emociones registradas"], [t.notas, "notas en diarios"],
    [t.gratitud, "días con gratitud"], [t.recordatorios, "con recordatorio"],
  ];
  $("#totales").innerHTML = tarjetas.map(([n, txt]) => `<div class="stat card-suave"><strong>${n}</strong><span>${txt}</span></div>`).join("");

  const c = colores();
  const etiquetas = d.por_dia.map(p => { const [, m, dd] = p.dia.split("-"); return `${+dd}/${+m}`; });
  grafica("graficaRegistros", {
    type: "bar",
    data: { labels: etiquetas, datasets: [{ data: d.por_dia.map(p => p.registros), backgroundColor: c.linea, borderRadius: 6 }] },
    options: opcionesBase(c),
  });
  grafica("graficaAnimoAdmin", {
    type: "line",
    data: { labels: etiquetas, datasets: [{ data: d.por_dia.map(p => p.animo), borderColor: c.menta, tension: .4, spanGaps: true,
            pointRadius: 3, pointBackgroundColor: c.superficie, pointBorderColor: c.menta, fill: false }] },
    options: opcionesBase(c, { min: 1, max: 5 }),
  });
  grafica("graficaHoras", {
    type: "bar",
    data: { labels: d.por_hora.map((_, h) => `${h}h`), datasets: [{ data: d.por_hora, backgroundColor: c.menta, borderRadius: 4 }] },
    options: opcionesBase(c),
  });

  const total = Object.values(d.emociones_30).reduce((a, b) => a + b, 0);
  $("#distribucionAdmin").innerHTML = total
    ? Object.entries(d.emociones_30).sort((a, b) => b[1] - a[1]).map(([k, n]) => {
        const e = EMOCIONES[k] || { nombre: k, emoji: "", color: "#ccc" };
        const pct = Math.round((n / total) * 100);
        return `<div class="dist-item" style="--c:${e.color}"><span class="emoji">${e.emoji}</span>
          <div class="dist-info"><div class="dist-fila"><span>${e.nombre}</span><span>${pct}%</span></div>
          <div class="barra-fondo"><div class="barra-relleno" style="width:${pct}%;background:${e.color}"></div></div></div></div>`;
      }).join("")
    : `<p class="vacio">Todavía no hay registros en los últimos 30 días.</p>`;
}

document.addEventListener("tema-cambiado", cargar);
(async () => {
  try {
    EMOCIONES = await api("/api/emociones/catalogo");
    await cargar();
  } catch (e) { toast(e.message); }
})();
