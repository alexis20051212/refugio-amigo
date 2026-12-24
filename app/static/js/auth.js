// ============ Login, registro y recuperación ============
const CSRF = document.querySelector('meta[name="csrf-token"]').content;
const formularios = {
  login: document.getElementById("formLogin"),
  registro: document.getElementById("formRegistro"),
  recuperar: document.getElementById("formRecuperar"),
};

function mostrarVista(vista) {
  Object.entries(formularios).forEach(([k, f]) => f.classList.toggle("oculto", k !== vista));
  const tabs = document.getElementById("authTabs");
  tabs.classList.toggle("oculto", vista === "recuperar");
  tabs.classList.toggle("derecha", vista === "registro");
  tabs.querySelectorAll(".auth-tab").forEach(t => t.classList.toggle("activo", t.dataset.vista === vista));
  formularios[vista].querySelector("input")?.focus();
}
document.querySelectorAll("[data-vista]").forEach(t => t.addEventListener("click", () => mostrarVista(t.dataset.vista)));
document.querySelectorAll("[data-ir]").forEach(b => b.addEventListener("click", () => mostrarVista(b.dataset.ir)));
if (location.hash === "#registro") mostrarVista("registro");
if (location.hash === "#recuperar") mostrarVista("recuperar");
if (new URLSearchParams(location.search).get("cuenta") === "borrada") {
  document.getElementById("avisoCuentaBorrada")?.classList.remove("oculto");
  history.replaceState(null, "", "/login");
}

async function post(url, datos) {
  const r = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-CSRF-Token": CSRF },
    body: JSON.stringify(datos),
  });
  const res = await r.json().catch(() => ({}));
  if (!r.ok) { const e = new Error(res.error || "Algo salió mal"); e.detalles = res.detalles || []; throw e; }
  return res;
}

async function enviar(form, url, datos, alTerminar) {
  const error = form.querySelector(".error");
  const boton = form.querySelector("button[type=submit]");
  error.innerHTML = "";
  boton.disabled = true;
  try {
    const res = await post(url, datos);
    alTerminar(res);
  } catch (e) {
    ContrasenaSegura.mostrarErrores(error, e.message, e.detalles);
  }
  boton.disabled = false;
}

const entrar = () => { document.body.classList.add("saliendo"); setTimeout(() => (location.href = "/"), 400); };

// ----- Iniciar sesión -----
formularios.login.addEventListener("submit", e => {
  e.preventDefault();
  const f = new FormData(formularios.login);
  enviar(formularios.login, "/api/auth/login",
    { correo: f.get("correo"), password: f.get("password"), recordar: f.get("recordar") === "on" }, entrar);
});

// ----- Crear cuenta -----
const reg = formularios.registro;
const medidor = ContrasenaSegura.conectar({
  input: reg.password,
  confirmar: reg.password2,
  nombre: () => reg.nombre.value,
  correo: () => reg.correo.value,
  contenedor: document.getElementById("medidorRegistro"),
});
reg.addEventListener("submit", e => {
  e.preventDefault();
  const error = reg.querySelector(".error");
  if (!medidor.esValida()) return ContrasenaSegura.mostrarErrores(error, "Tu contraseña todavía no cumple todas las reglas");
  if (reg.password.value !== reg.password2.value) return ContrasenaSegura.mostrarErrores(error, "Las contraseñas no coinciden");
  if (!reg.acepta.checked) { reg.acepta.focus(); return ContrasenaSegura.mostrarErrores(error, "Acepta el aviso de privacidad y los términos para continuar"); }
  enviar(reg, "/api/auth/registro",
    { nombre: reg.nombre.value, correo: reg.correo.value, password: reg.password.value, acepta: true }, entrar);
});

// ----- Recuperar contraseña -----
formularios.recuperar.addEventListener("submit", e => {
  e.preventDefault();
  const f = formularios.recuperar;
  enviar(f, "/api/auth/recuperar", { correo: f.correo.value }, res => {
    const ok = f.querySelector(".exito");
    ok.textContent = res.mensaje;
    ok.classList.remove("oculto");
  });
});
