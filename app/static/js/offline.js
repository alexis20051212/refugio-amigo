// ============ Página sin conexión ============
let pararGlobo = null;
const globo = document.getElementById("globoOffline");
globo.addEventListener("click", () => {
  if (pararGlobo) { pararGlobo(); pararGlobo = null; $("#textoGloboOffline").textContent = "Toca el globo para seguir"; return; }
  pararGlobo = cicloRespiracion(globo, $("#textoGloboOffline"));
});
$("#reintentar").addEventListener("click", () => location.assign("/"));
window.addEventListener("online", () => toast("Volvió la conexión. Toca Reintentar."));
