// ============ Más juegos para relajarte (del 7 al 20) ============
// Reutiliza las piezas de juegos.js (lienzo, Sonido, bucle de animación y pestañas):
// cada juego nuevo es otra estrategia { l, alAjustar, dibujar, alSalir } que se registra en JUEGOS.
(() => {
  const R = window.JuegosRefugio;
  if (!R) return;
  const { JUEGOS, Sonido, lienzo, punto, arrastre, guardarImagen, azar, PENTA, notaPorPosicion, oscuro, avisar, leer, escribir, qs } = R;
  const TAU = Math.PI * 2;
  const entero = (a, b) => Math.floor(azar(a, b + 1));
  const elegir = arr => arr[Math.floor(Math.random() * arr.length)];
  const limitar = (v, a, b) => Math.max(a, Math.min(b, v));
  const suave = k => 1 - Math.pow(1 - k, 3);
  const registrar = (nombre, fabrica) => { const j = fabrica(); if (j) JUEGOS[nombre] = j; };

  // Capa extra del mismo tamaño que el lienzo (para dibujos que se quedan)
  function capa(l) {
    const c = document.createElement("canvas");
    c.width = l.c.width; c.height = l.c.height;
    const x = c.getContext("2d"); x.setTransform(l.dpr, 0, 0, l.dpr, 0, 0);
    return { c, x };
  }
  const pintarCapa = (l, k) => l.ctx.drawImage(k.c, 0, 0, l.w, l.h);
  function rr(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
  }
  function hslRgb(h, s, l) {
    const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l);
    const f = n => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))));
    return [f(0), f(8), f(4)];
  }
  const campana = (f, vol = 0.09) => { Sonido.tono(f, 4, vol); Sonido.tono(f * 2.76, 1.5, vol * 0.25); };
  function degradado(ctx, h, arriba, abajo) {
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, arriba); g.addColorStop(1, abajo); return g;
  }
  function boton(id, fn) { qs("#" + id)?.addEventListener("click", fn); }
  function texto(id, t) { const e = qs("#" + id); if (e) e.textContent = t; }

  // ===================== 7. Ventana con lluvia =====================
  registrar("lluvia", () => {
    const l = lienzo("lienzo-lluvia");
    if (!l.c) return null;
    let niebla = null, luces = [], gotas = [], previo = null;
    const colorNiebla = a => (oscuro() ? `rgba(76,84,110,${a})` : `rgba(228,234,244,${a})`);
    function empanar() {
      const x = niebla.x;
      x.globalCompositeOperation = "source-over"; x.clearRect(0, 0, l.w, l.h);
      x.fillStyle = colorNiebla(1); x.fillRect(0, 0, l.w, l.h);
    }
    function alAjustar() {
      niebla = capa(l); empanar();
      const tonos = [38, 200, 330, 48, 270, 15];
      luces = Array.from({ length: 30 }, () => ({ x: azar(0, l.w), y: azar(l.h * 0.25, l.h), r: azar(10, 36), h: elegir(tonos), f: azar(0, TAU) }));
      gotas = [];
    }
    function limpiar(a, b, ancho) {
      if (!niebla) return;                    // todavía no se acomoda el lienzo
      const x = niebla.x;
      x.globalCompositeOperation = "destination-out";
      x.strokeStyle = "#000"; x.lineWidth = ancho; x.lineCap = "round";
      x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x + 0.01, b.y); x.stroke();
      x.globalCompositeOperation = "source-over";
    }
    arrastre(l.c, {
      alEmpezar: p => { previo = p; limpiar(p, p, 40); },
      alMover: p => { if (previo) limpiar(previo, p, 40); previo = p; },
      alSoltar: () => (previo = null),
    });
    boton("lluviaEmpanar", () => niebla && empanar());
    document.addEventListener("tema-cambiado", () => niebla && empanar());

    function dibujar(t) {
      const { ctx, w, h } = l, osc = oscuro();
      ctx.fillStyle = degradado(ctx, h, osc ? "#1B2033" : "#7F8FB0", osc ? "#2E2540" : "#C9A9C9"); ctx.fillRect(0, 0, w, h);
      for (const b of luces) {
        const a = 0.35 + 0.15 * Math.sin(t / 1500 + b.f);
        const g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
        g.addColorStop(0, `hsla(${b.h},90%,75%,${a})`); g.addColorStop(1, `hsla(${b.h},90%,75%,0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, TAU); ctx.fill();
      }
      // El vidrio se vuelve a empañar poco a poco
      niebla.x.fillStyle = colorNiebla(0.003); niebla.x.fillRect(0, 0, w, h);
      if (gotas.length < 70 && Math.random() < 0.25) gotas.push({ x: azar(0, w), y: azar(-20, h * 0.85), r: azar(1.4, 4.2), v: 0, espera: entero(0, 160) });
      gotas = gotas.filter(d => {
        if (d.espera > 0) { d.espera--; return true; }
        const antes = { x: d.x, y: d.y };
        d.v = Math.min(d.v + 0.012 * d.r, d.r * 0.9);
        d.y += d.v; d.x += azar(-0.25, 0.25);
        limpiar(antes, d, d.r * 1.3);
        return d.y < h + 10;
      });
      ctx.globalAlpha = 0.86; pintarCapa(l, niebla); ctx.globalAlpha = 1;
      for (const d of gotas) {
        ctx.fillStyle = "rgba(255,255,255,.28)"; ctx.beginPath(); ctx.ellipse(d.x, d.y, d.r, d.r * 1.15, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.75)"; ctx.beginPath(); ctx.arc(d.x - d.r * 0.3, d.y - d.r * 0.35, d.r * 0.3, 0, TAU); ctx.fill();
      }
      Sonido.ambiente("lluvia", 0.16, { freq: 1300, q: 0.4 });
    }
    return { l, alAjustar, dibujar, alSalir: () => Sonido.ambiente("lluvia", 0) };
  });

  // ===================== 8. Carillón de viento =====================
  registrar("carillon", () => {
    const l = lienzo("lienzo-carillon");
    if (!l.c) return null;
    const NOTAS = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66];
    const COLORES = ["#C9B8E8", "#F2B8C6", "#A8D8C9", "#F6D6A8", "#B8D4F0", "#E8C1E0", "#C8E6B0"];
    const BARRA = 38, CUERDA = 26;
    let tubos = [], brisa = leer("carillonBrisa", "si") === "si", previo = null, anchoBarra = 0;
    function alAjustar() {
      const n = NOTAS.length;
      anchoBarra = Math.min(l.w * 0.82, 440);
      const x0 = (l.w - anchoBarra) / 2, largoMax = Math.min(l.h * 0.62, 270);
      tubos = NOTAS.map((f, i) => ({ x: x0 + (i + 0.5) * anchoBarra / n, largo: largoMax * (1 - i * 0.075), a: 0, v: 0, f, color: COLORES[i], ultimo: 0 }));
    }
    function extremos(tb) {
      const s = Math.sin(tb.a), c = Math.cos(tb.a);
      const arriba = { x: tb.x + s * CUERDA, y: BARRA + c * CUERDA };
      return [arriba, { x: arriba.x + s * tb.largo, y: arriba.y + c * tb.largo }];
    }
    const distSeg = (p, a, b) => {
      const dx = b.x - a.x, dy = b.y - a.y, k = limitar(((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy), 0, 1);
      return Math.hypot(p.x - a.x - k * dx, p.y - a.y - k * dy);
    };
    function sonar(tb, fuerza) {
      const ahora = performance.now();
      if (ahora - tb.ultimo < 180) return;
      tb.ultimo = ahora; campana(tb.f, 0.04 + 0.06 * Math.min(1, fuerza));
    }
    function tocar(p, dx) {
      for (const tb of tubos) {
        const [a, b] = extremos(tb);
        if (distSeg(p, a, b) < 16) {
          tb.v += dx ? limitar(dx * 0.004, -0.05, 0.05) : (Math.random() < 0.5 ? -0.025 : 0.025);
          sonar(tb, dx ? Math.abs(dx) / 10 : 0.6);
        }
      }
    }
    arrastre(l.c, {
      alEmpezar: p => { previo = p; tocar(p, 0); },
      alMover: p => { tocar(p, p.x - previo.x); previo = p; },
    });
    const pintarBrisa = () => texto("carillonBrisa", brisa ? "Brisa: sí" : "Brisa: no");
    boton("carillonBrisa", () => { brisa = !brisa; escribir("carillonBrisa", brisa ? "si" : "no"); pintarBrisa(); });
    pintarBrisa();

    function dibujar() {
      const { ctx, w, h } = l, osc = oscuro();
      ctx.fillStyle = degradado(ctx, h, osc ? "#232838" : "#E8F1F8", osc ? "#2E2A40" : "#F8EEF2"); ctx.fillRect(0, 0, w, h);
      for (const tb of tubos) {
        if (brisa && Math.random() < 0.006) tb.v += azar(-0.014, 0.014);
        tb.v += -0.0025 * Math.sin(tb.a) * (200 / tb.largo);
        tb.v = limitar(tb.v * 0.992, -0.09, 0.09);
        tb.a += tb.v;
      }
      // Si dos tubos vecinos se tocan, chocan y suenan
      for (let i = 0; i < tubos.length - 1; i++) {
        const A = tubos[i], B = tubos[i + 1];
        if (extremos(B)[1].x - extremos(A)[1].x < 18 && A.v > B.v) {
          [A.v, B.v] = [B.v * 0.85, A.v * 0.85];
          sonar(A, 0.5); sonar(B, 0.5);
        }
      }
      ctx.strokeStyle = osc ? "rgba(255,255,255,.35)" : "rgba(80,70,90,.35)"; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, BARRA - 6); ctx.stroke();
      ctx.fillStyle = osc ? "#8B7BA8" : "#C3AE92";
      rr(ctx, (w - anchoBarra) / 2 - 16, BARRA - 8, anchoBarra + 32, 12, 6); ctx.fill();
      for (const tb of tubos) {
        const [a] = extremos(tb);
        ctx.beginPath(); ctx.moveTo(tb.x, BARRA); ctx.lineTo(a.x, a.y); ctx.stroke();
        ctx.save(); ctx.translate(a.x, a.y); ctx.rotate(-tb.a);
        const g = ctx.createLinearGradient(-8, 0, 8, 0);
        g.addColorStop(0, tb.color); g.addColorStop(0.35, "#FFFFFF"); g.addColorStop(1, tb.color);
        ctx.fillStyle = g; rr(ctx, -8, 0, 16, tb.largo, 8); ctx.fill();
        ctx.restore();
      }
    }
    return { l, alAjustar, dibujar };
  });

  // ===================== 9. Luciérnagas =====================
  registrar("luciernagas", () => {
    const l = lienzo("lienzo-luciernagas");
    if (!l.c) return null;
    let bichos = [], pasto = [], dedo = null, dedoHasta = 0;
    const nuevo = (x, y) => ({ x, y, vx: azar(-0.5, 0.5), vy: azar(-0.5, 0.5), f: azar(0, TAU), vel: azar(0.6, 1.4) });
    function alAjustar() {
      bichos = Array.from({ length: 40 }, () => nuevo(azar(0, l.w), azar(l.h * 0.15, l.h * 0.9)));
      pasto = Array.from({ length: Math.ceil(l.w / 6) }, (_, i) => ({ x: i * 6 + azar(-2, 2), alto: azar(18, 60), f: azar(0, TAU) }));
    }
    const seguir = e => { dedo = punto(e, l.c); dedoHasta = performance.now() + 1800; };
    l.c.addEventListener("pointermove", seguir);
    l.c.addEventListener("pointerdown", e => {
      seguir(e);
      for (let i = 0; i < 4; i++) bichos.push(nuevo(dedo.x + azar(-10, 10), dedo.y + azar(-10, 10)));
      if (bichos.length > 90) bichos.splice(0, bichos.length - 90);
      Sonido.tono(notaPorPosicion(l.h - dedo.y, l.h), 2.4, 0.08);
    });

    function dibujar(t) {
      const { ctx, w, h } = l, osc = oscuro(), atraer = dedo && performance.now() < dedoHasta;
      const g = ctx.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, osc ? "#0E1226" : "#2B2F5A"); g.addColorStop(0.7, osc ? "#1C1838" : "#4A3F6E"); g.addColorStop(1, osc ? "#141A1E" : "#2C3B3A");
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
      const luna = ctx.createRadialGradient(w * 0.82, h * 0.16, 10, w * 0.82, h * 0.16, 60);
      luna.addColorStop(0, "rgba(255,248,220,.35)"); luna.addColorStop(1, "rgba(255,248,220,0)");
      ctx.fillStyle = luna; ctx.beginPath(); ctx.arc(w * 0.82, h * 0.16, 60, 0, TAU); ctx.fill();
      ctx.fillStyle = "rgba(255,248,225,.92)"; ctx.beginPath(); ctx.arc(w * 0.82, h * 0.16, 17, 0, TAU); ctx.fill();
      ctx.globalCompositeOperation = "lighter";
      for (const b of bichos) {
        b.vx += azar(-0.06, 0.06); b.vy += azar(-0.06, 0.06);
        if (atraer) {
          const dx = dedo.x - b.x, dy = dedo.y - b.y, d = Math.hypot(dx, dy) || 1, k = d > 50 ? 0.04 : -0.02;
          b.vx += dx / d * k - dy / d * 0.03; b.vy += dy / d * k + dx / d * 0.03;
        }
        const v = Math.hypot(b.vx, b.vy), max = b.vel * (atraer ? 2 : 1);
        if (v > max) { b.vx *= max / v; b.vy *= max / v; }
        b.x += b.vx; b.y += b.vy;
        if (b.x < -10) b.x = w + 10; else if (b.x > w + 10) b.x = -10;
        if (b.y < 10) b.vy += 0.05; else if (b.y > h - 20) b.vy -= 0.05;
        const luz = Math.pow((Math.sin(t / 700 * b.vel + b.f) + 1) / 2, 3), r = 3 + luz * 13;
        const rg = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, r);
        rg.addColorStop(0, `rgba(255,250,170,${0.25 + luz * 0.75})`); rg.addColorStop(0.3, `rgba(220,255,120,${luz * 0.5})`); rg.addColorStop(1, "rgba(200,255,100,0)");
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, TAU); ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.strokeStyle = osc ? "#0B1413" : "#1E2B2A"; ctx.lineWidth = 2.2; ctx.lineCap = "round";
      ctx.beginPath();
      for (const p of pasto) { const s = Math.sin(t / 1400 + p.f) * 6; ctx.moveTo(p.x, h); ctx.quadraticCurveTo(p.x + s * 0.3, h - p.alto * 0.6, p.x + s, h - p.alto); }
      ctx.stroke();
    }
    return { l, alAjustar, dibujar };
  });

  // ===================== 10. Arena de colores =====================
  registrar("arenacolor", () => {
    const l = lienzo("lienzo-arenacolor");
    if (!l.c) return null;
    const T = 4, tabla = [];
    for (let hh = 0; hh < 360; hh++) for (let v = 0; v < 4; v++) tabla.push(hslRgb(hh, 0.62, 0.62 + v * 0.05));
    let cols = 0, filas = 0, malla = null, img = null, chico = null, cx = null, tono = entero(0, 359), dedo = null, lado = 0;
    function alAjustar() {
      cols = Math.floor(l.w / T); filas = Math.floor(l.h / T);
      malla = new Uint16Array(cols * filas);
      chico = document.createElement("canvas"); chico.width = cols; chico.height = filas;
      cx = chico.getContext("2d"); img = cx.createImageData(cols, filas);
    }
    function verter() {
      if (!dedo) return;
      const c0 = Math.floor(dedo.x / T), f0 = Math.floor(dedo.y / T);
      for (let i = 0; i < 6; i++) {
        const c = c0 + entero(-2, 2), f = f0 + entero(-2, 2);
        if (c >= 0 && c < cols && f >= 0 && f < filas && !malla[f * cols + c]) malla[f * cols + c] = Math.floor(tono) * 4 + entero(0, 3) + 1;
      }
      tono = (tono + 0.35) % 360;
      Sonido.arenaVolumen(0.06);
    }
    function paso() {
      lado ^= 1;
      for (let f = filas - 2; f >= 0; f--) {
        for (let k = 0; k < cols; k++) {
          const c = lado ? k : cols - 1 - k, i = f * cols + c, v = malla[i];
          if (!v) continue;
          const abajo = i + cols;
          if (!malla[abajo]) { malla[abajo] = v; malla[i] = 0; continue; }
          const dir = Math.random() < 0.5 ? -1 : 1;
          for (const d of [dir, -dir]) {
            const c2 = c + d;
            if (c2 >= 0 && c2 < cols && !malla[abajo + d]) { malla[abajo + d] = v; malla[i] = 0; break; }
          }
        }
      }
    }
    arrastre(l.c, { alEmpezar: p => (dedo = p), alMover: p => (dedo = p), alSoltar: () => { dedo = null; Sonido.arenaVolumen(0); } });
    boton("arenacolorVaciar", () => malla && malla.fill(0));
    boton("arenacolorGuardar", () => guardarImagen(l.c, "arena-de-colores.png"));

    function dibujar() {
      const { ctx, w, h } = l, osc = oscuro(), fondo = osc ? [38, 41, 54] : [251, 246, 238];
      verter(); paso(); paso();
      const d = img.data;
      for (let i = 0, n = malla.length; i < n; i++) {
        const v = malla[i], o = i * 4, col = v ? tabla[v - 1] : fondo;
        d[o] = col[0]; d[o + 1] = col[1]; d[o + 2] = col[2]; d[o + 3] = 255;
      }
      cx.putImageData(img, 0, 0);
      ctx.fillStyle = `rgb(${fondo})`; ctx.fillRect(0, 0, w, h);
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(chico, 0, 0, cols * T, filas * T);
      ctx.imageSmoothingEnabled = true;
      if (dedo) {
        ctx.strokeStyle = `hsl(${tono},60%,60%)`; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(dedo.x, dedo.y, 12, 0, TAU); ctx.stroke();
      }
    }
    return { l, alAjustar, dibujar, alSalir: () => { dedo = null; Sonido.arenaVolumen(0); } };
  });

  // ===================== 11. Gotas de tinta =====================
  registrar("tinta", () => {
    const l = lienzo("lienzo-tinta");
    if (!l.c) return null;
    const TINTAS = [["arcoíris", -1], ["lavanda", 265], ["rosa", 340], ["mar", 200], ["bosque", 150], ["durazno", 22]];
    let papel = null, gotas = [], indice = Number(leer("tintaColor", "0")) % TINTAS.length, previo = null, matiz = entero(0, 359);
    function alAjustar() { papel = capa(l); gotas = []; }
    function soltar(p, tam) {
      let hh = TINTAS[indice][1];
      if (hh < 0) { matiz = (matiz + 23) % 360; hh = matiz; } else hh += azar(-12, 12);
      gotas.push({ x: p.x, y: p.y, r: 1, max: tam, hh, bordes: Array.from({ length: 28 }, () => azar(0.78, 1.18)), giro: azar(0, TAU) });
      if (gotas.length > 50) gotas.shift();
    }
    arrastre(l.c, {
      alEmpezar: p => { previo = p; soltar(p, azar(34, 72)); Sonido.tono(notaPorPosicion(l.h - p.y, l.h) / 2, 2.6, 0.09); },
      alMover: p => { if (Math.hypot(p.x - previo.x, p.y - previo.y) > 16) { soltar(p, azar(12, 24)); previo = p; } },
    });
    function mancha(x, g, alfa, borde) {
      const n = g.bordes.length;
      x.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = g.giro + i / n * TAU, r = g.r * g.bordes[i % n];
        const px = g.x + Math.cos(a) * r, py = g.y + Math.sin(a) * r;
        i ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      const color = `hsla(${g.hh},70%,${oscuro() ? 66 : 55}%,${alfa})`;
      if (borde) { x.strokeStyle = color; x.lineWidth = 1.4; x.stroke(); } else { x.fillStyle = color; x.fill(); }
    }
    const pintarTinta = () => texto("tintaColor", "Tinta: " + TINTAS[indice][0]);
    boton("tintaColor", () => { indice = (indice + 1) % TINTAS.length; escribir("tintaColor", String(indice)); pintarTinta(); });
    boton("tintaLimpiar", () => alAjustar());
    boton("tintaGuardar", () => guardarImagen(l.c, "gotas-de-tinta.png"));
    pintarTinta();

    function dibujar() {
      const { ctx, w, h } = l;
      gotas = gotas.filter(g => {
        g.r += (g.max - g.r) * 0.035 + 0.05;
        for (let i = 0; i < g.bordes.length; i++) g.bordes[i] = limitar(g.bordes[i] + azar(-0.02, 0.02), 0.6, 1.35);
        mancha(papel.x, g, 0.025, false);
        if (g.r < g.max * 0.97) return true;
        mancha(papel.x, g, 0.18, true);         // borde más oscuro, como acuarela al secar
        return false;
      });
      ctx.fillStyle = oscuro() ? "#22242E" : "#FFFDF7"; ctx.fillRect(0, 0, w, h);
      pintarCapa(l, papel);
    }
    return { l, alAjustar, dibujar };
  });

  // ===================== 12. Arpa de luz =====================
  registrar("arpa", () => {
    const l = lienzo("lienzo-arpa");
    if (!l.c) return null;
    const NOTAS = [196, 220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25, 783.99, 880];
    let cuerdas = [], previo = null, sola = false, proxima = 0, iSola = 5;
    function alAjustar() {
      const n = NOTAS.length, margen = 26, ancho = l.w - margen * 2;
      cuerdas = NOTAS.map((f, i) => ({ x: margen + (i + 0.5) * ancho / n, amp: 0, f, hh: 270 - i * 18, fase: 0 }));
    }
    const arriba = () => l.h * 0.1, abajo = () => l.h * 0.9;
    function pulsar(c, fuerza) { c.amp = 3 + 9 * fuerza; c.fase = 0; Sonido.tono(c.f, 3, 0.04 + 0.1 * fuerza, "triangle"); }
    arrastre(l.c, {
      alEmpezar: p => { previo = p; const c = cuerdas.find(c => Math.abs(c.x - p.x) < 14); if (c) pulsar(c, 0.8); },
      alMover: p => {
        if (p.y > arriba() && p.y < abajo()) {
          for (const c of cuerdas) if ((previo.x - c.x) * (p.x - c.x) < 0) pulsar(c, Math.min(1, Math.abs(p.x - previo.x) / 20 + 0.4));
        }
        previo = p;
      },
    });
    boton("arpaSola", () => { sola = !sola; texto("arpaSola", sola ? "Que toque sola: sí" : "Que toque sola: no"); });

    function dibujar(t) {
      const { ctx, w, h } = l, osc = oscuro();
      if (sola && t > proxima) {
        iSola = limitar(iSola + elegir([-2, -1, 1, 2, 3, -3]), 0, cuerdas.length - 1);
        pulsar(cuerdas[iSola], 0.45); proxima = t + elegir([450, 600, 600, 900]);
      }
      ctx.fillStyle = degradado(ctx, h, osc ? "#191B2E" : "#EDE6F7", osc ? "#2B2140" : "#F9E9F0"); ctx.fillRect(0, 0, w, h);
      const y0 = arriba(), y1 = abajo();
      ctx.fillStyle = osc ? "#6D5A8C" : "#C9B49A";
      rr(ctx, 12, y0 - 10, w - 24, 8, 4); ctx.fill(); rr(ctx, 12, y1 + 2, w - 24, 8, 4); ctx.fill();
      for (const c of cuerdas) {
        c.amp *= 0.975; c.fase += 0.9;
        const color = `hsl(${c.hh},70%,${osc ? 72 : 60}%)`;
        ctx.strokeStyle = color; ctx.lineWidth = 2;
        if (c.amp > 0.6) { ctx.shadowColor = color; ctx.shadowBlur = c.amp * 1.5; }
        ctx.beginPath();
        for (let k = 0; k <= 24; k++) {
          const y = y0 + (y1 - y0) * k / 24, x = c.x + Math.sin(Math.PI * k / 24) * c.amp * Math.sin(c.fase);
          k ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.stroke(); ctx.shadowBlur = 0;
        ctx.fillStyle = color;
        ctx.beginPath(); ctx.arc(c.x, y0, 3, 0, TAU); ctx.arc(c.x, y1, 3, 0, TAU); ctx.fill();
      }
    }
    return { l, alAjustar, dibujar };
  });

  // ===================== 13. Bola de nieve =====================
  registrar("nieve", () => {
    const l = lienzo("lienzo-nieve");
    if (!l.c) return null;
    let copos = [], cx = 0, cy = 0, R = 0, suelo = 0, previo = null, ultimoSonido = 0;
    function agitar(f, dx = 0, dy = 0) {
      for (const c of copos) { c.quieto = false; c.vx += dx * 0.05 + azar(-1, 1) * f; c.vy += dy * 0.05 + azar(-1.4, 0.6) * f; }
      const ahora = performance.now();
      if (ahora - ultimoSonido > 350) { ultimoSonido = ahora; Sonido.tono(elegir(PENTA.slice(5)), 2, 0.05); }
    }
    function alAjustar() {
      R = Math.min(l.w * 0.42, l.h * 0.38); cx = l.w / 2; cy = l.h * 0.44; suelo = cy + R * 0.55;
      copos = Array.from({ length: 260 }, () => {
        const a = azar(0, TAU), d = Math.sqrt(Math.random()) * R * 0.9;
        return { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d, vx: 0, vy: 0, r: azar(1.2, 3), quieto: false };
      });
    }
    arrastre(l.c, {
      alEmpezar: p => (previo = p),
      alMover: p => { const dx = p.x - previo.x, dy = p.y - previo.y; if (Math.hypot(dx, dy) > 3) agitar(0.3, dx, dy); previo = p; },
    });
    boton("nieveAgitar", () => agitar(2.5));
    function fisica() {
      for (const c of copos) {
        if (c.quieto) continue;
        c.vy += 0.012; c.vx += azar(-0.02, 0.02); c.vx *= 0.97; c.vy *= 0.97;
        c.x += c.vx; c.y += c.vy;
        const dx = c.x - cx, dy = c.y - cy, d = Math.hypot(dx, dy) || 1, lim = R - 4;
        if (d > lim) {
          c.x = cx + dx / d * lim; c.y = cy + dy / d * lim;
          const n = (c.vx * dx + c.vy * dy) / d;
          if (n > 0) { c.vx -= 1.6 * n * dx / d; c.vy -= 1.6 * n * dy / d; }
        }
        if (c.y > suelo - c.r && Math.abs(c.vy) < 0.6) { c.y = suelo - c.r * 0.5 + azar(-1.5, 1); c.quieto = true; }
      }
    }
    function dibujar() {
      const { ctx, w, h } = l, osc = oscuro();
      fisica();
      ctx.fillStyle = degradado(ctx, h, osc ? "#1E2232" : "#EEF2FA", osc ? "#2A2438" : "#F8EFF5"); ctx.fillRect(0, 0, w, h);
      // Base de madera
      ctx.fillStyle = osc ? "#5B4A6E" : "#B89AD0";
      ctx.beginPath(); ctx.moveTo(cx - R * 0.72, cy + R * 0.8); ctx.lineTo(cx + R * 0.72, cy + R * 0.8);
      ctx.lineTo(cx + R * 0.88, cy + R * 1.14); ctx.lineTo(cx - R * 0.88, cy + R * 1.14); ctx.closePath(); ctx.fill();
      ctx.fillStyle = osc ? "#7B6894" : "#CDB6E0"; rr(ctx, cx - R * 0.8, cy + R * 0.92, R * 1.6, R * 0.08, 4); ctx.fill();
      // Interior del globo
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.clip();
      ctx.fillStyle = degradado(ctx, cy + R, osc ? "#2B3566" : "#9FB8E6", osc ? "#4A3D72" : "#D9C8F0"); ctx.fillRect(cx - R, cy - R, R * 2, R * 2);
      ctx.fillStyle = "#F7F9FF"; ctx.beginPath(); ctx.ellipse(cx, suelo + R * 0.35, R * 1.1, R * 0.4, 0, 0, TAU); ctx.fill();
      const ax = cx - R * 0.35;                       // pino
      ctx.fillStyle = "#6FA88C";
      for (let k = 0; k < 3; k++) {
        const base = suelo - R * 0.05 - k * R * 0.17, ancho = R * (0.24 - k * 0.05);
        ctx.beginPath(); ctx.moveTo(ax - ancho, base); ctx.lineTo(ax + ancho, base); ctx.lineTo(ax, base - R * 0.26); ctx.closePath(); ctx.fill();
      }
      const hx = cx + R * 0.22, hy = suelo - R * 0.24, hw = R * 0.3;   // casita
      ctx.fillStyle = "#E9B8A0"; ctx.fillRect(hx, hy, hw, R * 0.22);
      ctx.fillStyle = "#A86F7A"; ctx.beginPath(); ctx.moveTo(hx - 6, hy); ctx.lineTo(hx + hw / 2, hy - R * 0.17); ctx.lineTo(hx + hw + 6, hy); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#FFE08A"; ctx.fillRect(hx + hw * 0.36, hy + R * 0.06, hw * 0.28, R * 0.08);
      ctx.fillStyle = "#FFFFFF";
      for (const c of copos) { ctx.globalAlpha = c.quieto ? 0.95 : 0.85; ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1; ctx.restore();
      // Vidrio
      ctx.strokeStyle = "rgba(255,255,255,.65)"; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(cx, cy, R, 0, TAU); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.lineWidth = 7; ctx.lineCap = "round";
      ctx.beginPath(); ctx.arc(cx, cy, R * 0.86, Math.PI * 1.1, Math.PI * 1.4); ctx.stroke();
    }
    return { l, alAjustar, dibujar };
  });

  // ===================== 14. Ordena los colores =====================
  registrar("degradado", () => {
    const l = lienzo("lienzo-degradado");
    if (!l.c) return null;
    const TAMANOS = [[4, 5], [5, 6], [6, 8]];
    let nivel = Number(leer("degradadoNivel", "1")) % TAMANOS.length, fichas = [], cols = 0, filas = 0, sel = -1, movs = 0, listo = false, celebrar = 0;
    const contador = () => texto("degradadoMovs", String(movs));
    function nuevo() {
      [cols, filas] = TAMANOS[nivel];
      const h0 = entero(0, 359), luz = [0.82, 0.68, 0.62, 0.76];
      const esq = [0, entero(60, 120), entero(150, 210), entero(240, 300)].map((d, k) => hslRgb((h0 + d) % 360, 0.6, luz[k]));
      fichas = [];
      for (let f = 0; f < filas; f++) for (let c = 0; c < cols; c++) {
        const u = c / (cols - 1), v = f / (filas - 1);
        const col = [0, 1, 2].map(k => Math.round((esq[0][k] * (1 - u) + esq[1][k] * u) * (1 - v) + (esq[2][k] * (1 - u) + esq[3][k] * u) * v));
        fichas.push({ id: f * cols + c, color: `rgb(${col})`, fija: (c === 0 || c === cols - 1) && (f === 0 || f === filas - 1), px: null, py: null });
      }
      const libres = fichas.map((_, i) => i).filter(i => !fichas[i].fija), sacadas = libres.map(i => fichas[i]);
      for (let i = sacadas.length - 1; i > 0; i--) { const j = entero(0, i); [sacadas[i], sacadas[j]] = [sacadas[j], sacadas[i]]; }
      libres.forEach((pos, k) => (fichas[pos] = sacadas[k]));
      sel = -1; movs = 0; listo = false; contador();
    }
    function caja() {
      const gap = 4, tam = Math.min((l.w - 20 - gap * (cols - 1)) / cols, (l.h - 20 - gap * (filas - 1)) / filas);
      return { gap, tam, x0: (l.w - (tam * cols + gap * (cols - 1))) / 2, y0: (l.h - (tam * filas + gap * (filas - 1))) / 2 };
    }
    l.c.addEventListener("pointerdown", e => {
      if (listo || !l.w) return;
      if (!fichas.length) nuevo();
      const p = punto(e, l.c), k = caja();
      const c = Math.floor((p.x - k.x0) / (k.tam + k.gap)), f = Math.floor((p.y - k.y0) / (k.tam + k.gap));
      if (!Number.isFinite(c) || !Number.isFinite(f) || c < 0 || c >= cols || f < 0 || f >= filas) return;
      const i = f * cols + c;
      if (fichas[i].fija) return;
      if (sel < 0) { sel = i; Sonido.tono(notaPorPosicion(i, fichas.length), 1, 0.06); return; }
      if (sel === i) { sel = -1; return; }
      [fichas[sel], fichas[i]] = [fichas[i], fichas[sel]];
      movs++; sel = -1; contador();
      Sonido.tono(notaPorPosicion(i, fichas.length), 1.6, 0.09);
      if (fichas.every((fc, j) => fc.id === j)) {
        listo = true; celebrar = performance.now();
        [0, 2, 4, 7].forEach((n, k) => setTimeout(() => Sonido.tono(PENTA[n + 2] || PENTA[10], 2.5, 0.08), k * 140));
        setTimeout(() => avisar("¡Lo lograste! Qué degradado tan bonito."), 500);
      }
    });
    boton("degradadoNuevo", nuevo);
    const pintarNivel = () => texto("degradadoNivel", `Tamaño: ${TAMANOS[nivel][0]}×${TAMANOS[nivel][1]}`);
    boton("degradadoNivel", () => { nivel = (nivel + 1) % TAMANOS.length; escribir("degradadoNivel", String(nivel)); pintarNivel(); nuevo(); });
    pintarNivel();

    function dibujar() {
      if (!fichas.length) nuevo();
      const { ctx, w, h } = l, osc = oscuro(), k = caja(), ahora = performance.now();
      ctx.fillStyle = osc ? "#262936" : "#FBF7F2"; ctx.fillRect(0, 0, w, h);
      fichas.forEach((fc, i) => {
        const dx = k.x0 + (i % cols) * (k.tam + k.gap), dy = k.y0 + Math.floor(i / cols) * (k.tam + k.gap);
        if (fc.px == null) { fc.px = dx; fc.py = dy; }
        fc.px += (dx - fc.px) * 0.25; fc.py += (dy - fc.py) * 0.25;
        let s = 0;
        if (listo) { const fase = (ahora - celebrar) / 120 - (i % cols + Math.floor(i / cols)); s = fase > 0 && fase < Math.PI ? Math.sin(fase) * 4 : 0; }
        ctx.fillStyle = fc.color;
        rr(ctx, fc.px - s, fc.py - s, k.tam + s * 2, k.tam + s * 2, Math.min(10, k.tam * 0.2)); ctx.fill();
        if (fc.fija) { ctx.fillStyle = "rgba(0,0,0,.28)"; ctx.beginPath(); ctx.arc(fc.px + k.tam / 2, fc.py + k.tam / 2, 3, 0, TAU); ctx.fill(); }
        if (i === sel) { ctx.strokeStyle = osc ? "#FFFFFF" : "#4B3F63"; ctx.lineWidth = 3; rr(ctx, fc.px + 2, fc.py + 2, k.tam - 4, k.tam - 4, 8); ctx.stroke(); }
      });
    }
    return { l, alAjustar: () => {}, dibujar };
  });

  // ===================== 15. Pompas de jabón =====================
  registrar("jabon", () => {
    const l = lienzo("lienzo-jabon");
    if (!l.c) return null;
    let pompas = [], gotitas = [], previo = null, soplando = false;
    function crear(x, y, vx = 0, vy = 0, r = azar(12, 38)) {
      pompas.push({ x, y, vx: vx + azar(-0.4, 0.4), vy: vy + azar(-0.8, -0.2), r, f: azar(0, TAU), hh: entero(0, 359), vida: azar(9000, 18000), nace: performance.now() });
      if (pompas.length > 60) pompas.shift();
    }
    function reventar(b) {
      b.muerta = true; Sonido.pop();
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; gotitas.push({ x: b.x + Math.cos(a) * b.r, y: b.y + Math.sin(a) * b.r, vx: Math.cos(a) * 1.5, vy: Math.sin(a) * 1.5, v: 1 }); }
    }
    const tocada = p => pompas.find(b => !b.muerta && Math.hypot(b.x - p.x, b.y - p.y) < b.r);
    arrastre(l.c, {
      alEmpezar: p => {
        const b = tocada(p);
        if (b) { reventar(b); soplando = false; return; }
        soplando = true; previo = p; crear(p.x, p.y);
      },
      alMover: p => {
        if (!soplando) { const b = tocada(p); if (b) reventar(b); return; }
        if (Math.hypot(p.x - previo.x, p.y - previo.y) > 26) { crear(p.x, p.y, (p.x - previo.x) * 0.05, (p.y - previo.y) * 0.05); previo = p; }
      },
      alSoltar: () => (soplando = false),
    });
    boton("jabonSoplar", () => {
      for (let i = 0; i < 12; i++) setTimeout(() => crear(l.w / 2 + azar(-30, 30), l.h - 30, azar(-1.5, 1.5), azar(-2.5, -1.2), azar(10, 34)), i * 90);
    });

    function dibujar(t) {
      const { ctx, w, h } = l, osc = oscuro(), ahora = performance.now();
      ctx.fillStyle = degradado(ctx, h, osc ? "#1D2338" : "#CFE6F7", osc ? "#33284A" : "#FBEFF4"); ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = osc ? "#2D4A44" : "#BFE3C4";
      ctx.beginPath(); ctx.ellipse(w / 2, h + 30, w * 0.8, 70, 0, 0, TAU); ctx.fill();
      pompas = pompas.filter(b => !b.muerta && b.y > -b.r * 2 && b.x > -60 && b.x < w + 60);
      for (const b of pompas) {
        if (ahora - b.nace > b.vida) { reventar(b); continue; }
        b.vy += -0.004 + azar(-0.01, 0.01); b.vx += Math.sin(t / 900 + b.f) * 0.008;
        b.vx *= 0.995; b.vy *= 0.995; b.x += b.vx; b.y += b.vy;
        const wob = 1 + Math.sin(t / 220 + b.f) * 0.03;
        ctx.save(); ctx.translate(b.x, b.y); ctx.scale(wob, 2 - wob);
        const rg = ctx.createRadialGradient(-b.r * 0.3, -b.r * 0.3, 1, 0, 0, b.r);
        rg.addColorStop(0, "rgba(255,255,255,.03)"); rg.addColorStop(1, `hsla(${b.hh},80%,80%,.14)`);
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, TAU); ctx.fill();
        const hh = b.hh + t / 40, lg = ctx.createLinearGradient(-b.r, -b.r, b.r, b.r);
        lg.addColorStop(0, `hsla(${hh % 360},90%,72%,.85)`); lg.addColorStop(0.5, `hsla(${(hh + 120) % 360},90%,75%,.6)`); lg.addColorStop(1, `hsla(${(hh + 240) % 360},90%,72%,.85)`);
        ctx.strokeStyle = lg; ctx.lineWidth = 1.6; ctx.stroke();
        ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.beginPath(); ctx.ellipse(-b.r * 0.35, -b.r * 0.42, b.r * 0.2, b.r * 0.1, -0.7, 0, TAU); ctx.fill();
        ctx.restore();
      }
      gotitas = gotitas.filter(g => {
        g.x += g.vx; g.y += g.vy; g.vy += 0.05; g.v -= 0.04;
        ctx.fillStyle = `rgba(255,255,255,${Math.max(0, g.v)})`; ctx.beginPath(); ctx.arc(g.x, g.y, 1.6, 0, TAU); ctx.fill();
        return g.v > 0;
      });
    }
    return { l, alAjustar: () => {}, dibujar };
  });

  // ===================== 16. Ola de péndulos =====================
  registrar("pendulos", () => {
    const l = lienzo("lienzo-pendulos");
    if (!l.c) return null;
    const N = 15, CICLO = 60000, VELOCIDADES = [[1, "normal"], [0.5, "lenta"], [0.25, "muy lenta"]];
    let tiempo = 0, ultimo = null, iVel = 0, notas = leer("pendulosNotas", "no") === "si", lados = new Array(N).fill(0);
    boton("pendulosReiniciar", () => { tiempo = 0; lados.fill(0); });
    const pintar = () => {
      texto("pendulosNotas", notas ? "Notas: sí" : "Notas: no");
      texto("pendulosVelocidad", "Velocidad: " + VELOCIDADES[iVel][1]);
    };
    boton("pendulosNotas", () => { notas = !notas; escribir("pendulosNotas", notas ? "si" : "no"); pintar(); });
    boton("pendulosVelocidad", () => { iVel = (iVel + 1) % VELOCIDADES.length; pintar(); });
    pintar();
    function dibujar(t) {
      const { ctx, w, h } = l, osc = oscuro();
      tiempo += Math.min(50, ultimo == null ? 0 : t - ultimo) * VELOCIDADES[iVel][0]; ultimo = t;
      ctx.fillStyle = degradado(ctx, h, osc ? "#1E2030" : "#F6F2FB", osc ? "#28223A" : "#EEF5F7"); ctx.fillRect(0, 0, w, h);
      const cx = w / 2, top = 24, amp = Math.min(w * 0.4, 210);
      ctx.fillStyle = osc ? "#8B7BA8" : "#B8A4D6"; rr(ctx, cx - 40, top - 8, 80, 10, 5); ctx.fill();
      for (let i = 0; i < N; i++) {
        const s = Math.sin(TAU * (30 + i) * tiempo / CICLO);
        const y = top + 30 + (h - top - 60) * (i + 1) / N, x = cx + amp * s * (0.5 + 0.5 * (i + 1) / N);
        const color = `hsl(${280 - i * 15},65%,${osc ? 72 : 66}%)`;
        ctx.strokeStyle = osc ? "rgba(255,255,255,.18)" : "rgba(90,80,110,.18)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(cx, top); ctx.lineTo(x, y); ctx.stroke();
        ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill();
        ctx.fillStyle = "rgba(255,255,255,.6)"; ctx.beginPath(); ctx.arc(x - 3, y - 3, 2.6, 0, TAU); ctx.fill();
        if (notas) {
          const lado = s > 0 ? 1 : -1;
          if (lados[i] && lado !== lados[i]) Sonido.tono(PENTA[i % PENTA.length], 1.2, 0.03);
          lados[i] = lado;
        }
      }
    }
    return { l, alAjustar: () => {}, dibujar, alSalir: () => (ultimo = null) };
  });

  // ===================== 17. Espirógrafo =====================
  registrar("espirografo", () => {
    const l = lienzo("lienzo-espirografo");
    if (!l.c) return null;
    let hoja = null, dibujos = [];
    const mcd = (a, b) => (b ? mcd(b, a % b) : a);
    const fondo = () => (oscuro() ? "#20222D" : "#FFFDF8");
    function nuevo(x, y, tam) {
      const Rg = entero(5, 13), r = entero(2, Rg - 1), d = azar(0.4, 1.1) * r, k = tam / (Rg - r + d);
      dibujos.push({ x, y, R: Rg * k, r: r * k, d: d * k, t: 0, fin: TAU * r / mcd(Rg, r), hh: entero(0, 359), previo: null });
      if (dibujos.length > 4) dibujos.shift();
      Sonido.tono(elegir(PENTA.slice(2, 8)), 3, 0.07);
    }
    function alAjustar() { hoja = capa(l); dibujos = []; nuevo(l.w / 2, l.h / 2, Math.min(l.w, l.h) * 0.42); }
    l.c.addEventListener("pointerdown", e => { const p = punto(e, l.c); nuevo(p.x, p.y, azar(0.22, 0.42) * Math.min(l.w, l.h)); });
    const posicion = (z, t) => { const a = z.R - z.r; return { x: z.x + a * Math.cos(t) + z.d * Math.cos(a / z.r * t), y: z.y + a * Math.sin(t) - z.d * Math.sin(a / z.r * t) }; };
    boton("espirografoLimpiar", () => alAjustar());
    boton("espirografoGuardar", () => {
      const k = capa(l); k.x.fillStyle = fondo(); k.x.fillRect(0, 0, l.w, l.h); k.x.drawImage(hoja.c, 0, 0, l.w, l.h);
      guardarImagen(k.c, "espirografo.png");
    });

    function dibujar() {
      const { ctx, w, h } = l, osc = oscuro(), x = hoja.x;
      x.lineWidth = 1.4; x.lineCap = "round";
      for (const z of dibujos) {
        for (let k = 0; k < 6 && z.t < z.fin; k++) {
          const p = posicion(z, z.t);
          if (z.previo) {
            x.strokeStyle = `hsla(${(z.hh + z.t * 6) % 360},70%,${osc ? 70 : 58}%,.85)`;
            x.beginPath(); x.moveTo(z.previo.x, z.previo.y); x.lineTo(p.x, p.y); x.stroke();
          }
          z.previo = p; z.t += 0.03;
        }
      }
      dibujos = dibujos.filter(z => z.t < z.fin);
      ctx.fillStyle = fondo(); ctx.fillRect(0, 0, w, h);
      pintarCapa(l, hoja);
      // Engranes de los dibujos que se están trazando
      ctx.lineWidth = 1; ctx.strokeStyle = osc ? "rgba(255,255,255,.22)" : "rgba(90,80,110,.22)";
      for (const z of dibujos) {
        const a = z.R - z.r, mx = z.x + a * Math.cos(z.t), my = z.y + a * Math.sin(z.t);
        ctx.beginPath(); ctx.arc(z.x, z.y, z.R, 0, TAU); ctx.stroke();
        ctx.beginPath(); ctx.arc(mx, my, z.r, 0, TAU); ctx.stroke();
        if (z.previo) {
          ctx.beginPath(); ctx.moveTo(mx, my); ctx.lineTo(z.previo.x, z.previo.y); ctx.stroke();
          ctx.fillStyle = `hsl(${(z.hh + z.t * 6) % 360},70%,60%)`; ctx.beginPath(); ctx.arc(z.previo.x, z.previo.y, 3.5, 0, TAU); ctx.fill();
        }
      }
    }
    return { l, alAjustar, dibujar };
  });

  // ===================== 18. Escribe en la arena =====================
  registrar("playa", () => {
    const l = lienzo("lienzo-playa");
    if (!l.c) return null;
    let surcos = null, previo = null, ola = null, mojado = 0;
    const base = () => l.h * 0.2;
    const nuevaOla = t => { ola = { inicio: t, alcance: azar(0.35, 0.8), dur: azar(8000, 11000) }; mojado = 0; };
    function alAjustar() { surcos = capa(l); }
    function trazo(a, b) {
      if (!surcos) return;
      const x = surcos.x; x.lineCap = "round"; x.lineJoin = "round";
      x.strokeStyle = "rgba(140,105,65,.55)"; x.lineWidth = 7;
      x.beginPath(); x.moveTo(a.x, a.y); x.lineTo(b.x + 0.01, b.y); x.stroke();
      x.strokeStyle = "rgba(255,246,228,.5)"; x.lineWidth = 2;
      x.beginPath(); x.moveTo(a.x + 1.5, a.y + 2.5); x.lineTo(b.x + 1.51, b.y + 2.5); x.stroke();
    }
    arrastre(l.c, { alEmpezar: p => { previo = p; trazo(p, p); }, alMover: p => { trazo(previo, p); previo = p; }, alSoltar: () => (previo = null) });
    qs("#formPlaya")?.addEventListener("submit", e => {
      e.preventDefault();
      const campo = qs("#playaTexto"), t = campo.value.trim();
      if (!t || !surcos) return;
      const x = surcos.x, tam = Math.min(34, l.w / (t.length * 0.55 + 1));
      const px = l.w / 2 + azar(-20, 20), py = azar(base() + (l.h - base()) * 0.5, l.h - 28);
      x.font = `700 ${tam}px Quicksand, Nunito, sans-serif`; x.textAlign = "center";
      x.fillStyle = "rgba(140,105,65,.6)"; x.fillText(t, px, py);
      x.fillStyle = "rgba(255,246,228,.55)"; x.fillText(t, px + 1.2, py + 2);
      campo.value = "";
      avisar("Las olas se lo llevarán poco a poco.");
    });

    function dibujar(t) {
      const { ctx, w, h } = l, osc = oscuro();
      if (!ola) nuevaOla(t);
      let k = (t - ola.inicio) / ola.dur;
      if (k >= 1) { nuevaOla(t); k = 0; }
      const s = k < 0.4 ? suave(k / 0.4) : 1 - suave((k - 0.4) / 0.6) * 1;
      const orilla = base() + (h - base()) * ola.alcance * s;
      mojado = Math.max(mojado, orilla);
      // Lo que cubre el agua se borra poco a poco
      const x = surcos.x;
      x.globalCompositeOperation = "destination-out"; x.fillStyle = "rgba(0,0,0,.05)"; x.fillRect(0, 0, w, orilla); x.globalCompositeOperation = "source-over";
      ctx.fillStyle = osc ? "#7E6E58" : "#F0DDB9"; ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(110,80,50,.16)"; ctx.fillRect(0, orilla, w, Math.max(0, mojado - orilla + 12));
      pintarCapa(l, surcos);
      ctx.fillStyle = degradado(ctx, Math.max(orilla, 1), osc ? "#2C4A63" : "#6FA8C9", osc ? "#41708A" : "#A9D6E5");
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w, 0);
      for (let px = w; px >= -10; px -= 10) ctx.lineTo(px, orilla + Math.sin(px / 40 + t / 600) * 6 + Math.sin(px / 17 - t / 900) * 3);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,.75)"; ctx.lineWidth = 4; ctx.lineJoin = "round";
      ctx.beginPath();
      for (let px = -10; px <= w + 10; px += 10) { const y = orilla + Math.sin(px / 40 + t / 600) * 6 + Math.sin(px / 17 - t / 900) * 3; px < 0 ? ctx.moveTo(px, y) : ctx.lineTo(px, y); }
      ctx.stroke();
      Sonido.ambiente("olas", 0.04 + 0.12 * s, { freq: 650, q: 0.5 });
    }
    return { l, alAjustar, dibujar, alSalir: () => Sonido.ambiente("olas", 0) };
  });

  // ===================== 19. Memoria tranquila =====================
  registrar("memoria", () => {
    const l = lienzo("lienzo-memoria");
    if (!l.c) return null;
    const FORMAS = ["circulo", "corazon", "estrella", "luna", "hoja", "gota", "rombo", "triangulo", "nube", "sol", "flor", "cuadrado"];
    const COLORES = ["#E8A0B4", "#B9A3EC", "#F2C38B", "#F3D27A", "#8FC9B5", "#9CC3E8", "#E7B6D9", "#A9D18E", "#C8B6E2", "#F4A89A", "#E9A8C9", "#93D3D0"];
    const NIVELES = [[4, 4], [4, 6]];
    let nivel = Number(leer("memoriaNivel", "0")) % NIVELES.length, cartas = [], abiertas = [], parejas = 0, intentos = 0, bloqueo = false;
    const contador = () => texto("memoriaDato", `Parejas: ${parejas}/${cartas.length / 2} · Intentos: ${intentos}`);
    function nuevo() {
      const n = NIVELES[nivel][0] * NIVELES[nivel][1] / 2, mazo = [];
      for (let i = 0; i < n; i++) mazo.push(i, i);
      for (let i = mazo.length - 1; i > 0; i--) { const j = entero(0, i); [mazo[i], mazo[j]] = [mazo[j], mazo[i]]; }
      cartas = mazo.map(id => ({ id, abierta: false, hecha: false, giro: 0 }));
      abiertas = []; parejas = 0; intentos = 0; bloqueo = false; contador();
    }
    function caja() {
      const [a, b] = NIVELES[nivel], ancho = l.w >= l.h, cols = ancho ? b : a, filas = ancho ? a : b, gap = 8;
      const tam = Math.min((l.w - 24 - gap * (cols - 1)) / cols, (l.h - 24 - gap * (filas - 1)) / filas);
      return { cols, filas, gap, tam, x0: (l.w - (tam * cols + gap * (cols - 1))) / 2, y0: (l.h - (tam * filas + gap * (filas - 1))) / 2 };
    }
    l.c.addEventListener("pointerdown", e => {
      if (bloqueo || !cartas.length) return;
      const p = punto(e, l.c), k = caja();
      const c = Math.floor((p.x - k.x0) / (k.tam + k.gap)), f = Math.floor((p.y - k.y0) / (k.tam + k.gap));
      if (!Number.isFinite(c) || !Number.isFinite(f) || c < 0 || c >= k.cols || f < 0 || f >= k.filas) return;
      const carta = cartas[f * k.cols + c];
      if (!carta || carta.abierta || carta.hecha) return;
      carta.abierta = true; abiertas.push(carta);
      Sonido.tono(PENTA[carta.id % PENTA.length], 0.9, 0.06);
      if (abiertas.length < 2) return;
      intentos++;
      const [a, b] = abiertas;
      if (a.id === b.id) {
        a.hecha = b.hecha = true; abiertas = []; parejas++;
        setTimeout(() => { Sonido.tono(PENTA[a.id % PENTA.length] * 1.5, 2, 0.06); }, 120);
        if (parejas === cartas.length / 2) setTimeout(() => avisar(`¡Encontraste todas las parejas en ${intentos} intentos!`), 500);
      } else {
        bloqueo = true;
        setTimeout(() => { a.abierta = b.abierta = false; abiertas = []; bloqueo = false; }, 900);
      }
      contador();
    });
    boton("memoriaNueva", nuevo);
    const pintarNivel = () => texto("memoriaNivel", `Cartas: ${NIVELES[nivel][0] * NIVELES[nivel][1]}`);
    boton("memoriaNivel", () => { nivel = (nivel + 1) % NIVELES.length; escribir("memoriaNivel", String(nivel)); pintarNivel(); nuevo(); });
    pintarNivel();

    function forma(ctx, tipo, s, color, fondo) {
      ctx.fillStyle = color; ctx.strokeStyle = color; ctx.beginPath();
      const estrella = (puntas, r1, r2) => { for (let i = 0; i < puntas * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / puntas, r = i % 2 ? r2 : r1; i ? ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r) : ctx.moveTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); };
      switch (tipo) {
        case "circulo": ctx.arc(0, 0, s, 0, TAU); break;
        case "cuadrado": rr(ctx, -s * 0.85, -s * 0.85, s * 1.7, s * 1.7, s * 0.3); break;
        case "triangulo": ctx.moveTo(0, -s); ctx.lineTo(s * 0.95, s * 0.75); ctx.lineTo(-s * 0.95, s * 0.75); ctx.closePath(); break;
        case "rombo": ctx.moveTo(0, -s); ctx.lineTo(s * 0.75, 0); ctx.lineTo(0, s); ctx.lineTo(-s * 0.75, 0); ctx.closePath(); break;
        case "estrella": estrella(5, s, s * 0.45); break;
        case "corazon":
          ctx.moveTo(0, s * 0.85);
          ctx.bezierCurveTo(-s * 1.3, -s * 0.1, -s * 0.6, -s * 1.05, 0, -s * 0.4);
          ctx.bezierCurveTo(s * 0.6, -s * 1.05, s * 1.3, -s * 0.1, 0, s * 0.85); break;
        case "luna":
          ctx.arc(0, 0, s, 0, TAU); ctx.fill();
          ctx.fillStyle = fondo; ctx.beginPath(); ctx.arc(s * 0.45, -s * 0.25, s * 0.82, 0, TAU); break;
        case "hoja":
          ctx.moveTo(0, -s); ctx.quadraticCurveTo(s * 0.95, 0, 0, s); ctx.quadraticCurveTo(-s * 0.95, 0, 0, -s); ctx.fill();
          ctx.strokeStyle = fondo; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.moveTo(0, -s * 0.7); ctx.lineTo(0, s * 0.8); ctx.stroke(); return;
        case "gota": ctx.moveTo(0, -s); ctx.bezierCurveTo(s * 0.4, -s * 0.4, s * 0.8, 0, s * 0.8, s * 0.3); ctx.arc(0, s * 0.3, s * 0.8, 0, Math.PI); ctx.bezierCurveTo(-s * 0.8, 0, -s * 0.4, -s * 0.4, 0, -s); break;
        case "nube":
          rr(ctx, -s * 0.95, s * 0.05, s * 1.9, s * 0.6, s * 0.3);
          [[-0.45, 0.15, 0.5], [0.45, 0.15, 0.5], [0, -0.2, 0.62]].forEach(([a, b, r]) => { ctx.moveTo((a + r) * s, b * s); ctx.arc(a * s, b * s, r * s, 0, TAU); });
          break;
        case "sol":
          ctx.arc(0, 0, s * 0.55, 0, TAU); ctx.fill(); ctx.lineWidth = s * 0.14; ctx.lineCap = "round"; ctx.beginPath();
          for (let i = 0; i < 8; i++) { const a = i * TAU / 8; ctx.moveTo(Math.cos(a) * s * 0.75, Math.sin(a) * s * 0.75); ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s); }
          ctx.stroke(); return;
        case "flor":
          for (let i = 0; i < 5; i++) { const a = i * TAU / 5 - Math.PI / 2; ctx.moveTo(Math.cos(a) * s * 0.5 + s * 0.4, Math.sin(a) * s * 0.5); ctx.arc(Math.cos(a) * s * 0.5, Math.sin(a) * s * 0.5, s * 0.4, 0, TAU); }
          ctx.fill(); ctx.fillStyle = fondo; ctx.beginPath(); ctx.arc(0, 0, s * 0.25, 0, TAU); break;
      }
      ctx.fill();
    }
    function dibujar() {
      const { ctx, w, h } = l, osc = oscuro(), k = caja();
      if (!cartas.length) nuevo();
      ctx.fillStyle = degradado(ctx, h, osc ? "#232636" : "#F6F1FA", osc ? "#2B2438" : "#F1F7F4"); ctx.fillRect(0, 0, w, h);
      const cara = osc ? "#343848" : "#FFFFFF";
      cartas.forEach((c, i) => {
        c.giro += ((c.abierta || c.hecha ? 1 : 0) - c.giro) * 0.2;
        const x = k.x0 + (i % k.cols) * (k.tam + k.gap) + k.tam / 2, y = k.y0 + Math.floor(i / k.cols) * (k.tam + k.gap) + k.tam / 2;
        const esc = Math.max(0.02, Math.abs(Math.cos(Math.PI * c.giro)));
        ctx.save(); ctx.translate(x, y); ctx.scale(esc, 1);
        ctx.globalAlpha = c.hecha ? 0.75 : 1;
        if (c.giro > 0.5) {
          ctx.fillStyle = cara; rr(ctx, -k.tam / 2, -k.tam / 2, k.tam, k.tam, 12); ctx.fill();
          forma(ctx, FORMAS[c.id], k.tam * 0.28, COLORES[c.id], cara);
        } else {
          const g = ctx.createLinearGradient(-k.tam / 2, -k.tam / 2, k.tam / 2, k.tam / 2);
          g.addColorStop(0, osc ? "#6E5C96" : "#C9B8E8"); g.addColorStop(1, osc ? "#8A5F82" : "#F2C3D3");
          ctx.fillStyle = g; rr(ctx, -k.tam / 2, -k.tam / 2, k.tam, k.tam, 12); ctx.fill();
          ctx.fillStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.arc(0, 0, k.tam * 0.12, 0, TAU); ctx.fill();
        }
        ctx.restore();
      });
      ctx.globalAlpha = 1;
    }
    return { l, alAjustar: () => {}, dibujar };
  });

  // ===================== 20. Prado de flores =====================
  registrar("prado", () => {
    const l = lienzo("lienzo-prado");
    if (!l.c) return null;
    const COLORES = ["#F2A7BF", "#C9B8E8", "#F6C85F", "#FFFFFF", "#F4A261", "#9CC3E8", "#E79AC4"];
    let flores = [], nubes = [], mariposas = [], previo = null, numero = 0, total = Number(leer("pradoTotal", "0"));
    const horizonte = () => l.h * 0.42;
    const contador = () => texto("pradoTotal", String(total));
    contador();
    function plantar(p) {
      const hz = horizonte(), y = Math.max(hz + 10, p.y), prof = (y - hz) / (l.h - hz);
      flores.push({ n: numero++, x: p.x, y, alto: (30 + 90 * prof) * azar(0.8, 1.2), esc: 0.45 + prof * 0.8, crece: 0, tipo: entero(0, 2), color: elegir(COLORES), f: azar(0, TAU), sono: false, hoja: azar(0.3, 0.6) });
      if (flores.length > 70) flores.splice(flores.indexOf(flores.reduce((a, b) => (a.n < b.n ? a : b))), 1);
      flores.sort((a, b) => a.y - b.y);
      total++; escribir("pradoTotal", String(total)); contador();
    }
    function alAjustar() {
      nubes = Array.from({ length: 3 }, (_, i) => ({ x: azar(0, l.w), y: l.h * (0.08 + i * 0.08), s: azar(0.7, 1.2), v: azar(0.1, 0.25) }));
      mariposas = ["#F2A7BF", "#C9B8E8"].map(color => ({ x: azar(0, l.w), y: azar(l.h * 0.3, l.h * 0.7), vx: 0, vy: 0, f: azar(0, TAU), color }));
      flores = flores.filter(f => f.x < l.w && f.y < l.h);
    }
    arrastre(l.c, {
      alEmpezar: p => { previo = p; plantar(p); },
      alMover: p => { if (Math.hypot(p.x - previo.x, p.y - previo.y) > 34) { plantar(p); previo = p; } },
    });
    boton("pradoNuevo", () => (flores = []));

    function flor(ctx, f, b) {
      const s = 9 * f.esc * b;
      ctx.fillStyle = f.color;
      if (f.tipo === 0) {
        for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * TAU / 8); ctx.beginPath(); ctx.ellipse(0, -s, s * 0.38, s * 0.9, 0, 0, TAU); ctx.fill(); ctx.restore(); }
        ctx.fillStyle = "#F6C85F"; ctx.beginPath(); ctx.arc(0, 0, s * 0.45, 0, TAU); ctx.fill();
      } else if (f.tipo === 1) {
        ctx.beginPath(); ctx.moveTo(-s, -s * 1.6); ctx.lineTo(-s * 0.5, -s * 0.9); ctx.lineTo(0, -s * 1.7); ctx.lineTo(s * 0.5, -s * 0.9); ctx.lineTo(s, -s * 1.6);
        ctx.quadraticCurveTo(s * 1.1, 0, 0, 0); ctx.quadraticCurveTo(-s * 1.1, 0, -s, -s * 1.6); ctx.fill();
      } else {
        for (let i = 0; i < 5; i++) { const a = i * TAU / 5; ctx.beginPath(); ctx.arc(Math.cos(a) * s * 0.7, Math.sin(a) * s * 0.7 - s * 0.6, s * 0.55, 0, TAU); ctx.fill(); }
        ctx.fillStyle = "#FFF3C4"; ctx.beginPath(); ctx.arc(0, -s * 0.6, s * 0.3, 0, TAU); ctx.fill();
      }
    }
    function dibujar(t) {
      const { ctx, w, h } = l, osc = oscuro(), hz = horizonte();
      ctx.fillStyle = degradado(ctx, hz, osc ? "#1C2440" : "#CFE8F5", osc ? "#3A2E52" : "#FCEFE6"); ctx.fillRect(0, 0, w, hz + 2);
      ctx.fillStyle = osc ? "rgba(255,248,220,.9)" : "rgba(255,226,160,.9)"; ctx.beginPath(); ctx.arc(w * 0.18, hz * 0.35, 20, 0, TAU); ctx.fill();
      ctx.fillStyle = osc ? "rgba(255,255,255,.12)" : "rgba(255,255,255,.85)";
      for (const n of nubes) {
        n.x += n.v; if (n.x > w + 80) n.x = -80;
        ctx.beginPath(); ctx.arc(n.x, n.y, 16 * n.s, 0, TAU); ctx.arc(n.x + 20 * n.s, n.y - 8 * n.s, 20 * n.s, 0, TAU); ctx.arc(n.x + 42 * n.s, n.y, 15 * n.s, 0, TAU); ctx.fill();
      }
      [[osc ? "#2E4A44" : "#BFE0C0", 0.012, 26], [osc ? "#335448" : "#A8D4AE", 0.02, 14]].forEach(([color, fr, alto], k) => {
        ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(0, h);
        for (let x = 0; x <= w + 10; x += 10) ctx.lineTo(x, hz - alto + Math.sin(x * fr + k * 2) * alto * 0.6 + k * 8);
        ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
      });
      ctx.fillStyle = degradado(ctx, h, osc ? "#2F5247" : "#B6DDB0", osc ? "#22392F" : "#8FC99A"); ctx.fillRect(0, hz + 6, w, h - hz);
      for (const f of flores) {
        if (f.crece < 1) f.crece = Math.min(1, f.crece + 0.012);
        const e = suave(f.crece), alto = f.alto * e, sway = Math.sin(t / 1300 + f.f + f.x * 0.01) * 0.08;
        ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(sway);
        ctx.strokeStyle = osc ? "#5E9A74" : "#6FAF7E"; ctx.lineWidth = 2.2 * f.esc; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(alto * 0.12, -alto * 0.5, 0, -alto); ctx.stroke();
        if (e > 0.4) { ctx.fillStyle = osc ? "#5E9A74" : "#7DBB8A"; ctx.beginPath(); ctx.ellipse(5 * f.esc, -alto * f.hoja, 8 * f.esc * e, 3 * f.esc, -0.6, 0, TAU); ctx.fill(); }
        if (f.crece > 0.65) { ctx.translate(0, -alto); flor(ctx, f, (f.crece - 0.65) / 0.35); }
        ctx.restore();
        if (f.crece >= 1 && !f.sono) { f.sono = true; Sonido.tono(notaPorPosicion(f.x, w), 2, 0.06); }
      }
      for (const m of mariposas) {
        m.vx = limitar(m.vx + azar(-0.15, 0.15), -1.4, 1.4); m.vy = limitar(m.vy + azar(-0.15, 0.15), -1, 1);
        m.x += m.vx; m.y += m.vy;
        if (m.x < 10 || m.x > w - 10) m.vx *= -1;
        if (m.y < h * 0.2 || m.y > h - 20) m.vy *= -1;
        m.x = limitar(m.x, 10, w - 10); m.y = limitar(m.y, h * 0.2, h - 20);
        const ala = Math.abs(Math.sin(t / 90 + m.f));
        ctx.fillStyle = m.color;
        ctx.beginPath(); ctx.ellipse(m.x - 5 * ala, m.y, 6 * ala + 1, 8, -0.3, 0, TAU); ctx.ellipse(m.x + 5 * ala, m.y, 6 * ala + 1, 8, 0.3, 0, TAU); ctx.fill();
        ctx.fillStyle = "#5B4A6E"; ctx.fillRect(m.x - 1, m.y - 5, 2, 10);
      }
    }
    return { l, alAjustar, dibujar };
  });
})();
