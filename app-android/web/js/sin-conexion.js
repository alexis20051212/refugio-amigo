// ============ Pantalla sin conexión de la app ============
let pararGlobo = null;
const globo = document.getElementById("globo");
globo.addEventListener("click", () => {
  if (pararGlobo) { pararGlobo(); pararGlobo = null; document.getElementById("textoGlobo").textContent = "Toca el globo para seguir"; return; }
  pararGlobo = cicloRespiracion(globo, document.getElementById("textoGlobo"));
});
globo.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); globo.click(); } });

document.getElementById("reintentar").addEventListener("click", () => {
  let url = "";
  try { url = localStorage.getItem("refugioServidor") || ""; } catch {}
  url = url || window.SERVIDOR_PREDETERMINADO || "";
  location.replace(url ? url + "/" : "index.html");
});
window.addEventListener("online", () => toast("Volvió la conexión. Toca Reintentar."));
