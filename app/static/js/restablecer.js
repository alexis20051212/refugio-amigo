// ============ Crear contraseña nueva desde el enlace del correo ============
const form = document.getElementById("formRestablecer");
if (form) {
  const medidor = ContrasenaSegura.conectar({
    input: form.password,
    confirmar: form.password2,
    contenedor: document.getElementById("medidorRestablecer"),
  });
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const error = form.querySelector(".error");
    if (!medidor.esValida()) return ContrasenaSegura.mostrarErrores(error, "Tu contraseña todavía no cumple todas las reglas");
    if (form.password.value !== form.password2.value) return ContrasenaSegura.mostrarErrores(error, "Las contraseñas no coinciden");
    const boton = form.querySelector("button[type=submit]");
    boton.disabled = true;
    try {
      const r = await fetch("/api/auth/restablecer", {
        method: "POST",
        headers: { "Content-Type": "application/json",
                   "X-CSRF-Token": document.querySelector('meta[name="csrf-token"]').content },
        body: JSON.stringify({ token: form.dataset.token, password: form.password.value }),
      });
      const res = await r.json().catch(() => ({}));
      if (!r.ok) throw Object.assign(new Error(res.error || "Algo salió mal"), { detalles: res.detalles || [] });
      location.href = "/";
    } catch (err) {
      ContrasenaSegura.mostrarErrores(error, err.message, err.detalles);
      boton.disabled = false;
    }
  });
}
