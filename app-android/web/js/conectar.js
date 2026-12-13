// ============ Arranque de la app: abre la dirección guardada o pide una ============
const CLAVE = "refugioServidor";
const params = new URLSearchParams(location.search);
let guardada = null;
try { guardada = localStorage.getItem(CLAVE); } catch {}
guardada = guardada || window.SERVIDOR_PREDETERMINADO || "";

const form = document.getElementById("formServidor");
const arranque = document.getElementById("arranque");
let temporizador = null;

function normalizar(texto) {
  let t = (texto || "").trim();
  if (t && !/^https?:\/\//i.test(t)) t = "https://" + t;
  const u = new URL(t);                    // lanza error si no es una dirección válida
  if (!["https:", "http:"].includes(u.protocol)) throw new Error("protocolo");
  return u.origin;
}

function abrir(url) {
  arranque.classList.remove("oculto");
  form.classList.add("oculto");
  document.getElementById("servidorActual").textContent = new URL(url).host;
  temporizador = setTimeout(() => location.replace(url + "/"), 1200);
}

function mostrarFormulario() {
  clearTimeout(temporizador);
  arranque.classList.add("oculto");
  form.classList.remove("oculto");
  if (guardada) form.url.value = guardada;
  form.url.focus();
}

document.getElementById("cambiar").addEventListener("click", mostrarFormulario);

form.addEventListener("submit", e => {
  e.preventDefault();
  const error = document.getElementById("error");
  error.textContent = "";
  let url;
  try { url = normalizar(form.url.value); } catch {
    error.textContent = "Escribe una dirección válida, por ejemplo https://tu-refugio.trycloudflare.com";
    return;
  }
  try { localStorage.setItem(CLAVE, url); } catch {}
  guardada = url;
  abrir(url);
});

if (guardada && !params.has("cambiar")) abrir(guardada);
else mostrarFormulario();
