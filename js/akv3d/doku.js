/* Akvaryum 3D: gürültü fonksiyonları ve prosedürel dokular (canvas). */
import * as THREE from 'three';

// ------------------------------------------------------------------ gürültü
export function rng(seed) {
  let s = (seed >>> 0) || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return ((s >>> 0) % 1e7) / 1e7; };
}
const P = new Uint8Array(512);
{ const r = rng(1337), p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const G3 = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
export function noise3(x, y, z) {
  const F = 1 / 3, Gc = 1 / 6;
  const s = (x + y + z) * F, i = Math.floor(x + s), j = Math.floor(y + s), k = Math.floor(z + s);
  const t = (i + j + k) * Gc, x0 = x - i + t, y0 = y - j + t, z0 = z - k + t;
  let i1, j1, k1, i2, j2, k2;
  if (x0 >= y0) { if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; } else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; } }
  else { if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; } else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; } else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; } }
  const x1 = x0 - i1 + Gc, y1 = y0 - j1 + Gc, z1 = z0 - k1 + Gc, x2 = x0 - i2 + 2 * Gc, y2 = y0 - j2 + 2 * Gc, z2 = z0 - k2 + 2 * Gc, x3 = x0 - 1 + .5, y3 = y0 - 1 + .5, z3 = z0 - 1 + .5;
  const ii = i & 255, jj = j & 255, kk = k & 255;
  const c = (gx, xx, yy, zz) => { let tt = .6 - xx * xx - yy * yy - zz * zz; if (tt < 0) return 0; const g = G3[gx % 12]; tt *= tt; return tt * tt * (g[0] * xx + g[1] * yy + g[2] * zz); };
  return 32 * (c(P[ii + P[jj + P[kk]]], x0, y0, z0) + c(P[ii + i1 + P[jj + j1 + P[kk + k1]]], x1, y1, z1) + c(P[ii + i2 + P[jj + j2 + P[kk + k2]]], x2, y2, z2) + c(P[ii + 1 + P[jj + 1 + P[kk + 1]]], x3, y3, z3));
}
export function fbm(x, y, z, oct = 4, lac = 2, gain = .5) {
  let a = 1, f = 1, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise3(x * f, y * f, z * f); n += a; a *= gain; f *= lac; }
  return s / n;
}
export function ridged(x, y, z, oct = 4) {
  let a = 1, f = 1, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * (1 - Math.abs(noise3(x * f, y * f, z * f))); n += a; a *= .5; f *= 2; }
  return s / n;
}

// ------------------------------------------------------------------ yardımcılar
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
export function hex(c) { return new THREE.Color(c); }
function tex(c, o = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.linear ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (o.repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; }
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
// yükseklik haritasından normal haritası
function normalFromHeight(hc, strength = 2) {
  const w = hc.width, h = hc.height;
  const src = hc.getContext('2d').getImageData(0, 0, w, h).data;
  const out = cv(w, h), oc = out.getContext('2d'), id = oc.createImageData(w, h), d = id.data;
  const H = (x, y) => src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    d[i] = (-dx / l * .5 + .5) * 255; d[i + 1] = (dy / l * .5 + .5) * 255; d[i + 2] = (1 / l * .5 + .5) * 255; d[i + 3] = 255;
  }
  oc.putImageData(id, 0, 0);
  return out;
}

// ------------------------------------------------------------------ zemin
const cache = new Map();
export function substrateTex(sd, key) {
  if (cache.has('sub' + key)) return cache.get('sub' + key);
  const N = 512, c = cv(N, N), g = c.getContext('2d'), hc = cv(N, N), hg = hc.getContext('2d');
  const r = rng(key.length * 977 + 13);
  const cols = sd.colors;
  g.fillStyle = cols[1]; g.fillRect(0, 0, N, N);
  hg.fillStyle = '#404040'; hg.fillRect(0, 0, N, N);
  const grainPx = Math.max(1.2, sd.grain * 30); // 1 doku = ~17 cm
  const count = Math.min(60000, Math.floor(N * N / (grainPx * grainPx) * 1.6));
  for (let i = 0; i < count; i++) {
    const x = r() * N, y = r() * N, s = grainPx * (.5 + r() * .8);
    const col = new THREE.Color(cols[Math.floor(r() * cols.length)]);
    col.offsetHSL(0, 0, (r() - .5) * .12);
    const rx = s * (.6 + r() * .5), ry = s * (.5 + r() * .4), rot = r() * Math.PI;
    for (const ox of [0, -N, N]) for (const oy of [0, -N, N]) {
      if (x + ox < -s || x + ox > N + s || y + oy < -s || y + oy > N + s) continue;
      g.save(); g.translate(x + ox, y + oy); g.rotate(rot);
      if (sd.pebble) {
        const gr = g.createRadialGradient(-rx * .3, -ry * .3, 0, 0, 0, rx);
        gr.addColorStop(0, '#' + col.clone().offsetHSL(0, 0, .12).getHexString()); gr.addColorStop(1, '#' + col.clone().offsetHSL(0, 0, -.15).getHexString());
        g.fillStyle = gr;
      } else g.fillStyle = '#' + col.getHexString();
      g.beginPath(); g.ellipse(0, 0, rx, ry, 0, 0, 6.283); g.fill();
      g.restore();
      hg.save(); hg.translate(x + ox, y + oy); hg.rotate(rot);
      const hgr = hg.createRadialGradient(0, 0, 0, 0, 0, rx);
      hgr.addColorStop(0, sd.pebble ? '#e0e0e0' : '#909090'); hgr.addColorStop(1, '#303030');
      hg.fillStyle = hgr; hg.beginPath(); hg.ellipse(0, 0, rx, ry, 0, 0, 6.283); hg.fill(); hg.restore();
    }
  }
  const map = tex(c, { repeat: true }), nmap = tex(normalFromHeight(hc, sd.pebble ? 3 : 1.5), { repeat: true, linear: true });
  const out = { map, nmap };
  cache.set('sub' + key, out);
  return out;
}
// ön camdan görünen zemin kesiti (katmanlar)
export function substrateSideTex(sd, key) {
  if (cache.has('side' + key)) return cache.get('side' + key);
  const W = 512, H = 128, c = cv(W, H), g = c.getContext('2d'), r = rng(99);
  const cols = sd.colors;
  g.fillStyle = cols[1]; g.fillRect(0, 0, W, H);
  const s = Math.max(1.2, sd.grain * 28);
  for (let i = 0; i < 9000; i++) {
    const x = r() * W, y = r() * H;
    const col = new THREE.Color(cols[Math.floor(r() * cols.length)]);
    col.offsetHSL(0, 0, -y / H * .18 + (r() - .5) * .1);
    g.fillStyle = '#' + col.getHexString();
    g.beginPath(); g.ellipse(x, y, s * (.5 + r() * .7), s * (.4 + r() * .5), r() * 3, 0, 6.283); g.fill();
  }
  const t = tex(c, { repeat: true });
  cache.set('side' + key, t);
  return t;
}

// ------------------------------------------------------------------ ağaç kabuğu
export function barkTex(style) {
  const k = 'bark' + style;
  if (cache.has(k)) return cache.get(k);
  const W = 256, H = 512, c = cv(W, H), g = c.getContext('2d'), hc = cv(W, H), hg = hc.getContext('2d'), r = rng(style.length * 31);
  const pal = { mopani: ['#3a2416', '#7a5232', '#a07448', '#26160c'], spider: ['#b89a74', '#d2b896', '#8c6c4a', '#e6d4b8'], manzanita: ['#6a2c1c', '#8e4228', '#4a1c10', '#a85a3a'] }[style] || ['#4a3020', '#6a4a30', '#3a2414', '#8a6444'];
  g.fillStyle = pal[0]; g.fillRect(0, 0, W, H); hg.fillStyle = '#808080'; hg.fillRect(0, 0, W, H);
  // uzunlamasına lifler
  for (let i = 0; i < 900; i++) {
    const x = r() * W, y = r() * H, len = 30 + r() * 140, wdt = .6 + r() * 2.5;
    g.strokeStyle = pal[1 + Math.floor(r() * 3)]; g.globalAlpha = .25 + r() * .5; g.lineWidth = wdt;
    g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + (r() - .5) * 8, y + len * .3, x + (r() - .5) * 8, y + len * .6, x + (r() - .5) * 6, y + len); g.stroke();
    hg.strokeStyle = r() < .5 ? '#a0a0a0' : '#606060'; hg.lineWidth = wdt; hg.globalAlpha = .6;
    hg.beginPath(); hg.moveTo(x, y); hg.lineTo(x, y + len); hg.stroke();
  }
  g.globalAlpha = 1; hg.globalAlpha = 1;
  if (style === 'mopani') {
    // iki renkli lekeler
    for (let i = 0; i < 18; i++) { const x = r() * W, y = r() * H; const gr = g.createRadialGradient(x, y, 0, x, y, 30 + r() * 60); gr.addColorStop(0, 'rgba(170,125,80,.75)'); gr.addColorStop(1, 'rgba(170,125,80,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }
  }
  // budak delikleri
  for (let i = 0; i < 6; i++) { const x = r() * W, y = r() * H, s = 4 + r() * 8; g.fillStyle = 'rgba(20,10,5,.6)'; g.beginPath(); g.ellipse(x, y, s * .6, s, 0, 0, 6.283); g.fill(); hg.fillStyle = '#202020'; hg.beginPath(); hg.ellipse(x, y, s * .6, s, 0, 0, 6.283); hg.fill(); }
  const out = { map: tex(c, { repeat: true }), nmap: tex(normalFromHeight(hc, 2.5), { repeat: true, linear: true }) };
  cache.set(k, out);
  return out;
}

// genel pürüz normali (taşlar için ince detay)
export function grainNormal() {
  if (cache.has('gn')) return cache.get('gn');
  const N = 256, hc = cv(N, N), hg = hc.getContext('2d'), id = hg.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * 6.283, v = y / N * 6.283;
    const n = fbm(Math.cos(u) * 3, Math.sin(u) * 3, Math.cos(v) * 3 + Math.sin(v) * 2, 5);
    const i = (y * N + x) * 4, val = 128 + n * 110;
    id.data[i] = id.data[i + 1] = id.data[i + 2] = val; id.data[i + 3] = 255;
  }
  hg.putImageData(id, 0, 0);
  const t = tex(normalFromHeight(hc, 4), { repeat: true, linear: true });
  cache.set('gn', t);
  return t;
}

// ------------------------------------------------------------------ yapraklar
// tip: şekil; c1 kaide rengi, c2 uç rengi. Doku: x yaprak eni, y boyu (alt=kaide)
export function leafTex(type, c1, c2, extra = {}) {
  const k = 'leaf' + type + c1 + c2 + (extra.mottle || '');
  if (cache.has(k)) return cache.get(k);
  const W = 128, H = 256, c = cv(W, H), g = c.getContext('2d');
  const r = rng(type.length * 71 + c1.length);
  const outline = (wfn, steps = 60) => {
    g.beginPath(); g.moveTo(W / 2, H);
    for (let i = 0; i <= steps; i++) { const t = i / steps; g.lineTo(W / 2 + wfn(t) * W / 2, H - t * H); }
    for (let i = steps; i >= 0; i--) { const t = i / steps; g.lineTo(W / 2 - wfn(t) * W / 2, H - t * H); }
    g.closePath();
  };
  const grad = g.createLinearGradient(0, H, 0, 0);
  grad.addColorStop(0, c1); grad.addColorStop(1, c2);
  const shapes = {
    lance: t => Math.pow(Math.sin(Math.PI * Math.pow(t, .8)), .9) * .9,
    sword: t => Math.pow(Math.sin(Math.PI * Math.pow(t, .75)), 1.1) * .95,
    oval: t => Math.pow(Math.sin(Math.PI * t), .6) * .98,
    round: t => Math.sqrt(Math.max(0, 1 - Math.pow(2 * t - 1, 2))) * .98,
    crypt: t => Math.pow(Math.sin(Math.PI * Math.pow(t, .7)), .8) * .9 * (1 + .06 * Math.sin(t * 40)),
    ribbon: t => t > .97 ? Math.sqrt(Math.max(0, (1 - t) / .03)) * .95 : .95,
    strap: t => (t > .85 ? (1 - t) / .15 : 1) * .9,
    fern: t => Math.pow(Math.sin(Math.PI * Math.pow(t, .85)), .9) * .85,
    buce: t => Math.pow(Math.sin(Math.PI * Math.pow(t, .7)), .7) * .95,
    needle: t => (1 - t) * .9 + .1,
    small: t => Math.pow(Math.sin(Math.PI * t), .7),
    lily: t => Math.sqrt(Math.max(0, 1 - Math.pow(2 * t - 1, 2))) * .98,
    duckweed: t => Math.sqrt(Math.max(0, 1 - Math.pow(2 * t - 1, 2))),
    frogbit: t => Math.sqrt(Math.max(0, 1 - Math.pow(2 * t - 1, 2))),
    salvinia: t => Math.sqrt(Math.max(0, 1 - Math.pow(2 * t - 1, 2))) * .95
  };
  g.fillStyle = grad;
  if (type === 'lacy' || type === 'fan' || type === 'needlewhorl') {
    // derin oyuklu / parçalı yapraklar: orta damardan dallanan şeritler
    g.strokeStyle = grad; g.lineCap = 'round';
    const segs = type === 'fan' ? 9 : type === 'lacy' ? 11 : 1;
    g.lineWidth = type === 'needlewhorl' ? 7 : 6;
    g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 6); g.stroke();
    for (let i = 1; i < segs; i++) {
      const t = i / segs, y = H - t * H * .95, len = Math.sin(Math.PI * Math.pow(t, .8)) * W * .46;
      g.lineWidth = type === 'fan' ? 4 : 7;
      for (const s of [-1, 1]) {
        g.beginPath(); g.moveTo(W / 2, y);
        g.quadraticCurveTo(W / 2 + s * len * .5, y - 6, W / 2 + s * len, y - 22 - (type === 'fan' ? 10 : 0)); g.stroke();
        if (type === 'fan') { g.beginPath(); g.moveTo(W / 2 + s * len * .55, y - 8); g.lineTo(W / 2 + s * len * .9, y - 40); g.stroke(); }
      }
    }
  } else if (type === 'moss') {
    // yosun: dallı ince yaprakçıklar
    g.strokeStyle = grad; g.lineCap = 'round';
    const branch = (x, y, ang, len, w, d) => {
      const x2 = x + Math.cos(ang) * len, y2 = y - Math.sin(ang) * len;
      g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
      if (d > 0) for (let i = 1; i <= 4; i++) { const t = i / 5; branch(x + (x2 - x) * t, y + (y2 - y) * t, ang + (i % 2 ? .7 : -.7) + (r() - .5) * .3, len * .45, w * .7, d - 1); }
    };
    branch(W / 2, H - 4, Math.PI / 2, H * .7, 5, 2);
  } else {
    outline(shapes[type] || shapes.lance);
    g.fill();
    g.save(); g.clip();
    if (type === 'frogbit' || type === 'lily' || type === 'salvinia' || type === 'duckweed') {
      const rg = g.createRadialGradient(W / 2, H / 2, 0, W / 2, H / 2, W / 2);
      rg.addColorStop(0, 'rgba(255,255,255,.12)'); rg.addColorStop(1, 'rgba(0,0,0,.18)');
      g.fillStyle = rg; g.fillRect(0, 0, W, H);
    }
    // damarlar
    const vein = type === 'fern' || type === 'sword' || type === 'oval' || type === 'crypt' || type === 'buce' || type === 'lance';
    g.strokeStyle = 'rgba(255,255,240,.28)'; g.lineWidth = type === 'ribbon' || type === 'strap' ? 1.2 : 2.2;
    g.beginPath(); g.moveTo(W / 2, H); g.lineTo(W / 2, 4); g.stroke();
    if (type === 'ribbon' || type === 'strap') { g.lineWidth = .8; g.strokeStyle = 'rgba(255,255,240,.12)'; for (const x of [.3, .7]) { g.beginPath(); g.moveTo(W * x, H); g.lineTo(W * x, 0); g.stroke(); } }
    if (vein) {
      g.lineWidth = 1; g.strokeStyle = type === 'fern' ? 'rgba(10,30,10,.35)' : 'rgba(255,255,230,.16)';
      for (let i = 1; i < 14; i++) { const y = H - i / 14 * H; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(W / 2, y); g.quadraticCurveTo(W / 2 + s * W * .2, y - 10, W / 2 + s * W * .45, y - 26); g.stroke(); } }
    }
    if (extra.mottle) for (let i = 0; i < 40; i++) { g.fillStyle = extra.mottle; g.globalAlpha = .35 + r() * .3; g.beginPath(); g.ellipse(r() * W, r() * H, 3 + r() * 8, 2 + r() * 6, r() * 3, 0, 6.283); g.fill(); }
    g.globalAlpha = 1;
    // ince doku gürültüsü
    for (let i = 0; i < 700; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.04)' : 'rgba(0,0,0,.05)'; g.fillRect(r() * W, r() * H, 2, 2); }
    if (type === 'crypt') { g.strokeStyle = 'rgba(60,20,10,.25)'; g.lineWidth = 3; outline(shapes.crypt); g.stroke(); }
    g.restore();
  }
  const t = tex(c);
  cache.set(k, t);
  return t;
}

// ------------------------------------------------------------------ balık derisi
// U: baş(0) -> kuyruk(1); V: 0 karın, .25 sağ yan orta, .5 sırt, .75 sol yan
export function fishSkin(sp, d, v, sex) {
  const plain = d.sexDim?.[sex]?.plain;
  const k = 'fish' + sp + v.n + (plain ? 'p' : '');
  if (cache.has(k)) return cache.get(k);
  const W = 512, H = 256, c = cv(W, H), g = c.getContext('2d');
  const r = rng(sp.length * 131 + v.n.length * 7);
  const back = hex(v.back), side = hex(v.side), belly = hex(v.belly);
  // taban renk: satır satır
  for (let y = 0; y < H; y++) {
    const vv = y / H;
    const t = vv <= .5 ? vv * 4 - 1 : (1 - vv) * 4 - 1; // -1 karın .. 1 sırt
    const col = t < 0 ? belly.clone().lerp(side, t + 1) : side.clone().lerp(back, Math.pow(t, 1.4));
    g.fillStyle = '#' + col.getHexString(); g.fillRect(0, y, W, 1);
  }
  // pul dokusu
  g.globalAlpha = .1;
  for (let y = 0; y < H; y += 6) for (let x = (y / 6 % 2) * 4; x < W; x += 8) { g.strokeStyle = '#000'; g.lineWidth = .8; g.beginPath(); g.arc(x, y, 4, .2, Math.PI - .2); g.stroke(); }
  g.globalAlpha = 1;
  // yan yükseklikten v'ye
  const V = (t, s) => (s > 0 ? (t + 1) / 4 : 1 - (t + 1) / 4) * H;
  const band = (u0, u1, t0, t1, col, blur = 0, alpha = 1) => {
    for (const s of [1, -1]) {
      const y0 = V(t0, s), y1 = V(t1, s);
      g.save(); g.globalAlpha = alpha; if (blur) { g.shadowColor = col; g.shadowBlur = blur; }
      g.fillStyle = col; g.fillRect(u0 * W, Math.min(y0, y1), (u1 - u0) * W, Math.abs(y1 - y0)); g.restore();
    }
  };
  const dots = (n, col, rad, u0 = .08, u1 = .92, t0 = -.8, t1 = .9) => { for (let i = 0; i < n; i++) { const u = u0 + r() * (u1 - u0), t = t0 + r() * (t1 - t0); for (const s of [1, -1]) { g.fillStyle = col; g.beginPath(); g.arc(u * W, V(t, s), rad * (.6 + r() * .8), 0, 6.283); g.fill(); } } };
  const pat = plain ? 'plain' : v.pat;
  const mark = v.mark || '#111';
  switch (pat) {
    case 'neon': band(.12, .82, .2, .45, v.neon, 10); band(.12, .82, .25, .4, v.neon); band(.48, .9, -.95, .05, v.red, 4); break;
    case 'kardinal': band(.12, .82, .22, .45, v.neon, 10); band(.12, .82, .27, .4, v.neon); band(.1, .9, -1, .12, v.red, 4); break;
    case 'rummy': { const gr = g.createLinearGradient(0, 0, W * .3, 0); gr.addColorStop(0, v.red); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W * .3, H); break; }
    case 'bands': for (const u of v.bands || []) band(u - .045, u + .045, -.75, 1, mark, 6, .85); break;
    case 'zebra': for (const t of [-.5, -.15, .2, .55]) band(.15, .95, t - .06, t + .06, mark, 2); break;
    case 'spots': dots(60, mark, 6); break;
    case 'dots': dots(120, mark, 2.5); break;
    case 'starry': dots(220, mark, 2); break;
    case 'celestial': dots(70, mark, 3.5, .08, .85, -.3, .9); band(.3, .8, -1, -.6, '#e0703a', 6, .7); break;
    case 'triangle': for (const s of [1, -1]) { g.fillStyle = mark; g.beginPath(); g.moveTo(.45 * W, V(.45, s)); g.lineTo(.86 * W, V(.05, s)); g.lineTo(.86 * W, V(-.12, s)); g.lineTo(.45 * W, V(-.4, s)); g.closePath(); g.fill(); } break;
    case 'line': band(.08, .9, -.08, .08, mark, 3, .85); break;
    case 'tuxedo': band(.5, 1, -.9, .95, mark, 12, .85); break;
    case 'mickey': for (const [u, t] of [[.9, .25], [.9, -.25], [.94, 0]]) dots(1, mark, 9, u, u, t, t); break;
    case 'endler': band(.3, .55, -.2, .4, v.neon, 6, .9); dots(8, mark, 6, .4, .8, -.5, .5); band(.6, .8, -.5, 0, v.fin, 6, .8); break;
    case 'gourami': for (let u = .15; u < .9; u += .09) for (const s of [1, -1]) { g.strokeStyle = mark; g.lineWidth = 7; g.globalAlpha = .75; g.beginPath(); g.moveTo(u * W, V(-.8, s)); g.lineTo((u + .06) * W, V(.9, s)); g.stroke(); g.globalAlpha = 1; } break;
    case 'ram': { const gr = g.createLinearGradient(0, 0, W * .3, 0); gr.addColorStop(0, v.head); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, W * .3, H); band(.1, .15, -.6, 1, mark, 3); dots(90, '#4ad0ff', 2.2, .15, .9, -.6, .8); band(.36, .44, -.2, .9, mark, 6, .55); break; }
    case 'waves': for (let t = -.8; t < .9; t += .2) for (const s of [1, -1]) { g.strokeStyle = mark; g.lineWidth = 3.5; g.globalAlpha = .85; g.beginPath(); for (let u = .05; u <= .9; u += .01) { const y = V(t + Math.sin(u * 30 + t * 5) * .05, s); u === .05 ? g.moveTo(u * W, y) : g.lineTo(u * W, y); } g.stroke(); g.globalAlpha = 1; } break;
    case 'panda': band(.06, .2, -.2, 1, mark, 6); band(.82, .96, -.4, .6, mark, 8); band(.32, .5, .55, 1, mark, 8); break;
    case 'scales': g.globalAlpha = .35; for (let y = 0; y < H; y += 9) for (let x = (y / 9 % 2) * 6; x < W; x += 12) { const gr = g.createRadialGradient(x, y - 2, 0, x, y, 7); gr.addColorStop(0, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(x, y, 6, 0, Math.PI); g.fill(); } g.globalAlpha = 1; if (mark && sp === 'japon' && v.n.includes('Kırmızı')) band(0, .18, .3, 1, mark, 10); break;
    case 'calico': for (let i = 0; i < 16; i++) dots(1, ['#ff7a3a', '#141414', '#e8e8f0', '#5a6ab0'][i % 4], 16 + r() * 18); dots(80, '#141414', 2); break;
    case 'kuhli': for (let u = .05; u < .97; u += .085) band(u, u + .04, -.4, 1, mark, 3); break;
    case 'sheen': break;
  }
  // sırt gölgesi ve karın parlaklığı
  for (const s of [1, -1]) { const gr = g.createLinearGradient(0, V(.6, s), 0, V(1, s)); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gr; g.fillRect(0, Math.min(V(.6, s), V(1, s)), W, Math.abs(V(1, s) - V(.6, s))); }
  const t = tex(c);
  cache.set(k, t);
  return t;
}
// yüzgeç: ışınlı, kenara doğru renk geçişi; x=yüzgeç boyu, y=yüzgeç eni
export function finTex(v, kind = 'fin') {
  const k = 'fin' + v.fin + (v.edge || '') + kind + (v.pat || '');
  if (cache.has(k)) return cache.get(k);
  const W = 128, H = 128, c = cv(W, H), g = c.getContext('2d');
  const fin = v.fin, edge = v.edge || v.fin;
  const gr = g.createLinearGradient(0, 0, W, 0);
  gr.addColorStop(0, fin); gr.addColorStop(.75, fin); gr.addColorStop(1, edge);
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1.2;
  for (let y = 4; y < H; y += 7) { g.beginPath(); g.moveTo(0, H / 2 + (y - H / 2) * .3); g.lineTo(W, y); g.stroke(); }
  if (v.pat === 'rummy' && kind === 'tail') { g.fillStyle = '#111'; for (const y of [.18, .5, .82]) g.fillRect(W * .2, y * H - 8, W * .8, 16); }
  if (v.pat === 'guppy' && kind === 'tail') { const r = rng(5); for (let i = 0; i < 60; i++) { g.fillStyle = v.spot || '#111'; g.globalAlpha = .7; g.beginPath(); g.arc(W * (.3 + r() * .7), H * r(), 2 + r() * 4, 0, 6.283); g.fill(); } g.globalAlpha = 1; }
  const t = tex(c);
  cache.set(k, t);
  return t;
}
// beyaz benek noktaları (emissive)
export function ichTex() {
  if (cache.has('ich')) return cache.get('ich');
  const W = 256, H = 128, c = cv(W, H), g = c.getContext('2d'), r = rng(42);
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 160; i++) { g.fillStyle = '#fff'; g.beginPath(); g.arc(r() * W, r() * H, .8 + r() * 1.1, 0, 6.283); g.fill(); }
  const t = tex(c);
  cache.set('ich', t);
  return t;
}

// ------------------------------------------------------------------ cam yosunu ve su yüzeyi
export function glassAlgaeTex(kind) {
  const k = 'ga' + kind;
  if (cache.has(k)) return cache.get(k);
  const N = 512, c = cv(N, N), g = c.getContext('2d'), r = rng(kind.length * 17);
  g.clearRect(0, 0, N, N);
  if (kind === 'gsa') {
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${40 + r() * 30},${110 + r() * 50},${30 + r() * 20},${.5 + r() * .5})`; g.beginPath(); g.arc(r() * N, r() * N, .8 + r() * 2.2, 0, 6.283); g.fill(); }
  } else if (kind === 'diatom') {
    const id = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const n = fbm(x / 60, y / 60, 3, 4) * .5 + .5; const i = (y * N + x) * 4; id.data[i] = 120; id.data[i + 1] = 90; id.data[i + 2] = 40; id.data[i + 3] = Math.max(0, n - .35) * 380; }
    g.putImageData(id, 0, 0);
  } else if (kind === 'green') {
    const id = g.createImageData(N, N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const n = fbm(x / 90, y / 90, 7, 4) * .5 + .5; const i = (y * N + x) * 4; id.data[i] = 60; id.data[i + 1] = 120; id.data[i + 2] = 40; id.data[i + 3] = Math.max(0, n - .3) * 300; }
    g.putImageData(id, 0, 0);
  }
  const t = tex(c, { repeat: true });
  cache.set(k, t);
  return t;
}
export function waterNormal() {
  if (cache.has('wn')) return cache.get('wn');
  const N = 256, hc = cv(N, N), hg = hc.getContext('2d'), id = hg.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N * 6.283, v = y / N * 6.283;
    const n = fbm(Math.cos(u) * 1.2, Math.sin(u) * 1.2, Math.cos(v) * 1.2 + Math.sin(v) * 1.7, 4);
    const i = (y * N + x) * 4, val = 128 + n * 120;
    id.data[i] = id.data[i + 1] = id.data[i + 2] = val; id.data[i + 3] = 255;
  }
  hg.putImageData(id, 0, 0);
  const t = tex(normalFromHeight(hc, 3), { repeat: true, linear: true });
  cache.set('wn', t);
  return t;
}
// oda duvarı ve dolap
export function woodTex() {
  if (cache.has('wood')) return cache.get('wood');
  const W = 512, H = 256, c = cv(W, H), g = c.getContext('2d'), r = rng(8);
  g.fillStyle = '#2a1d14'; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 260; i++) { const y = r() * H; g.strokeStyle = r() < .5 ? 'rgba(80,55,35,.35)' : 'rgba(15,10,6,.4)'; g.lineWidth = .5 + r() * 2; g.beginPath(); g.moveTo(0, y); for (let x = 0; x <= W; x += 16) g.lineTo(x, y + Math.sin(x * .01 + i) * 3); g.stroke(); }
  const t = tex(c, { repeat: true });
  cache.set('wood', t);
  return t;
}
export function wallTex() {
  if (cache.has('wall')) return cache.get('wall');
  const N = 256, c = cv(N, N), g = c.getContext('2d'), r = rng(3);
  g.fillStyle = '#5a554e'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 6000; i++) { g.fillStyle = r() < .5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.04)'; g.fillRect(r() * N, r() * N, 2, 2); }
  const t = tex(c, { repeat: true });
  cache.set('wall', t);
  return t;
}
export function rockPanelTex() {
  if (cache.has('rp')) return cache.get('rp');
  const W = 512, H = 256, c = cv(W, H), g = c.getContext('2d'), id = g.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const n = ridged(x / 70, y / 70, 1.5, 5), m = fbm(x / 20, y / 20, 4, 3);
    const v = 40 + n * 70 + m * 18, i = (y * W + x) * 4;
    id.data[i] = v * 1.05; id.data[i + 1] = v * .95; id.data[i + 2] = v * .82; id.data[i + 3] = 255;
  }
  g.putImageData(id, 0, 0);
  const t = tex(c);
  cache.set('rp', t);
  return t;
}
export function shellTex(v, pat) {
  const k = 'shell' + v.c + v.c2 + pat;
  if (cache.has(k)) return cache.get(k);
  const W = 256, H = 64, c = cv(W, H), g = c.getContext('2d');
  g.fillStyle = v.c; g.fillRect(0, 0, W, H);
  if (pat === 'zebra') { g.fillStyle = v.c2; for (let x = 0; x < W; x += 12) { g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 8, H / 2, x - 2, H); g.lineTo(x + 4, H); g.quadraticCurveTo(x + 14, H / 2, x + 6, 0); g.fill(); } }
  else if (pat === 'tiger') { const r = rng(9); g.fillStyle = v.c2; for (let i = 0; i < 70; i++) { g.beginPath(); g.ellipse(r() * W, r() * H, 2 + r() * 3, 4 + r() * 8, 0, 0, 6.283); g.fill(); } }
  else { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(0,0,0,.25)'); gr.addColorStop(.5, 'rgba(255,255,255,.08)'); gr.addColorStop(1, 'rgba(0,0,0,.3)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 5) { g.fillStyle = 'rgba(0,0,0,.08)'; g.fillRect(x, 0, 1, H); } }
  const t = tex(c, { repeat: true });
  cache.set(k, t);
  return t;
}
