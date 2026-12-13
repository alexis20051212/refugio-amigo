// ============ Reenviar el correo de verificación ============
const botonReenviar = document.getElementById("reenviar");
botonReenviar?.addEventListener("click", async () => {
  const ok = document.getElementById("mensajeReenvio");
  const error = document.getElementById("errorReenvio");
  ok.classList.add("oculto"); error.textContent = "";
  botonReenviar.disabled = true;
  try {
    const r = await fetch("/api/auth/reenviar-verificacion", {
      method: "POST",
      headers: { "X-CSRF-Token": document.querySelector('meta[name="csrf-token"]').content },
    });
    const res = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(res.error || "Algo salió mal");
    ok.textContent = res.mensaje; ok.classList.remove("oculto");
  } catch (e) { error.textContent = e.message; }
  setTimeout(() => (botonReenviar.disabled = false), 5000);
});
