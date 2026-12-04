/* Akvaryum: simülasyon (yaşam döngüsü, üreme, su, yosun), hareket, düzenleme ve arayüz. */
(function () {
  'use strict';
  var AKV = window.AKV, R = AKV.R, SP = AKV.SPECIES, PL = AKV.PLANTS, DC = AKV.DECOR;
  var cv = document.getElementById('c'), g = cv.getContext('2d');
  var TAU = Math.PI * 2, W = 0, H = 0, DPR = 1, surfY = 0, sandBase = 0;
  var rand = function (a, b) { return a + Math.random() * (b - a); };
  var pick = function (a) { return a[Math.floor(Math.random() * a.length)]; };
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var $ = function (id) { return document.getElementById(id); };
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function sandTop(x) { return sandBase + Math.sin(x * .0042 + .5) * 12 + Math.sin(x * .013 + 2) * 5; }
  AKV.sandTop = sandTop;

  var CAP = 40, MAXC = 200, PENTA = [60, 62, 64, 67, 69, 72, 74, 76, 79, 81];
  var CHORDS = [[48, 52, 55, 59], [45, 48, 52, 55], [41, 45, 48, 52], [43, 47, 50, 55]];
  var EPIPHYTE = { anubias: 1, egrelti: 1, yosun: 1, marimo: 1 };

  /* ---------------- state ---------------- */
  var S = {
    month: 0, speed: 1, light: true, autofeed: true, lastFeed: -1, sub: 'kum', bg: 'mavi', Q: 85, A: 8, nextId: 1,
    cr: [], eggs: [], plants: [], decor: [], food: [], bubbles: [], rings: [], texts: [], dying: [],
    log: [], mem: [], stats: { born: 0, died: 0 },
    mode: 'izle', food_t: 'pul', place: null, sel: null, info: null, tab: { duzenle: 'bitki', canli: 'balik' }, buyV: {}
  };
  var SND = load('ses.akvaryum', { on: false, genel: 70, muzik: 45, efekt: 70, ortam: 40 });
  var mouse = { x: -999, y: -999, on: false }, drag = null, hover = null;

  /* ---------------- helpers: names, time ---------------- */
  function newName() {
    var used = {}; S.cr.forEach(function (c) { used[c.name] = 1; });
    var free = AKV.NAMES.filter(function (n) { return !used[n]; });
    return free.length ? pick(free) : pick(AKV.NAMES) + ' ' + (S.nextId % 100);
  }
  function ageStr(m) { m = Math.floor(m); var y = Math.floor(m / 12), r = m % 12; return y ? y + ' yıl' + (r ? ' ' + r + ' ay' : '') : (m < 1 ? 'yeni doğmuş' : m + ' ay'); }
  function dateStr(m) { return 'Yıl ' + (Math.floor(m / 12) + 1) + ' · Ay ' + (Math.floor(m % 12) + 1); }
  function sexIcon(s) { return s === 'm' ? '♂' : s === 'f' ? '♀' : '⚥'; }
  function stageName(st) { return { yavru: 'Yavru', genc: 'Genç', yetiskin: 'Yetişkin', yasli: 'Yaşlı' }[st]; }
  function vName(c) { var d = SP[c.sp]; return d.variants[c.v % d.variants.length].n; }

  /* ---------------- creatures ---------------- */
  function autoSex(d) { return d.breed === 'hermafrodit' || d.breed === 'tekbasina' ? 'h' : (Math.random() < .5 ? 'm' : 'f'); }
  function mk(sp, v, sex, o) {
    var d = SP[sp]; o = o || {};
    var c = { id: S.nextId++, sp: sp, v: v, sex: sex || autoSex(d), name: o.name || newName(), age: o.age != null ? o.age : d.mature * rand(1.1, 1.6),
      life: o.life || d.life * rand(.8, 1.2), hunger: o.hunger != null ? o.hunger : .3, health: o.health != null ? o.health : 1, fed: o.fed || 0, kids: o.kids || 0,
      parents: o.parents || null, preg: o.preg != null ? o.preg : null, nextBreed: o.nextBreed != null ? o.nextBreed : rand(.5, (d.every || 2) * 1.5), pv: o.pv };
    initRt(c, o.x, o.y, o.z);
    return c;
  }
  function initRt(c, x, y, z) {
    var d = c.def = SP[c.sp];
    c.ph = rand(0, TAU); c.phase = rand(0, TAU);
    c.dots = []; for (var i = 0; i < 60; i++) c.dots.push([rand(-.45, .4), rand(-.85, .6), rand(.6, 1.3)]);
    c.base = R.makeLook(c); c.stage = null;
    stage(c);
    c.x = x != null ? x : rand(80, W - 80);
    c.z = z != null ? z : rand(.15, 1);
    c.vx = rand(-.4, .4); c.vy = 0; c.face = c.vx >= 0 ? 1 : -1; c.tT = 0; c.state = 'walk'; c.stT = 0; c.dir = Math.random() < .5 ? -1 : 1;
    if (d.kind === 'fish') { var zn = zone(c); c.y = y != null ? y : rand(zn[0], zn[1]); newTarget(c); }
    else c.y = y != null ? y : ground(c.x) - 2;
    c.tx = c.tx || c.x;
  }
  function stage(c) {
    var d = c.def, st = c.age < d.mature * .45 ? 'yavru' : c.age < d.mature ? 'genc' : c.age > c.life * .8 ? 'yasli' : 'yetiskin';
    var gr = Math.min(1, c.age / d.mature);
    c.L = d.size * 1.35 * c.base.sizeMul * (.3 + .7 * Math.pow(gr, .7));
    if (st !== c.stage) { c.stage = st; c.look = R.tintLook(c.base, st); }
  }
  function adult(c) { return c.stage === 'yetiskin' || c.stage === 'yasli'; }

  function ground(x) {
    var y = sandTop(x);
    for (var i = 0; i < S.decor.length; i++) { var d = S.decor[i], t = R.decorTop(d, x, sandTop(d.x) + 4); if (t !== null && t < y) y = t; }
    return y;
  }
  function zone(c) {
    var top = surfY + 22, bot = ground(c.x || W / 2) - 10, zn = c.def.zone;
    if (c.stage === 'yavru' && zn !== 'bottom') return [top, top + (bot - top) * .5];
    if (zn === 'bottom') return [bot - 16 - c.L * .2, bot - c.L * .2];
    if (zn === 'upper') return [top, top + (bot - top) * .5];
    if (zn === 'low') return [top + (bot - top) * .45, bot - 12];
    if (zn === 'mid') return [top + (bot - top) * .15, top + (bot - top) * .85];
    return [top, bot - 10];
  }
  function newTarget(c) {
    var zn = zone(c);
    c.tx = rand(50, W - 50); c.ty = rand(zn[0], zn[1]); c.tz = rand(.1, 1); c.tT = rand(240, 640);
    if (c.sp === 'coridoras' && Math.random() < .1) { c.ty = surfY + 12; c.tT = 220; }
    if (c.sp === 'kuhli' && S.light) { // hide near a decor piece during the day
      var hide = S.decor.filter(function (d) { return d.t === 'magara' || d.t === 'kok' || d.t === 'testi'; });
      if (hide.length) { var h = pick(hide); c.tx = h.x + rand(-20, 20); c.tz = .05; }
    }
  }

  /* ---------------- motion ---------------- */
  function updFish(c, dt, t) {
    var d = c.def, spd = d.speed * (c.stage === 'yavru' ? .75 : c.stage === 'yasli' ? .7 : 1), k = .035, i;
    var tx = c.tx, ty = c.ty;
    if (d.school && c.stage !== 'yavru') {
      var lead = null, cx = 0, cy = 0, n = 0;
      for (i = 0; i < S.cr.length; i++) {
        var o = S.cr[i]; if (o.sp !== c.sp || o.stage === 'yavru' || o.dead) continue;
        if (!lead) lead = o;
        if (o === c) continue;
        var ox = c.x - o.x, oy = c.y - o.y, od = Math.hypot(ox, oy);
        if (od < 150) { cx += o.x; cy += o.y; n++; }
        if (od < 16 && od > .01) { c.vx += ox / od * (16 - od) * .02 * dt; c.vy += oy / od * (16 - od) * .02 * dt; }
      }
      if (lead && lead !== c) { tx = lead.tx + Math.sin(c.ph) * 40; ty = lead.ty + Math.cos(c.ph) * 24; c.tz = lead.tz; }
      if (n) { tx = tx * .6 + cx / n * .4; ty = ty * .6 + cy / n * .4; }
      k = .05;
    }
    var food = c.hunger > .15 ? nearestFood(c, d.bottom ? 'dip' : 'su') : null;
    if (food) { tx = food.x; ty = food.y; spd *= 1.8; k = .07; c.tz += (.5 - c.tz) * .02 * dt; }
    else if (c.nest && S.eggs.indexOf(c.nest) >= 0) { tx = c.nest.x + Math.sin(t + c.ph) * 30; ty = surfY + 26; }
    else if (mouse.on && !drag && S.mode === 'izle') {
      var mx = mouse.x - c.x, my = mouse.y - c.y, md = Math.hypot(mx, my);
      if (md < 170 && md > 30 && c.sp !== 'kuhli') { tx = mouse.x - Math.sign(mx) * 40; ty = mouse.y; spd *= .8; c.tz += (1 - c.tz) * .01 * dt; }
    }
    var dx = tx - c.x, dy = ty - c.y, dd = Math.hypot(dx, dy) || 1, sl = dd < 50 ? dd / 50 : 1;
    if (c.startle > 0) { c.startle -= dt; spd *= 3; k = .12; }
    c.vx += (dx / dd * spd * sl - c.vx) * k * dt;
    c.vy += (dy / dd * spd * sl * .7 - c.vy) * k * dt;
    c.x += c.vx * dt; c.y += c.vy * dt;
    var minY = food || (c.sp === 'coridoras' && c.ty < surfY + 20) || c.def.breed === 'kopuk' ? surfY + 10 : zone(c)[0] - 30;
    c.y = clamp(c.y, Math.max(surfY + 10, minY), ground(c.x) - c.L * c.s * .3 - 2);
    c.x = clamp(c.x, 16, W - 16);
    c.z = clamp(c.z + (c.tz - c.z) * .003 * dt, 0, 1);
    if (--c.tT <= 0 || (!food && dd < 25 && !d.school)) newTarget(c);
    var tf = c.vx > .06 ? 1 : c.vx < -.06 ? -1 : (c.face >= 0 ? 1 : -1);
    c.face += (tf - c.face) * .09 * dt;
    if (Math.abs(c.face) < .04) c.face = c.face < 0 ? -.04 : .04;
    c.phase += (.12 + Math.hypot(c.vx, c.vy) * .35) * dt;
    if (food && Math.hypot(food.x - (c.x + Math.sign(c.face) * c.L * c.s * .4), food.y - c.y) < c.L * c.s * .4 + 4) eat(c, food);
    if (Math.random() < .0006 * dt) bubble(c.x + Math.sign(c.face) * c.L * c.s * .5, c.y, rand(1, 2));
  }

  function updShrimp(c, dt, t) {
    var gy = ground(c.x) - c.L * c.s * .17;
    if (c.state === 'swim') {
      c.vy += .03 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.vx *= .99;
      c.flick = c.vy < 0 ? -.4 : 0;
      if (c.y >= gy) { c.y = gy; c.state = 'walk'; c.vy = 0; }
    } else {
      var food = c.hunger > .1 ? nearestFood(c, 'dip') : null;
      if (food) { c.tx = food.x; c.state = 'walk'; }
      if (c.state === 'walk') {
        var dx = c.tx - c.x;
        c.vx += (Math.sign(dx) * (food ? .35 : .18) - c.vx) * .1 * dt;
        if (Math.abs(dx) < 4) { c.vx = 0; c.state = 'graze'; c.stT = rand(80, 300); if (food) eat(c, food); }
      } else { // graze
        c.vx *= .8; c.stT -= dt;
        if (c.stT <= 0) {
          if (Math.random() < .25) { c.state = 'swim'; c.vy = -rand(1.2, 2.4); c.vx = c.dir * rand(.6, 1.4); }
          else { c.state = 'walk'; c.tx = clamp(c.x + rand(-160, 160), 20, W - 20); c.dir = Math.sign(c.tx - c.x) || 1; }
        }
      }
      c.x = clamp(c.x + c.vx * dt, 10, W - 10);
      c.y += (ground(c.x) - c.L * c.s * .17 - c.y) * .3;
    }
    c.moving = Math.abs(c.vx) > .03 || c.state === 'graze';
    var tf = c.vx > .02 ? 1 : c.vx < -.02 ? -1 : Math.sign(c.face) || 1;
    c.face += (tf - c.face) * .15 * dt; if (Math.abs(c.face) < .05) c.face = c.face < 0 ? -.05 : .05;
    c.phase += (.08 + Math.abs(c.vx)) * dt;
  }

  function updSnail(c, dt, t) {
    var d = c.def, sp = .05 * (d.size / 15);
    c.buried = d.burrow && S.light && c.stage !== 'yavru' && (Math.sin(t * .05 + c.ph) > -.3);
    if (c.buried) { c.moving = false; c.y = sandTop(c.x) + 2; c.rot = 0; return; }
    if (c.state === 'glass') {
      c.y += c.dir * sp * dt; c.rot = c.dir < 0 ? -Math.PI / 2 : Math.PI / 2; c.face = 1;
      if (c.dir < 0 && c.y <= c.gy) {
        if (c.lay) { layEggs(c, c.lay); c.lay = null; }
        c.dir = 1;
      }
      if (c.dir > 0 && c.y >= ground(c.x) - 3) { c.state = 'walk'; c.rot = 0; c.y = ground(c.x) - 2; }
      c.moving = true; c.phase += .05 * dt; return;
    }
    var food = c.hunger > .2 ? nearestFood(c, 'dip', 260) : null;
    if (food) c.tx = food.x;
    var dx = c.tx - c.x;
    if (Math.abs(dx) < 3) {
      if (food) eat(c, food);
      c.tx = clamp(c.x + rand(-200, 200), 15, W - 15);
      if (Math.random() < .15 || c.lay) { c.state = 'glass'; c.dir = -1; c.gy = c.lay ? surfY - 26 : rand(surfY + 40, ground(c.x) - 40); }
    }
    var v = Math.sign(dx) * sp;
    c.x += v * dt; c.face = v >= 0 ? 1 : -1;
    var y0 = ground(c.x - 4), y1 = ground(c.x + 4);
    c.y = (y0 + y1) / 2 - 1; c.rot = Math.atan2(y1 - y0, 8) * .8;
    c.moving = true; c.phase += .05 * dt;
  }

  /* ---------------- food & eating ---------------- */
  var FOOD = { pul: { n: .35, c: ['#c9702a', '#e0a040', '#b5651d', '#d98c3a'] }, tablet: { n: .5, c: ['#6a4a2a', '#7a5a34'] }, yosun: { n: .5, c: ['#3a6a2a', '#4a7a30'] } };
  function dropFood(x, type, n) {
    n = n || (type === 'pul' ? 7 : 3);
    for (var i = 0; i < n; i++) S.food.push({ x: clamp(x + rand(-20, 20), 10, W - 10), y: surfY + rand(1, 4), t: type, born: S.time, rest: 0, r: type === 'pul' ? rand(1.8, 2.8) : rand(3.2, 4.2), c: pick(FOOD[type].c) });
    while (S.food.length > 220) S.food.shift();
    ring(x, surfY + 2, 34);
    sfx(function (t0) { Ses.note(86, t0, { type: 'bloop', vel: .18, ch: 'efekt', rev: .2 }); });
  }
  function nearestFood(c, where, range) {
    var best = (range || 380), bf = null, kind = c.def.kind, grazer = c.def.algae || kind !== 'fish';
    best *= best;
    for (var i = 0; i < S.food.length; i++) {
      var f = S.food[i];
      if (f.t === 'yosun' && !grazer && !c.def.bottom) continue;
      if (where === 'dip' && !f.rest && f.y < ground(f.x) - 50) continue;
      if (kind !== 'fish' && !f.rest) continue;
      var d2 = (f.x - c.x) * (f.x - c.x) + (kind === 'fish' ? (f.y - c.y) * (f.y - c.y) : 0);
      if (d2 < best) { best = d2; bf = f; }
    }
    return bf;
  }
  function eat(c, f) {
    var k = S.food.indexOf(f); if (k < 0) return;
    S.food.splice(k, 1);
    c.hunger = Math.max(0, c.hunger - FOOD[f.t].n * (c.def.kind === 'fish' ? 1 : 1.5));
    c.fed++;
    if (c.def.kind === 'fish' && S.time - (S.lastNote || 0) > .08) {
      S.lastNote = S.time;
      var m = PENTA[clamp(Math.floor((1 - (f.y - surfY) / (sandBase - surfY)) * 10), 0, 9)];
      sfx(function (t0) { Ses.note(m, t0, { type: 'kalimba', vel: .25, ch: 'efekt', rev: .4, dly: .12 }); });
    }
  }
  function ring(x, y, max, col, lure) { if (S.rings.length < 60) S.rings.push({ x: x, y: y, r: 0, max: max, life: 0, col: col }); }
  function bubble(x, y, r, note) { if (S.bubbles.length < 180) S.bubbles.push({ x: x, y: y, r: r, ph: rand(0, TAU), note: note }); }

  /* ---------------- simulation (months) ---------------- */
  function load_() { var l = 0; S.cr.forEach(function (c) { l += c.def.load * (.3 + .7 * Math.min(1, c.age / c.def.mature)); }); return l; }
  function oxy() { var o = 0; S.plants.forEach(function (p) { var P = PL[p.t]; o += P.oxy * (P.floating ? Math.min(1, (p.cnt || 0) / 60) : P.carpet ? (p.w || 40) / 120 : p.h); }); return Math.min(10, o); }

  function sim(dm) {
    if (dm <= 0) return;
    S.month += dm;
    var lf = S.light ? 1 : .15, L = load_(), O = oxy(), i;
    var rotting = S.food.filter(function (f) { return f.rest && S.time - f.rest > 20; }).length;
    var airs = S.decor.filter(function (d) { return d.t === 'havatasi'; }).length;
    var duck = S.plants.filter(function (p) { return p.t === 'mercimek'; }).reduce(function (a, p) { return a + (p.cnt || 0); }, 0);
    var shade = duck > 160 ? .5 : 1;
    S.Q = clamp(S.Q + dm * (-(L / CAP) * 8 - Math.min(10, rotting) * .8 - Math.min(5, S.dying.length) * 2 + O * 1.1 + 3 + airs), 0, 100);
    var graze = 0; S.cr.forEach(function (c) { graze += (c.def.algae || (c.def.kind !== 'fish' ? .3 : 0)) * (adult(c) ? 1 : .4); });
    S.A = clamp(S.A + dm * ((S.light ? 2.6 : -.6) + (100 - S.Q) / 100 * 4 - O * .3 - graze * 1.2 * Math.min(1, S.A / 8)), 0, 100);
    if (S.A > 5) S.cr.forEach(function (c) { if (c.def.algae || c.def.kind !== 'fish') c.hunger = Math.max(0, c.hunger - dm * .35 * Math.min(1, S.A / 30)); });

    // plants
    S.plants.slice().forEach(function (p) {
      var P = PL[p.t], qf = .3 + .7 * S.Q / 100;
      if (P.floating) { p.cnt = Math.min(420, (p.cnt || 10) * (1 + .6 * dm * lf * qf)); return; }
      if (P.carpet) { p.w = Math.min(320, (p.w || 40) + 14 * dm * lf * qf * shade); return; }
      p.h = Math.min(1, p.h + P.grow * dm * lf * qf * shade);
      if (P.spread && p.h > .7 && S.plants.length < 70 && Math.random() < P.spread * dm * lf) {
        var nx = clamp(p.x + rand(-55, 55), 10, W - 10);
        S.plants.push({ id: S.nextId++, t: p.t, x: nx, h: .1, seed: Math.floor(rand(1, 1e9)) });
      }
    });

    // creatures
    var hRate = .45;
    for (i = S.cr.length - 1; i >= 0; i--) {
      var c = S.cr[i], d = c.def;
      c.age += dm;
      c.hunger = Math.min(1, c.hunger + dm * hRate * (c.stage === 'yavru' ? 1.2 : 1));
      var sens = d.diff === 'Zor' ? 1.6 : d.diff === 'Orta' ? 1.2 : 1, dh = .15, cause = null;
      if (c.hunger > .8) { dh -= .35; cause = 'açlık'; }
      if (S.Q < 40) { dh -= (40 - S.Q) / 40 * .5 * sens; cause = cause || 'kötü su'; }
      if (L > CAP * 1.4) { dh -= .1; cause = cause || 'kalabalık'; }
      c.health = clamp(c.health + dh * dm, 0, 1);
      c.lastCause = cause || c.lastCause;
      stage(c);
      if (c.age >= c.life) { die(c, 'yaşlılık'); continue; }
      if (c.health <= 0) { die(c, c.lastCause || 'hastalık'); continue; }
      breedTick(c, dm, L);
    }
    // eggs
    for (i = S.eggs.length - 1; i >= 0; i--) {
      var e = S.eggs[i];
      if (e.kind === 'nerit') { e.hatch -= dm; if (e.hatch <= 0) S.eggs.splice(i, 1); continue; }
      e.hatch -= dm;
      if (e.hatch <= 0) { S.eggs.splice(i, 1); hatch(e, L); }
    }
    // automatic feeder: one portion per month
    if (S.autofeed && Math.floor(S.month) !== S.lastFeed) {
      S.lastFeed = Math.floor(S.month);
      var fish = S.cr.filter(function (c) { return c.def.kind === 'fish' && !c.def.bottom; }).length;
      var bot = S.cr.filter(function (c) { return c.def.bottom || c.def.kind !== 'fish'; }).length;
      S.cr.forEach(function (c) { c.hunger = Math.max(0, c.hunger - .55); c.fed++; });
      if (fish) dropFood(rand(W * .25, W * .75), 'pul', Math.min(14, Math.ceil(fish * .5)));
      if (bot) dropFood(rand(W * .3, W * .7), 'tablet', Math.min(6, Math.ceil(bot * .2)));
    }
  }

  function partner(c, needSex) {
    for (var i = 0; i < S.cr.length; i++) { var o = S.cr[i]; if (o !== c && o.sp === c.sp && adult(o) && (!needSex || o.sex === needSex) && o.health > .4) return o; }
    return null;
  }
  function breedTick(c, dm, L) {
    var d = c.def;
    if (!d.breed || d.breed === 'yok' || !adult(c)) return;
    if (c.preg != null) {
      c.preg -= dm;
      if (c.preg <= 0) { c.preg = null; birth(c, c.pv); }
      return;
    }
    c.nextBreed -= dm;
    if (c.nextBreed > 0) return;
    c.nextBreed = (d.every || 2) * rand(.8, 1.3);
    if (c.health < .55 || c.hunger > .65 || S.Q < 45 || S.cr.length >= MAXC || count(c.sp) >= (d.kind === 'fish' ? 18 : 40) || (d.load >= .3 && L > CAP * .7) || (d.load >= .3 && L > CAP * 1.05)) return;
    var mate = null;
    if (d.breed === 'tekbasina') mate = c;
    else if (d.breed === 'hermafrodit') { if (c.id % 2) return; mate = partner(c); }
    else if (c.sex === 'f') mate = partner(c, 'm');
    else if (c.sex === 'm' && d.breed === 'kopuk') { mate = partner(c, 'f'); if (mate) { layEggs(c, mate); return; } }
    if (!mate || (c.sex === 'm' && d.breed !== 'hermafrodit' && d.breed !== 'tekbasina')) return;
    if (d.breed === 'kopuk') return; // the male builds the nest
    if (d.breed === 'canli' || d.breed === 'tasir' || d.breed === 'tekbasina') { c.preg = d.gest || 1; c.pv = mate.v; c.mateName = mate.name; if (d.breed === 'tasir') c.eggCol = pick(['#e8d040', '#a0c040', '#e88a30']); return; }
    if (d.breed === 'gizemli') { c.lay = mate; return; } // climbs above the waterline first
    layEggs(c, mate);
  }
  function eggSpot(c, kind) {
    if (kind === 'yaprak' && S.decor.length && Math.random() < .7) {
      var dd = pick(S.decor), x = dd.x + rand(-20, 20), t = R.decorTop(dd, x, sandTop(dd.x) + 4);
      if (t !== null) return [x, t - 2];
    }
    if (kind === 'nerit' && S.decor.length) { var de = pick(S.decor), x2 = de.x + rand(-20, 20), t2 = R.decorTop(de, x2, sandTop(de.x) + 4); if (t2 !== null) return [x2, t2 + 4]; }
    return [c.x, ground(c.x) - 2];
  }
  function layEggs(c, mate) {
    var d = c.def, kind = d.breed === 'kopuk' ? 'kopuk' : d.breed === 'gizemli' ? 'gizemli' : d.breed === 'nerit' ? 'nerit' : d.breed === 'hermafrodit' ? 'jel' : d.breed === 'yaprak' ? 'yaprak' : 'yumurta';
    var pos = kind === 'kopuk' ? [c.x, surfY + 2] : kind === 'gizemli' ? [c.x, surfY - 20] : kind === 'jel' ? [c.x, c.y - 4] : eggSpot(c, kind);
    var mom = c.sex === 'f' ? c : mate, dad = c.sex === 'f' ? mate : c;
    var e = { id: S.nextId++, sp: c.sp, vs: [mom.v, dad.v], x: pos[0], y: pos[1], kind: kind, hatch: kind === 'nerit' ? 6 : (d.hatch || .2), n: d.clutch ? Math.round(rand(d.clutch[0], d.clutch[1])) : 10, seed: Math.floor(rand(1, 1e9)), parents: [mom.name, dad.name] };
    S.eggs.push(e);
    if (kind === 'kopuk') c.nest = e;
    var msg = { kopuk: '🫧 ' + c.name + ' köpük yuva yaptı, ' + mate.name + ' yumurtaları bıraktı', gizemli: '🩷 ' + c.name + ' su yüzeyinin üstüne yumurta bıraktı', nerit: '⚪ ' + c.name + ' taşa yumurta bıraktı (tatlı suda açılmaz)', jel: '🫙 ' + c.name + ' cama jel yumurta bıraktı' }[kind] || ('🥚 ' + mom.name + ' & ' + dad.name + ' (' + SP[c.sp].n + ') yumurtladı');
    note(msg, kind !== 'nerit');
  }
  function inherit(vs, sp) {
    var n = SP[sp].variants.length;
    if (Math.random() < .06 && n > 1) return Math.floor(Math.random() * n); // rare colour surprise
    return pick(vs);
  }
  function cover() { var k = 0; S.plants.forEach(function (p) { var P = PL[p.t]; k += P.floating ? Math.min(2, (p.cnt || 0) / 60) : P.carpet ? .5 : p.h; }); return Math.min(1, .35 + k / 22); }
  function survivors(n, surv, L, sp) {
    var hunters = S.cr.filter(function (c) { return c.def.kind === 'fish' && adult(c) && c.def.size >= 14 && !c.def.bottom; }).length;
    var s = (surv == null ? .8 : surv) * (L > CAP * .8 ? .4 : 1);
    if (SP[sp].kind === 'fish' || SP[sp].kind === 'shrimp') s *= Math.max(.15, 1 - hunters * .05 * (1 - cover()) * (SP[sp].kind === 'shrimp' ? .5 : 1)); var k = 0; for (var i = 0; i < n; i++) if (Math.random() < s) k++; return Math.min(k, MAXC - S.cr.length); }
  function birth(mom, pv) {
    var d = mom.def, L = load_(), cl = d.clutch || [1, 3], n = survivors(Math.round(rand(cl[0], cl[1])), d.surv, L, mom.sp);
    var vs = [mom.v, pv == null ? mom.v : pv];
    for (var i = 0; i < n; i++) {
      var c = mk(mom.sp, inherit(vs, mom.sp), null, { age: 0, hunger: .2, parents: [mom.name, mom.mateName || mom.name], x: mom.x + rand(-10, 10), y: mom.y + rand(-6, 6), z: mom.z });
      S.cr.push(c); S.stats.born++;
    }
    mom.kids += n;
    if (n) note((d.kind === 'shrimp' ? '🦐 ' : d.kind === 'snail' ? '🐌 ' : '🐣 ') + mom.name + ' (' + d.n + ') ' + n + ' yavru dünyaya getirdi', true);
    else note('😢 ' + mom.name + '\'nın yavruları hayatta kalamadı' + (L > CAP ? ' (akvaryum kalabalık)' : ''));
  }
  function hatch(e, L) {
    var d = SP[e.sp];
    if (e.kind === 'kopuk') S.cr.forEach(function (c) { if (c.nest === e) c.nest = null; });
    var n = survivors(e.n, d.surv, L, e.sp);
    for (var i = 0; i < n; i++) {
      var c = mk(e.sp, inherit(e.vs, e.sp), null, { age: 0, hunger: .2, parents: e.parents, x: e.x + rand(-14, 14), y: e.kind === 'gizemli' ? surfY + 20 : e.y - rand(0, 8) });
      S.cr.push(c); S.stats.born++;
    }
    S.cr.forEach(function (c) { if (c.name === e.parents[0] || c.name === e.parents[1]) c.kids += n; });
    note(n ? '🐣 ' + n + ' ' + d.n + ' yavrusu yumurtadan çıktı' : '🥚 ' + d.n + ' yumurtaları açılmadı', n > 0);
  }
  function die(c, cause) {
    var k = S.cr.indexOf(c); if (k < 0) return;
    S.cr.splice(k, 1);
    c.dead = 0; S.dying.push(c);
    S.stats.died++;
    S.mem.unshift({ name: c.name, sp: c.sp, v: c.v, age: c.age, cause: cause, m: S.month, kids: c.kids });
    if (S.mem.length > 60) S.mem.pop();
    if (S.info === c) S.info = null;
    note((cause === 'yaşlılık' ? '🕊️ ' : '💔 ') + c.name + ' (' + c.def.n + ') ' + ageStr(c.age) + ' yaşında ' + (cause === 'yaşlılık' ? 'huzurla aramızdan ayrıldı' : cause + ' yüzünden öldü'), cause !== 'yaşlılık' || true);
  }

  /* ---------------- notifications & log ---------------- */
  function note(msg, toastIt) {
    if (msg.indexOf('cama jel') >= 0) return; // ramshorn snails lay constantly: keep the log readable
    S.log.unshift({ m: S.month, txt: msg });
    if (S.log.length > 150) S.log.pop();
    if (toastIt) toast(msg);
    if (S.mode === 'gunluk') drawerRender();
  }
  var toastQ = 0;
  function toast(msg) {
    var box = $('toasts'); if (box.children.length >= 3) box.removeChild(box.firstChild);
    var el = document.createElement('div'); el.className = 'toast glass'; el.textContent = msg; box.appendChild(el);
    setTimeout(function () { el.style.transition = 'opacity .4s'; el.style.opacity = 0; setTimeout(function () { el.remove(); }, 400); }, 3800);
  }

  /* ---------------- sound ---------------- */
  function sfx(fn) { if (!SND.on || !Ses.ctx) return false; fn(Ses.now() + .005); return true; }
  function applySound() {
    Ses.setVolume(SND.genel / 100 * .9);
    Ses.setChannel('muzik', SND.muzik / 100); Ses.setChannel('efekt', SND.efekt / 100); Ses.setChannel('ortam', SND.ortam / 100);
    save('ses.akvaryum', SND);
    $('snd').textContent = SND.on ? '🔊 Ses' : '🔈 Ses'; $('snd').classList.toggle('on', SND.on);
    $('snd-on').textContent = SND.on ? 'Sesi kapat' : 'Sesi aç';
  }
  function soundOn(on) { SND.on = on; if (on) Ses.init(); applySound(); }
  var beat = 0, nextBeat = 0;
  function music() {
    if (!SND.on || !Ses.ctx || SND.muzik <= 0) return;
    var now = Ses.now(), spb = .9;
    if (nextBeat < now) nextBeat = now + .1;
    while (nextBeat < now + .2) {
      var bar = Math.floor(beat / 4), ch = CHORDS[bar % 4], b = beat % 4;
      if (b === 0 && bar % 2 === 0) Ses.chord(ch.map(function (m) { return m + 12; }), nextBeat, { type: 'pad', vel: .2, dur: spb * 7.6, ch: 'muzik', rev: .6 });
      if (b === 0) Ses.note(ch[0] - 12, nextBeat, { type: 'sub', vel: .3, dur: spb * 3.5, ch: 'muzik' });
      if (Math.random() < .45) Ses.note(pick(ch.map(function (m) { return m + 24; }).concat([72, 74, 76, 79, 81])), nextBeat + (Math.random() < .3 ? spb / 2 : 0), { type: Math.random() < .6 ? 'muzikkutusu' : 'kalimba', vel: .2, ch: 'muzik', rev: .6, dly: .3 });
      nextBeat += spb; beat++;
    }
  }

  /* ---------------- static layers ---------------- */
  var bgL = document.createElement('canvas'), bgc = bgL.getContext('2d');
  var sandL = document.createElement('canvas'), sc = sandL.getContext('2d');
  var cc = document.createElement('canvas'), cg = cc.getContext('2d'), cimg = null, CS = 9;
  var glassSpots = [];
  function resize() {
    var oldW = W || innerWidth;
    DPR = Math.min(2, window.devicePixelRatio || 1);
    W = innerWidth; H = innerHeight;
    cv.width = W * DPR; cv.height = H * DPR; g.setTransform(DPR, 0, 0, DPR, 0, 0);
    surfY = Math.max(64, H * .09); sandBase = H * .8; AKV.surfY = surfY;
    if (oldW !== W) { var k = W / oldW; S.plants.forEach(function (p) { p.x *= k; }); S.decor.forEach(function (d) { d.x *= k; }); S.cr.forEach(function (c) { c.x *= k; }); }
    buildLayers();
    glassSpots = []; for (var i = 0; i < 90; i++) glassSpots.push([Math.random() * W, surfY + Math.random() * (sandBase - surfY), rand(3, 14)]);
  }
  function buildLayers() {
    [bgL, sandL].forEach(function (c) { c.width = W; c.height = H; });
    var B = AKV.BACKS[S.bg] || AKV.BACKS.mavi;
    var wg = bgc.createLinearGradient(0, surfY, 0, H);
    wg.addColorStop(0, B.a); wg.addColorStop(.45, B.b); wg.addColorStop(1, B.c);
    bgc.fillStyle = wg; bgc.fillRect(0, 0, W, H);
    var ag = bgc.createLinearGradient(0, 0, 0, surfY); ag.addColorStop(0, '#0d222a'); ag.addColorStop(1, '#1e4652');
    bgc.fillStyle = ag; bgc.fillRect(0, 0, W, surfY);
    if (B.plants) {
      bgc.save(); bgc.filter = 'blur(4px)';
      var r = R.rng(7);
      for (var i = 0; i < Math.round(W / 26); i++) {
        var x = r() * W, h = (.25 + r() * .35) * H, base = sandBase + 20;
        bgc.strokeStyle = 'rgba(12,60,60,' + (.3 + r() * .3) + ')'; bgc.lineWidth = 4 + r() * 5; bgc.lineCap = 'round';
        bgc.beginPath(); bgc.moveTo(x, base); bgc.quadraticCurveTo(x + (r() - .5) * 60, base - h * .5, x + (r() - .5) * 80, base - h); bgc.stroke();
      }
      bgc.restore();
    }
    var SU = AKV.SUBSTRATES[S.sub] || AKV.SUBSTRATES.kum;
    AKV.sandColor = SU.top;
    sc.clearRect(0, 0, W, H);
    var sg = sc.createLinearGradient(0, sandBase - 20, 0, H);
    sg.addColorStop(0, SU.top); sg.addColorStop(.4, SU.mid); sg.addColorStop(1, SU.bot);
    sc.fillStyle = sg; sc.beginPath(); sc.moveTo(0, H);
    for (var x2 = 0; x2 <= W; x2 += 8) sc.lineTo(x2, sandTop(x2));
    sc.lineTo(W, H); sc.closePath(); sc.fill();
    var r2 = R.rng(11), n = W * (H - sandBase) / (SU.pebbles ? 120 : 60);
    for (i = 0; i < n; i++) {
      var px = r2() * W, py = sandTop(px) + 2 + r2() * (H - sandTop(px));
      if (SU.pebbles) { sc.fillStyle = 'hsl(' + Math.floor(r2() * 360) + ',' + (30 + r2() * 40) + '%,' + (45 + r2() * 25) + '%)'; sc.beginPath(); sc.ellipse(px, py, 2 + r2() * 3, 1.5 + r2() * 2, r2() * 3, 0, TAU); sc.fill(); }
      else { sc.fillStyle = SU.grains[Math.floor(r2() * SU.grains.length)]; sc.fillRect(px, py, 1 + r2() * 1.5, 1 + r2()); }
    }
    cc.width = Math.ceil(W / CS) + 1; cc.height = Math.ceil((H - sandBase + 40) / CS) + 1;
    cimg = cg.createImageData(cc.width, cc.height);
  }
  function caustics(t) {
    var w = cc.width, h = cc.height, d = cimg.data, i = 0, oy = sandBase - 40;
    for (var y = 0; y < h; y++) { var py = oy + y * CS; for (var x = 0; x < w; x++) { var px = x * CS;
      var v = Math.sin(px * .014 + t * .6) + Math.sin(py * .03 - t * .5) + Math.sin((px + py) * .01 + t * .4) + Math.sin(px * .006 - py * .02 + t * .7);
      var l = 1 - Math.abs(Math.sin(v * 1.3)); l = l * l; l = l * l * l;
      d[i] = 255; d[i + 1] = 250; d[i + 2] = 220; d[i + 3] = l * 110; i += 4; } }
    cg.putImageData(cimg, 0, 0);
  }

  /* ---------------- default tank & persistence ---------------- */
  function plantAt(t, fx, h) { var p = { id: S.nextId++, t: t, x: fx * W, h: h == null ? rand(.5, .9) : h, seed: Math.floor(rand(1, 1e9)) }; if (PL[t].carpet) p.w = 120; if (PL[t].floating) p.cnt = 30; S.plants.push(p); return p; }
  function decorAt(t, fx, s) { var d = { id: S.nextId++, t: t, x: fx * W, s: s || 1, seed: Math.floor(rand(1, 1e9)), flip: Math.random() < .5 }; S.decor.push(d); return d; }
  function defaultTank() {
    S.plants = []; S.decor = []; S.cr = []; S.eggs = [];
    decorAt('seiryu', .2, 1.3); decorAt('seiryu', .27, .8); decorAt('kok', .48, 1); decorAt('magara', .72, 1); decorAt('seiryu', .88, 1.1); decorAt('havatasi', .8, 1);
    [.04, .09, .14, .6, .64, .93, .97].forEach(function (x) { plantAt('vallis', x); });
    plantAt('kilic', .35); plantAt('kilic', .56); plantAt('ludwigia', .4); plantAt('rotala', .67); plantAt('kabomba', .31); plantAt('kripto', .78, .7); plantAt('kripto', .45, .6);
    plantAt('hali', .6, .5); plantAt('anubias', .2, .7); plantAt('egrelti', .5, .7); plantAt('yosun', .87, .6); plantAt('nilufer', .82, .5); plantAt('marimo', .53, .5);
    var add = function (sp, v, sex, n) { for (var i = 0; i < (n || 1); i++) S.cr.push(mk(sp, v, sex)); };
    add('tetra', 0, 'm', 4); add('tetra', 0, 'f', 4); add('lepistes', 0, 'm'); add('lepistes', 1, 'm'); add('lepistes', 0, 'f', 2);
    add('plati', 1, 'm'); add('plati', 2, 'f'); add('beta', 0, 'm'); add('coridoras', 1, 'm', 2); add('coridoras', 1, 'f'); add('otosinklus', 0, 'm');
    add('ram', 0, 'm'); add('ram', 0, 'f'); add('neokaridina', 0, 'm', 3); add('neokaridina', 0, 'f', 4); add('neokaridina', 1, 'f'); add('amano', 0, 'm', 2);
    add('nerit', 0, 'm'); add('nerit', 1, 'f'); add('gizemli', 0, 'f'); add('gizemli', 1, 'm'); add('boynuz', 0, 'h', 3);
    S.month = 0; S.Q = 85; S.A = 8; S.log = []; S.mem = []; S.stats = { born: 0, died: 0 };
    note('🌱 Akvaryum kuruldu. Hoş geldin!');
  }
  function emptyTank() { S.plants = []; S.decor = []; S.cr = []; S.eggs = []; S.food = []; S.Q = 90; S.A = 0; note('🧼 Akvaryum boşaltıldı, sıfırdan başla'); }
  function serialize() {
    var fx = function (x) { return +(x / W).toFixed(4); };
    return { v: 3, month: S.month, speed: S.speed, light: S.light, autofeed: S.autofeed, lastFeed: S.lastFeed, sub: S.sub, bg: S.bg, Q: S.Q, A: S.A, nextId: S.nextId,
      cr: S.cr.map(function (c) { return { id: c.id, sp: c.sp, v: c.v, sex: c.sex, name: c.name, age: +c.age.toFixed(3), life: +c.life.toFixed(2), hunger: +c.hunger.toFixed(3), health: +c.health.toFixed(3), fed: c.fed, kids: c.kids, parents: c.parents, preg: c.preg, pv: c.pv, mateName: c.mateName, nextBreed: +c.nextBreed.toFixed(3), x: fx(c.x), y: +((c.y - surfY) / (sandBase - surfY)).toFixed(3), z: +c.z.toFixed(2) }; }),
      eggs: S.eggs.map(function (e) { var o = {}; for (var k in e) o[k] = e[k]; o.x = fx(e.x); o.y = +((e.y - surfY) / (sandBase - surfY)).toFixed(3); return o; }),
      plants: S.plants.map(function (p) { return { id: p.id, t: p.t, x: fx(p.x), h: +p.h.toFixed(3), seed: p.seed, w: p.w, cnt: p.cnt && Math.round(p.cnt) }; }),
      decor: S.decor.map(function (d) { return { id: d.id, t: d.t, x: fx(d.x), s: d.s, seed: d.seed, flip: d.flip }; }),
      log: S.log.slice(0, 80), mem: S.mem, stats: S.stats };
  }
  function restore() {
    var o = load('akv3', null);
    if (!o || o.v !== 3) { defaultTank(); return; }
    ['month', 'speed', 'light', 'autofeed', 'lastFeed', 'sub', 'bg', 'Q', 'A', 'nextId', 'log', 'mem', 'stats'].forEach(function (k) { if (o[k] != null) S[k] = o[k]; });
    buildLayers();
    var ux = function (x) { return x * W; }, uy = function (y) { return surfY + y * (sandBase - surfY); };
    S.decor = (o.decor || []).filter(function (d) { return DC[d.t]; }).map(function (d) { d.x = ux(d.x); return d; });
    S.plants = (o.plants || []).filter(function (p) { return PL[p.t]; }).map(function (p) { p.x = ux(p.x); return p; });
    S.eggs = (o.eggs || []).filter(function (e) { return SP[e.sp]; }).map(function (e) { e.x = ux(e.x); e.y = uy(e.y); return e; });
    S.cr = (o.cr || []).filter(function (c) { return SP[c.sp]; }).map(function (c) { var x = ux(c.x), y = uy(c.y), z = c.z; delete c.x; delete c.y; initRt(c, x, y, z); return c; });
  }
  function persist() { save('akv3', serialize()); }

  /* ---------------- drawer UI ---------------- */
  var dr = $('dr'), drawer = $('drawer');
  function setMode(m) {
    S.mode = m; S.place = null; S.sel = null; S.info = null;
    document.querySelectorAll('#modes button').forEach(function (b) { b.classList.toggle('on', b.dataset.m === m); });
    drawer.hidden = m === 'izle';
    drawerRender();
  }
  $('dr-x').onclick = function () { setMode('izle'); };
  document.querySelectorAll('#modes button').forEach(function (b) { b.onclick = function () { setMode(S.mode === b.dataset.m && b.dataset.m !== 'izle' ? 'izle' : b.dataset.m); }; });

  function swatch(sp, i) {
    var v = SP[sp].variants[i];
    var c = v.c || v.side, c2 = v.c2 || v.fin || v.back;
    return 'background:linear-gradient(135deg,' + c + ' 0 55%,' + c2 + ' 55%)';
  }
  function tabs(key, list) {
    return '<div class="tabs">' + list.map(function (t) { return '<button data-tab="' + key + ':' + t[0] + '"' + (S.tab[key] === t[0] ? ' class="on"' : '') + '>' + t[1] + '</button>'; }).join('') + '</div>';
  }
  function count(sp) { return S.cr.filter(function (c) { return c.sp === sp; }).length; }
  function drawerRender() {
    if (drawer.hidden) return;
    var h = '';
    if (S.info) h = infoHtml(S.info);
    else if (S.mode === 'duzenle') {
      if (S.sel) h += selHtml();
      h += '<h3>Akvaryumu düzenle</h3><p class="sub">Bir şey seç, sonra kuma tıklayarak yerleştir. Yerleştirdiklerini sürükleyebilir, tıklayıp seçebilirsin.</p>';
      h += tabs('duzenle', [['bitki', '🌿 Bitkiler'], ['dekor', '🪨 Dekor'], ['zemin', '🏖️ Zemin ve arka plan']]);
      if (S.tab.duzenle === 'bitki') h += '<div class="cards">' + Object.keys(PL).map(function (k) { var P = PL[k], n = S.plants.filter(function (p) { return p.t === k; }).length;
        return '<div class="card pick' + (S.place && S.place.t === k ? ' on' : '') + '" data-place="plant:' + k + '"><div class="t"><span>' + P.e + '</span>' + P.n + '<em>' + (n || '') + '</em></div><p class="i">' + P.info + '</p><div class="facts"><span>Işık: ' + P.light + '</span><span>Büyüme: ' + (P.grow >= .3 ? 'hızlı' : P.grow >= .1 ? 'orta' : 'yavaş') + '</span>' + (EPIPHYTE[k] ? '<span>Taşa/köke tutunur</span>' : '') + '</div></div>'; }).join('') + '</div>';
      else if (S.tab.duzenle === 'dekor') h += '<div class="cards">' + Object.keys(DC).map(function (k) { var D = DC[k];
        return '<div class="card pick' + (S.place && S.place.t === k ? ' on' : '') + '" data-place="decor:' + k + '"><div class="t"><span>' + D.e + '</span>' + D.n + '</div><p class="i">' + D.info + '</p></div>'; }).join('') + '</div>';
      else {
        h += '<h5>Zemin</h5><div class="opt">' + Object.keys(AKV.SUBSTRATES).map(function (k) { var s = AKV.SUBSTRATES[k]; return '<button data-sub="' + k + '" class="' + (S.sub === k ? 'on' : '') + '" style="background:linear-gradient(' + s.top + ',' + s.bot + ')">' + s.n + '</button>'; }).join('') + '</div>';
        h += '<h5 style="margin-top:14px">Arka plan</h5><div class="opt">' + Object.keys(AKV.BACKS).map(function (k) { var b = AKV.BACKS[k]; return '<button data-bg="' + k + '" class="' + (S.bg === k ? 'on' : '') + '" style="background:linear-gradient(' + b.a + ',' + b.c + ')">' + b.n + '</button>'; }).join('') + '</div>';
        h += '<h5 style="margin-top:14px">Akvaryum</h5><div class="buy"><button class="btn" data-act="default">🌿 Hazır düzene dön</button><button class="btn danger" data-act="empty">🧼 Tamamen boşalt</button></div>';
        h += '<p class="sub" style="margin-top:8px">Hazır düzen her şeyi (canlılar dahil) başlangıç akvaryumuna döndürür.</p>';
      }
    } else if (S.mode === 'canli') {
      h += '<h3>Canlı ekle</h3><p class="sub">Renk seç, sonra erkek (♂) ya da dişi (♀) ekle. Üremeleri için aynı türden bir çift gerekir.</p>';
      h += tabs('canli', [['balik', '🐟 Balıklar'], ['karides', '🦐 Karidesler'], ['salyangoz', '🐌 Salyangozlar']]);
      var group = S.tab.canli === 'balik' ? AKV.FISH : S.tab.canli === 'karides' ? AKV.SHRIMP : AKV.SNAIL;
      h += '<div class="cards">' + Object.keys(group).map(function (k) {
        var d = group[k], vi = S.buyV[k] || 0, br = { canli: 'Canlı doğurur', yumurta: 'Yumurta saçar', yaprak: 'Yumurtayı yüzeye yapıştırır', kopuk: 'Köpük yuva', tasir: 'Yumurtayı taşır', gizemli: 'Suyun üstüne yumurtlar', nerit: 'Yumurtası açılmaz', hermafrodit: 'Hermafrodit', tekbasina: 'Tek başına ürer', yok: 'Akvaryumda üremez' }[d.breed];
        var sexBtns = d.breed === 'hermafrodit' || d.breed === 'tekbasina' ? '<button class="btn pri" data-buy="' + k + ':h:1">+1</button><button class="btn" data-buy="' + k + ':h:3">+3</button>'
          : '<button class="btn" data-buy="' + k + ':m:1">+ ♂</button><button class="btn" data-buy="' + k + ':f:1">+ ♀</button><button class="btn pri" data-buy="' + k + ':p:1">+ Çift</button>' + (d.school || d.kind !== 'fish' ? '<button class="btn" data-buy="' + k + ':p:3">+ 6\'lı grup</button>' : '');
        return '<div class="card"><div class="t"><span>' + d.e + '</span>' + d.n + '<em>' + (count(k) || '') + '</em></div><p class="i">' + d.info + '</p>' +
          (d.warn ? '<p class="w">⚠️ ' + d.warn + '</p>' : '') +
          '<div class="facts"><span>Ömür ~' + (d.life >= 12 ? Math.round(d.life / 12) + ' yıl' : d.life + ' ay') + '</span><span>' + d.cm + ' cm</span><span>' + br + '</span><span>' + d.diff + '</span></div>' +
          '<div class="sw">' + d.variants.map(function (v, i) { return '<button title="' + esc(v.n) + '" data-sw="' + k + ':' + i + '" class="' + (i === vi ? 'on' : '') + '" style="' + swatch(k, i) + '"></button>'; }).join('') + '</div>' +
          '<div class="vname">' + esc(d.variants[vi].n) + '</div><div class="buy">' + sexBtns + '</div></div>';
      }).join('') + '</div>';
    } else if (S.mode === 'gunluk') {
      var oldest = S.cr.slice().sort(function (a, b) { return b.age - a.age; })[0];
      h += '<h3>Akvaryum günlüğü</h3><p class="sub">' + dateStr(S.month) + '</p>';
      h += '<div class="stat"><div><b>' + S.cr.length + '</b>canlı</div><div><b>' + S.stats.born + '</b>doğum</div><div><b>' + S.stats.died + '</b>veda</div></div>';
      if (oldest) h += '<p class="sub">👑 En yaşlı: <b>' + esc(oldest.name) + '</b> (' + oldest.def.n + ', ' + ageStr(oldest.age) + ')</p>';
      h += '<h5>Son olaylar</h5><ul class="log">' + (S.log.length ? S.log.slice(0, 60).map(function (l) { return '<li><span></span>' + esc(l.txt) + '<em>' + dateStr(l.m) + '</em></li>'; }).join('') : '<li>Henüz bir şey olmadı.</li>') + '</ul>';
      h += '<h5 style="margin-top:14px">🕯️ Anı defteri</h5><ul class="log">' + (S.mem.length ? S.mem.map(function (m) { var d = SP[m.sp]; return '<li><span>' + d.e + '</span><span><b>' + esc(m.name) + '</b> · ' + d.n + ' · ' + ageStr(m.age) + ' · ' + m.cause + (m.kids ? ' · ' + m.kids + ' yavru' : '') + '</span><em>' + dateStr(m.m) + '</em></li>'; }).join('') : '<li>Kimseyi kaybetmedik. 💙</li>') + '</ul>';
    }
    dr.innerHTML = h;
  }
  function selHtml() {
    var s = S.sel, isP = s.kind === 'plant', o = s.o, nm = isP ? PL[o.t].n : DC[o.t].n;
    return '<div class="selbar"><b>' + (isP ? PL[o.t].e : DC[o.t].e) + ' ' + nm + '</b>' +
      (isP ? '<button class="btn" data-act="trim">✂️ Buda</button>' : '<button class="btn" data-act="flip">↔️ Çevir</button><button class="btn" data-act="big">＋</button><button class="btn" data-act="small">－</button>') +
      '<button class="btn danger" data-act="del">🗑 Kaldır</button></div>';
  }
  function bar(v, col) { return '<i><b style="width:' + Math.round(v * 100) + '%;background:' + col + '"></b></i>'; }
  function infoHtml(c) {
    var d = c.def, st = c.preg != null ? (d.breed === 'tasir' ? '🥚 Yumurtalı, yakında yavrular çıkacak' : '🤰 Gebe, yakında doğum') : c.lay ? '🩷 Yumurtlamak için yüzeye çıkıyor' : c.nest ? '🫧 Köpük yuvasını koruyor' : '';
    return '<div class="t" style="font-size:20px;display:flex;gap:8px;align-items:center"><span style="font-size:26px">' + d.e + '</span><h3 style="margin:0">' + esc(c.name) + '</h3><button class="btn" data-act="rename" title="Yeniden adlandır">✏️</button></div>' +
      '<p class="sub">' + d.n + ' · ' + esc(vName(c)) + ' · ' + sexIcon(c.sex) + (c.sex === 'h' ? ' hermafrodit' : c.sex === 'm' ? ' erkek' : ' dişi') + '</p>' +
      '<div class="kv"><span>Evre:</span> ' + stageName(c.stage) + ' &nbsp; <span>Yaş:</span> ' + ageStr(c.age) + '<br><span>Beklenen ömür:</span> ~' + ageStr(d.life) + '<br>' +
      '<span>Yavru:</span> ' + c.kids + (c.parents ? ' &nbsp; <span>Ebeveyn:</span> ' + esc(c.parents.join(' & ')) : '') + '<br><span>Yediği yem:</span> ' + c.fed + '</div>' +
      '<div class="bars"><div>Tokluk' + bar(1 - c.hunger, c.hunger > .7 ? '#ff7a5a' : '#7ad08a') + '</div><div>Sağlık' + bar(c.health, c.health < .4 ? '#ff7a5a' : '#5ac0e0') + '</div></div>' +
      (st ? '<p class="sub">' + st + '</p>' : '') +
      '<p class="i" style="font-size:12.5px;color:#a8cbc1">' + d.info + '</p>' +
      '<div class="buy"><button class="btn" data-act="close">← Geri</button><button class="btn danger" data-act="rehome">🏠 Başka akvaryuma ver</button></div>';
  }
  dr.addEventListener('click', function (e) {
    var b = e.target.closest('button, .card.pick'); if (!b) return;
    if (b.dataset.tab) { var p = b.dataset.tab.split(':'); S.tab[p[0]] = p[1]; S.place = null; drawerRender(); return; }
    if (b.dataset.place) { var q = b.dataset.place.split(':'); S.place = S.place && S.place.t === q[1] ? null : { kind: q[0], t: q[1] }; S.sel = null; drawerRender(); return; }
    if (b.dataset.sw) { var w = b.dataset.sw.split(':'); S.buyV[w[0]] = +w[1]; drawerRender(); return; }
    if (b.dataset.buy) { var y = b.dataset.buy.split(':'); buy(y[0], y[1], +y[2]); return; }
    if (b.dataset.sub) { S.sub = b.dataset.sub; buildLayers(); drawerRender(); persist(); return; }
    if (b.dataset.bg) { S.bg = b.dataset.bg; buildLayers(); drawerRender(); persist(); return; }
    var a = b.dataset.act;
    if (!a) return;
    if (a === 'default' && confirm('Akvaryum başlangıç düzenine dönsün mü? Tüm canlılar ve düzen sıfırlanır.')) { defaultTank(); persist(); drawerRender(); }
    if (a === 'empty' && confirm('Akvaryum tamamen boşaltılsın mı? Tüm canlılar başka akvaryumlara gider.')) { emptyTank(); persist(); drawerRender(); }
    if (S.sel) {
      var o = S.sel.o;
      if (a === 'trim') { if (o.t === 'mercimek') o.cnt = Math.floor((o.cnt || 0) * .25); else if (o.t === 'hali') o.w = Math.max(30, (o.w || 40) * .5); else o.h = Math.max(.25, o.h - .4); toast('✂️ Budandı'); }
      if (a === 'flip') o.flip = !o.flip;
      if (a === 'big') { o.s = Math.min(2, o.s + .15); o.geo = null; }
      if (a === 'small') { o.s = Math.max(.5, o.s - .15); o.geo = null; }
      if (a === 'del') { var arr = S.sel.kind === 'plant' ? S.plants : S.decor; arr.splice(arr.indexOf(o), 1); S.sel = null; }
      persist(); drawerRender();
    }
    if (S.info) {
      var c = S.info;
      if (a === 'close') { S.info = null; setMode('izle'); }
      if (a === 'rename') { var nn = prompt('Yeni ad:', c.name); if (nn && nn.trim()) { c.name = nn.trim().slice(0, 24); persist(); drawerRender(); } }
      if (a === 'rehome' && confirm(c.name + ' başka bir akvaryuma verilsin mi?')) { S.cr.splice(S.cr.indexOf(c), 1); note('🏠 ' + c.name + ' (' + c.def.n + ') yeni bir akvaryuma taşındı', true); S.info = null; setMode('izle'); persist(); }
    }
  });
  function buy(sp, sex, n) {
    var d = SP[sp], v = S.buyV[sp] || 0, list = [];
    for (var i = 0; i < n; i++) {
      if (S.cr.length >= MAXC) { toast('Akvaryum çok kalabalık, daha fazla canlı eklenemiyor'); break; }
      if (sex === 'p') { list.push(['m'], ['f']); } else list.push([sex]);
    }
    list.forEach(function (s) {
      var c = mk(sp, v, s[0] === 'h' ? 'h' : s[0], { x: rand(W * .2, W * .8), y: d.kind === 'fish' ? surfY + 30 : undefined, z: 1 });
      if (d.kind !== 'fish') { c.state = 'swim'; c.y = surfY + 20; c.vy = 0; c.vx = rand(-.5, .5); if (d.kind === 'snail') { c.state = 'walk'; c.y = surfY + 20; } }
      S.cr.push(c);
      ring(c.x, surfY + 2, 40);
    });
    if (list.length) toast(d.e + ' ' + list.length + ' ' + d.n + ' (' + d.variants[v].n + ') eklendi');
    persist(); drawerRender();
  }

  /* ---------------- HUD ---------------- */
  function hud() {
    $('date').textContent = dateStr(S.month);
    var L = load_(), lr = L / CAP, hungry = S.cr.length ? S.cr.reduce(function (a, c) { return a + c.hunger; }, 0) / S.cr.length : 0;
    var set = function (id, v, col, txt) { $('m' + id).style.width = Math.round(clamp(v, 0, 1) * 100) + '%'; $('m' + id).style.background = col; $('v' + id).textContent = txt; };
    set('Q', S.Q / 100, S.Q > 60 ? '#5ad0a0' : S.Q > 40 ? '#f0c040' : '#ff6a4a', Math.round(S.Q));
    set('A', S.A / 100, S.A < 30 ? '#7ad08a' : S.A < 60 ? '#b0c040' : '#6a8a20', Math.round(S.A));
    set('L', lr, lr < .8 ? '#5ac0e0' : lr < 1.1 ? '#f0c040' : '#ff6a4a', Math.round(lr * 100) + '%');
    set('H', 1 - hungry, hungry < .5 ? '#7ad08a' : hungry < .75 ? '#f0c040' : '#ff6a4a', Math.round((1 - hungry) * 100));
    var nf = 0, ns = 0, nn = 0, fry = 0;
    S.cr.forEach(function (c) { if (c.def.kind === 'fish') nf++; else if (c.def.kind === 'shrimp') ns++; else nn++; if (c.stage === 'yavru') fry++; });
    $('counts').textContent = '🐟 ' + nf + '  🦐 ' + ns + '  🐌 ' + nn + (fry ? '  🐣 ' + fry : '') + (S.eggs.filter(function (e) { return e.kind !== 'nerit'; }).length ? '  🥚 ' + S.eggs.filter(function (e) { return e.kind !== 'nerit'; }).length : '');
    var w = [];
    if (S.Q < 45) w.push('⚠️ Su kalitesi düşük: su değiştir');
    if (S.Q < 45 && !S.warnedQ) { S.warnedQ = 1; toast('⚠️ Su kalitesi düşüyor! 💧 Su değiştir düğmesine bas'); } else if (S.Q > 60) S.warnedQ = 0;
    if (S.A > 60) w.push('⚠️ Yosun çoğaldı: camı temizle, ışığı azalt, yosun yiyici ekle');
    if (lr > 1.1) w.push('⚠️ Akvaryum kalabalık: bazı canlıları başka akvaryuma ver');
    if (hungry > .7) w.push('⚠️ Canlılar aç: yem at ya da oto yemliği aç');
    if (S.plants.some(function (p) { return p.t === 'mercimek' && p.cnt > 220; })) w.push('☘️ Su mercimeği yüzeyi kapladı: Düzenle\'den buda');
    $('warn').innerHTML = w.join('<br>');
    document.querySelectorAll('#spd button').forEach(function (b) { b.classList.toggle('on', +b.dataset.s === S.speed); });
    $('auto').classList.toggle('on', S.autofeed); $('light').classList.toggle('on', S.light); $('light').textContent = S.light ? '💡 Işık' : '🌙 Gece';
  }
  document.querySelectorAll('#spd button').forEach(function (b) { b.onclick = function () { S.speed = +b.dataset.s; hud(); persist(); }; });
  document.querySelectorAll('#foods button').forEach(function (b) { b.onclick = function () { S.food_t = b.dataset.f; document.querySelectorAll('#foods button').forEach(function (x) { x.classList.toggle('on', x === b); }); }; });
  $('water').onclick = function () { S.Q = Math.min(100, S.Q + 30); S.food = S.food.filter(function (f) { return !f.rest; }); for (var i = 0; i < 30; i++) bubble(rand(0, W), rand(surfY, sandBase), rand(1, 3)); note('💧 Suyun %30\'u değiştirildi', true); hud(); persist(); };
  $('clean').onclick = function () { S.A = S.A * .35; wipe = 1; note('🧽 Cam temizlendi', true); hud(); persist(); };
  $('auto').onclick = function () { S.autofeed = !S.autofeed; toast(S.autofeed ? '⏲️ Otomatik yemlik açık: her ay yem atar' : '⏲️ Otomatik yemlik kapalı: beslemeyi unutma'); hud(); persist(); };
  $('light').onclick = function () { S.light = !S.light; hud(); persist(); };
  var wipe = 0;

  function togglePop(open) { $('pop-snd').hidden = open === undefined ? !$('pop-snd').hidden : !open; }
  $('snd').onclick = function (e) { e.stopPropagation(); togglePop(); };
  document.addEventListener('pointerdown', function (e) { if (!e.target.closest('#pop-snd, #snd')) togglePop(false); });
  $('snd-on').onclick = function () { soundOn(!SND.on); };
  ['genel', 'muzik', 'efekt', 'ortam'].forEach(function (k) { var el = $('v-' + k); el.value = SND[k]; el.oninput = function () { SND[k] = +el.value; if (!SND.on) soundOn(true); else applySound(); }; });
  if (SND.on) { SND.on = false; var resume = function () { soundOn(true); window.removeEventListener('pointerdown', resume, true); }; window.addEventListener('pointerdown', resume, true); }

  var intro = $('intro');
  function enter(snd) { intro.classList.add('hide'); save('akv.intro2', 1); if (snd) soundOn(true); }
  $('enter').onclick = function () { enter(false); };
  $('enter-snd').onclick = function () { enter(true); };
  if (load('akv.intro2', 0)) intro.classList.add('hide');

  /* ---------------- pointer ---------------- */
  function hitCreature(x, y) {
    for (var i = S.cr.length - 1; i >= 0; i--) {
      var c = S.cr[i], s = c.s, L = c.L * s;
      if (c.def.kind === 'fish') { var hh = c.def.eel ? L * .12 : L * (c.look.h || .4) * .5; if (Math.abs(x - c.x) < L * .6 + 5 && Math.abs(y - c.y) < hh + 6) return c; }
      else if (Math.abs(x - c.x) < L * .6 + 6 && y < c.y + 6 && y > c.y - L * .7 - 6) return c;
    }
    return null;
  }
  function hitEdit(x, y) {
    var i;
    for (i = S.decor.length - 1; i >= 0; i--) { var d = S.decor[i], D = DC[d.t], b = sandTop(d.x) + 4; if (Math.abs(x - d.x) < D.w * d.s * .55 && y > b - D.h * d.s - 6 && y < b + 8) return { kind: 'decor', o: d }; }
    for (i = S.plants.length - 1; i >= 0; i--) {
      var p = S.plants[i], P = PL[p.t];
      if (P.floating) { if (Math.abs(y - surfY) < 12 && Math.abs(x - p.x) < 30 + (p.cnt || 0)) return { kind: 'plant', o: p }; continue; }
      var base = EPIPHYTE[p.t] ? ground(p.x) : sandTop(p.x), top = base - Math.max(30, (base - surfY) * P.h * (.25 + .75 * p.h));
      var hw = P.carpet ? (p.w || 40) / 2 : 22;
      if (Math.abs(x - p.x) < hw && y > top && y < base + 8) return { kind: 'plant', o: p };
    }
    return null;
  }
  cv.addEventListener('pointermove', function (e) {
    mouse.x = e.clientX; mouse.y = e.clientY; mouse.on = true;
    if (drag) { var nx = clamp(mouse.x + drag.ox, 10, W - 10); drag.o.x = nx; return; }
    if (S.mode === 'duzenle') cv.className = S.place ? 'place' : hitEdit(mouse.x, mouse.y) ? 'grab' : '';
    else cv.className = hitCreature(mouse.x, mouse.y) ? 'pointer' : '';
    var now = performance.now();
    if (now - (S.lastPop || 0) > 40) for (var i = 0; i < S.bubbles.length; i++) { var b = S.bubbles[i]; if (!b.dead && b.r > 2 && Math.hypot(b.x - mouse.x, b.y - mouse.y) < b.r + 5) { popBubble(b); S.lastPop = now; break; } }
  });
  cv.addEventListener('pointerleave', function () { mouse.on = false; hover = null; $('tip').classList.remove('show'); });
  cv.addEventListener('pointerdown', function (e) {
    var x = e.clientX, y = e.clientY; mouse.x = x; mouse.y = y; mouse.on = true;
    if (S.mode === 'duzenle') {
      if (S.place) {
        if (S.place.kind === 'plant') { var p = { id: S.nextId++, t: S.place.t, x: x, h: .35, seed: Math.floor(rand(1, 1e9)) }; if (PL[p.t].carpet) p.w = 50; if (PL[p.t].floating) p.cnt = 12; S.plants.push(p); }
        else S.decor.push({ id: S.nextId++, t: S.place.t, x: x, s: 1, seed: Math.floor(rand(1, 1e9)), flip: Math.random() < .5 });
        ring(x, y, 30); persist();
        if (!e.shiftKey) { /* keep the tool selected for placing several; Esc or click card again to stop */ }
        return;
      }
      var h = hitEdit(x, y);
      S.sel = h; drawerRender();
      if (h) { drag = { o: h.o, ox: h.o.x - x }; cv.className = 'grabbing'; try { cv.setPointerCapture(e.pointerId); } catch (er) {} }
      return;
    }
    var c = hitCreature(x, y);
    if (c) { S.info = c; drawer.hidden = false; drawerRender(); return; }
    dropFood(x, S.food_t);
  });
  window.addEventListener('pointerup', function () { if (drag) { drag = null; cv.className = ''; persist(); } });
  window.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT') return;
    if (e.key === 'Escape') { if (S.place || S.sel) { S.place = null; S.sel = null; drawerRender(); } else setMode('izle'); }
    if ((e.key === 'Delete' || e.key === 'Backspace') && S.sel) { var arr = S.sel.kind === 'plant' ? S.plants : S.decor; arr.splice(arr.indexOf(S.sel.o), 1); S.sel = null; drawerRender(); persist(); }
    if (e.key === ' ' && e.target === document.body) { e.preventDefault(); S.speed = S.speed ? 0 : 1; hud(); }
  });
  function popBubble(b) {
    b.dead = true; ring(b.x, b.y, b.r * 3 + 6);
    var m = PENTA[clamp(Math.floor((1 - (b.y - surfY) / (sandBase - surfY)) * 10), 0, 9)] + 12;
    sfx(function (t0) { Ses.note(m, t0, { type: 'muzikkutusu', vel: .22, ch: 'efekt', rev: .45 }); });
  }
  window.addEventListener('resize', resize);
  window.addEventListener('beforeunload', persist);
  document.addEventListener('visibilitychange', function () { if (document.hidden) persist(); });

  /* ---------------- frame ---------------- */
  var RAYS = []; for (var ri = 0; ri < 6; ri++) RAYS.push({ x: Math.random(), w: rand(60, 160), sp: rand(.15, .35), ph: rand(0, TAU) });
  var lastT = performance.now(), frameN = 0, emitT = 0, hudT = 0, saveT = 0;

  function loop(now) {
    var dtMs = Math.min(100, now - lastT), dt = Math.min(3, dtMs / 16.667); lastT = now; frameN++;
    S.time = now / 1000;
    var t = S.time, i;
    sim(dtMs / 1000 * S.speed / 60);
    music();

    // motion
    for (i = 0; i < S.cr.length; i++) {
      var c = S.cr[i]; c.s = .6 + .4 * c.z;
      if (c.def.kind === 'fish') updFish(c, dt, t); else if (c.def.kind === 'shrimp') updShrimp(c, dt, t); else updSnail(c, dt, t);
    }
    for (i = S.food.length - 1; i >= 0; i--) {
      var f = S.food[i];
      if (!f.rest) {
        var age = t - f.born, vy = f.t === 'pul' ? (age < 3 ? .02 : .18) : .6;
        f.x += Math.sin(t * 2 + i) * (f.t === 'pul' ? .15 : .05) * dt; f.y += vy * dt;
        var gy = ground(f.x) - 2; if (f.y >= gy) { f.y = gy; f.rest = t; }
      } else if (t - f.rest > (f.t === 'pul' ? 30 : 60)) S.food.splice(i, 1);
    }
    emitT -= dt;
    if (emitT <= 0) {
      emitT = rand(4, 9);
      S.decor.forEach(function (d) {
        var b = sandTop(d.x);
        if (d.t === 'havatasi') bubble(d.x + rand(-4, 4), b - 6, rand(1.2, 4));
        if ((d.t === 'testi' || d.t === 'sandik') && Math.random() < .02) for (var k = 0; k < 5; k++) bubble(d.x + (d.t === 'testi' ? DC.testi.w * d.s * .45 * (d.flip ? -1 : 1) : 0), b - 20 - k * 7, rand(2, 5));
      });
    }
    for (i = S.bubbles.length - 1; i >= 0; i--) {
      var b = S.bubbles[i];
      if (b.dead) { S.bubbles.splice(i, 1); continue; }
      b.y -= (.5 + b.r * .12) * dt; b.x += Math.sin(t * 3 + b.ph) * .25 * dt;
      if (b.y < surfY + 2) { S.bubbles.splice(i, 1); ring(b.x, surfY + 1, b.r * 4); if (SND.on && Ses.ctx && SND.ortam > 0 && Math.random() < .3) Ses.bubble(Ses.now(), b.r / 3, 'ortam', .05 + b.r * .01); }
    }
    for (i = S.rings.length - 1; i >= 0; i--) { var r = S.rings[i]; r.r += dt; r.life = r.r / r.max; if (r.life >= 1) S.rings.splice(i, 1); }
    for (i = S.dying.length - 1; i >= 0; i--) { var dd = S.dying[i]; dd.dead += .004 * dt; dd.y -= .15 * dt; if (dd.dead >= 1) S.dying.splice(i, 1); }

    draw(t);
    hudT -= dtMs; if (hudT <= 0) { hudT = 400; hud(); if (S.info) drawerRender(); }
    saveT -= dtMs; if (saveT <= 0) { saveT = 5000; persist(); }
    requestAnimationFrame(loop);
  }

  function draw(t) {
    var i;
    g.drawImage(bgL, 0, 0);
    if (S.light) RAYS.forEach(function (ry) {
      var x = ry.x * W + Math.sin(t * ry.sp + ry.ph) * 40, a = .05 + .04 * Math.sin(t * ry.sp * 1.7 + ry.ph);
      var gr = g.createLinearGradient(0, surfY, 0, sandBase); gr.addColorStop(0, 'rgba(255,255,230,' + a + ')'); gr.addColorStop(1, 'rgba(255,255,230,0)');
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - ry.w / 2, surfY); g.lineTo(x + ry.w / 2, surfY); g.lineTo(x + ry.w * 1.1 + 120, sandBase); g.lineTo(x - ry.w * .3 + 120, sandBase); g.closePath(); g.fill();
    });
    var push = function (p) { var tgt = 0; if (mouse.on && S.mode !== 'duzenle') { var dx = p.x - mouse.x; if (Math.abs(dx) < 90 && mouse.y > surfY) tgt = (dx > 0 ? 1 : -1) * (90 - Math.abs(dx)) * .5; } p.push = (p.push || 0) + (tgt - (p.push || 0)) * .06; return p.push; };
    S.plants.forEach(function (p) { if (!EPIPHYTE[p.t] && !PL[p.t].carpet && !PL[p.t].floating) R.plant(g, p, t, sandTop(p.x) + 4, push(p), H, surfY); });
    g.drawImage(sandL, 0, 0);
    if (S.light) {
      if (frameN % 2 === 0 || frameN < 3) caustics(t);
      g.save(); g.beginPath(); g.moveTo(0, H); for (var sx = 0; sx <= W; sx += 16) g.lineTo(sx, sandTop(sx) - 2); g.lineTo(W, H); g.closePath(); g.clip();
      g.globalAlpha = .5; g.drawImage(cc, 0, sandBase - 40, cc.width * CS, cc.height * CS); g.globalAlpha = 1; g.restore();
    }
    S.plants.forEach(function (p) { if (PL[p.t].carpet) R.plant(g, p, t, sandTop(p.x) + 4, 0, H, surfY); });
    S.decor.forEach(function (d) { R.decor(g, d, sandTop(d.x) + 4, t, S.sel && S.sel.o === d); });
    S.plants.forEach(function (p) { if (EPIPHYTE[p.t]) R.plant(g, p, t, ground(p.x) + 3, push(p), H, surfY); });
    if (S.A > 15) { // algae fuzz on decor tops
      g.fillStyle = 'rgba(70,110,30,' + Math.min(.5, (S.A - 15) / 120) + ')';
      S.decor.forEach(function (d) { var D = DC[d.t], b = sandTop(d.x) + 4; for (var k = -4; k <= 4; k++) { var xx = d.x + k * D.w * d.s * .1, ty = R.decorTop(d, xx, b); if (ty !== null) { g.beginPath(); g.arc(xx, ty + 1, 3, 0, TAU); g.fill(); } } });
    }
    S.eggs.forEach(function (e) { R.eggs(g, e, t); });
    if (S.sel && S.sel.kind === 'plant') { var sp0 = S.sel.o; g.strokeStyle = 'rgba(255,200,120,.9)'; g.setLineDash([5, 4]); g.beginPath(); g.arc(sp0.x, (EPIPHYTE[sp0.t] ? ground(sp0.x) : sandTop(sp0.x)) - 6, 16, 0, TAU); g.stroke(); g.setLineDash([]); }

    // creatures far -> near, food in between
    var list = S.cr.concat(S.dying).sort(function (a, b) { return a.z - b.z; }), foodDone = false;
    for (i = 0; i < list.length; i++) {
      var c = list[i];
      if (!foodDone && c.z > .5) { drawFood(t); foodDone = true; }
      var A = (.6 + .4 * Math.min(1, c.z / .5)) * (c.dead != null && c.dead > 0 ? 1 - c.dead : 1) * (c.buried ? .0 : 1);
      if (A <= .01) continue;
      if (c.def.kind === 'fish') R.fish(g, c, t, A); else if (c.def.kind === 'shrimp') R.shrimp(g, c, t, A); else R.snail(g, c, t, A);
    }
    if (!foodDone) drawFood(t);
    S.plants.forEach(function (p) { if (PL[p.t].floating) R.plant(g, p, t, 0, 0, H, surfY); });

    S.bubbles.forEach(function (b) {
      g.strokeStyle = 'rgba(230,255,255,.6)'; g.lineWidth = 1; g.fillStyle = 'rgba(255,255,255,.08)';
      g.beginPath(); g.arc(b.x, b.y, b.r, 0, TAU); g.fill(); g.stroke();
      g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.arc(b.x - b.r * .35, b.y - b.r * .35, b.r * .25, 0, TAU); g.fill();
    });
    g.strokeStyle = 'rgba(220,255,255,.55)'; g.lineWidth = 2; g.beginPath();
    for (var x = 0; x <= W; x += 10) { var y = surfY + Math.sin(x * .02 + t * 1.4) * 2 + Math.sin(x * .053 - t) * 1.2; x ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    var rg = g.createLinearGradient(0, surfY, 0, surfY + 26); rg.addColorStop(0, 'rgba(255,255,255,.14)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, surfY, W, 26);
    S.rings.forEach(function (r) { if (r.r <= 0) return; var a = (1 - r.life) * .6; g.strokeStyle = 'rgba(230,255,250,' + a + ')'; g.lineWidth = 1.4 * (1 - r.life) + .4; g.beginPath(); if (Math.abs(r.y - surfY) < 6) g.ellipse(r.x, r.y, r.r, r.r * .25, 0, 0, TAU); else g.arc(r.x, r.y, r.r, 0, TAU); g.stroke(); });
    g.textAlign = 'center'; g.font = '20px sans-serif';
    S.dying.forEach(function (c) { g.globalAlpha = Math.max(0, 1 - c.dead * 1.4); g.fillText('🕊️', c.x, c.y - 20 - c.dead * 40); });
    g.globalAlpha = 1;

    // water condition: murk + algae on the glass
    if (S.Q < 70) { g.fillStyle = 'rgba(110,100,40,' + ((70 - S.Q) / 70 * .28) + ')'; g.fillRect(0, surfY, W, sandBase - surfY + 60); }
    if (S.A > 10) {
      g.fillStyle = 'rgba(70,140,40,' + (S.A / 100 * .22) + ')'; g.fillRect(0, surfY, W, H - surfY);
      var ga = Math.min(.6, (S.A - 10) / 90 * .7);
      glassSpots.forEach(function (s, k) { if (k / glassSpots.length < S.A / 100) { g.fillStyle = 'rgba(60,120,30,' + ga + ')'; g.beginPath(); g.arc(s[0], s[1], s[2], 0, TAU); g.fill(); } });
    }
    if (wipe > 0) { g.fillStyle = 'rgba(255,255,255,' + wipe * .25 + ')'; g.fillRect(W * (1 - wipe) - 80, surfY, 160, H); wipe -= .02; }
    if (!S.light) {
      g.fillStyle = 'rgba(4,10,32,.58)'; g.fillRect(0, 0, W, H);
      var mg = g.createRadialGradient(W * .5, surfY, 0, W * .5, surfY, H * .9); mg.addColorStop(0, 'rgba(120,150,255,.16)'); mg.addColorStop(1, 'rgba(120,150,255,0)');
      g.fillStyle = mg; g.fillRect(0, 0, W, H);
      S.cr.forEach(function (c) { if (c.sp === 'tetra' && (c.look.pat === 'neon' || c.look.pat === 'kardinal')) R.fish(g, c, t, .9, true); });
    }
    var vg = g.createLinearGradient(0, 0, W, 0);
    vg.addColorStop(0, 'rgba(0,0,0,.28)'); vg.addColorStop(.06, 'rgba(0,0,0,0)'); vg.addColorStop(.94, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.28)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(255,255,255,.035)'; g.fillRect(W * .08, 0, 26, H); g.fillRect(W * .08 + 34, 0, 8, H);

    // placement ghost
    if (S.mode === 'duzenle' && S.place && mouse.on) {
      g.globalAlpha = .55;
      if (S.place.kind === 'plant') R.plant(g, { t: S.place.t, x: mouse.x, h: .6, seed: 42, w: 60, cnt: 20 }, t, (EPIPHYTE[S.place.t] ? ground(mouse.x) : sandTop(mouse.x)) + 4, 0, H, surfY);
      else R.decor(g, { t: S.place.t, x: mouse.x, s: 1, seed: 42 }, sandTop(mouse.x) + 4, t);
      g.globalAlpha = 1;
    }
    // hover tooltip
    var tip = $('tip');
    if (mouse.on && S.mode !== 'duzenle') {
      var hv = hitCreature(mouse.x, mouse.y);
      if (hv) { if (hover !== hv) { tip.innerHTML = '<b>' + esc(hv.name) + '</b> ' + sexIcon(hv.sex) + ' <small>' + hv.def.e + ' ' + hv.def.n + ' · ' + stageName(hv.stage) + ' · ' + ageStr(hv.age) + '</small>'; hover = hv; } tip.style.left = hv.x + 'px'; tip.style.top = (hv.y - hv.L * hv.s * .5) + 'px'; tip.classList.add('show'); }
      else if (hover) { hover = null; tip.classList.remove('show'); }
    } else if (hover) { hover = null; tip.classList.remove('show'); }
  }
  function drawFood(t) {
    S.food.forEach(function (f) {
      var a = f.rest ? Math.min(1, ((f.t === 'pul' ? 30 : 60) - (t - f.rest)) / 4) : 1;
      g.globalAlpha = Math.max(0, a); g.fillStyle = f.c;
      g.beginPath(); if (f.t === 'pul') g.ellipse(f.x, f.y, f.r * 1.3, f.r * .7, f.x, 0, TAU); else g.arc(f.x, f.y, f.r, 0, TAU); g.fill();
    });
    g.globalAlpha = 1;
  }

  /* ---------------- start ---------------- */
  W = innerWidth; H = innerHeight;
  resize();
  restore();
  applySound(); hud();
  requestAnimationFrame(loop);
})();
