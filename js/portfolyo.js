/* Portfolyo sayfası canlılık: osiloskop arka planı, dönen yazı, scroll reveal,
   kart spot ışığı, aktif menü ve "Bu sitede" kartlarının canlı önizlemeleri. */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DPR = Math.min(window.devicePixelRatio || 1, 2);

  // canvas yardımcı: boyutlandır, görünürken çiz
  function live(cv, draw) {
    const ctx = cv.getContext('2d');
    let w = 0, h = 0, on = false, raf = 0, t0 = performance.now();
    const fit = () => {
      const r = cv.getBoundingClientRect();
      w = r.width; h = r.height;
      cv.width = Math.round(w * DPR); cv.height = Math.round(h * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    };
    const loop = now => {
      draw(ctx, w, h, (now - t0) / 1000);
      if (on && !reduce) raf = requestAnimationFrame(loop);
    };
    fit();
    new ResizeObserver(() => { fit(); if (!on || reduce) loop(performance.now()); }).observe(cv);
    new IntersectionObserver(([e]) => {
      on = e.isIntersecting;
      cancelAnimationFrame(raf);
      if (on) raf = requestAnimationFrame(loop);
    }).observe(cv);
    return cv;
  }

  /* ---------- hero: osiloskop izi ---------- */
  const scope = document.querySelector('.hero-scope');
  let mx = 0.5, my = 0.5;
  addEventListener('pointermove', e => { mx = e.clientX / innerWidth; my = e.clientY / innerHeight; }, { passive: true });
  if (scope) live(scope, (c, w, h, t) => {
    c.clearRect(0, 0, w, h);
    const ink = document.documentElement.dataset.theme === 'dark' ? '255,255,255' : '0,0,0';
    // ızgara
    c.strokeStyle = `rgba(${ink},.045)`; c.lineWidth = 1;
    const g = 40;
    for (let x = (w % g) / 2; x < w; x += g) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
    for (let y = (h % g) / 2; y < h; y += g) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
    // üç dalga: sinüs, gitar amfisi kırpması, kare
    const base = h - 30, amp = Math.min(h * 0.05, 22) * (0.7 + my * 0.6), f = 0.008 + mx * 0.006;
    const waves = [
      { col: 'rgba(224,102,27,.55)', lw: 2, fn: p => Math.sin(p) },
      { col: 'rgba(224,102,27,.22)', lw: 1.5, fn: p => Math.tanh(2.6 * Math.sin(p * 0.5 + 1)) },
      { col: `rgba(${ink},.10)`, lw: 1.2, fn: p => Math.sign(Math.sin(p * 0.25 + 2)) * 0.6 },
    ];
    waves.forEach((wv, i) => {
      c.strokeStyle = wv.col; c.lineWidth = wv.lw; c.beginPath();
      for (let x = 0; x <= w; x += 3) {
        const y = base + i * 6 - wv.fn(x * f - t * (1.4 + i * 0.4)) * amp;
        x ? c.lineTo(x, y) : c.moveTo(x, y);
      }
      c.stroke();
    });
    // tarama noktası
    const sx = (t * 160) % (w + 200) - 100;
    const sy = base - Math.sin(sx * f - t * 1.4) * amp;
    c.fillStyle = 'rgba(224,102,27,.9)';
    c.shadowColor = '#e0661b'; c.shadowBlur = 12;
    c.beginPath(); c.arc(sx, sy, 3, 0, 7); c.fill();
    c.shadowBlur = 0;
  });

  /* ---------- dönen yazı ---------- */
  const rot = document.getElementById('rot');
  const words = ['PCB tasarlıyorum', 'gitar amfisi deniyorum', 'STM32 programlıyorum', 'PLC ile otomasyon yapıyorum', '3D yazıcıda parça basıyorum', 'devre simüle ediyorum'];
  if (rot && !reduce) {
    let wi = 0, ci = words[0].length, del = true;
    const tick = () => {
      const word = words[wi];
      if (del) { ci--; if (ci <= 0) { del = false; wi = (wi + 1) % words.length; } }
      else { ci++; if (ci >= words[wi].length) { del = true; rot.textContent = words[wi]; return setTimeout(tick, 2200); } }
      rot.textContent = words[wi].slice(0, Math.max(ci, 0)) || '​';
      setTimeout(tick, del ? 35 : 70);
    };
    setTimeout(tick, 2400);
  }

  /* ---------- foto eğilmesi ---------- */
  const pw = document.querySelector('.photo-wrap');
  if (pw && !reduce) {
    pw.addEventListener('pointermove', e => {
      const r = pw.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      pw.style.transform = `perspective(600px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg)`;
    });
    pw.addEventListener('pointerleave', () => { pw.style.transform = ''; });
  }

  /* ---------- scroll reveal ---------- */
  const groups = ['.block-head', '.grid .card', '.play-grid .pcard', '.tl-item', '.skill', '.contact h2', '.contact p', '.contact .actions'];
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
  }), { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
  groups.forEach(sel => document.querySelectorAll(sel).forEach((el, i) => {
    el.classList.add('rv');
    el.style.setProperty('--d', (i % 6) * 0.07 + 's');
    io.observe(el);
  }));

  /* ---------- kart spot ışığı ---------- */
  document.querySelectorAll('.card').forEach(el => el.addEventListener('pointermove', e => {
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', e.clientX - r.left + 'px');
    el.style.setProperty('--my', e.clientY - r.top + 'px');
  }));

  /* ---------- aktif menü ---------- */
  const links = [...document.querySelectorAll('.nav a[href^="#"]')];
  const secIO = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return;
    links.forEach(a => a.classList.toggle('active', a.getAttribute('href') === '#' + e.target.id));
  }), { rootMargin: '-45% 0px -50% 0px' });
  links.forEach(a => { const s = document.querySelector(a.getAttribute('href')); if (s) secIO.observe(s); });

  /* ---------- önizlemeler ---------- */
  const hover = new WeakMap();
  document.querySelectorAll('.pcard').forEach(card => {
    card.addEventListener('pointerenter', () => hover.set(card, true));
    card.addEventListener('pointerleave', () => hover.set(card, false));
  });
  const rnd = (a, b) => a + Math.random() * (b - a);

  // Akvaryum: yüzen balıklar, sallanan bitkiler, kabarcıklar
  function aqua(cv) {
    const card = cv.closest('.pcard');
    const cols = ['#ff8a3d', '#ffd23f', '#ff5d8f', '#6fe0ff', '#b7ff6a', '#ffffff'];
    const fish = Array.from({ length: 8 }, () => ({ x: rnd(0, 1), y: rnd(0.15, 0.7), s: rnd(0.6, 1.2), v: rnd(0.03, 0.07) * (Math.random() < 0.5 ? -1 : 1), c: cols[Math.random() * cols.length | 0], ph: rnd(0, 6) }));
    const plants = Array.from({ length: 9 }, (_, i) => ({ x: (i + rnd(0.1, 0.9)) / 9, h: rnd(0.3, 0.65), c: Math.random() < 0.5 ? '#2f9e5b' : '#4cc36f', ph: rnd(0, 6) }));
    let bub = [], last = 0;
    return live(cv, (c, w, h, t) => {
      const dt = Math.min(t - last, 0.05); last = t;
      const boost = hover.get(card) ? 2.4 : 1;
      const gr = c.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#1d6f8a'); gr.addColorStop(1, '#0b2a36');
      c.fillStyle = gr; c.fillRect(0, 0, w, h);
      // ışık huzmeleri
      c.fillStyle = 'rgba(255,255,255,.05)';
      for (let i = 0; i < 4; i++) {
        const x = ((i * 0.3 + Math.sin(t * 0.3 + i) * 0.05) % 1.2) * w;
        c.beginPath(); c.moveTo(x, 0); c.lineTo(x + 30, 0); c.lineTo(x - 30, h); c.lineTo(x - 70, h); c.fill();
      }
      // kum
      c.fillStyle = '#c9b48a'; c.beginPath(); c.moveTo(0, h);
      for (let x = 0; x <= w; x += 20) c.lineTo(x, h - 14 - Math.sin(x * 0.03) * 4);
      c.lineTo(w, h); c.fill();
      // bitkiler
      plants.forEach(p => {
        c.strokeStyle = p.c; c.lineWidth = 4; c.lineCap = 'round';
        const bx = p.x * w, top = h - 12 - p.h * h;
        const sway = Math.sin(t * 1.1 + p.ph) * 10;
        c.beginPath(); c.moveTo(bx, h - 12); c.quadraticCurveTo(bx - sway * 0.3, (h + top) / 2, bx + sway, top); c.stroke();
      });
      // balıklar
      fish.forEach(f => {
        f.x += f.v * dt * boost;
        if (f.x > 1.1) f.x = -0.1; if (f.x < -0.1) f.x = 1.1;
        const x = f.x * w, y = (f.y + Math.sin(t * 0.8 + f.ph) * 0.03) * h, s = f.s * 9, d = Math.sign(f.v);
        const tail = Math.sin(t * 8 * boost + f.ph) * 0.35;
        c.save(); c.translate(x, y); c.scale(d, 1);
        c.fillStyle = f.c;
        c.beginPath(); c.ellipse(0, 0, s * 1.4, s * 0.75, 0, 0, 7); c.fill();
        c.beginPath(); c.moveTo(-s * 1.1, 0); c.lineTo(-s * 2.2, -s * (0.7 + tail)); c.lineTo(-s * 2.2, s * (0.7 - tail)); c.fill();
        c.fillStyle = '#0b2a36'; c.beginPath(); c.arc(s * 0.75, -s * 0.15, s * 0.16, 0, 7); c.fill();
        c.restore();
        if (Math.random() < 0.004 * boost) bub.push({ x, y, r: rnd(1.5, 3) });
      });
      if (Math.random() < 0.06) bub.push({ x: w * 0.85, y: h - 14, r: rnd(1.5, 3.5) });
      c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1;
      bub = bub.filter(b => (b.y -= 30 * dt * (1 + b.r * 0.2)) > -5);
      bub.forEach(b => { c.beginPath(); c.arc(b.x + Math.sin(b.y * 0.08) * 2, b.y, b.r, 0, 7); c.stroke(); });
    });
  }

  // Stüdyo: adım sıralayıcı ızgarası, ilerleyen çalma çizgisi
  function studio(cv) {
    const card = cv.closest('.pcard');
    const rows = 7, cols = 16;
    const pat = Array.from({ length: rows }, (_, r) => Array.from({ length: cols }, (_, i) =>
      r === 6 ? i % 4 === 0 : r === 5 ? i % 8 === 4 : r === 4 ? i % 2 === 1 && Math.random() < 0.7 : Math.random() < 0.16));
    const glow = Array.from({ length: rows }, () => new Float32Array(cols));
    let prevStep = -1;
    return live(cv, (c, w, h, t) => {
      const bpm = hover.get(card) ? 150 : 100;
      const step = Math.floor(t * bpm / 60 * 4) % cols;
      c.fillStyle = '#1f1634'; c.fillRect(0, 0, w, h);
      const pad = 14, gx = (w - pad * 2) / cols, gy = (h - pad * 2) / rows;
      if (step !== prevStep) {
        prevStep = step;
        for (let r = 0; r < rows; r++) if (pat[r][step]) glow[r][step] = 1;
        // ara sıra desen değişsin
        if (step === 0) { const r = Math.random() * 4 | 0, i = Math.random() * cols | 0; pat[r][i] = !pat[r][i]; }
      }
      c.fillStyle = 'rgba(185,156,255,.12)';
      c.fillRect(pad + step * gx, pad - 4, gx, h - pad * 2 + 8);
      for (let r = 0; r < rows; r++) for (let i = 0; i < cols; i++) {
        const x = pad + i * gx + 2, y = pad + r * gy + 2, cw = gx - 4, ch = gy - 4;
        const g = glow[r][i]; glow[r][i] *= 0.9;
        const chord = r < 4 && (r + Math.floor(i / 4)) % 3 === 0;
        c.fillStyle = pat[r][i] ? (r >= 4 ? `rgba(255,170,90,${0.65 + g * 0.35})` : `rgba(185,156,255,${0.65 + g * 0.35})`)
          : chord ? 'rgba(185,156,255,.10)' : 'rgba(255,255,255,.05)';
        if (g > 0.05) { c.shadowColor = r >= 4 ? '#ffaa5a' : '#b99cff'; c.shadowBlur = 14 * g; }
        c.beginPath(); c.roundRect ? c.roundRect(x, y, cw, ch, 3) : c.rect(x, y, cw, ch); c.fill();
        c.shadowBlur = 0;
      }
    });
  }

  // Radyo: frekans skalası, gezen ibre, VU çubukları
  function radio(cv) {
    const card = cv.closest('.pcard');
    const bars = new Float32Array(24);
    return live(cv, (c, w, h, t) => {
      c.fillStyle = '#17140f'; c.fillRect(0, 0, w, h);
      const sx = 18, ex = w - 18, sy = 40;
      c.fillStyle = '#2a241c'; c.fillRect(sx - 8, sy - 26, ex - sx + 16, 48);
      c.strokeStyle = '#6b5f4e'; c.fillStyle = '#b3a794'; c.font = '10px "Space Grotesk", sans-serif'; c.textAlign = 'center';
      for (let f = 88; f <= 108; f += 1) {
        const x = sx + (f - 88) / 20 * (ex - sx);
        c.beginPath(); c.moveTo(x, sy + (f % 4 ? 8 : 2)); c.lineTo(x, sy + 16); c.stroke();
        if (f % 4 === 0) c.fillText(f, x, sy - 6);
      }
      const speed = hover.get(card) ? 1.6 : 0.45;
      const pos = (Math.sin(t * speed) * 0.45 + 0.5) + Math.sin(t * 2.3) * 0.01;
      const nx = sx + pos * (ex - sx);
      c.strokeStyle = '#e0661b'; c.lineWidth = 2; c.shadowColor = '#e0661b'; c.shadowBlur = 10;
      c.beginPath(); c.moveTo(nx, sy - 22); c.lineTo(nx, sy + 20); c.stroke(); c.shadowBlur = 0; c.lineWidth = 1;
      // istasyona yakınken sinyal güçlü
      const tuned = Math.max(0, 1 - Math.abs(((pos * 20) % 4) - 2) / 2) ;
      const bw = (w - 36) / bars.length, base = h - 14;
      for (let i = 0; i < bars.length; i++) {
        const target = (0.15 + tuned * 0.85) * (0.3 + 0.7 * Math.abs(Math.sin(t * (3 + i * 0.37) + i))) ;
        bars[i] += (target - bars[i]) * 0.25;
        const bh = bars[i] * (h - sy - 44);
        const g = c.createLinearGradient(0, base - bh, 0, base);
        g.addColorStop(0, '#ffb070'); g.addColorStop(1, '#e0661b');
        c.fillStyle = g;
        c.fillRect(18 + i * bw + 2, base - bh, bw - 4, bh);
      }
      c.fillStyle = tuned > 0.6 ? '#e0661b' : '#4a4237';
      c.beginPath(); c.arc(w - 24, h - 60, 4, 0, 7); c.fill();
    });
  }

  // Prova Defteri: renkli partilerin piyano rulosu, üstte kayıt dalga formu, gezen çalma çizgisi
  function prova(cv) {
    const card = cv.closest('.pcard');
    const parts = [
      { c: '#2f6fdc', notes: [[0, 4, 7], [4, 4, 9], [8, 4, 5], [12, 4, 7]], chord: [0, 4, 7] },
      { c: '#c23b3b', notes: [[0, 2, 0], [2, 2, 0], [4, 2, 2], [6, 2, 2], [8, 2, -3], [10, 2, -3], [12, 2, -1], [14, 2, -1]] },
      { c: '#a87908', notes: [[1, 1, 12], [2, 1, 14], [3, 2, 16], [6, 1, 14], [7, 1, 12], [9, 3, 11], [13, 2, 12]] },
      { c: '#e0701a', notes: [[0, 1, 7], [1, 1, 11], [2, 1, 7], [3, 1, 11], [8, 1, 9], [9, 1, 12], [10, 1, 9], [11, 1, 12]] }
    ];
    const wave = Array.from({ length: 160 }, (_, i) => (0.35 + 0.65 * Math.abs(Math.sin(i * 0.37) * Math.sin(i * 0.11 + 1))) * (i % 8 === 0 ? 1 : 0.75));
    return live(cv, (c, w, h, t) => {
      const speed = hover.get(card) ? 1.6 : 0.6;
      c.fillStyle = '#141416'; c.fillRect(0, 0, w, h);
      const top = 40, gut = 26, steps = 16, sw = (w - gut - 10) / steps, rows = 22, rh = (h - top - 8) / rows;
      // tuşlar
      for (let r = 0; r < rows; r++) {
        const pc = (21 - r) % 12, blk = [1, 3, 6, 8, 10].includes(pc);
        c.fillStyle = blk ? '#1d1d21' : '#16161a'; c.fillRect(gut, top + r * rh, w - gut, rh);
        c.fillStyle = blk ? '#55555e' : '#9c9ca4'; c.fillRect(4, top + r * rh + 1, blk ? 12 : 18, rh - 2);
      }
      for (let i = 0; i <= steps; i++) { c.fillStyle = i % 4 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.16)'; c.fillRect(gut + i * sw, top, 1, h - top); }
      // dalga formu
      const ph = (t * speed * 0.25) % 1, px = gut + ph * steps * sw;
      c.fillStyle = 'rgba(200,200,210,.5)';
      for (let i = 0; i < wave.length; i++) { const x = gut + i * (w - gut) / wave.length, a = wave[(i + Math.floor(t * 2)) % wave.length] * 13; c.fillRect(x, 20 - a, Math.max(1, (w - gut) / wave.length - 1), a * 2); }
      // notalar
      parts.forEach((p, k) => p.notes.forEach(([s, d, n]) => {
        const r = 14 - n, x = gut + s * sw + 1, y = top + r * rh + 1, hit = px >= x && px <= x + d * sw;
        c.globalAlpha = hit ? 1 : 0.78; c.fillStyle = p.c;
        if (hit) { c.shadowColor = p.c; c.shadowBlur = 12; }
        c.beginPath(); c.roundRect ? c.roundRect(x, y, d * sw - 2, Math.max(3, rh - 2), 2) : c.rect(x, y, d * sw - 2, rh - 2); c.fill();
        c.shadowBlur = 0; c.globalAlpha = 1;
      }));
      c.fillStyle = '#f2c230'; c.fillRect(px - 1, 6, 2, h - 6);
    });
  }

  const pv = { aqua, studio, radio, prova };
  document.querySelectorAll('canvas.pv').forEach(cv => pv[cv.dataset.pv] && pv[cv.dataset.pv](cv));
})();
