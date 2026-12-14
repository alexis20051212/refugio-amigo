// ============ Juegos para relajarte y distraerte ============
// Cada juego es un objeto con la misma forma { l, alAjustar, dibujar, alSalir } (patrón Strategy):
// el bucle de animación solo dibuja el juego que está a la vista, así no gasta batería.
(() => {
  const qs = s => document.querySelector(s);
  const oscuro = () => document.documentElement.dataset.tema === "oscuro";
  const avisar = m => (typeof toast === "function" ? toast(m) : null);
  const leer = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
  const escribir = (k, v) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

  // ===================== Sonido suave (Web Audio) =====================
  const Sonido = (() => {
    let ctx = null, salida = null, arena = null;
    let activo = leer("juegosSonido", "si") !== "no";
    function c() {
      if (!ctx) {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
        salida = ctx.createGain(); salida.gain.value = 0.8;
        // Eco suave para que las notas se sientan como en un lugar amplio
        const eco = ctx.createDelay(); eco.delayTime.value = 0.28;
        const vuelta = ctx.createGain(); vuelta.gain.value = 0.3;
        const filtro = ctx.createBiquadFilter(); filtro.type = "lowpass"; filtro.frequency.value = 2200;
        salida.connect(ctx.destination); salida.connect(eco);
        eco.connect(filtro); filtro.connect(vuelta); vuelta.connect(eco); filtro.connect(ctx.destination);
      }
      if (ctx.state === "suspended") ctx.resume();
      return ctx;
    }
    function tono(f, dur = 1.8, vol = 0.15, tipo = "sine") {
      if (!activo) return;
      const a = c(), t = a.currentTime, o = a.createOscillator(), g = a.createGain();
      o.type = tipo; o.frequency.value = f;
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(salida); o.start(t); o.stop(t + dur + 0.05);
    }
    function pop() {
      if (!activo) return;
      const a = c(), t = a.currentTime, n = a.createBufferSource();
      const b = a.createBuffer(1, Math.floor(a.sampleRate * 0.07), a.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 3);
      n.buffer = b;
      const bp = a.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 900 + Math.random() * 1100; bp.Q.value = 1.4;
      const g = a.createGain(); g.gain.value = 0.55;
      n.connect(bp).connect(g).connect(a.destination); n.start(t);
    }
    // Arena: un ruido suave que suena más fuerte mientras más rápido rastrillas
    function arenaVolumen(v) {
      if (!activo && !arena) return;
      const a = c();
      if (!arena) {
        const b = a.createBuffer(1, a.sampleRate * 2, a.sampleRate), d = b.getChannelData(0);
        let u = 0;
        for (let i = 0; i < d.length; i++) { u = (u + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = u * 3 + (Math.random() * 2 - 1) * 0.2; }
        const s = a.createBufferSource(); s.buffer = b; s.loop = true;
        const f = a.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1400; f.Q.value = 0.5;
        const g = a.createGain(); g.gain.value = 0;
        s.connect(f).connect(g).connect(a.destination); s.start();
        arena = g;
      }
      arena.gain.setTargetAtTime(activo ? Math.min(0.3, v) : 0, a.currentTime, 0.08);
    }
    // Fondos de sonido en bucle (lluvia, olas): solo cambian el volumen cuando hace falta
    const bucles = {};
    function ambiente(clave, vol, { freq = 900, q = 0.6, tipo = "lowpass" } = {}) {
      const objetivo = activo && !document.hidden ? Math.round(vol * 100) / 100 : 0;
      let b = bucles[clave];
      if (!b) {
        if (!objetivo) return;
        const a = c();
        const buf = a.createBuffer(1, a.sampleRate * 3, a.sampleRate), d = buf.getChannelData(0);
        let u = 0;
        for (let i = 0; i < d.length; i++) { u = (u + 0.04 * (Math.random() * 2 - 1)) / 1.04; d[i] = u * 2.5 + (Math.random() * 2 - 1) * 0.25; }
        const s = a.createBufferSource(); s.buffer = buf; s.loop = true;
        const f = a.createBiquadFilter(); f.type = tipo; f.frequency.value = freq; f.Q.value = q;
        const g = a.createGain(); g.gain.value = 0;
        s.connect(f).connect(g).connect(a.destination); s.start();
        b = bucles[clave] = { g, ultimo: 0 };
      }
      if (b.ultimo === objetivo) return;
      b.ultimo = objetivo;
      b.g.gain.setTargetAtTime(objetivo, ctx.currentTime, 0.25);
    }
    const silencio = () => { for (const k in bucles) ambiente(k, 0); };
    document.addEventListener("visibilitychange", () => { if (document.hidden) { silencio(); if (arena) arenaVolumen(0); } });
    return {
      tono, pop, arenaVolumen, ambiente,
      get activo() { return activo; },
      set activo(x) { activo = x; escribir("juegosSonido", x ? "si" : "no"); if (!x) { arenaVolumen(0); silencio(); } },
    };
  })();

  // Escala pentatónica: cualquier combinación de notas suena bonita
  const PENTA = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  const notaPorPosicion = (v, total) => PENTA[Math.max(0, Math.min(PENTA.length - 1, Math.floor((v / total) * PENTA.length)))];
  const azar = (a, b) => a + Math.random() * (b - a);

  // ===================== Lienzos =====================
  function lienzo(id) {
    const c = qs("#" + id);
    const l = { c, ctx: c ? c.getContext("2d") : null, w: 0, h: 0 };
    l.ajustar = (forzar = false) => {
      const r = c.getBoundingClientRect();
      if (!r.width || !r.height) return false;
      const w = Math.round(r.width), h = Math.round(r.height);
      if (!forzar && w === l.w && h === l.h) return false;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      l.w = w; l.h = h; l.dpr = dpr; c.width = w * dpr; c.height = h * dpr;
      l.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return true;
    };
    return l;
  }
  const punto = (e, c) => { const r = c.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  function arrastre(c, { alEmpezar, alMover, alSoltar }) {
    let activo = false;
    c.addEventListener("pointerdown", e => { activo = true; c.setPointerCapture?.(e.pointerId); alEmpezar?.(punto(e, c)); });
    c.addEventListener("pointermove", e => { if (activo) alMover?.(punto(e, c)); });
    const fin = () => { if (activo) { activo = false; alSoltar?.(); } };
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(t => c.addEventListener(t, fin));
  }
  function guardarImagen(canvas, nombre) {
    const url = canvas.toDataURL("image/png");
    if (typeof window.guardarImagenJuego === "function") return window.guardarImagenJuego(url, nombre);   // app Android
    const a = Object.assign(document.createElement("a"), { href: url, download: nombre });
    document.body.appendChild(a); a.click(); a.remove();
  }

  const JUEGOS = {};

  // ===================== 1. Estanque zen =====================
  JUEGOS.estanque = (() => {
    const l = lienzo("lienzo-estanque");
    if (!l.c) return null;
    let ondas = [], peces = [], hojas = [], petalos = [], meta = null, metaHasta = 0;
    const COLORES = ["#F4A261", "#FFF6EC", "#E76F51", "#F6C85F", "#FFFFFF", "#F2A7BF"];

    function alAjustar() {
      peces = COLORES.slice(0, 5).map((color, i) => ({
        x: azar(40, l.w - 40), y: azar(40, l.h - 40), a: azar(0, 6.28), v: azar(0.55, 0.95), tam: azar(13, 20), color, fase: i * 1.3,
      }));
      hojas = Array.from({ length: 4 }, () => ({ x: azar(30, l.w - 30), y: azar(30, l.h - 30), r: azar(20, 34), rot: azar(0, 6.28), flor: Math.random() < 0.5 }));
    }
    l.c.addEventListener("pointerdown", e => {
      const p = punto(e, l.c);
      ondas.push({ x: p.x, y: p.y, r: 2, a: 1 });
      setTimeout(() => ondas.push({ x: p.x, y: p.y, r: 2, a: 0.6 }), 200);
      meta = p; metaHasta = performance.now() + 4000;
      Sonido.tono(notaPorPosicion(p.x, l.w), 2.6, 0.13);
    });

    const giro = (a, b, k) => a + ((((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * k);
    function pez(ctx, p, t) {
      const s = p.tam, cola = Math.sin(t / 170 + p.fase) * 0.35;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.a);
      ctx.fillStyle = "rgba(0,0,0,.13)"; ctx.beginPath(); ctx.ellipse(5, 8, s, s * 0.42, 0, 0, 7); ctx.fill();
      ctx.save(); ctx.translate(-s * 0.9, 0); ctx.rotate(cola); ctx.globalAlpha = 0.85; ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-s * 0.85, -s * 0.5); ctx.quadraticCurveTo(-s * 0.5, 0, -s * 0.85, s * 0.5); ctx.closePath(); ctx.fill();
      ctx.restore(); ctx.globalAlpha = 1;
      ctx.fillStyle = "rgba(255,255,255,.55)";
      ctx.beginPath(); ctx.ellipse(s * 0.05, s * 0.42, s * 0.28, s * 0.1, 0.6 + cola * 0.4, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(s * 0.05, -s * 0.42, s * 0.28, s * 0.1, -0.6 - cola * 0.4, 0, 7); ctx.fill();
      ctx.fillStyle = p.color; ctx.beginPath(); ctx.ellipse(0, 0, s, s * 0.42, 0, 0, 7); ctx.fill();
      ctx.fillStyle = "rgba(231,111,81,.8)"; ctx.beginPath(); ctx.ellipse(s * 0.15, -s * 0.06, s * 0.3, s * 0.18, 0.4, 0, 7); ctx.fill();
      ctx.fillStyle = "#3a3340"; ctx.beginPath(); ctx.arc(s * 0.72, -s * 0.15, 1.5, 0, 7); ctx.arc(s * 0.72, s * 0.15, 1.5, 0, 7); ctx.fill();
      ctx.restore();
    }

    function dibujar(t) {
      const { ctx, w, h } = l;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, oscuro() ? "#1f4552" : "#9ADBD6"); g.addColorStop(1, oscuro() ? "#132a33" : "#5FB0B7");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // Destellos de luz en el agua
      ctx.fillStyle = "rgba(255,255,255,.07)";
      for (let i = 0; i < 7; i++) { const y = ((t / 70 + i * 64) % (h + 40)) - 20; ctx.beginPath(); ctx.ellipse(w / 2 + Math.sin(t / 2000 + i) * w * 0.3, y, w * 0.35, 3, 0, 0, 7); ctx.fill(); }

      const ahora = performance.now();
      for (const p of peces) {
        const siguiendo = meta && ahora < metaHasta;
        if (siguiendo && Math.hypot(meta.x - p.x, meta.y - p.y) > 30) p.a = giro(p.a, Math.atan2(meta.y - p.y, meta.x - p.x), 0.035);
        else {
          p.a += Math.sin(t / 1400 + p.fase) * 0.012;
          const m = 46;
          if (p.x < m || p.x > w - m || p.y < m || p.y > h - m) p.a = giro(p.a, Math.atan2(h / 2 - p.y, w / 2 - p.x), 0.05);
        }
        const v = p.v * (siguiendo ? 1.7 : 1);
        p.x += Math.cos(p.a) * v; p.y += Math.sin(p.a) * v;
        pez(ctx, p, t);
      }

      ondas = ondas.filter(o => o.a > 0.02);
      for (const o of ondas) {
        o.r += 1.3; o.a *= 0.978;
        ctx.lineWidth = 2; ctx.strokeStyle = `rgba(255,255,255,${o.a * 0.75})`;
        ctx.beginPath(); ctx.arc(o.x, o.y, o.r, 0, 7); ctx.stroke();
        ctx.strokeStyle = `rgba(255,255,255,${o.a * 0.35})`; ctx.beginPath(); ctx.arc(o.x, o.y, o.r * 0.68, 0, 7); ctx.stroke();
      }

      for (const hj of hojas) {
        hj.rot += 0.0006;
        ctx.save(); ctx.translate(hj.x, hj.y + Math.sin(t / 1800 + hj.r) * 2); ctx.rotate(hj.rot);
        ctx.fillStyle = "rgba(0,0,0,.12)"; ctx.beginPath(); ctx.arc(4, 5, hj.r, 0, 7); ctx.fill();
        ctx.fillStyle = oscuro() ? "#4E8C6B" : "#7CC59A";
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, hj.r, 0.35, Math.PI * 2 - 0.05); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = "rgba(255,255,255,.18)"; ctx.lineWidth = 1;
        for (let k = 0; k < 6; k++) { const a = 0.5 + k * 0.95; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(a) * hj.r * 0.85, Math.sin(a) * hj.r * 0.85); ctx.stroke(); }
        if (hj.flor) {
          for (let k = 0; k < 8; k++) { ctx.rotate(Math.PI / 4); ctx.fillStyle = k % 2 ? "#F7C6D9" : "#FBE0EA"; ctx.beginPath(); ctx.ellipse(0, -8, 4, 9, 0, 0, 7); ctx.fill(); }
          ctx.fillStyle = "#F6D57A"; ctx.beginPath(); ctx.arc(0, 0, 4, 0, 7); ctx.fill();
        }
        ctx.restore();
      }

      if (Math.random() < 0.012) petalos.push({ x: azar(0, w), y: -10, r: azar(0, 6.28), v: azar(0.3, 0.7) });
      petalos = petalos.filter(p => p.y < h + 10);
      for (const p of petalos) {
        p.y += p.v; p.x += Math.sin(p.y / 30) * 0.4; p.r += 0.012;
        ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r); ctx.fillStyle = "rgba(247,198,217,.95)";
        ctx.beginPath(); ctx.ellipse(0, 0, 3, 6, 0, 0, 7); ctx.fill(); ctx.restore();
      }
    }
    return { l, alAjustar, dibujar };
  })();

  // ===================== 2. Jardín de arena =====================
  JUEGOS.arena = (() => {
    const l = lienzo("lienzo-arena");
    if (!l.c) return null;
    let modo = "rastrillo", previo = null, piedras = [];
    const colores = () => oscuro()
      ? { base: "#6E6052", sombra: "rgba(0,0,0,.3)", luz: "rgba(255,255,255,.14)" }
      : { base: "#ECDCC6", sombra: "rgba(120,90,60,.24)", luz: "rgba(255,255,255,.6)" };

    function alisar() {
      const { ctx, w, h } = l, c = colores();
      ctx.fillStyle = c.base; ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < (w * h) / 22; i++) {
        ctx.fillStyle = Math.random() < 0.5 ? "rgba(0,0,0,.05)" : "rgba(255,255,255,.14)";
        ctx.fillRect(Math.random() * w, Math.random() * h, 1, 1);
      }
      piedras.forEach(piedra);
    }
    function piedra(p) {
      const { ctx } = l, c = colores();
      for (let k = 1; k <= 3; k++) {
        ctx.lineWidth = 2.2; ctx.strokeStyle = c.sombra; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r + k * 9, (p.r + k * 9) * 0.86, 0, 0, 7); ctx.stroke();
        ctx.lineWidth = 1.1; ctx.strokeStyle = c.luz; ctx.beginPath(); ctx.ellipse(p.x, p.y - 1.6, p.r + k * 9, (p.r + k * 9) * 0.86, 0, 0, 7); ctx.stroke();
      }
      ctx.fillStyle = "rgba(0,0,0,.2)"; ctx.beginPath(); ctx.ellipse(p.x + 3, p.y + 5, p.r, p.r * 0.78, 0, 0, 7); ctx.fill();
      const g = ctx.createRadialGradient(p.x - p.r * 0.35, p.y - p.r * 0.4, 1, p.x, p.y, p.r);
      g.addColorStop(0, "#B4AEA8"); g.addColorStop(1, "#5E5956");
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(p.x, p.y, p.r, p.r * 0.8, 0, 0, 7); ctx.fill();
    }
    function rastrillar(a, b) {
      const { ctx } = l, c = colores();
      const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d < 0.8) return;
      const nx = -dy / d, ny = dx / d;
      ctx.lineCap = "round";
      for (let i = -2; i <= 2; i++) {
        const o = i * 7;
        ctx.lineWidth = 2.6; ctx.strokeStyle = c.sombra;
        ctx.beginPath(); ctx.moveTo(a.x + nx * o, a.y + ny * o); ctx.lineTo(b.x + nx * o, b.y + ny * o); ctx.stroke();
        ctx.lineWidth = 1.2; ctx.strokeStyle = c.luz;
        ctx.beginPath(); ctx.moveTo(a.x + nx * (o + 1.8), a.y + ny * (o + 1.8)); ctx.lineTo(b.x + nx * (o + 1.8), b.y + ny * (o + 1.8)); ctx.stroke();
      }
      Sonido.arenaVolumen(Math.min(1, d / 22) * 0.28);
    }
    arrastre(l.c, {
      alEmpezar: p => {
        if (modo === "piedra") {
          const pi = { x: p.x, y: p.y, r: azar(11, 20) };
          piedras.push(pi); piedra(pi); Sonido.tono(146.8, 1.4, 0.13, "triangle");
          return;
        }
        previo = p;
      },
      alMover: p => { if (previo) { rastrillar(previo, p); previo = p; } },
      alSoltar: () => { previo = null; Sonido.arenaVolumen(0); },
    });

    qs("#arenaModo")?.addEventListener("click", e => {
      modo = modo === "rastrillo" ? "piedra" : "rastrillo";
      e.currentTarget.textContent = modo === "rastrillo" ? "Poner piedras" : "Rastrillar";
      e.currentTarget.classList.toggle("activo", modo === "piedra");
    });
    qs("#arenaAlisar")?.addEventListener("click", () => {
      const { ctx, w, h } = l, c = colores();
      let paso = 0;
      Sonido.tono(196, 2.2, 0.08);
      (function animar() {
        ctx.globalAlpha = 0.2; ctx.fillStyle = c.base; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 1;
        if (++paso < 16) requestAnimationFrame(animar); else alisar();
      })();
    });
    qs("#arenaQuitarPiedras")?.addEventListener("click", () => { piedras = []; alisar(); });
    document.addEventListener("tema-cambiado", () => l.w && alisar());
    return { l, alAjustar: alisar, alSalir: () => { previo = null; Sonido.arenaVolumen(0); } };
  })();

  // ===================== 3. Mandala mágico =====================
  JUEGOS.mandala = (() => {
    const l = lienzo("lienzo-mandala");
    if (!l.c) return null;
    let previo = null, matiz = azar(0, 360), simetria = 8, distancia = 0;

    function fondo() {
      const { ctx, w, h } = l;
      ctx.fillStyle = oscuro() ? "#1E1A28" : "#FFFDFB"; ctx.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, R = Math.hypot(w, h) / 2;
      ctx.lineWidth = 1; ctx.strokeStyle = oscuro() ? "rgba(255,255,255,.05)" : "rgba(163,139,212,.13)";
      for (let i = 0; i < simetria; i++) {
        const a = (i * 2 * Math.PI) / simetria;
        ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.stroke();
      }
      for (let r = 40; r < R; r += 40) { ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.stroke(); }
    }
    function trazo(a, b) {
      const { ctx, w, h } = l, cx = w / 2, cy = h / 2;
      matiz = (matiz + 0.7) % 360;
      const color = `hsl(${matiz}, 72%, ${oscuro() ? 72 : 66}%)`;
      ctx.lineCap = "round"; ctx.lineWidth = 3.2; ctx.strokeStyle = color;
      ctx.shadowColor = color; ctx.shadowBlur = oscuro() ? 12 : 3;
      for (let i = 0; i < simetria; i++) {
        for (const espejo of [1, -1]) {
          ctx.save(); ctx.translate(cx, cy); ctx.rotate((i * 2 * Math.PI) / simetria); ctx.scale(1, espejo);
          ctx.beginPath(); ctx.moveTo(a.x - cx, a.y - cy); ctx.lineTo(b.x - cx, b.y - cy); ctx.stroke();
          ctx.restore();
        }
      }
      ctx.shadowBlur = 0;
      distancia += Math.hypot(b.x - a.x, b.y - a.y);
      if (distancia > 80) { distancia = 0; Sonido.tono(PENTA[Math.floor(azar(3, PENTA.length))], 2.2, 0.06); }
    }
    arrastre(l.c, {
      alEmpezar: p => { previo = p; trazo(p, { x: p.x + 0.1, y: p.y + 0.1 }); },
      alMover: p => { if (previo) { trazo(previo, p); previo = p; } },
      alSoltar: () => { previo = null; },
    });
    qs("#mandalaSimetria")?.addEventListener("click", e => {
      simetria = simetria === 6 ? 8 : simetria === 8 ? 12 : 6;
      e.currentTarget.textContent = `Simetría: ${simetria}`;
      fondo();
    });
    qs("#mandalaBorrar")?.addEventListener("click", fondo);
    qs("#mandalaGuardar")?.addEventListener("click", () => guardarImagen(l.c, "mi-mandala.png"));
    return { l, alAjustar: fondo, alSalir: () => { previo = null; } };
  })();

  // ===================== 4. Constelaciones =====================
  JUEGOS.cielo = (() => {
    const l = lienzo("lienzo-cielo");
    if (!l.c) return null;
    let estrellas = [], unidas = [], terminadas = [], fugaz = null, creadas = Number(leer("constelaciones", "0"));
    const N1 = ["La Brújula", "El Farol", "La Ballena", "El Abrazo", "La Cometa", "El Colibrí", "La Llave", "El Faro", "La Pluma", "El Puente", "El Velero", "La Mariposa"];
    // Terminaciones que funcionan con cualquier nombre (sin género)
    const N2 = ["de la Calma", "que Respira", "del Silencio", "que Sueña", "del Mañana", "de la Esperanza", "de la Paz", "que Abraza", "del Valor"];

    function alAjustar() {
      const { w, h } = l;
      estrellas = Array.from({ length: Math.max(26, Math.round((w * h) / 5200)) }, (_, i) => ({
        x: azar(18, w - 18), y: azar(18, h - 18), r: azar(0.9, 2.4), f: azar(0, 6.28), i,
      }));
      unidas = []; terminadas = [];
      actualizarContador();
    }
    const actualizarContador = () => { const c = qs("#contadorConstelaciones"); if (c) c.textContent = creadas; };

    l.c.addEventListener("pointerdown", e => {
      const p = punto(e, l.c);
      let mejor = null, dist = 36;
      for (const s of estrellas) { const d = Math.hypot(s.x - p.x, s.y - p.y); if (d < dist) { dist = d; mejor = s; } }
      if (!mejor || unidas[unidas.length - 1] === mejor) return;
      unidas.push(mejor);
      Sonido.tono(notaPorPosicion(l.h - mejor.y, l.h), 3, 0.12);
    });

    function dibujar(t) {
      const { ctx, w, h } = l;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#121731"); g.addColorStop(1, "#2C2147");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      // Nebulosas suaves
      for (const [x, y, r, col] of [[w * 0.25, h * 0.3, w * 0.45, "201,184,232"], [w * 0.8, h * 0.75, w * 0.4, "158,216,208"]]) {
        const n = ctx.createRadialGradient(x, y, 0, x, y, r);
        n.addColorStop(0, `rgba(${col},.13)`); n.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = n; ctx.fillRect(0, 0, w, h);
      }
      // Constelaciones terminadas
      for (const c of terminadas) {
        ctx.strokeStyle = "rgba(201,184,232,.35)"; ctx.lineWidth = 1.2;
        ctx.beginPath(); c.puntos.forEach((s, i) => (i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y))); ctx.stroke();
        ctx.fillStyle = "rgba(236,230,245,.6)"; ctx.font = "600 12px Nunito, sans-serif"; ctx.textAlign = "center";
        ctx.fillText(c.nombre, c.x, c.y);
      }
      // La que estás creando
      if (unidas.length > 1) {
        ctx.strokeStyle = "rgba(246,213,122,.9)"; ctx.lineWidth = 2; ctx.shadowColor = "#F6D57A"; ctx.shadowBlur = 10;
        ctx.beginPath(); unidas.forEach((s, i) => (i ? ctx.lineTo(s.x, s.y) : ctx.moveTo(s.x, s.y))); ctx.stroke();
        ctx.shadowBlur = 0;
      }
      // Estrellas
      for (const s of estrellas) {
        const brillo = 0.55 + 0.45 * Math.sin(t / 700 + s.f);
        const elegida = unidas.includes(s);
        ctx.fillStyle = elegida ? "#F6D57A" : `rgba(255,255,255,${brillo})`;
        ctx.shadowColor = elegida ? "#F6D57A" : "#fff"; ctx.shadowBlur = elegida ? 14 : 6 * brillo;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r * (elegida ? 1.9 : 1), 0, 7); ctx.fill();
      }
      ctx.shadowBlur = 0;
      // Estrella fugaz de vez en cuando
      if (!fugaz && Math.random() < 0.002) fugaz = { x: azar(w * 0.2, w), y: azar(0, h * 0.4), v: azar(5, 8), vida: 1 };
      if (fugaz) {
        fugaz.x -= fugaz.v; fugaz.y += fugaz.v * 0.45; fugaz.vida -= 0.015;
        const gr = ctx.createLinearGradient(fugaz.x, fugaz.y, fugaz.x + 70, fugaz.y - 32);
        gr.addColorStop(0, `rgba(255,255,255,${fugaz.vida})`); gr.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = gr; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(fugaz.x, fugaz.y); ctx.lineTo(fugaz.x + 70, fugaz.y - 32); ctx.stroke();
        if (fugaz.vida <= 0) fugaz = null;
      }
    }

    qs("#cieloTerminar")?.addEventListener("click", () => {
      if (unidas.length < 2) return avisar("Toca al menos 2 estrellas para unirlas");
      const nombre = `${N1[Math.floor(azar(0, N1.length))]} ${N2[Math.floor(azar(0, N2.length))]}`;
      const x = unidas.reduce((a, s) => a + s.x, 0) / unidas.length;
      const y = Math.min(...unidas.map(s => s.y)) - 12;
      terminadas.push({ puntos: unidas, nombre, x, y: Math.max(16, y) });
      unidas = [];
      creadas++; escribir("constelaciones", String(creadas)); actualizarContador();
      [0, 2, 4].forEach((k, i) => setTimeout(() => Sonido.tono(PENTA[k + 4], 3, 0.1), i * 160));
      avisar(`Creaste la constelación "${nombre}"`);
    });
    qs("#cieloDeshacer")?.addEventListener("click", () => unidas.pop());
    qs("#cieloNuevo")?.addEventListener("click", alAjustar);
    return { l, alAjustar, dibujar };
  })();

  // ===================== 5. Linternas al cielo =====================
  JUEGOS.linternas = (() => {
    const l = lienzo("lienzo-linternas");
    if (!l.c) return null;
    let linternas = [], lejanas = [], estrellas = [];

    function alAjustar() {
      const { w, h } = l;
      estrellas = Array.from({ length: 50 }, () => ({ x: azar(0, w), y: azar(0, h * 0.6), r: azar(0.5, 1.4), f: azar(0, 6.28), calida: false }));
      lejanas = Array.from({ length: 7 }, () => ({ x: azar(0, w), y: azar(h * 0.2, h * 0.75), v: azar(0.08, 0.18), f: azar(0, 6.28), s: azar(0.18, 0.32) }));
    }
    function soltar(texto, x) {
      const { w, h } = l;
      linternas.push({ x: x ?? w / 2 + azar(-30, 30), y: h - 50, vy: azar(0.45, 0.6), f: azar(0, 6.28), texto: (texto || "").slice(0, 60), edad: 0 });
      [0, 2, 4, 7].forEach((k, i) => setTimeout(() => Sonido.tono(PENTA[k], 2.6, 0.08), i * 220));
    }
    l.c.addEventListener("pointerdown", e => { const p = punto(e, l.c); if (p.y > l.h * 0.5) soltar("", p.x); });

    function farol(ctx, x, y, s, t, f, alfa = 1) {
      const parpadeo = 0.85 + 0.15 * Math.sin(t / 120 + f) * Math.sin(t / 77 + f);
      const halo = ctx.createRadialGradient(x, y, 0, x, y, 60 * s);
      halo.addColorStop(0, `rgba(255,190,110,${0.45 * alfa * parpadeo})`); halo.addColorStop(1, "rgba(255,190,110,0)");
      ctx.fillStyle = halo; ctx.beginPath(); ctx.arc(x, y, 60 * s, 0, 7); ctx.fill();
      const cuerpo = ctx.createLinearGradient(x, y - 26 * s, x, y + 22 * s);
      cuerpo.addColorStop(0, `rgba(255,214,140,${alfa})`); cuerpo.addColorStop(1, `rgba(240,128,70,${alfa})`);
      ctx.fillStyle = cuerpo;
      ctx.beginPath();
      ctx.moveTo(x - 16 * s, y - 24 * s); ctx.lineTo(x + 16 * s, y - 24 * s);
      ctx.quadraticCurveTo(x + 22 * s, y, x + 13 * s, y + 22 * s); ctx.lineTo(x - 13 * s, y + 22 * s);
      ctx.quadraticCurveTo(x - 22 * s, y, x - 16 * s, y - 24 * s);
      ctx.fill();
      ctx.fillStyle = `rgba(255,250,220,${0.9 * alfa * parpadeo})`;
      ctx.beginPath(); ctx.ellipse(x, y + 16 * s, 6 * s, 4 * s, 0, 0, 7); ctx.fill();
    }

    function dibujar(t) {
      const { ctx, w, h } = l;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "#15142E"); g.addColorStop(0.7, "#352851"); g.addColorStop(1, "#4A3460");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      for (const s of estrellas) {
        ctx.fillStyle = s.calida ? `rgba(255,214,140,${0.6 + 0.4 * Math.sin(t / 600 + s.f)})` : `rgba(255,255,255,${0.4 + 0.4 * Math.sin(t / 800 + s.f)})`;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.calida ? 1.8 : s.r, 0, 7); ctx.fill();
      }
      for (const f of lejanas) {
        f.y -= f.v; f.x += Math.sin(t / 3000 + f.f) * 0.08;
        if (f.y < -20) { f.y = h * 0.8; f.x = azar(0, w); }
        farol(ctx, f.x, f.y, f.s, t, f.f, 0.7);
      }
      // Colinas
      ctx.fillStyle = "#17122A";
      ctx.beginPath(); ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 10) ctx.lineTo(x, h - 34 - Math.sin(x / 70) * 12 - Math.sin(x / 23) * 4);
      ctx.lineTo(w, h); ctx.fill();

      linternas = linternas.filter(n => {
        n.edad++; n.y -= n.vy; n.x += Math.sin(t / 900 + n.f) * 0.35;
        const s = Math.max(0.2, Math.min(1, n.y / (h * 0.85)));
        const alfa = n.y < h * 0.12 ? Math.max(0, n.y / (h * 0.12)) : 1;
        farol(ctx, n.x, n.y, s, t, n.f, alfa);
        if (n.texto && n.edad < 260) {
          ctx.globalAlpha = Math.min(1, (260 - n.edad) / 80);
          ctx.fillStyle = "#FFF3DC"; ctx.font = "700 14px Nunito, sans-serif"; ctx.textAlign = "center";
          ctx.fillText(n.texto.length > 34 ? n.texto.slice(0, 33) + "…" : n.texto, n.x, n.y - 40 * s);
          ctx.globalAlpha = 1;
        }
        if (alfa <= 0) {
          estrellas.push({ x: n.x, y: Math.max(8, n.y), r: 1.6, f: azar(0, 6.28), calida: true });
          if (estrellas.length > 90) estrellas.splice(50, 1);
          return false;
        }
        return true;
      });
    }

    qs("#formLinterna")?.addEventListener("submit", e => {
      e.preventDefault();
      const campo = qs("#linternaTexto");
      soltar(campo.value.trim());
      if (campo.value.trim()) avisar("Se fue volando. Respira hondo.");
      campo.value = "";
    });
    return { l, alAjustar, dibujar };
  })();

  // ===================== 6. Plástico de burbujas =====================
  JUEGOS.burbujas = (() => {
    const l = lienzo("lienzo-burbujas");
    if (!l.c) return null;
    let celdas = [], reventadas = 0, presionado = false, total = Number(leer("burbujasTotal", "0"));
    const actualizar = () => {
      const c = qs("#contadorBurbujas"); if (c) c.textContent = total;
    };

    function alAjustar() {
      const { w, h } = l, R = 21, dx = R * 2 + 8, dy = R * 1.8 + 6;
      celdas = []; reventadas = 0;
      for (let fila = 0, y = R + 8; y < h - R; fila++, y += dy) {
        for (let x = R + 8 + (fila % 2 ? dx / 2 : 0); x < w - R; x += dx) celdas.push({ x, y, r: R, rota: false, t: 0 });
      }
      actualizar();
    }
    function reventar(p) {
      for (const c of celdas) {
        if (!c.rota && Math.hypot(c.x - p.x, c.y - p.y) < c.r) {
          c.rota = true; c.t = performance.now(); reventadas++; total++;
          escribir("burbujasTotal", String(total)); actualizar();
          Sonido.pop(); navigator.vibrate?.(8);
          if (reventadas === celdas.length) setTimeout(() => { avisar("Hoja completa. Aquí va otra."); alAjustar(); }, 900);
          return;
        }
      }
    }
    l.c.addEventListener("pointerdown", e => { presionado = true; l.c.setPointerCapture?.(e.pointerId); reventar(punto(e, l.c)); });
    l.c.addEventListener("pointermove", e => { if (presionado) reventar(punto(e, l.c)); });
    ["pointerup", "pointercancel", "lostpointercapture"].forEach(t => l.c.addEventListener(t, () => (presionado = false)));
    qs("#burbujasNueva")?.addEventListener("click", alAjustar);

    function dibujar() {
      const { ctx, w, h } = l, osc = oscuro(), ahora = performance.now();
      ctx.fillStyle = osc ? "#2A2D3A" : "#EEF3F8"; ctx.fillRect(0, 0, w, h);
      for (const c of celdas) {
        if (!c.rota) {
          ctx.fillStyle = "rgba(0,0,0,.08)"; ctx.beginPath(); ctx.arc(c.x + 2, c.y + 3, c.r, 0, 7); ctx.fill();
          const g = ctx.createRadialGradient(c.x - c.r * 0.35, c.y - c.r * 0.4, 1, c.x, c.y, c.r);
          g.addColorStop(0, osc ? "rgba(255,255,255,.55)" : "rgba(255,255,255,.98)");
          g.addColorStop(0.6, osc ? "rgba(185,163,236,.28)" : "rgba(201,184,232,.35)");
          g.addColorStop(1, osc ? "rgba(185,163,236,.45)" : "rgba(163,139,212,.45)");
          ctx.fillStyle = g; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, 7); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,.8)"; ctx.beginPath(); ctx.ellipse(c.x - c.r * 0.35, c.y - c.r * 0.4, c.r * 0.22, c.r * 0.12, -0.6, 0, 7); ctx.fill();
        } else {
          const k = Math.min(1, (ahora - c.t) / 160);
          const r = c.r * (1.15 - 0.15 * k);
          ctx.fillStyle = osc ? "rgba(255,255,255,.06)" : "rgba(163,139,212,.12)";
          ctx.beginPath(); ctx.arc(c.x, c.y, r, 0, 7); ctx.fill();
          ctx.strokeStyle = osc ? "rgba(255,255,255,.12)" : "rgba(163,139,212,.3)"; ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(c.x - r * 0.5, c.y - r * 0.2); ctx.lineTo(c.x + r * 0.1, c.y + r * 0.1); ctx.lineTo(c.x + r * 0.5, c.y - r * 0.3); ctx.stroke();
        }
      }
    }
    return { l, alAjustar, dibujar };
  })();

  // ===================== Bucle y pestañas =====================
  let actual = null;
  function bucle(t) {
    requestAnimationFrame(bucle);
    const j = JUEGOS[actual];
    if (!j || document.hidden || !j.l.c.offsetParent) return;
    if (j.l.ajustar()) j.alAjustar?.();
    j.dibujar?.(t);
  }
  function activar(nombre) {
    if (actual && actual !== nombre) JUEGOS[actual]?.alSalir?.();
    actual = nombre;
    const j = JUEGOS[nombre];
    if (!j) return;                    // el jardín no usa canvas: lo dibuja jardin.js
    requestAnimationFrame(() => { if (j.l.ajustar(true)) j.alAjustar?.(); });
  }
  document.querySelectorAll(".tab[data-juego]").forEach(tab => tab.addEventListener("click", () => {
    document.querySelectorAll(".tab[data-juego]").forEach(t => { t.classList.toggle("activo", t === tab); t.setAttribute("aria-pressed", String(t === tab)); });
    document.querySelectorAll(".juego").forEach(p => p.classList.toggle("activo", p.id === "juego-" + tab.dataset.juego));
    activar(tab.dataset.juego);
    document.getElementById("juego-" + tab.dataset.juego)?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }));
  const botonSonido = qs("#sonidoJuegos");
  if (botonSonido) {
    const pintar = () => { botonSonido.textContent = Sonido.activo ? "Sonido: sí" : "Sonido: no"; botonSonido.setAttribute("aria-pressed", String(Sonido.activo)); };
    botonSonido.addEventListener("click", () => { Sonido.activo = !Sonido.activo; pintar(); });
    pintar();
  }
  // Si la ventana cambia de tamaño, el juego visible se vuelve a acomodar
  window.addEventListener("resize", () => { const j = JUEGOS[actual]; if (j && j.l.c.offsetParent && j.l.ajustar()) j.alAjustar?.(); });

  // Piezas compartidas para juegos-mas.js (los juegos 7 al 20)
  window.JuegosRefugio = { JUEGOS, Sonido, lienzo, punto, arrastre, guardarImagen, azar, PENTA, notaPorPosicion, oscuro, avisar, leer, escribir, qs };

  const primero = document.querySelector(".tab[data-juego].activo")?.dataset.juego || "estanque";
  activar(primero);
  requestAnimationFrame(bucle);
})();
