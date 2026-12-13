// ============ Modo claro / oscuro ============
// Se carga en <head> para aplicar el tema antes de dibujar la página (sin parpadeo).
(function () {
  const raiz = document.documentElement;
  let tema = null;
  try { tema = localStorage.getItem("tema"); } catch (e) { /* sin almacenamiento */ }
  if (!tema) tema = window.matchMedia("(prefers-color-scheme: dark)").matches ? "oscuro" : "claro";
  raiz.dataset.tema = tema;

  function actualizarBotones() {
    const oscuro = raiz.dataset.tema === "oscuro";
    document.querySelectorAll("[data-cambiar-tema]").forEach(b => {
      b.setAttribute("aria-label", oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro");
      b.title = oscuro ? "Modo claro" : "Modo oscuro";
    });
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = oscuro ? "#1C1A24" : "#FBF7F4";
  }

  document.addEventListener("DOMContentLoaded", () => {
    actualizarBotones();
    document.querySelectorAll("[data-cambiar-tema]").forEach(b => b.addEventListener("click", () => {
      raiz.dataset.tema = raiz.dataset.tema === "oscuro" ? "claro" : "oscuro";
      try { localStorage.setItem("tema", raiz.dataset.tema); } catch (e) {}
      actualizarBotones();
      document.dispatchEvent(new CustomEvent("tema-cambiado", { detail: raiz.dataset.tema }));
    }));
  });
})();
