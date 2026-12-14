// ============ Contraseñas seguras: medidor, lista de reglas y generador ============
// Estas reglas son un espejo de las del servidor (politica_password.py) para dar
// retroalimentación al instante. La validación definitiva siempre la hace el servidor.
const ContrasenaSegura = (() => {
  const SECUENCIAS = ["0123456789", "abcdefghijklmnopqrstuvwxyz", "qwertyuiop", "asdfghjkl", "zxcvbnm"];

  function tieneSecuencia(p) {
    p = p.toLowerCase();
    return SECUENCIAS.some(s => {
      for (let i = 0; i <= s.length - 4; i++) {
        const t = s.slice(i, i + 4);
        if (p.includes(t) || p.includes([...t].reverse().join(""))) return true;
      }
      return false;
    });
  }

  function palabrasPersonales(nombre, correo) {
    return [nombre || "", (correo || "").split("@")[0]]
      .flatMap(x => x.toLowerCase().split(/[\s._\-+]+/))
      .filter(w => w.length >= 3);
  }

  const REGLAS = [
    { id: "largo", texto: "12 caracteres o más", ok: p => p.length >= 12 && p.length <= 128 },
    { id: "min", texto: "Una minúscula", ok: p => /[a-zñáéíóú]/.test(p) },
    { id: "may", texto: "Una mayúscula", ok: p => /[A-ZÑÁÉÍÓÚ]/.test(p) },
    { id: "num", texto: "Un número", ok: p => /\d/.test(p) },
    { id: "sim", texto: "Un símbolo (! ? # $ % &)", ok: p => /[^A-Za-z0-9ñÑáéíóúÁÉÍÓÚ\s]/.test(p) },
    { id: "rep", texto: "Sin 3 caracteres iguales seguidos", ok: p => p.length > 0 && !/(.)\1\1/.test(p) },
    { id: "sec", texto: "Sin secuencias como 1234 o abcd", ok: p => p.length > 0 && !tieneSecuencia(p) },
    { id: "per", texto: "Sin tu nombre ni tu correo", ok: (p, ctx) => p.length > 0 && !palabrasPersonales(ctx.nombre, ctx.correo).some(w => p.toLowerCase().includes(w)) },
  ];

  // Fuerza aproximada en bits de entropía
  function fuerza(p) {
    if (!p) return 0;
    let alfabeto = 0;
    if (/[a-z]/.test(p)) alfabeto += 26;
    if (/[A-Z]/.test(p)) alfabeto += 26;
    if (/\d/.test(p)) alfabeto += 10;
    if (/[^A-Za-z0-9]/.test(p)) alfabeto += 32;
    let bits = p.length * Math.log2(Math.max(alfabeto, 1));
    if (/(.)\1\1/.test(p) || tieneSecuencia(p)) bits *= 0.6;
    return bits;
  }

  const NIVELES = [
    { min: 0, nombre: "Muy débil", clase: "n0" },
    { min: 40, nombre: "Débil", clase: "n1" },
    { min: 60, nombre: "Aceptable", clase: "n2" },
    { min: 80, nombre: "Fuerte", clase: "n3" },
    { min: 100, nombre: "Muy fuerte", clase: "n4" },
  ];

  // Genera con crypto.getRandomValues (aleatoriedad segura del navegador)
  function generar(largo = 18) {
    const grupos = ["abcdefghijkmnpqrstuvwxyz", "ABCDEFGHJKLMNPQRSTUVWXYZ", "23456789", "!#$%&*+-=?@^_"];
    const todos = grupos.join("");
    const azar = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
    for (let intento = 0; intento < 50; intento++) {
      const chars = grupos.map(g => g[azar(g.length)]);
      while (chars.length < largo) chars.push(todos[azar(todos.length)]);
      for (let i = chars.length - 1; i > 0; i--) { const j = azar(i + 1); [chars[i], chars[j]] = [chars[j], chars[i]]; }
      const p = chars.join("");
      if (REGLAS.every(r => r.ok(p, {}))) return p;
    }
    return generar(largo + 2);
  }

  /**
   * Conecta un campo de contraseña con su medidor.
   * opciones: { input, confirmar, nombre: () => "", correo: () => "", contenedor }
   */
  function conectar({ input, confirmar, nombre = () => "", correo = () => "", contenedor }) {
    contenedor.innerHTML = `
      <div class="medidor"><div class="medidor-barra"></div></div>
      <div class="medidor-fila">
        <span class="medidor-texto">Escribe una contraseña</span>
        <button type="button" class="enlace-boton generar">Generar una segura</button>
      </div>
      <ul class="reglas">${REGLAS.map(r => `<li data-r="${r.id}">${r.texto}</li>`).join("")}</ul>
      <p class="generada oculto"></p>`;
    const barra = contenedor.querySelector(".medidor-barra");
    const texto = contenedor.querySelector(".medidor-texto");
    const generada = contenedor.querySelector(".generada");

    function actualizar() {
      const p = input.value;
      const ctx = { nombre: nombre(), correo: correo() };
      let todas = true;
      REGLAS.forEach(r => {
        const ok = r.ok(p, ctx);
        todas = todas && ok;
        contenedor.querySelector(`[data-r="${r.id}"]`).classList.toggle("cumple", ok);
      });
      const bits = fuerza(p);
      let nivel = NIVELES.filter(n => bits >= n.min).pop();
      if (!todas && nivel.min >= 60) nivel = NIVELES[1];   // si falta una regla, no puede ser "fuerte"
      barra.className = "medidor-barra " + (p ? nivel.clase : "");
      barra.style.width = p ? Math.min(100, Math.max(8, bits)) + "%" : "0";
      texto.textContent = p ? nivel.nombre : "Escribe una contraseña";
      return todas;
    }

    contenedor.querySelector(".generar").addEventListener("click", async () => {
      const p = generar();
      input.value = p;
      if (confirmar) confirmar.value = p;
      input.type = "text";
      const boton = input.parentElement.querySelector(".ver-pass");
      if (boton) boton.textContent = "Ocultar";
      generada.innerHTML = `Guárdala en tu gestor de contraseñas. <button type="button" class="enlace-boton copiar">Copiar</button>`;
      generada.classList.remove("oculto");
      generada.querySelector(".copiar").addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(p); generada.querySelector(".copiar").textContent = "Copiada"; } catch {}
      });
      actualizar();
    });
    input.addEventListener("input", actualizar);
    actualizar();
    return { esValida: actualizar };
  }

  function mostrarErrores(elemento, mensaje, detalles = []) {
    elemento.innerHTML = escaparTexto(mensaje) +
      (detalles.length ? `<ul>${detalles.map(d => `<li>${escaparTexto(d)}</li>`).join("")}</ul>` : "");
  }

  function escaparTexto(t) { const d = document.createElement("div"); d.textContent = t ?? ""; return d.innerHTML; }

  // Botones "Ver / Ocultar"
  document.querySelectorAll(".ver-pass").forEach(b => b.addEventListener("click", () => {
    const input = b.previousElementSibling;
    const ver = input.type === "password";
    input.type = ver ? "text" : "password";
    b.textContent = ver ? "Ocultar" : "Ver";
    b.setAttribute("aria-label", ver ? "Ocultar contraseña" : "Ver contraseña");
  }));

  return { conectar, generar, mostrarErrores };
})();
