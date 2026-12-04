/* Akvaryum çizim motoru: balık, karides, salyangoz, yumurta, bitki, dekor.
   Canlılar yerel koordinatlarda çizilir: burun +x yönünde, dönüş = scaleX'in 0'dan geçmesi. */
(function () {
  'use strict';
  var AKV = window.AKV, TAU = Math.PI * 2;
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };

  function rng(seed) { var a = seed >>> 0; return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function hex(c) { var m = /^#([0-9a-f]{6})$/i.exec(c); if (!m) return null; var n = parseInt(m[1], 16); return [n >> 16, (n >> 8) & 255, n & 255]; }
  function mix(a, b, t) { var x = hex(a), y = hex(b); if (!x || !y) return t < .5 ? a : b; return 'rgb(' + Math.round(x[0] + (y[0] - x[0]) * t) + ',' + Math.round(x[1] + (y[1] - x[1]) * t) + ',' + Math.round(x[2] + (y[2] - x[2]) * t) + ')'; }
  function alpha(c, a) { var x = hex(c); return x ? 'rgba(' + x[0] + ',' + x[1] + ',' + x[2] + ',' + a + ')' : c; }

  /* look = species shape + variant colours + sex overrides, tinted for age */
  function makeLook(c) {
    var sp = AKV.SPECIES[c.sp], v = sp.variants[c.v % sp.variants.length], L = {}, k;
    ['h', 'ped', 'tail', 'tailL', 'dorsal', 'anal', 'pat', 'threads', 'sucker', 'barbels', 'eel', 'shell'].forEach(function (k) { L[k] = sp[k]; });
    for (k in v) L[k] = v[k];
    L.bs = v.belly2 || (typeof sp.belly === 'number' ? sp.belly : 1); // belly shape
    L.bc = typeof v.belly === 'string' ? v.belly : v.side;             // belly colour
    var sd = sp.sexDim && sp.sexDim[c.sex];
    if (sd) for (k in sd) L[k] = sd[k];
    if (L.plain) { // drab females: body greyish, fins a faint hint of the variant colour
      L.pat = 'plain'; L.back = mix(v.back, '#7a7a70', .5); L.side = mix(v.side, '#c8c4b8', .6);
      L.fin = mix(v.fin || '#ccc', '#d8d4c8', .65);
    }
    L.sizeMul = (sd && sd.size) || 1;
    return L;
  }
  function tintLook(look, stage) { // fry: pale & translucent, old: faded
    var t = stage === 'yavru' ? .45 : stage === 'yasli' ? .3 : 0, to = stage === 'yavru' ? '#d8e0dc' : '#9a9a94';
    if (!t) return look;
    var o = {}; for (var k in look) o[k] = look[k];
    ['back', 'side', 'bc', 'fin', 'c', 'c2', 'body'].forEach(function (k) { if (typeof o[k] === 'string' && o[k][0] === '#') o[k] = mix(o[k], to, t); });
    return o;
  }

  /* ---------------- fish ---------------- */
  var g;
  function bodyPath(L, d) {
    var hh = L * d.h / 2, pk = hh * (d.ped || .25), bl = d.bs || 1;
    g.beginPath(); g.moveTo(L * .5, hh * .08);
    g.bezierCurveTo(L * .47, -hh * .62, L * .26, -hh * 1.02, L * .02, -hh);
    g.bezierCurveTo(-L * .22, -hh * .98, -L * .38, -pk * 1.6, -L * .5, -pk);
    g.lineTo(-L * .5, pk);
    g.bezierCurveTo(-L * .38, pk * 1.6, -L * .2, hh * bl, L * .05, hh * bl * .96);
    g.bezierCurveTo(L * .3, hh * bl * .92, L * .46, hh * .55, L * .5, hh * .08);
    g.closePath();
  }
  function edgeY(L, d, x, top) {
    var hh = L * d.h / 2, pk = hh * (d.ped || .25), u = (x - L * .02) / (L * .52);
    var e = Math.max(pk, hh * Math.sqrt(Math.max(0, 1 - u * u)));
    return top ? -e : e * (d.bs || 1);
  }
  function fin(L, d, spec, top, t, col, A) {
    if (!spec) return;
    var a = spec[0] * L, b = spec[1] * L, h = spec[2] * L * d.h, flow = spec[3];
    var ya = edgeY(L, d, a, top), yb = edgeY(L, d, b, top), s = top ? -1 : 1, wave = Math.sin(t * 2.2 + (top ? 0 : 1.3)) * h * .08;
    g.fillStyle = col; g.globalAlpha = A * .85;
    g.beginPath(); g.moveTo(a, ya);
    if (flow) { g.quadraticCurveTo(a - L * .05, ya + s * h * .9, b - L * .25 + wave, yb + s * h); g.quadraticCurveTo(b - L * .1, yb + s * h * .6, b, yb); }
    else { g.quadraticCurveTo(a - (a - b) * .3, ya + s * h, b - L * .06 + wave, yb + s * h * .55); g.lineTo(b, yb); }
    g.closePath(); g.fill(); g.globalAlpha = A;
  }
  function tail(L, d, c, t, col, A) {
    var hh = L * d.h / 2, pk = hh * (d.ped || .25), tl = L * d.tailL, k;
    g.save(); g.translate(-L * .5 + 1, 0);
    g.transform(.78 + .22 * Math.cos(c.phase), Math.sin(c.phase) * .2, 0, 1, 0, 0);
    g.fillStyle = col; g.globalAlpha = A * (d.tail === 'veil' || d.tail === 'double' ? .78 : .9);
    g.beginPath();
    switch (d.tail) {
      case 'fork': g.moveTo(2, -pk); g.quadraticCurveTo(-tl * .5, -pk - tl * .25, -tl, -tl * .6); g.quadraticCurveTo(-tl * .5, 0, -tl, tl * .6); g.quadraticCurveTo(-tl * .5, pk + tl * .25, 2, pk); break;
      case 'fan': g.moveTo(2, -pk); g.quadraticCurveTo(-tl * .6, -tl * .8, -tl, -tl * .55); g.quadraticCurveTo(-tl * 1.15, 0, -tl, tl * .55); g.quadraticCurveTo(-tl * .6, tl * .8, 2, pk); break;
      case 'sword':
        g.moveTo(2, -pk); g.quadraticCurveTo(-tl * .4, -tl * .7, -tl * .9, -tl * .45); g.quadraticCurveTo(-tl * 1.1, 0, -tl * .8, tl * .3);
        g.lineTo(-tl * 2.6, tl * .55); g.lineTo(-tl * .5, tl * .62); g.quadraticCurveTo(-tl * .2, tl * .5, 2, pk); break;
      case 'lyre':
        g.moveTo(2, -pk); g.quadraticCurveTo(-tl * .5, -tl * .6, -tl * 1.5, -tl * .9); g.quadraticCurveTo(-tl * .7, -tl * .3, -tl * .8, 0);
        g.quadraticCurveTo(-tl * .7, tl * .3, -tl * 1.5, tl * .9); g.quadraticCurveTo(-tl * .5, tl * .6, 2, pk); break;
      case 'double':
        for (k = -1; k <= 1; k += 2) { var w = Math.sin(t * 2 + k) * tl * .08; g.moveTo(2, 0); g.quadraticCurveTo(-tl * .4, k * tl * .75, -tl + w, k * tl * .55 + w); g.quadraticCurveTo(-tl * .75, k * tl * .1, -tl * .55, k * tl * .05); g.closePath(); }
        break;
      case 'veil':
        g.moveTo(2, -pk); g.quadraticCurveTo(-tl * .4, -tl * .55, -tl * .85, -tl * .4);
        for (k = 0; k <= 6; k++) { var yy = -tl * .4 + k / 6 * tl * 1.1, xx = -tl * (.95 + .12 * Math.sin(k * 1.7 + t * 2.4)) - k * tl * .03; g.quadraticCurveTo(xx - tl * .08, yy - tl * .06, xx, yy); }
        g.quadraticCurveTo(-tl * .4, tl * .6, 2, pk); break;
      default: // round
        g.moveTo(2, -pk); g.quadraticCurveTo(-tl * .4, -tl * .7, -tl * .9, -tl * .45); g.quadraticCurveTo(-tl * 1.15, 0, -tl * .9, tl * .45); g.quadraticCurveTo(-tl * .4, tl * .7, 2, pk);
    }
    g.closePath(); g.fill();
    if (d.edge && (d.tail === 'veil' || d.tail === 'sword' || d.tail === 'fan')) { g.globalAlpha = A * .6; g.strokeStyle = d.edge; g.lineWidth = Math.max(.8, L * .02); g.stroke(); }
    if (d.pat === 'rummy') { g.globalAlpha = A; g.fillStyle = '#111'; g.fillRect(-tl * .9, -tl * .06, tl * .7, tl * .12); g.fillRect(-tl * .75, -tl * .4, tl * .3, tl * .08); g.fillRect(-tl * .75, tl * .32, tl * .3, tl * .08); }
    g.globalAlpha = A * .16; g.strokeStyle = '#000'; g.lineWidth = .7;
    for (k = -2; k <= 2; k++) { g.beginPath(); g.moveTo(0, 0); g.lineTo(-tl * .9, k * tl * .22); g.stroke(); }
    g.restore(); g.globalAlpha = A;
  }

  function pattern(L, hh, d, c) {
    var i, r = c.rnd;
    switch (d.pat) {
      case 'scales': case 'sheen':
        g.strokeStyle = d.pat === 'scales' ? 'rgba(255,255,255,.2)' : (d.edge || '#fff'); g.globalAlpha *= d.pat === 'scales' ? 1 : .3; g.lineWidth = .7;
        for (var sx = -L * .4; sx < L * .3; sx += L * .08) for (var sy = -hh; sy < hh; sy += L * .08) { g.beginPath(); g.arc(sx + ((Math.round(sy / (L * .08))) % 2) * L * .04, sy, L * .045, -1.2, 1.2); g.stroke(); }
        break;
      case 'guppy':
        g.fillStyle = d.spot; g.globalAlpha *= .85; g.beginPath(); g.ellipse(-L * .26, 0, L * .1, hh * .5, 0, 0, TAU); g.fill();
        g.fillStyle = d.fin; g.fillRect(-L * .5, -hh, L * .2, hh * 2); break;
      case 'endler':
        g.fillStyle = d.neon; g.beginPath(); g.ellipse(-L * .05, -hh * .1, L * .14, hh * .45, 0, 0, TAU); g.fill();
        g.fillStyle = d.fin; g.beginPath(); g.ellipse(-L * .3, hh * .1, L * .1, hh * .5, 0, 0, TAU); g.fill();
        g.fillStyle = d.spot; g.beginPath(); g.arc(L * .1, 0, hh * .3, 0, TAU); g.fill(); break;
      case 'neon': case 'kardinal':
        if (!d.stripe || !d.red) break;
        g.fillStyle = d.red; g.fillRect(d.pat === 'kardinal' ? -L * .5 : -L * .5, -hh * .05, d.pat === 'kardinal' ? L * .95 : L * .55, hh * 1.2);
        var ng = g.createLinearGradient(0, -hh * .35, 0, -hh * .05); ng.addColorStop(0, '#aff'); ng.addColorStop(1, d.stripe);
        g.fillStyle = ng; g.fillRect(-L * .45, -hh * .32, L * .8, hh * .26); break;
      case 'rummy':
        var rg = g.createLinearGradient(L * .5, 0, L * .15, 0); rg.addColorStop(0, d.red); rg.addColorStop(1, alpha(d.red, 0));
        g.fillStyle = rg; g.fillRect(L * .1, -hh * 2, L * .5, hh * 4); break;
      case 'zebra':
        g.fillStyle = d.stripe;
        for (i = -2; i <= 2; i++) g.fillRect(-L * .5, i * hh * .38 - hh * .07, L * .9, hh * .14); break;
      case 'spots': case 'marble': case 'calico': case 'pepper': case 'dots': case 'starry':
        for (i = 0; i < c.dots.length; i++) {
          var p = c.dots[i], col = d.pat === 'calico' ? ['#ff7a2a', '#111', '#4a6ad0', '#ff7a2a'][i % 4] : d.pat === 'marble' ? d.mark : d.pat === 'pepper' ? 'rgba(60,20,10,.6)' : d.spotC;
          var rad = d.pat === 'marble' || d.pat === 'calico' ? L * .07 * p[2] : d.pat === 'pepper' || d.pat === 'starry' || d.pat === 'dots' ? L * .016 * p[2] : L * .03 * p[2];
          if (d.pat === 'pepper' && i > 40) break;
          g.fillStyle = col; g.beginPath(); g.ellipse(p[0] * L, p[1] * hh, rad * 1.3, rad, p[2], 0, TAU); g.fill();
        }
        break;
      case 'triangle':
        g.fillStyle = d.mark; g.beginPath(); g.moveTo(L * .02, -hh * .5); g.lineTo(-L * .42, -hh * .2); g.lineTo(-L * .42, hh * .15); g.lineTo(L * .02, hh * .4); g.closePath(); g.fill(); break;
      case 'bands':
        g.fillStyle = d.band || 'rgba(0,0,0,.8)';
        (d.bands || []).forEach(function (x, j) { g.fillRect(L * x - L * .035, -hh * 2, L * .07, hh * 4); }); break;
      case 'stripeRed':
        g.fillStyle = d.stripe; g.fillRect(-L * .5, -hh * .12, L * .95, hh * .24); break;
      case 'mickey':
        g.fillStyle = '#111'; g.beginPath(); g.arc(-L * .42, 0, hh * .4, 0, TAU); g.arc(-L * .42 + hh * .3, -hh * .4, hh * .22, 0, TAU); g.arc(-L * .42 + hh * .3, hh * .4, hh * .22, 0, TAU); g.fill(); break;
      case 'gourami':
        g.strokeStyle = d.bar; g.lineWidth = L * .035;
        for (i = 0; i < 7; i++) { var bx = L * (.25 - i * .1); g.beginPath(); g.moveTo(bx + L * .05, -hh); g.lineTo(bx - L * .05, hh); g.stroke(); } break;
      case 'pearl':
        g.fillStyle = 'rgba(255,255,255,.8)';
        for (i = 0; i < c.dots.length; i++) { var q = c.dots[i]; g.beginPath(); g.arc(q[0] * L, q[1] * hh, L * .014, 0, TAU); g.fill(); }
        g.strokeStyle = d.bar; g.lineWidth = L * .03; g.beginPath(); g.moveTo(L * .35, 0); g.quadraticCurveTo(0, hh * .1, -L * .45, 0); g.stroke(); break;
      case 'ram':
        var hg = g.createLinearGradient(L * .5, 0, L * .1, 0); hg.addColorStop(0, d.head); hg.addColorStop(1, alpha(d.head, 0));
        g.fillStyle = hg; g.fillRect(0, -hh * 2, L * .6, hh * 4);
        g.fillStyle = 'rgba(10,10,10,.85)'; g.fillRect(L * .32, -hh * 1.2, L * .07, hh * 1.4);
        g.fillStyle = alpha(d.fin, .9); for (i = 0; i < 18; i++) { var dd = c.dots[i]; g.beginPath(); g.arc(dd[0] * L * .9 - L * .05, dd[1] * hh * .8, L * .018, 0, TAU); g.fill(); } break;
      case 'waves':
        g.strokeStyle = d.wave; g.lineWidth = L * .03; g.globalAlpha *= .7;
        for (var wy = -hh; wy < hh; wy += L * .09) { g.beginPath(); for (var wx = -L * .5; wx <= L * .5; wx += 3) { var yv = wy + Math.sin(wx * .25 + wy) * L * .02; wx === -L * .5 ? g.moveTo(wx, yv) : g.lineTo(wx, yv); } g.stroke(); }
        break;
      case 'panda':
        g.fillStyle = d.mark; g.fillRect(L * .28, -hh * 1.2, L * .12, hh * 1.4);
        g.beginPath(); g.ellipse(L * .02, -hh * .8, L * .12, hh * .35, 0, 0, TAU); g.fill();
        g.beginPath(); g.arc(-L * .45, 0, hh * .3, 0, TAU); g.fill(); break;
      case 'otoline':
        g.fillStyle = d.mark; g.fillRect(-L * .5, -hh * .12, L * 1, hh * .24); break;
    }
  }

  function fish(ctx, c, t, A, glowOnly) {
    g = ctx;
    var d = c.look, L = c.L, hh = L * d.h / 2;
    if (d.eel) return eel(c, t, A);
    var pitch = clamp(Math.atan2(c.vy, Math.abs(c.vx) + .3) * .8, -.5, .5);
    g.save(); g.translate(c.x, c.y); g.scale(c.face * c.s, c.s); g.rotate(c.dead ? Math.PI * c.dead : pitch);
    g.globalAlpha = A;
    if (glowOnly) {
      if (d.stripe && (d.pat === 'neon' || d.pat === 'kardinal')) { g.shadowColor = d.stripe; g.shadowBlur = 10; g.fillStyle = d.stripe; g.fillRect(-L * .42, -hh * .32, L * .78, hh * .26); }
      g.restore(); return;
    }
    var finCol = d.fin || d.side;
    fin(L, d, d.dorsal, true, t, finCol, A);
    fin(L, d, d.anal, false, t, finCol, A);
    tail(L, d, c, t, finCol, A);
    if (d.threads) { // gourami feeler fins
      g.strokeStyle = alpha(finCol.indexOf('#') === 0 ? finCol : '#f0d0a0', .8); g.lineWidth = Math.max(.6, L * .015);
      for (var s = 0; s < 2; s++) { g.beginPath(); g.moveTo(L * .22, hh * .6); g.quadraticCurveTo(L * .05, hh * (1.5 + s * .2), -L * (.35 + s * .1) + Math.sin(t * 1.5 + s) * L * .08, hh * (2 + s * .3)); g.stroke(); }
    }
    bodyPath(L, d);
    var gr = g.createLinearGradient(0, -hh, 0, hh * (d.bs || 1));
    gr.addColorStop(0, d.back); gr.addColorStop(.45, d.side); gr.addColorStop(1, d.bc || d.side);
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    pattern(L, hh, d, c);
    g.globalAlpha = A;
    var sh = g.createLinearGradient(0, -hh, 0, hh);
    sh.addColorStop(0, 'rgba(255,255,255,.28)'); sh.addColorStop(.35, 'rgba(255,255,255,0)'); sh.addColorStop(.75, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.22)');
    g.fillStyle = sh; g.fillRect(-L, -hh * 2, L * 2, hh * 4);
    g.restore();
    var i;
    if (d.wen) { g.fillStyle = d.wen; for (i = 0; i < 7; i++) { var a = -2.6 + i * .32; g.beginPath(); g.arc(L * .3 + Math.cos(a) * L * .16, -hh * .25 + Math.sin(a) * hh * .55, L * .065, 0, TAU); g.fill(); } }
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = Math.max(.7, L * .02);
    g.beginPath(); g.arc(L * .44, 0, hh * .75, Math.PI * .8, Math.PI * 1.2); g.stroke();
    g.save(); g.translate(L * .18, hh * .3); g.rotate(.9 + Math.sin(t * 6 + c.ph) * .35);
    g.fillStyle = finCol; g.globalAlpha = A * .55;
    g.beginPath(); g.ellipse(-L * .07, 0, L * .09, L * .035, 0, 0, TAU); g.fill(); g.restore(); g.globalAlpha = A;
    var er = Math.max(1.4, L * (L < 25 ? .085 : .055)), ex = L * .36, ey = -hh * .18;
    if (d.eyes === 'teleskop') { er *= 1.7; ex = L * .38; ey = -hh * .35; g.fillStyle = d.side; g.beginPath(); g.arc(ex, ey, er * 1.25, 0, TAU); g.fill(); }
    g.fillStyle = '#f2f0e6'; g.beginPath(); g.arc(ex, ey, er, 0, TAU); g.fill();
    g.fillStyle = d.eye || '#0c0c0c'; g.beginPath(); g.arc(ex + er * .15, ey, er * .68, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(ex + er * .35, ey - er * .3, er * .22, 0, TAU); g.fill();
    if (d.barbels) { g.strokeStyle = 'rgba(80,60,40,.7)'; g.lineWidth = .8; g.beginPath(); g.moveTo(L * .48, hh * .2); g.lineTo(L * .56, hh * .45); g.moveTo(L * .46, hh * .25); g.lineTo(L * .5, hh * .55); g.stroke(); }
    if (d.sucker) { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(L * .42, hh * .45, L * .07, hh * .2, 0, 0, TAU); g.fill(); }
    if (d.bristle) { g.strokeStyle = d.back; g.lineWidth = Math.max(.8, L * .02); for (i = 0; i < 4; i++) { g.beginPath(); g.moveTo(L * (.4 + i * .03), -hh * .2); g.lineTo(L * (.44 + i * .03), -hh * (.55 + (i % 2) * .15)); g.stroke(); } }
    g.restore();
  }

  function eel(c, t, A) {
    var L = c.L, d = c.look, n = 18, pts = [], th = L * .07;
    for (var i = 0; i <= n; i++) {
      var u = i / n, x = L * (.5 - u), y = Math.sin(c.phase * 1.4 - u * 6) * L * .06 * u + Math.sin(c.phase * .7 - u * 3) * L * .02;
      var w = th * (u < .1 ? .7 + u * 3 : 1 - Math.max(0, u - .6) * 1.8);
      pts.push([x, y, Math.max(.6, w)]);
    }
    g.save(); g.translate(c.x, c.y); g.scale(c.face * c.s, c.s); g.globalAlpha = A;
    g.beginPath();
    pts.forEach(function (p, i) { i ? g.lineTo(p[0], p[1] - p[2]) : g.moveTo(p[0], p[1] - p[2]); });
    for (i = n; i >= 0; i--) g.lineTo(pts[i][0], pts[i][1] + pts[i][2]);
    g.closePath();
    g.fillStyle = d.side; g.fill();
    g.save(); g.clip();
    g.fillStyle = d.band;
    for (i = 1; i < n; i += 2) { var p = pts[i]; g.beginPath(); g.ellipse(p[0], p[1] - th * .3, L * .025, th * 1.1, 0, 0, TAU); g.fill(); }
    var sh = g.createLinearGradient(0, -th, 0, th); sh.addColorStop(0, 'rgba(255,255,255,.2)'); sh.addColorStop(1, 'rgba(0,0,0,.25)');
    g.fillStyle = sh; g.fillRect(-L, -th * 3, L * 2, th * 6);
    g.restore();
    g.fillStyle = '#111'; g.beginPath(); g.arc(L * .45, pts[1][1] - th * .2, Math.max(1, th * .3), 0, TAU); g.fill();
    g.restore();
  }

  /* ---------------- shrimp ---------------- */
  function shrimp(ctx, c, t, A) {
    g = ctx;
    var d = c.look, L = c.L, walk = c.moving ? Math.sin(c.phase * 3) : 0;
    g.save(); g.translate(c.x, c.y); g.scale(c.face * c.s, c.s); g.globalAlpha = A;
    if (c.dead) g.rotate(Math.PI * c.dead);
    // antennae
    g.strokeStyle = alpha(d.c2.indexOf('#') === 0 ? d.c2 : '#ccc', .7); g.lineWidth = .7;
    for (var a = 0; a < 2; a++) { g.beginPath(); g.moveTo(L * .45, -L * .06); g.quadraticCurveTo(L * (1 + a * .2), -L * (.35 + a * .1) + Math.sin(t * 2 + a) * L * .05, L * (.3 + a * .3), -L * (.55 + a * .15)); g.stroke(); }
    // legs
    g.strokeStyle = alpha(d.c.indexOf('#') === 0 ? d.c : '#bbb', .8); g.lineWidth = Math.max(.6, L * .03);
    for (var i = 0; i < 5; i++) { var lx = L * (.32 - i * .07), sw = Math.sin(c.phase * 3 + i) * L * .05 * (c.moving ? 1 : .2); g.beginPath(); g.moveTo(lx, L * .05); g.lineTo(lx + sw, L * .17); g.stroke(); }
    for (i = 0; i < 4; i++) { var px = -L * (.02 + i * .07); g.beginPath(); g.moveTo(px, L * .08); g.lineTo(px + Math.sin(t * 9 + i) * L * .03, L * .14); g.stroke(); }
    // eggs (berried female)
    if (c.preg != null && c.preg > 0) { g.fillStyle = c.eggCol || '#e8d040'; for (i = 0; i < 9; i++) { g.beginPath(); g.arc(-L * (.02 + (i % 5) * .05), L * (.1 + Math.floor(i / 5) * .04), L * .03, 0, TAU); g.fill(); } }
    // tail fan
    g.save(); g.translate(-L * .38, 0); g.rotate(Math.sin(t * 1.5 + c.ph) * .08 + (c.flick || 0));
    g.fillStyle = d.c; g.beginPath(); g.moveTo(0, -L * .02); g.lineTo(-L * .2, -L * .1); g.quadraticCurveTo(-L * .24, 0, -L * .2, L * .1); g.lineTo(0, L * .03); g.closePath(); g.fill();
    g.restore();
    // body
    g.beginPath(); g.moveTo(L * .62, -L * .05);
    g.quadraticCurveTo(L * .45, -L * .1, L * .3, -L * .15); g.quadraticCurveTo(L * .05, -L * .22, -L * .2, -L * .14); g.quadraticCurveTo(-L * .34, -L * .08, -L * .4, -L * .03);
    g.lineTo(-L * .4, L * .03); g.quadraticCurveTo(-L * .2, L * .08, -L * .02, L * .09); g.quadraticCurveTo(L * .2, L * .1, L * .38, L * .06); g.lineTo(L * .5, 0); g.closePath();
    var gr = g.createLinearGradient(0, -L * .2, 0, L * .1);
    gr.addColorStop(0, d.c); gr.addColorStop(1, d.c2);
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    if (d.bands) { g.fillStyle = d.c2; g.fillRect(L * .12, -L, L * .14, L * 2); g.fillRect(-L * .16, -L, L * .1, L * 2); g.fillRect(-L * .42, -L, L * .08, L * 2); }
    if (d.dots) { g.fillStyle = d.c2; for (i = 0; i < 9; i++) g.fillRect(L * (.3 - i * .08), L * .02, L * .04, L * .02); }
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = .6;
    for (i = 0; i < 5; i++) { var sx = L * (.1 - i * .1); g.beginPath(); g.arc(sx + L * .12, L * .3, L * .45, -Math.PI * .62, -Math.PI * .5); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(L * .1, -L * .13, L * .25, L * .03, -.1, 0, TAU); g.fill();
    g.restore();
    g.fillStyle = '#111'; g.beginPath(); g.arc(L * .44, -L * .07, Math.max(.9, L * .035), 0, TAU); g.fill();
    g.restore();
  }

  /* ---------------- snail ---------------- */
  function snail(ctx, c, t, A) {
    g = ctx;
    var d = c.look, L = c.L, sh = d.shell, stretch = c.moving ? 1 + Math.sin(c.phase * 2) * .05 : 1;
    g.save(); g.translate(c.x, c.y); g.rotate(c.rot || 0); g.scale(c.face * c.s, c.s); g.globalAlpha = A;
    if (c.buried) { g.globalAlpha = A * .9; g.translate(0, L * .35); }
    if (!c.dead && !c.hidden) { // foot + tentacles
      var body = d.body || '#7a7060';
      g.fillStyle = body; g.beginPath(); g.ellipse(L * .1 * stretch, L * .02, L * .55 * stretch, L * .12, 0, 0, TAU); g.fill();
      g.strokeStyle = body; g.lineWidth = Math.max(1, L * .05); g.lineCap = 'round';
      var tl = sh === 'globe' ? .6 : .3;
      g.beginPath(); g.moveTo(L * .5, -L * .02); g.quadraticCurveTo(L * .7, -L * .15, L * (.55 + tl), -L * (.15 + Math.sin(t * 1.3 + c.ph) * .05)); g.stroke();
      g.beginPath(); g.moveTo(L * .45, -L * .02); g.quadraticCurveTo(L * .6, -L * .2, L * (.4 + tl * .8), -L * (.3 + Math.sin(t * 1.1 + c.ph + 1) * .05)); g.stroke();
      if (sh === 'globe') { g.beginPath(); g.moveTo(L * .2, -L * .1); g.quadraticCurveTo(L * .15, -L * .5, L * .3, -L * .6); g.stroke(); } // siphon
    }
    var gr;
    if (sh === 'globe') {
      gr = g.createRadialGradient(-L * .15, -L * .45, 1, -L * .05, -L * .35, L * .45); gr.addColorStop(0, d.c); gr.addColorStop(1, d.c2);
      g.fillStyle = gr; g.beginPath(); g.arc(-L * .05, -L * .32, L * .38, 0, TAU); g.fill();
      g.strokeStyle = alpha(d.c2, .6); g.lineWidth = Math.max(.8, L * .03);
      g.beginPath(); g.arc(-L * .12, -L * .42, L * .2, Math.PI * .2, Math.PI * 1.8); g.stroke();
      g.beginPath(); g.arc(-L * .18, -L * .5, L * .08, 0, TAU); g.stroke();
    } else if (sh === 'nerite') {
      gr = g.createLinearGradient(0, -L * .5, 0, 0); gr.addColorStop(0, d.c); gr.addColorStop(1, mix(d.c, '#000000', .3));
      g.fillStyle = gr; g.beginPath(); g.moveTo(-L * .35, 0); g.quadraticCurveTo(-L * .35, -L * .5, L * .05, -L * .45); g.quadraticCurveTo(L * .35, -L * .4, L * .32, 0); g.closePath(); g.fill();
      g.save(); g.clip(); g.strokeStyle = d.c2; g.lineWidth = L * .05;
      if (d.pat === 'zebra' || d.pat === 'tiger') for (var i = 0; i < 8; i++) { g.beginPath(); g.moveTo(-L * .4 + i * L * .1, 0); g.lineTo(-L * .3 + i * L * .1, -L * .25); g.lineTo(-L * .4 + i * L * .1 + L * .05, -L * .55); g.stroke(); }
      g.restore();
      if (d.pat === 'horn') { g.fillStyle = d.c2; for (i = 0; i < 5; i++) { var hx = -L * .25 + i * L * .12; g.beginPath(); g.moveTo(hx - L * .03, -L * .42); g.lineTo(hx, -L * .62); g.lineTo(hx + L * .03, -L * .42); g.fill(); } }
    } else if (sh === 'ramshorn') {
      gr = g.createRadialGradient(-L * .1, -L * .45, 1, 0, -L * .38, L * .4); gr.addColorStop(0, d.c); gr.addColorStop(1, d.c2);
      g.fillStyle = gr; g.beginPath(); g.arc(0, -L * .36, L * .36, 0, TAU); g.fill();
      g.strokeStyle = alpha(d.c2, .8); g.lineWidth = Math.max(.7, L * .04); g.beginPath();
      for (var a2 = 0; a2 < 12; a2 += .2) { var rr = L * .34 * (1 - a2 / 13), px = Math.cos(a2) * rr, py = -L * .36 + Math.sin(a2) * rr; a2 ? g.lineTo(px, py) : g.moveTo(px, py); }
      g.stroke();
    } else { // cone (MTS)
      gr = g.createLinearGradient(-L * .4, 0, L * .2, 0); gr.addColorStop(0, d.c2); gr.addColorStop(1, d.c);
      g.fillStyle = gr; g.beginPath(); g.moveTo(L * .15, -L * .02); g.lineTo(-L * .55, -L * .45); g.lineTo(-L * .2, L * .04); g.closePath(); g.fill();
      g.strokeStyle = alpha(d.c2, .7); g.lineWidth = .7;
      for (i = 1; i < 5; i++) { var f = i / 5; g.beginPath(); g.moveTo(L * (.15 - .7 * f), -L * (.02 + .43 * f)); g.lineTo(L * (-.2 - .35 * f) + L * .1, L * (.04 - .49 * f) + L * .08); g.stroke(); }
    }
    g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.ellipse(-L * .1, -L * .5, L * .1, L * .05, -.4, 0, TAU); g.fill();
    g.restore();
  }

  /* ---------------- eggs ---------------- */
  function eggs(ctx, e, t) {
    g = ctx;
    var i, r = rng(e.seed);
    if (e.kind === 'kopuk') { // bubble nest at the surface
      for (i = 0; i < 26; i++) { g.strokeStyle = 'rgba(255,255,255,.7)'; g.fillStyle = 'rgba(255,255,255,.18)'; var bx = e.x + (r() - .5) * 46, by = e.y + r() * 8, br = 2 + r() * 3.5; g.beginPath(); g.arc(bx, by, br, 0, TAU); g.fill(); g.stroke(); }
      return;
    }
    if (e.kind === 'gizemli') { // pink clutch above the waterline
      for (i = 0; i < 22; i++) { g.fillStyle = r() < .5 ? '#ffc0d0' : '#ffd8e0'; g.beginPath(); g.arc(e.x + (r() - .5) * 18, e.y + (r() - .5) * 22, 2.6, 0, TAU); g.fill(); }
      return;
    }
    if (e.kind === 'nerit') { g.fillStyle = 'rgba(255,255,250,.9)'; for (i = 0; i < 10; i++) { g.beginPath(); g.arc(e.x + (r() - .5) * 30, e.y + (r() - .5) * 10, 1.3, 0, TAU); g.fill(); } return; }
    if (e.kind === 'jel') { g.fillStyle = 'rgba(230,240,200,.45)'; g.beginPath(); g.ellipse(e.x, e.y, 7, 4, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,240,180,.8)'; for (i = 0; i < 6; i++) { g.beginPath(); g.arc(e.x + (r() - .5) * 8, e.y + (r() - .5) * 4, 1, 0, TAU); g.fill(); } return; }
    var n = Math.min(24, e.n + 4);
    for (i = 0; i < n; i++) {
      var ex = e.x + (r() - .5) * (e.kind === 'yumurta' ? 50 : 18), ey = e.y + (r() - .5) * (e.kind === 'yumurta' ? 8 : 12);
      g.fillStyle = 'rgba(255,250,220,.55)'; g.beginPath(); g.arc(ex, ey, 1.8, 0, TAU); g.fill();
      g.fillStyle = 'rgba(80,60,30,.7)'; g.beginPath(); g.arc(ex + .4, ey, .6, 0, TAU); g.fill();
    }
  }

  /* ---------------- plants ---------------- */
  function plant(ctx, p, t, base, push, H, surfY) {
    g = ctx;
    var P = AKV.PLANTS[p.t], i, k, L, r = rng(p.seed), grow = .25 + .75 * p.h, full = (base - surfY) * P.h * grow;
    var sway = function (ph, amt) { return Math.sin(t * .7 + ph) * amt + push * amt * .04; };
    g.lineCap = 'round';
    switch (p.t) {
      case 'vallis':
        for (i = 0; i < 9; i++) {
          var hh = full * (.55 + r() * .45), lean = r() * 2 - 1, col = r(), ph = r() * TAU, s = sway(ph, hh * .07) + push * hh / 220;
          g.strokeStyle = 'hsl(' + (100 + col * 25) + ',' + (45 + col * 15) + '%,' + (28 + col * 10) + '%)'; g.lineWidth = 4.5;
          g.beginPath(); g.moveTo(p.x + (i - 4) * 1.6, base); g.quadraticCurveTo(p.x + lean * hh * .05 + s * .3, base - hh * .5, p.x + lean * hh * .18 + s, base - hh); g.stroke();
        }
        break;
      case 'kilic':
        for (i = 0; i < 8; i++) {
          var len = full * (.6 + r() * .4), ang = -Math.PI / 2 + (r() * 2 - 1) * .95, w = .8 + r() * .4, c2 = r(), sw = sway(r() * TAU, .05) + push * .002;
          g.save(); g.translate(p.x, base); g.rotate(ang + Math.PI / 2 + sw);
          var lg = g.createLinearGradient(0, 0, 0, -len); lg.addColorStop(0, '#2f6a2a'); lg.addColorStop(1, 'hsl(' + (95 + c2 * 20) + ',55%,42%)');
          g.fillStyle = lg; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(len * .22 * w, -len * .3, len * .2 * w, -len * .8, 0, -len); g.bezierCurveTo(-len * .2 * w, -len * .8, -len * .22 * w, -len * .3, 0, 0); g.fill();
          g.strokeStyle = 'rgba(220,255,190,.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len); g.stroke(); g.restore();
        }
        break;
      case 'anubias':
        for (i = 0; i < 6; i++) {
          var al = full * (.6 + r() * .4), aa = -Math.PI / 2 + (r() * 2 - 1) * 1.1, sa = sway(r() * TAU, .03);
          g.save(); g.translate(p.x + (r() - .5) * 10, base); g.rotate(aa + Math.PI / 2 + sa);
          g.strokeStyle = '#2a4a20'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -al * .45); g.stroke();
          g.fillStyle = 'hsl(' + (115 + r() * 15) + ',45%,' + (20 + r() * 8) + '%)'; g.beginPath(); g.ellipse(0, -al * .72, al * .2, al * .3, 0, 0, TAU); g.fill();
          g.strokeStyle = 'rgba(200,255,180,.18)'; g.lineWidth = .8; g.beginPath(); g.moveTo(0, -al * .45); g.lineTo(0, -al); g.stroke(); g.restore();
        }
        break;
      case 'egrelti':
        for (i = 0; i < 6; i++) {
          var fl = full * (.6 + r() * .4), fa = -Math.PI / 2 + (r() * 2 - 1) * .75, fs = sway(r() * TAU, .04);
          g.save(); g.translate(p.x, base); g.rotate(fa + Math.PI / 2 + fs);
          g.fillStyle = 'hsl(' + (120 + r() * 20) + ',40%,' + (22 + r() * 8) + '%)'; g.beginPath(); g.moveTo(0, 0);
          for (k = 0; k <= 8; k++) g.lineTo(fl * .09 * Math.sin(k / 8 * Math.PI) + (k % 2) * 2, -fl * k / 8);
          for (k = 8; k >= 0; k--) g.lineTo(-fl * .09 * Math.sin(k / 8 * Math.PI) - (k % 2) * 2, -fl * k / 8);
          g.fill(); g.restore();
        }
        break;
      case 'ludwigia': case 'rotala': case 'boynuzotu':
        var stems = p.t === 'boynuzotu' ? 2 : 3;
        for (i = 0; i < stems; i++) {
          var sx = p.x + (i - (stems - 1) / 2) * 9, sh = full * (.7 + r() * .3), lean2 = (r() * 2 - 1) * 10, ph2 = r() * TAU, segs = 10, px = sx, py = base;
          for (k = 1; k <= segs; k++) {
            var f = k / segs, nx = sx + (sway(ph2, sh * .07) + push * sh / 250) * f * f + lean2 * f, ny = base - sh * f;
            g.strokeStyle = p.t === 'boynuzotu' ? '#1e4a1e' : '#5a3a2a'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(px, py); g.lineTo(nx, ny); g.stroke();
            if (p.t === 'ludwigia') {
              g.fillStyle = 'hsl(' + (110 - f * 105) + ',' + (50 + f * 20) + '%,' + (35 + f * 10) + '%)';
              for (var sd = -1; sd <= 1; sd += 2) { g.save(); g.translate(nx, ny); g.rotate(sd * (1.1 - f * .3)); g.beginPath(); g.ellipse(0, -6, 3, 7, 0, 0, TAU); g.fill(); g.restore(); }
            } else if (p.t === 'rotala') {
              g.strokeStyle = 'hsl(' + (110 - f * 130) + ',' + (45 + f * 30) + '%,' + (40 + f * 15) + '%)'; g.lineWidth = 1.2;
              for (var q = 0; q < 6; q++) { var qa = q / 6 * TAU; g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + Math.cos(qa) * 7, ny + Math.sin(qa) * 3 - 3); g.stroke(); }
            } else {
              g.strokeStyle = 'hsl(120,45%,' + (22 + f * 10) + '%)'; g.lineWidth = 1;
              for (q = 0; q < 8; q++) { var qb = q / 8 * TAU; g.beginPath(); g.moveTo(nx, ny); g.lineTo(nx + Math.cos(qb) * 9, ny + Math.sin(qb) * 9 - 2); g.stroke(); }
            }
            px = nx; py = ny;
          }
        }
        break;
      case 'kabomba':
        for (i = 0; i < 3; i++) {
          var cx = p.x + (i - 1) * 10, chh = full * (.7 + r() * .3), cph = r() * TAU;
          for (k = 1; k <= 9; k++) {
            var cf = k / 9, x2 = cx + (sway(cph, chh * .06) + push * chh / 250) * cf * cf, y2 = base - chh * cf;
            g.strokeStyle = 'hsl(' + (95 + cf * 15) + ',55%,' + (35 + cf * 12) + '%)'; g.lineWidth = .9;
            for (var fa2 = -1.3; fa2 <= 1.31; fa2 += .26) { g.beginPath(); g.moveTo(x2, y2); g.lineTo(x2 + Math.sin(fa2) * 10, y2 - Math.cos(fa2) * 5); g.stroke(); }
          }
        }
        break;
      case 'kripto':
        for (i = 0; i < 7; i++) {
          var kl = full * (.6 + r() * .4), ka = -Math.PI / 2 + (r() * 2 - 1) * 1.1, ksw = sway(r() * TAU, .03);
          g.save(); g.translate(p.x, base); g.rotate(ka + Math.PI / 2 + ksw);
          g.fillStyle = r() < .5 ? '#5a4a2a' : '#3a5a2a'; g.beginPath(); g.moveTo(0, 0);
          for (k = 0; k <= 10; k++) g.lineTo(kl * .14 * Math.sin(k / 10 * Math.PI) + Math.sin(k * 2) * 1.2, -kl * k / 10);
          for (k = 10; k >= 0; k--) g.lineTo(-kl * .14 * Math.sin(k / 10 * Math.PI) + Math.sin(k * 2) * 1.2, -kl * k / 10);
          g.fill(); g.restore();
        }
        break;
      case 'hali':
        var wdt = p.w || 40;
        for (i = 0; i < wdt * .9; i++) { var hx = p.x - wdt / 2 + r() * wdt, hy = AKV.sandTop(hx) + 2 - r() * 7; g.fillStyle = 'hsl(' + (100 + r() * 25) + ',60%,' + (32 + r() * 15) + '%)'; g.beginPath(); g.arc(hx, hy, 2 + r() * 1.5, 0, TAU); g.fill(); }
        break;
      case 'yosun':
        var mw = 22 + p.h * 30;
        for (i = 0; i < 70; i++) { var mx = p.x + (r() - .5) * mw, my = base - r() * (8 + p.h * 14); g.strokeStyle = 'hsl(' + (90 + r() * 30) + ',45%,' + (20 + r() * 15) + '%)'; g.lineWidth = 1; g.beginPath(); g.moveTo(mx, my); g.lineTo(mx + (r() - .5) * 6 + sway(i, 1), my - 3 - r() * 4); g.stroke(); }
        break;
      case 'marimo':
        var rad = 8 + p.h * 8, mg = g.createRadialGradient(p.x - rad * .3, base - rad - rad * .3, 1, p.x, base - rad, rad);
        mg.addColorStop(0, '#6fbf4a'); mg.addColorStop(1, '#2a6a2a'); g.fillStyle = mg; g.beginPath(); g.arc(p.x, base - rad + 2, rad, 0, TAU); g.fill();
        break;
      case 'nilufer':
        var lotusH = full, nl = 6;
        for (i = 0; i < nl; i++) {
          var ll = Math.min(90, lotusH * (.35 + r() * .3)), la = -Math.PI / 2 + (r() * 2 - 1) * .9, ls = sway(r() * TAU, .03);
          g.save(); g.translate(p.x, base); g.rotate(la + Math.PI / 2 + ls);
          g.fillStyle = 'hsl(' + (350 + r() * 15) + ',55%,' + (30 + r() * 10) + '%)'; g.beginPath(); g.ellipse(0, -ll * .75, Math.min(16, ll * .16), Math.min(22, ll * .22), 0, 0, TAU); g.fill();
          g.fillStyle = 'rgba(60,10,10,.4)'; for (k = 0; k < 5; k++) { g.beginPath(); g.arc((r() - .5) * Math.min(16, ll * .16), -ll * (.62 + r() * .25), 1.4, 0, TAU); g.fill(); }
          g.strokeStyle = '#5a2a2a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -ll * .4); g.stroke(); g.restore();
        }
        if (p.h > .6) { // surface pads
          for (i = 0; i < 2; i++) {
            var tx = p.x + (i ? 40 : -30) + Math.sin(t * .3 + i) * 6;
            g.strokeStyle = '#5a3a2a'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(p.x, base - lotusH * .3); g.quadraticCurveTo(p.x + (tx - p.x) * .3, (base + surfY) / 2, tx, surfY + 2); g.stroke();
            g.fillStyle = '#7a2a2a'; g.beginPath(); g.ellipse(tx, surfY + 1, 16, 3.5, 0, 0, TAU); g.fill();
          }
        }
        break;
      case 'mercimek':
        var cnt = Math.min(400, p.cnt || 10);
        for (i = 0; i < cnt; i++) { var dx = (r() - .5) * (40 + cnt * 2.2), dxx = p.x + dx + Math.sin(t * .2 + i) * 3; g.fillStyle = 'hsl(' + (95 + r() * 20) + ',60%,' + (38 + r() * 10) + '%)'; g.beginPath(); g.ellipse(dxx, surfY + 1.5, 2.6, 1.3, r(), 0, TAU); g.fill(); }
        break;
    }
  }

  /* ---------------- decor ---------------- */
  function geo(d) { // stable random shape per decor piece
    if (d.geo) return d.geo;
    var r = rng(d.seed), pts = [], n = 11, i;
    for (i = 0; i < n; i++) { var a = Math.PI + i / (n - 1) * Math.PI; pts.push([Math.cos(a) * (.85 + r() * .3), Math.sin(a) * (.75 + r() * .35)]); }
    var holes = []; for (i = 0; i < 9; i++) holes.push([r() * 1.6 - .8, -r() * .8, .03 + r() * .06]);
    var veins = []; for (i = 0; i < 4; i++) veins.push([r() * 1.4 - .7, -r() * .6, r() * 1.4 - .7, -r() * .9]);
    d.geo = { pts: pts, holes: holes, veins: veins, r: r };
    return d.geo;
  }
  function decor(ctx, d, base, t, sel) {
    g = ctx;
    var D = AKV.DECOR[d.t], w = D.w * d.s, h = D.h * d.s, G = geo(d), i;
    g.save(); g.translate(d.x, base); if (d.flip) g.scale(-1, 1);
    var rockFill = function (c1, c2) {
      var gr = g.createLinearGradient(0, -h, 0, 0); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
      g.fillStyle = gr; g.beginPath(); g.moveTo(-w * .55, 6);
      G.pts.forEach(function (p) { g.lineTo(p[0] * w / 2, p[1] * h); });
      g.lineTo(w * .55, 6); g.closePath(); g.fill();
    };
    switch (d.t) {
      case 'seiryu':
        rockFill('#9aa4a6', '#3e484c');
        g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.2;
        G.veins.forEach(function (v) { g.beginPath(); g.moveTo(v[0] * w / 2, v[1] * h); g.lineTo(v[2] * w / 2, v[3] * h); g.stroke(); });
        break;
      case 'ejder':
        rockFill('#c88a50', '#5a3a20');
        g.fillStyle = 'rgba(40,20,10,.55)'; G.holes.forEach(function (o) { g.beginPath(); g.arc(o[0] * w / 2, o[1] * h, o[2] * w, 0, TAU); g.fill(); });
        break;
      case 'lav':
        rockFill('#4a2a28', '#141010');
        g.fillStyle = 'rgba(160,40,30,.5)'; G.holes.forEach(function (o) { g.beginPath(); g.arc(o[0] * w / 2, o[1] * h, o[2] * w * .6, 0, TAU); g.fill(); });
        break;
      case 'magara':
        rockFill('#7a7268', '#3a342e');
        g.fillStyle = '#120e0c'; g.beginPath(); g.ellipse(0, 2, w * .2, h * .45, 0, Math.PI, TAU); g.fill();
        break;
      case 'kok':
        g.lineCap = 'round';
        [[-.5, 0, .4, -.6, .12], [-.1, -.25, .15, -1, .06], [.15, -.4, .55, -.85, .05], [-.3, -.1, -.55, -.7, .05]].forEach(function (b) {
          g.strokeStyle = '#4a3020'; g.lineWidth = b[4] * w * .9;
          g.beginPath(); g.moveTo(b[0] * w, b[1] * h); g.quadraticCurveTo((b[0] + b[2]) / 2 * w + 15, (b[1] + b[3]) / 2 * h + 12, b[2] * w, b[3] * h); g.stroke();
          g.strokeStyle = 'rgba(170,120,80,.35)'; g.lineWidth = b[4] * w * .3; g.stroke();
        });
        break;
      case 'testi':
        g.rotate(-.15);
        var tg = g.createLinearGradient(0, -h, 0, h * .5); tg.addColorStop(0, '#d9824a'); tg.addColorStop(1, '#7a3a1a');
        g.fillStyle = tg; g.beginPath(); g.ellipse(-w * .08, -h * .4, w * .42, h * .6, 0, 0, TAU); g.fill();
        g.beginPath(); g.moveTo(w * .3, -h * .65); g.quadraticCurveTo(w * .45, -h * .65, w * .5, -h * .58); g.lineTo(w * .5, -h * .25); g.quadraticCurveTo(w * .45, -h * .18, w * .3, -h * .2); g.fill();
        g.fillStyle = '#3a1a0a'; g.beginPath(); g.ellipse(w * .5, -h * .42, 3.5 * d.s, h * .17, 0, 0, TAU); g.fill();
        g.rotate(.15);
        g.fillStyle = AKV.sandColor || '#d6be91'; g.beginPath(); g.ellipse(0, 6, w * .6, h * .28, 0, 0, TAU); g.fill();
        break;
      case 'havatasi':
        g.fillStyle = '#5a6a70'; g.beginPath(); g.ellipse(0, -h * .4, w * .5, h * .6, 0, 0, TAU); g.fill();
        g.strokeStyle = 'rgba(200,230,230,.3)'; g.lineWidth = 2; g.beginPath(); g.moveTo(w * .4, -h * .5); g.quadraticCurveTo(w * 1.5, -h * 2, w * 2.2, -(base - AKV.surfY) + 10); g.stroke();
        break;
      case 'sandik':
        var open = Math.max(0, Math.sin(t * .5 + d.seed) - .85) * 5;
        g.fillStyle = '#6a4020'; g.fillRect(-w / 2, -h * .6, w, h * .6);
        g.fillStyle = '#c89a30'; g.fillRect(-w / 2, -h * .35, w, h * .08); g.fillRect(-w * .06, -h * .6, w * .12, h * .6);
        g.save(); g.translate(-w / 2, -h * .6); g.rotate(-open * .6);
        g.fillStyle = '#7a4a24'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.quadraticCurveTo(w, -h * .45, w / 2, -h * .45); g.quadraticCurveTo(0, -h * .45, 0, 0); g.fill();
        g.fillStyle = '#c89a30'; g.fillRect(w * .44, -h * .45, w * .12, h * .45);
        g.restore();
        if (open > .1) { g.fillStyle = 'rgba(255,220,90,.7)'; for (i = 0; i < 5; i++) { g.beginPath(); g.arc((i - 2) * w * .14, -h * .62, 2.5, 0, TAU); g.fill(); } }
        break;
    }
    if (sel) { g.strokeStyle = 'rgba(255,200,120,.9)'; g.setLineDash([5, 4]); g.lineWidth = 1.5; g.strokeRect(-w * .6, -h - 6, w * 1.2, h + 12); g.setLineDash([]); }
    g.restore();
  }
  function decorTop(d, x, base) { // y of the decor's upper surface at x (or null)
    var D = AKV.DECOR[d.t], w = D.w * d.s, h = D.h * d.s, u = (x - d.x) / (w * .5);
    if (Math.abs(u) > .95 || d.t === 'havatasi') return null;
    var k = d.t === 'kok' ? .55 : d.t === 'testi' ? .9 : 1;
    return base - h * k * Math.sqrt(1 - u * u);
  }

  AKV.R = { fish: fish, shrimp: shrimp, snail: snail, eggs: eggs, plant: plant, decor: decor, decorTop: decorTop, makeLook: makeLook, tintLook: tintLook, rng: rng, mix: mix, alpha: alpha };
})();
