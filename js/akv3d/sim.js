/* Akvaryum 3D: simülasyon motoru (grafikten bağımsız).
   Zaman adımı saat cinsinden. Çözünmüş maddeler kütle (mg) olarak tutulur, derişim = kütle / hacim.
   Azot döngüsü: NH4 -> NO2 (x2.56) -> NO3 (x1.348). KH, nitrifikasyonla tüketilir. */
import { TANKS, SUBSTRATES, EQUIP, FOODS, PINCH, PLANTS, DECOR, SIZES, SPECIES, TAP_DEFAULT } from './katalog.js';

const HOUR = 3600e3, DAY = 24 * HOUR;
const rnd = (a, b) => a + Math.random() * (b - a);
const rint = (a, b) => Math.floor(rnd(a, b + 1));
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const sround = x => { const f = Math.floor(x); return f + (Math.random() < x - f ? 1 : 0); };
const pick = a => a[Math.floor(Math.random() * a.length)];
export const util = { rnd, rint, clamp, HOUR, DAY };

// ------------------------------------------------------------------ geometri
export function geo(S) {
  const T = TANKS[S.tank.size];
  const d = S.substrate.depth;
  const waterTop = T.H - 2.5;
  return { L: T.L, W: T.W, H: T.H, d, waterTop, area: T.L * T.W / 100, Vn: T.L * T.W * (waterTop - d) / 1000, subVol: T.L * T.W * d / 1000 };
}
// zemin üst yüksekliği (cm, tank tabanından). z<0 arka. Arkası daha yüksek.
export function subTop(S, x, z) {
  const T = TANKS[S.tank.size], d = S.substrate.depth;
  const back = clamp(0.5 - z / T.W, 0, 1);
  return d * (0.6 + 0.8 * back) + 0.5 * Math.sin(x * 0.11 + 1.3) + 0.35 * Math.sin(x * 0.27 + z * 0.2);
}

// ------------------------------------------------------------------ yeni durum
let NEXT = 1;
function nid(S) { return S.nextId++; }

export function newState(opt = {}) {
  const now = opt.t || Date.now();
  const S = {
    v: 1, t: now, created: now, nextId: 1,
    tank: { size: opt.size || 't60', bg: opt.bg || 'siyah' },
    tap: { ...TAP_DEFAULT },
    substrate: { type: opt.substrate || 'kum', depth: opt.depth || 5, placed: now, nutr: { N: 0, P: 0, K: 0, Fe: 0 }, nh4: 0, tabs: [] },
    water: { vol: 0, temp: 20, o2: 8, co2: 1, turb: 0, green: 0, m: {} },
    bact: { A: .003, N: .003 },
    det: { sub: 0, filt: 0, col: 0 },
    gut: { tan: 0, po4: 0 },
    food: [], eggs: [],
    algae: { diatom: 0, gsa: 0, hair: 0, bba: 0, cyano: 0 },
    equip: [], plants: [], decor: [], animals: [], colonies: [], leaves: [],
    tests: [], log: [],
    d: {}, flags: {}, blackoutUntil: 0, lastChange: null, warnAt: {}
  };
  const g = geo(S);
  const tap = S.tap;
  S.water.vol = g.Vn;
  S.water.temp = 20;
  S.water.m = { tan: 0, no2: 0, no3: tap.no3 * g.Vn, po4: tap.po4 * g.Vn, k: tap.k * g.Vn, fe: 0, kh: tap.kh * g.Vn, gh: tap.gh * g.Vn, cl: 0, tannin: 0, doc: .5 * g.Vn, salt: 0, ich: 0, ab: 0, carbon: 0 };
  S.water.bind = 0;
  setSubstrate(S, S.substrate.type, true);
  return S;
}

function setSubstrate(S, type, fresh) {
  const sd = SUBSTRATES[type], g = geo(S);
  S.substrate.type = type;
  S.substrate.placed = S.t;
  S.substrate.nutr = { N: 0, P: 0, K: 0, Fe: 0 };
  if (sd.nutr) for (const k in sd.nutr) S.substrate.nutr[k] = sd.nutr[k] * g.subVol;
  S.substrate.nh4 = (sd.nh4 || 0) * g.subVol;
  if (!fresh) { S.water.turb = Math.min(1, S.water.turb + .6); S.det.col += S.det.sub; S.det.sub = 0; }
}

// ------------------------------------------------------------------ yardımcı hesaplar
const conc = (S, k) => S.water.m[k] / S.water.vol;
export function chem(S) {
  const w = S.water, V = w.vol;
  const kh = Math.max(w.m.kh / V, 0.05), gh = w.m.gh / V;
  const tannin = w.m.tannin / V;
  let ph = 7 + Math.log10(3 * kh / Math.max(w.co2, 0.3)) - 0.35 * tannin / (1 + kh / 2);
  if (S.substrate.type === 'soil') { const sb = .35 * Math.exp(-(S.t - S.substrate.placed) / DAY / 400); ph = ph * (1 - sb) + 6.5 * sb; }
  ph = clamp(ph, 4.5, 8.8);
  const T = w.temp;
  const pKa = 0.09018 + 2729.92 / (T + 273.15);
  const tan = w.m.tan / V;
  const bound = S.t < (w.bindUntil || 0) ? Math.min(tan, 1) : 0;
  const nh3 = (tan - bound * 0.9) / (1 + Math.pow(10, pKa - ph));
  return { ph, kh, gh, tan, nh3, no2: w.m.no2 / V, no3: w.m.no3 / V, po4: w.m.po4 / V, k: w.m.k / V, fe: w.m.fe / V, cl: w.m.cl / V, tannin, doc: w.m.doc / V,
    salt: w.m.salt / V, ich: w.m.ich / V, ab: w.m.ab / V, carbon: w.m.carbon / V, o2: w.o2, co2: w.co2, temp: T };
}

export function equipOf(S, cat) { return S.equip.filter(e => EQUIP[e.type].cat === cat); }
const has = (S, cat) => S.equip.some(e => EQUIP[e.type].cat === cat && e.on !== false);

export function roomTemp(t) {
  const d = new Date(t), m = d.getMonth(), h = d.getHours() + d.getMinutes() / 60;
  const base = [20.5, 20.5, 21, 22, 23.5, 25.5, 27.5, 27.5, 25.5, 23, 21.5, 20.5][m];
  return base + 1.3 * Math.sin(2 * Math.PI * (h - 12) / 24);
}
export function tapTemp(t) { return [9, 9, 11, 14, 17, 20, 22, 22, 20, 17, 13, 10][new Date(t).getMonth()]; }

// ışık: 0..1 (30 dk rampa), program saatleri yerel saat
export function lightState(S, t = S.t) {
  const L = equipOf(S, 'light')[0];
  if (!L || L.on === false) return { frac: 0, moon: false, par30: 0, on: false };
  const d = new Date(t), h = d.getHours() + d.getMinutes() / 60 + d.getSeconds() / 3600;
  const on = L.start ?? 10, off = L.end ?? 18, ramp = .5;
  let f = 0;
  if (off > on) {
    if (h >= on && h < off) f = Math.min(1, (h - on) / ramp, (off - h) / ramp);
  } else if (h >= on || h < off) { // gece yarısını aşan program
    const sinceOn = h >= on ? h - on : h + 24 - on, toOff = h < off ? off - h : off + 24 - h;
    f = Math.min(1, sinceOn / ramp, toOff / ramp);
  }
  if (t < S.blackoutUntil) f = 0;
  f = clamp(f, 0, 1);
  return { frac: f, moon: !!L.moon && f === 0, par30: EQUIP[L.type].par * (L.dim ?? 100) / 100, on: f > 0 };
}
export function photoperiod(S) {
  const L = equipOf(S, 'light')[0];
  if (!L || L.on === false) return 0;
  const on = L.start ?? 10, off = L.end ?? 18;
  return off > on ? off - on : off + 24 - on;
}

function floatCover(S) {
  const g = geo(S); let a = 0;
  for (const p of S.plants) if (PLANTS[p.sp].place === 'yuzen') a += p.b * PLANTS[p.sp].w * PLANTS[p.sp].w * 6;
  return clamp(a / (g.L * g.W), 0, 1);
}
// zemin üstü belli yükseklikte PAR
export function parAt(S, hAbove, ls) {
  ls = ls || lightState(S);
  if (!ls.frac) return 0;
  const g = geo(S);
  const dist = Math.max(4, g.H + 3 - (g.d + hAbove));
  let par = ls.par30 * ls.frac * Math.pow(30 / dist, 1.3);
  const c = S.d.cover ?? floatCover(S);
  par *= (1 - .85 * c);
  par *= Math.exp(-2.2 * S.water.green * dist / 30) * (1 - .3 * Math.min(1, S.water.m.tannin / S.water.vol)) * (1 - .4 * S.water.turb);
  return par;
}

export function filterStats(S) {
  let flow = 0, bio = 0, mech = 0, agit = 0, suck = 0, onCount = 0;
  const air = has(S, 'air');
  for (const e of equipOf(S, 'filter')) {
    const d = EQUIP[e.type];
    if (e.on === false || (d.needsAir && !air)) continue;
    const lvl = S.water.vol / geo(S).Vn;
    if (e.type === 'askifiltre' && lvl < .86) continue; // seviye düşük: emiş havada
    const f = d.flow / (1 + (e.clog || 0));
    flow += f; mech += d.mech * f; agit += (d.agit || 0); suck = Math.max(suck, d.suck); onCount++;
  }
  for (const e of equipOf(S, 'filter')) bio += EQUIP[e.type].bio;
  if (has(S, 'prefilter')) suck *= .1;
  return { flow, bio, mech: flow ? mech / flow : 0, agit, suck, on: onCount > 0 };
}
export function bioCap(S) {
  const g = geo(S), sd = SUBSTRATES[S.substrate.type];
  const fs = filterStats(S);
  let sub = g.area * .15 * sd.bio * (S.substrate.depth / 5);
  for (const d of S.decor) sub += (DECOR[d.sp].bio || 0) * SIZES[d.size].k * 1.5;
  return { filt: fs.bio, sub, total: fs.bio + sub, ff: fs.bio / (fs.bio + sub || 1) };
}

export function speciesMass(sp, cm) {
  const d = SPECIES[sp];
  let k = .008;
  if (d.kind === 'shrimp') k = .005; else if (d.kind === 'snail') k = .025;
  else if (d.body?.disc) k = .02; else if (d.body?.eel) k = .0025; else if ((d.body?.h || .3) > .4) k = .012;
  return k * cm * cm * cm;
}
function adultSize(a) { const d = SPECIES[a.sp]; let s = d.cm; const sd = d.sexDim?.[a.sex]; if (sd?.scale) s *= Math.pow(sd.scale, .5); return s * a.gk; }
function isAdult(S, a) { return (S.t - a.born) / DAY >= SPECIES[a.sp].mature; }

export function coverIndex(S) {
  let c = 0;
  for (const p of S.plants) {
    const P = PLANTS[p.sp];
    if (P.form === 'moss') c += p.b * .25;
    else if (P.place === 'yuzen') c += p.b * (P.roots ? .06 : .02);
    else if (P.form === 'stem') c += p.b * .06 * (p.stems || 1);
    else if (P.form === 'carpet' || P.form === 'grass') c += p.b * .02;
    else c += p.b * .03;
  }
  for (const d of S.decor) c += (DECOR[d.sp].cave || 0) * .1 + (DECOR[d.sp].kind === 'wood' ? .05 : 0);
  return clamp(c * 50 / geo(S).Vn, 0, 1);
}

// ------------------------------------------------------------------ log
export function log(S, m, k = 'info', agg) {
  if (agg) {
    const A = S.d.agg || (S.d.agg = {});
    const e = A[agg.key];
    if (e && S.t - e.entry.t < (agg.win || 12) * HOUR && S.log.includes(e.entry)) { e.n += agg.n || 1; e.entry.m = agg.fmt(e.n); e.entry.t = S.t; return; }
    const entry = { t: S.t, m: agg.fmt(agg.n || 1), k };
    A[agg.key] = { t0: S.t, n: agg.n || 1, entry };
    S.log.push(entry); if (S.log.length > 300) S.log.splice(0, S.log.length - 300);
    if (S.onLog) S.onLog(entry);
    return;
  }
  S.log.push({ t: S.t, m, k });
  if (S.log.length > 300) S.log.splice(0, S.log.length - 300);
  if (S.onLog) S.onLog({ t: S.t, m, k });
}
function warnOnce(S, key, hours, m, k = 'warn') {
  if (S.t - (S.warnAt[key] || 0) < hours * HOUR) return;
  S.warnAt[key] = S.t; log(S, m, k);
}

// ------------------------------------------------------------------ ekleme / çıkarma
export function addEquip(S, type) {
  const d = EQUIP[type];
  const single = ['light', 'heater', 'co2', 'thermo', 'lid', 'uv', 'feeder', 'dropchecker', 'skimmer', 'prefilter', 'fan', 'air'];
  if (single.includes(d.cat)) S.equip = S.equip.filter(e => EQUIP[e.type].cat !== d.cat);
  const e = { id: nid(S), type, on: true, added: S.t };
  if (d.cat === 'heater') e.set = 25;
  if (d.cat === 'light') { e.start = 10; e.end = 18; e.dim = 100; e.moon = false; }
  if (d.cat === 'co2') { e.bps = 1.5; e.refill = S.t; }
  if (d.cat === 'filter') e.clog = 0;
  if (d.cat === 'feeder') { e.times = [9, 19]; e.food = 'pul'; e.pinch = 'az'; e.last = S.t; }
  if (d.cat === 'filter' && S.equip.filter(x => EQUIP[x.type].cat === 'filter').length === 0) {
    // yeni filtre: yalnızca kendi süngerindeki az bakteriyle gelir
  }
  S.equip.push(e);
  log(S, d.n + ' takıldı.');
  return e;
}
export function removeEquip(S, id) {
  const i = S.equip.findIndex(e => e.id === id); if (i < 0) return;
  const e = S.equip[i], d = EQUIP[e.type];
  if (d.cat === 'filter') {
    const bc = bioCap(S); const frac = d.bio / (bc.total || 1);
    S.bact.A *= 1 - frac * .9; S.bact.N *= 1 - frac * .9;
    S.det.col += e.clog * 200;
    if (frac > .3) log(S, d.n + ' söküldü. Bakterilerin büyük kısmı onunla gitti, amonyak sıçrayabilir.', 'warn');
  }
  S.equip.splice(i, 1);
  log(S, d.n + ' söküldü.');
}

export function addPlant(S, sp, pos, opt = {}) {
  const P = PLANTS[sp];
  const p = { id: nid(S), sp, b: opt.b ?? (P.place === 'yuzen' ? .5 : .35), health: opt.health ?? .85, planted: S.t, x: pos.x, z: pos.z, y: pos.y ?? null, ry: pos.ry ?? rnd(0, 6.28),
    parent: pos.parent ?? null, lx: pos.lx, ly: pos.ly, lz: pos.lz, stems: P.form === 'stem' ? (opt.stems || 3) : 1, hgt: P.form === 'stem' ? (opt.hgt || P.h * .35) : 0, melt: 0, seed: Math.random() };
  if (P.melt && !opt.noMelt && Math.random() < P.melt) p.melt = 1;
  if (P.place === 'epifit' && !p.parent) p.buried = true;
  S.plants.push(p);
  if (!opt.quiet) {
    log(S, P.n + ' eklendi.' + (p.buried ? ' Dikkat: rizomu zemine gömülürse çürür, taşa ya da köke bağla.' : ''), p.buried ? 'warn' : 'info');
    if (!opt.tc && Math.random() < .25 && !S.colonies.some(c => SPECIES[c.sp].pest)) {
      const sp2 = Math.random() < .6 ? 'boynuz' : 'mts';
      addColony(S, sp2, 0, rint(1, 3), { silent: true });
      S.flags.hitchhiker = S.t;
    }
  }
  return p;
}
export function removePlant(S, id, toDet = false) {
  const i = S.plants.findIndex(p => p.id === id); if (i < 0) return;
  const p = S.plants[i];
  if (toDet) S.det.sub += plantMass(p) * .5;
  S.plants.splice(i, 1);
  return p;
}
export function plantMass(p) { const P = PLANTS[p.sp]; return Math.max(30, P.w * Math.max(P.h, 2) * 3) * p.b * (P.form === 'stem' ? (p.stems || 1) / 3 : 1); }

export function addDecor(S, sp, size, pos) {
  const d = { id: nid(S), sp, size: size || 'm', x: pos.x, z: pos.z, y: pos.y ?? null, ry: pos.ry ?? rnd(0, 6.28), seed: Math.floor(Math.random() * 1e6), added: S.t };
  S.decor.push(d);
  log(S, DECOR[sp].n + ' yerleştirildi.');
  if (DECOR[sp].fuzz) S.flags.fuzz = S.t;
  return d;
}
export function removeDecor(S, id) {
  const i = S.decor.findIndex(d => d.id === id); if (i < 0) return;
  const d = S.decor[i];
  // üstüne bağlı bitkiler zemine düşer
  for (const p of S.plants) if (p.parent === id) { p.parent = null; p.y = null; if (PLANTS[p.sp].place === 'epifit') p.buried = true; }
  S.decor.splice(i, 1);
  return d;
}

function newAnimal(S, sp, v, sex, ageDays, extra = {}) {
  const d = SPECIES[sp];
  const a = { id: nid(S), sp, v: v ?? 0, sex: sex || (Math.random() < .5 ? 'm' : 'f'), born: S.t - ageDays * DAY, size: 0, stomach: .5, reserve: .8, health: 1, stress: .2,
    ich: 0, finrot: 0, preg: null, sperm: 0, nextSpawn: S.t + rnd(5, 20) * DAY, dead: null, gk: rnd(.9, 1.08), tol: rnd(.7, 1.35), seed: Math.random(), ...extra };
  const adult = adultSize(a);
  a.size = ageDays >= d.mature * 1.5 ? adult : clamp(adult * (0.15 + 0.85 * (1 - Math.exp(-2.3 * ageDays / (d.mature * 1.5)))), .3, adult);
  return a;
}
// alım: mağazadan genç yetişkin
export function addAnimals(S, sp, v, count, sexMode = 'mix', opt = {}) {
  const d = SPECIES[sp];
  if (d.colony) return addColony(S, sp, v, count, opt);
  const added = [];
  for (let i = 0; i < count; i++) {
    let sex = sexMode === 'm' ? 'm' : sexMode === 'f' ? 'f' : (i % 2 ? 'f' : 'm');
    if (sexMode === 'mix' && d.breed === 'canli') sex = i % 3 === 0 ? 'm' : 'f';
    const age = opt.age ?? d.mature * rnd(.9, 1.4);
    const a = newAnimal(S, sp, v, sex, age);
    a.stress = opt.acclimate === false ? .8 : .45;
    if (opt.acclimate === false) a.shock = 1;
    if (Math.random() < .07 && d.kind === 'fish') { a.ich = .05; S.flags.ich = S.t; } // mağazadan beyaz benek
    if (d.breed === 'canli' && sex === 'f' && Math.random() < .6) { a.sperm = 3; a.preg = S.t - rnd(0, d.gest * .8) * DAY; }
    S.animals.push(a); added.push(a);
  }
  if (!opt.silent) log(S, `${count} ${d.n} eklendi.` + (opt.acclimate === false ? ' Alıştırmadan konuldu, stres yüksek.' : ''));
  return added;
}
export function addColony(S, sp, v, count, opt = {}) {
  const d = SPECIES[sp];
  let c = S.colonies.find(c => c.sp === sp && c.v === (v ?? 0));
  if (!c) { c = { id: nid(S), sp, v: v ?? 0, adults: 0, juv: [], berried: [], stomach: .5, reserve: .8, health: 1, stress: .2, seed: Math.random() }; S.colonies.push(c); }
  c.adults += count;
  if (!opt.silent) log(S, `${count} ${d.n} eklendi.`);
  return c;
}
export function colonyCount(c) { return c.adults + c.juv.reduce((s, j) => s + j.n, 0); }
export function removeAnimal(S, id) { const i = S.animals.findIndex(a => a.id === id); if (i >= 0) return S.animals.splice(i, 1)[0]; }
export function removeColony(S, id, n) {
  const c = S.colonies.find(c => c.id === id); if (!c) return;
  if (n == null || n >= colonyCount(c)) { S.colonies = S.colonies.filter(x => x !== c); return; }
  let r = n;
  const take = Math.min(c.adults, r); c.adults -= take; r -= take;
  for (const j of c.juv) { const t = Math.min(j.n, r); j.n -= t; r -= t; }
  c.juv = c.juv.filter(j => j.n > 0);
}

// ------------------------------------------------------------------ bakım işlemleri
export function feed(S, food, pinch = 'az', mgOverride) {
  const F = FOODS[food];
  const mg = mgOverride ?? PINCH[pinch].mg;
  if (F.slow) S.food.push({ f: food, mg, loc: 'bot', age: 0, slow: F.slow, left: mg });
  else S.food.push({ f: food, mg, loc: F.float > 0 ? 'top' : 'col', age: 0 });
  S.lastFeed = S.t;
  if (S.onFeed) S.onFeed(food, mg);
  return mg;
}
export function dailyNeed(S) {
  let m = 0;
  for (const a of S.animals) if (!a.dead) m += speciesMass(a.sp, a.size);
  for (const c of S.colonies) m += speciesMass(c.sp, SPECIES[c.sp].cm) * colonyCount(c) * .7;
  return m * 5; // mg / gün (vücut ağırlığının ~%0,5'i kadar kuru yem)
}

function mixIn(S, Vadd, tempIn, conditioner, ro = 0) {
  const w = S.water, tap = S.tap, k = 1 - ro;
  w.temp = (w.temp * w.vol + tempIn * Vadd) / (w.vol + Vadd);
  w.m.no3 += tap.no3 * k * Vadd; w.m.po4 += tap.po4 * k * Vadd; w.m.k += tap.k * k * Vadd;
  w.m.kh += tap.kh * k * Vadd; w.m.gh += tap.gh * k * Vadd;
  if (!conditioner) w.m.cl += tap.cl * k * Vadd;
  w.co2 = (w.co2 * w.vol + 8 * k * Vadd) / (w.vol + Vadd); // musluk suyu CO2 bakımından zengin
  w.o2 = (w.o2 * w.vol + 9 * Vadd) / (w.vol + Vadd);
  w.vol += Vadd;
}
export function waterChange(S, frac, opt = {}) {
  const w = S.water, g = geo(S);
  const out = w.vol * frac;
  const keep = 1 - out / w.vol;
  for (const k in w.m) w.m[k] *= keep;
  w.vol -= out; w.green *= keep; w.turb *= keep;
  S.det.col *= keep;
  S.food = S.food.filter(f => f.loc === 'bot' || Math.random() > frac);
  const before = w.temp;
  if (opt.vacuum) {
    const sd = SUBSTRATES[S.substrate.type];
    const eff = sd.pebble ? .6 : .35;
    S.det.sub *= 1 - eff * Math.min(1, frac * 3);
    S.food = S.food.filter(f => f.loc !== 'bot' || f.slow);
    S.algae.cyano *= .6;
    if (S.substrate.type === 'soil') S.water.turb = Math.min(1, S.water.turb + .15);
  }
  const tin = opt.tempMatch === false ? tapTemp(S.t) : before + rnd(-.3, .3);
  if (opt.conditioner) { w.m.cl = 0; w.bindUntil = S.t + DAY; }
  mixIn(S, g.Vn - w.vol, tin, !!opt.conditioner, opt.ro || 0);
  S.lastChange = { t: S.t, frac, dT: w.temp - before };
  const shock = Math.abs(w.temp - before);
  if (shock > 3) for (const a of S.animals) if (!a.dead) { const d = SPECIES[a.sp]; a.shock = Math.min(1, (a.shock || 0) + shock / 8); a.health -= (shock - 3) * .04 * (d.sens || 1) * (a.tol || 1); if (a.health <= 0) die(S, a, 'sıcaklık şoku'); }
  log(S, `%${Math.round(frac * 100)} su değiştirildi${opt.vacuum ? ', dip sifonlandı' : ''}${opt.conditioner ? '' : ' (su düzenleyici kullanılmadı!)'}.` + (Math.abs(w.temp - before) > 1.5 ? ` Sıcaklık ${(w.temp - before).toFixed(1)} °C değişti.` : ''), opt.conditioner ? 'good' : 'warn');
}
export function topOff(S, conditioner = true) {
  const g = geo(S), add = g.Vn - S.water.vol;
  if (add < .05) return 0;
  if (conditioner) S.water.m.cl = Math.max(0, S.water.m.cl - S.tap.cl * add);
  mixIn(S, add, S.water.temp - .5, conditioner);
  log(S, `${add.toFixed(1)} L su eklenerek seviye tamamlandı.`);
  return add;
}
export function scrapeGlass(S) {
  S.algae.gsa *= .35; S.algae.diatom *= .3; S.algae.hair *= .9;
  S.det.col += 20;
  log(S, 'Camlar silindi.', 'good');
}
export function cleanFilter(S, id, method = 'tank') {
  const e = S.equip.find(e => e.id === id); if (!e) return;
  const bc = bioCap(S), frac = EQUIP[e.type].bio / (bc.total || 1);
  const kill = method === 'musluk' ? .85 : method === 'tank' ? .12 : 0;
  S.bact.A *= 1 - frac * kill; S.bact.N *= 1 - frac * kill;
  S.det.filt *= .1; e.clog = 0; e.cleaned = S.t;
  log(S, EQUIP[e.type].n + (method === 'musluk' ? ' musluk suyunda yıkandı. Bakterilerin çoğu öldü!' : ' tank suyunda çalkalanarak temizlendi.'), method === 'musluk' ? 'bad' : 'good');
}
export function trimPlant(S, id, opt = {}) {
  const p = S.plants.find(p => p.id === id); if (!p) return;
  const P = PLANTS[p.sp], g = geo(S);
  let cut = 0;
  if (P.form === 'stem') {
    const target = opt.toH ?? (g.waterTop - g.d) * .45;
    if (p.hgt > target) { cut = p.hgt - target; const f = cut / p.hgt; const lost = p.b * f; p.b -= lost * .7; p.hgt = target; p.stems = Math.min(8, (p.stems || 1) + 1); }
    if (opt.replant && cut > 6) {
      const n = Math.max(1, Math.min(3, Math.floor(cut / 8)));
      for (let i = 0; i < n; i++) addPlant(S, p.sp, { x: clamp(p.x + rnd(-6, 6), -g.L / 2 + 3, g.L / 2 - 3), z: clamp(p.z + rnd(-4, 4), -g.W / 2 + 3, g.W / 2 - 3) }, { b: .25, hgt: Math.min(cut, 12), quiet: true, tc: true, noMelt: true });
      log(S, `${P.n} budandı, ${n} uç yeniden dikildi.`, 'good'); return;
    }
  } else if (P.place === 'yuzen') { p.b *= .4; }
  else if (P.form === 'carpet' || P.form === 'grass' || P.form === 'moss') { p.b = Math.max(.3, p.b * .65); }
  else { p.b = Math.max(.3, p.b * .75); p.health = Math.min(1, p.health + .1); }
  log(S, P.n + ' budandı.', 'good');
}
export function blackout(S, days = 3) { S.blackoutUntil = S.t + days * DAY; log(S, `${days} günlük karartma başladı. Işık kapalı kalacak.`); }

export function dose(S, add, n = 1) {
  const w = S.water, g = geo(S), V = g.Vn;
  switch (add) {
    case 'duzenleyici': w.m.cl = 0; w.bindUntil = S.t + DAY; break;
    case 'bakteri': S.bact.A += .02 * V * n; S.bact.N += .02 * V * n; break;
    case 'amonyak': w.m.tan += 2 * V * n; break;
    case 'sivigubre': w.m.no3 += 2 * V * n; w.m.po4 += .2 * V * n; w.m.k += 3 * V * n; w.m.fe += .1 * V * n; break;
    case 'demir': w.m.fe += .1 * V * n; break;
    case 'potasyum': w.m.k += 5 * V * n; break;
    case 'koktablet': S.substrate.tabs.push({ t: S.t, N: 400, P: 60, K: 300, Fe: 20 }); break;
    case 'sivikarbon': w.m.carbon += 1 * V * n; break;
    case 'phdusur': w.m.kh = Math.max(0, w.m.kh - 1 * V * n); break;
    case 'phyukselt': w.m.kh += 1 * V * n; break;
    case 'mineral': w.m.gh += 2 * V * n; break;
    case 'badem': S.leaves.push({ t: S.t, x: rnd(-.3, .3), z: rnd(-.3, .3), seed: Math.random() }); break;
    case 'tuz': w.m.salt += 1 * V * n; break;
    case 'ichilac': w.m.ich += 1 * V * n; break;
    case 'antibiyotik': w.m.ab += 1 * V * n; break;
  }
  log(S, (n > 1 ? n + ' doz ' : '') + ({ duzenleyici: 'Su düzenleyici', bakteri: 'Bakteri kültürü', amonyak: 'Amonyak', sivigubre: 'Sıvı gübre', demir: 'Demir', potasyum: 'Potasyum', koktablet: 'Kök tableti', sivikarbon: 'Sıvı karbon', phdusur: 'pH düşürücü', phyukselt: 'pH yükseltici', mineral: 'GH minerali', badem: 'Hint bademi yaprağı', tuz: 'Akvaryum tuzu', ichilac: 'Beyaz benek ilacı', antibiyotik: 'Antibakteriyel ilaç' }[add]) + ' eklendi.');
}
export function refillCO2(S) { const e = equipOf(S, 'co2')[0]; if (e) { e.refill = S.t; log(S, 'CO2 yenilendi.'); } }
export function removeEggs(S) { const n = S.eggs.filter(e => e.loc === 'glass').length; S.eggs = S.eggs.filter(e => e.loc !== 'glass'); if (n) log(S, 'Camdaki salyangoz yumurtaları alındı.'); }

// test kiti: renk skalasına yuvarlanmış okumalar
const STEPS = { tan: [0, .25, .5, 1, 2, 4, 8], no2: [0, .25, .5, 1, 2, 5], no3: [0, 5, 10, 20, 40, 80, 160], po4: [0, .25, .5, 1, 2, 5, 10] };
function nearest(arr, v) { let b = arr[0]; for (const x of arr) if (Math.abs(x - v) < Math.abs(b - v)) b = x; return b; }
export function testWater(S) {
  const c = chem(S);
  const n = v => v * rnd(.9, 1.1);
  const ph = c.ph < 7.4 ? Math.round(n(c.ph) * 5) / 5 : Math.round(n(c.ph) * 5) / 5;
  const r = { t: S.t, ph: clamp(ph, 6, 8.8), tan: nearest(STEPS.tan, n(c.tan)), no2: nearest(STEPS.no2, n(c.no2)), no3: nearest(STEPS.no3, n(c.no3)), po4: nearest(STEPS.po4, n(c.po4)),
    kh: Math.round(c.kh), gh: Math.round(c.gh), o2: Math.round(c.o2), tds: Math.round(c.gh * 17.8 * 1.3 + c.no3 * .8 + c.salt * 900 + 20) };
  S.tests.push(r); if (S.tests.length > 80) S.tests.shift();
  log(S, 'Su testi yapıldı.');
  return r;
}

// ------------------------------------------------------------------ simülasyon adımı
export function step(S, dt) {
  // dt saat; büyük adımları böl
  while (dt > 1e-9) { const h = Math.min(dt, .25); tick(S, h); dt -= h; }
}

function tick(S, dt) {
  const g = geo(S), w = S.water, m = w.m;
  S.t += dt * HOUR;
  const ls = lightState(S);
  S.d.light = ls;
  const tf = Math.pow(2, (w.temp - 25) / 10);
  const fs = filterStats(S);
  const bc = bioCap(S);
  S.d.cover = floatCover(S);
  S.d.fs = fs; S.d.bc = bc;
  const turnover = fs.flow / w.vol;
  S.d.turnover = turnover;

  // --- sıcaklık
  const Troom = roomTemp(S.t) - (has(S, 'fan') ? 2.5 : 0);
  const lid = has(S, 'lid');
  const C = w.vol * 1.163;
  const kLoss = (1 + 0.05 * w.vol) * (lid ? .75 : 1) * (has(S, 'fan') ? 1.5 : 1);
  let P = 0;
  const heater = equipOf(S, 'heater')[0];
  S.d.heatOn = false;
  if (heater && heater.on !== false) { const hp = clamp(kLoss * (heater.set - Troom) + (heater.set - w.temp) * C / 0.5, 0, EQUIP[heater.type].watt); P += hp; S.d.heatOn = hp > EQUIP[heater.type].watt * .15; }
  const L = equipOf(S, 'light')[0];
  if (L) P += EQUIP[L.type].watt * .25 * ls.frac;
  P += fs.flow > 0 ? 1.5 : 0;
  w.temp += (P - kLoss * (w.temp - Troom)) / C * dt;

  // --- buharlaşma
  const evap = .0008 * g.area * (1 + Math.max(0, w.temp - Troom) / 5) * (lid ? .3 : 1) * (has(S, 'fan') ? 2 : 1) * dt;
  w.vol = Math.max(g.Vn * .5, w.vol - evap);
  if (w.vol / g.Vn < .88) warnOnce(S, 'evap', 48, `Su seviyesi düştü (%${Math.round(w.vol / g.Vn * 100)}). Eksilen suyu tamamla.`);

  // --- gaz alışverişi
  const kg = (0.05 + turnover * .006 + fs.agit + (has(S, 'air') ? .6 : 0) + (has(S, 'skimmer') ? .12 : 0)) * (lid ? .8 : 1) * (1 - .5 * S.d.cover);
  S.d.kg = kg;
  const T = w.temp;
  const o2sat = 14.6 - .39 * T + .007 * T * T;
  let dO2 = kg * (o2sat - w.o2), dCO2 = kg * (1.4 - w.co2); // mg/L/h

  // CO2 enjeksiyonu
  const co2e = equipOf(S, 'co2')[0];
  if (co2e && co2e.on !== false) {
    let inj = 0;
    if (EQUIP[co2e.type].diy) inj = 55 * Math.exp(-(S.t - co2e.refill) / DAY / 9);
    else {
      const hh = new Date(S.t).getHours() + new Date(S.t).getMinutes() / 60;
      const st = (L?.start ?? 10) - 1, en = (L?.end ?? 18) - 1;
      const on = en > st ? hh >= st && hh < en : hh >= st || hh < en;
      if (on && S.t >= S.blackoutUntil) inj = (co2e.bps ?? 1.5) * 160;
    }
    dCO2 += inj / w.vol;
    S.d.co2inj = inj;
  } else S.d.co2inj = 0;

  const c0 = chem(S);
  const ph = c0.ph;
  // --- nitrifikasyon
  const pf = clamp((ph - 5.8) / 1, 0, 1), o2f = w.o2 / (w.o2 + 1);
  const filtActive = fs.on ? 1 : 0;
  const effK = (1 - bc.ff) + bc.ff * filtActive;
  const tanc = m.tan / w.vol;
  const rA = S.bact.A * effK * tanc / (tanc + .4) * tf * pf * o2f;
  const x = Math.min(m.tan, rA * dt);
  m.tan -= x; m.no2 += x * 2.56; m.kh = Math.max(0, m.kh - x * .311);
  dO2 -= x * 2.67 / w.vol / dt;
  const no2c = m.no2 / w.vol;
  const inhib = 1 / (1 + c0.nh3 / 1.2);
  const rN = S.bact.N * effK * no2c / (no2c + .4) * tf * pf * o2f * inhib;
  const y = Math.min(m.no2, rN * dt);
  m.no2 -= y; m.no3 += y * 1.348;
  dO2 -= y * .35 / w.vol / dt;
  // bakteri büyümesi / ölümü
  const cap = bc.total * 2.5;
  const kill = c0.cl * .6 + c0.ab * .02 + (ph < 6 ? (6 - ph) * .01 : 0);
  S.bact.A += (0.03 * x / dt * (1 - S.bact.A / cap) - .0015 * S.bact.A - kill * S.bact.A) * dt;
  S.bact.N += (0.034 * y / dt * (1 - S.bact.N / cap) - .0013 * S.bact.N - kill * S.bact.N) * dt;
  // filtre uzun süre kapalıysa içindeki bakteriler boğulur
  if (!fs.on && equipOf(S, 'filter').length) { S.d.filtOff = (S.d.filtOff || 0) + dt; if (S.d.filtOff > 6) { S.bact.A -= S.bact.A * bc.ff * .03 * dt; S.bact.N -= S.bact.N * bc.ff * .03 * dt; } }
  else S.d.filtOff = 0;
  S.bact.A = Math.max(.002, S.bact.A); S.bact.N = Math.max(.002, S.bact.N);

  // --- zemin: aqua soil amonyak salımı, KH emme; mercan KH verme
  const sub = S.substrate, sd = SUBSTRATES[sub.type];
  const subAge = (S.t - sub.placed) / DAY;
  if (sub.nh4 > 0) { const r = sub.nh4 * .0025 * dt; sub.nh4 -= r; m.tan += r; }
  if (sd.khSink && ph > 6.6) m.kh = Math.max(0, m.kh - .06 * g.subVol * Math.exp(-subAge / 150) * (c0.kh / (c0.kh + 1)) * dt);
  if (sd.khSource && ph < 8) { const r = .02 * g.subVol * (8.1 - ph) * dt; m.kh += r; m.gh += r * 1.2; }
  for (const d of S.decor) {
    const D = DECOR[d.sp], k = SIZES[d.size].k, age = (S.t - d.added) / DAY;
    if (D.kh) { m.kh += D.kh * k * dt * (c0.kh < 12 ? 1 : 0); m.gh += (D.gh || 0) * k * dt; }
    if (D.tannin) m.tannin += D.tannin * k * .0018 * g.Vn * Math.exp(-age / 40) * dt;
  }
  for (const lf of S.leaves) { const age = (S.t - lf.t) / DAY; m.tannin += .006 * g.Vn * Math.exp(-age / 7) * dt; m.kh = Math.max(0, m.kh - .0006 * g.Vn * Math.exp(-age / 7) * dt); if (age > 21) S.det.sub += 50; }
  S.leaves = S.leaves.filter(lf => (S.t - lf.t) / DAY <= 21);
  m.tannin *= Math.exp(-.0012 * dt);
  // klor uçar, ilaçlar bozunur
  m.cl *= Math.exp(-(.08 + kg * .3) * dt);
  m.fe *= Math.exp(-.03 * dt);
  m.ich *= Math.exp(-.012 * dt); m.ab *= Math.exp(-.01 * dt); m.carbon *= Math.exp(-.03 * dt);
  if (has(S, 'uv')) { m.fe *= Math.exp(-.01 * dt); w.green *= Math.exp(-.06 * dt); m.ich *= 1; }

  // --- organik madde
  const kd = .01 * tf;
  const dec = (S.det.sub + S.det.filt + S.det.col) * kd * dt;
  const decSub = S.det.sub * kd * dt;
  S.det.sub -= S.det.sub * kd * dt; S.det.filt -= S.det.filt * kd * dt; S.det.col -= S.det.col * kd * dt;
  m.tan += dec * .06; m.po4 += dec * .012; m.doc += dec * .15;
  dO2 -= dec * 1 / w.vol / dt; dCO2 += dec * 1.3 / w.vol / dt;
  // askıdaki parçacıklar çöker ya da filtreye takılır
  const capt = Math.min(1, turnover * fs.mech * .5 * dt);
  const toF = S.det.col * capt, settle = S.det.col * Math.min(1, .4 * dt);
  S.det.col -= toF + settle; S.det.filt += toF; S.det.sub += settle;
  for (const e of equipOf(S, 'filter')) { const D = EQUIP[e.type]; e.clog = S.det.filt / (D.bio * 120 + 200) * (D.bio / (fs.bio || 1)); }
  m.doc *= Math.exp(-.003 * dt);
  // bakteri bulanıklığı
  const docc = m.doc / w.vol;
  w.turb = clamp(w.turb + (Math.max(0, docc - 4) * .004 + (subAge < 14 ? .002 : 0) - .015 * w.turb) * dt, 0, 1);
  // bağırsak havuzu: boşaltım
  const gt = S.gut.tan * Math.min(1, .25 * dt), gp = S.gut.po4 * Math.min(1, .25 * dt);
  S.gut.tan -= gt; S.gut.po4 -= gp; m.tan += gt; m.po4 += gp;

  // --- yem hareketi ve çürüme
  for (const f of S.food) {
    const F = FOODS[f.f];
    f.age += dt;
    if (f.slow) { const r = Math.min(f.left, f.mg / f.slow * dt); f.left -= r; f.avail = (f.avail || 0) + r; m.gh += r * .002; continue; }
    if (f.loc === 'top') { if (Math.random() < Math.min(1, dt * 60 / Math.max(F.float * 4, 1))) f.loc = 'col'; }
    else if (f.loc === 'col' && !F.liquid) { if (Math.random() < Math.min(1, dt * (F.part > 1 ? 8 : 3))) f.loc = 'bot'; }
    const rot = (F.live ? (f.age > 8 ? .04 : 0) : .03 * F.rot) * tf * (f.loc === 'bot' ? 1 : .5);
    const r = f.mg * Math.min(1, rot * dt);
    f.mg -= r; S.det.sub += r * .8; m.doc += r * .2;
  }
  S.food = S.food.filter(f => f.slow ? f.left > .5 || (f.avail || 0) > .5 : f.mg > .3);

  // --- canlılar: beslenme
  feedAnimals(S, dt, ls);

  // --- canlılar: metabolizma ve sağlık
  const cIdx = coverIndex(S);
  S.d.coverIdx = cIdx;
  const ctx = animalContext(S, c0, cIdx);
  for (const a of S.animals) animalTick(S, a, dt, c0, tf, ctx, ls);
  for (const c of S.colonies) colonyTick(S, c, dt, c0, tf, ctx);
  // solunum
  let resp = 0;
  for (const a of S.animals) if (!a.dead) resp += speciesMass(a.sp, a.size) * (SPECIES[a.sp].kind === 'fish' ? .25 : .15);
  for (const c of S.colonies) resp += speciesMass(c.sp, SPECIES[c.sp].cm) * colonyCount(c) * .15;
  resp *= tf;
  dO2 -= resp / w.vol; dCO2 += resp * 1.375 / w.vol;
  // ölü bedenler çürür
  for (const a of S.animals) if (a.dead) {
    const age = (S.t - a.dead) / HOUR;
    const ms = speciesMass(a.sp, a.size) * 1000 * .2; // mg kuru
    const r = ms / 60 * dt; S.det.sub += r * .5; m.tan += r * .08; m.doc += r * .1;
    if (age > 72) a.gone = true;
  }
  const goneN = S.animals.filter(a => a.gone);
  if (goneN.length) { for (const a of goneN) if (!a.eaten && !a.jumped && a.cause) log(S, null, 'warn', { key: 'rot', fmt: n => `${n > 1 ? n + ' ceset' : 'Bir ceset'} çürüyüp dağıldı. Ölü canlıları hemen çıkarmak gerekir.` }); S.animals = S.animals.filter(a => !a.gone); }

  // --- yumurtalar
  for (const e of S.eggs) if (S.t >= e.hatch && !e.done) {
    e.done = true;
    const d = SPECIES[e.sp];
    const n = e.n;
    if (n <= 0) continue;
    if (d.kind === 'snail') { for (let i = 0; i < n; i++) S.animals.push(newAnimal(S, e.sp, e.v, Math.random() < .5 ? 'm' : 'f', 1)); log(S, `${n} ${d.n} yavrusu yumurtadan çıktı.`, 'good'); }
    else { for (let i = 0; i < n; i++) { const fry = newAnimal(S, e.sp, pick(e.vs || [e.v]), Math.random() < .5 ? 'm' : 'f', 0); fry.size = .3; fry.reserve = .6; S.animals.push(fry); } log(S, `${n} ${d.n} yavrusu yumurtadan çıktı.`, 'good'); }
  }
  S.eggs = S.eggs.filter(e => !e.done);

  // --- bitkiler
  plantsTick(S, dt, c0, tf, ls, g);
  for (const p of S.plants) dO2 += (p._o2 || 0) / w.vol, dCO2 -= (p._co2 || 0) / w.vol;

  // --- yosun
  algaeTick(S, dt, c0, ls, turnover, subAge);

  // gaz değişimini uygula
  w.o2 = clamp(w.o2 + dO2 * dt, 0, 22);
  w.co2 = clamp(w.co2 + dCO2 * dt, .3, 120);

  // --- otomatik yemlik
  const fd = equipOf(S, 'feeder')[0];
  if (fd && fd.on !== false) {
    const prev = new Date(S.t - dt * HOUR), now = new Date(S.t);
    for (const h of fd.times || []) {
      const at = new Date(now); at.setHours(h, 0, 0, 0);
      if (at > prev && at <= now) { feed(S, fd.food, fd.pinch); }
    }
  }

  // --- günlük izler (CO2 dalgalanması, sıcaklık düşüşü, pH değişimi)
  const hr = S.d.hist || (S.d.hist = { co2: [], temp: [], ph: [], at: 0 });
  if (S.t - hr.at >= HOUR) {
    hr.at = S.t; if (ls.frac > .5) { hr.co2.push(w.co2); if (hr.co2.length > 12) hr.co2.shift(); } hr.temp.push(w.temp); hr.ph.push(ph);
    for (const k of ['temp', 'ph']) if (hr[k].length > 24) hr[k].shift();
    S.d.co2Range = hr.co2.length > 2 ? Math.max(...hr.co2) - Math.min(...hr.co2) : 0;
    S.d.tempDrop = Math.max(...hr.temp.slice(-12)) - w.temp;
    S.d.phSwing = Math.abs(hr.ph[0] - ph);
  }
  // uyarılar
  const c1 = c0;
  if (c1.nh3 > .05) warnOnce(S, 'nh3', 24, 'Balıklar huzursuz, solungaçları kızarmış görünüyor. Amonyak olabilir.', 'bad');
  if (w.o2 < 3.5) warnOnce(S, 'o2', 12, 'Balıklar yüzeyde hava yutuyor. Oksijen düşük.', 'bad');
  if (w.co2 > 35) warnOnce(S, 'co2', 12, 'Balıklar yüzeyde nefes nefese. CO2 çok yüksek olabilir.', 'bad');
  if (S.det.filt > 0 && equipOf(S, 'filter').some(e => e.clog > .8)) warnOnce(S, 'clog', 72, 'Filtre akışı azaldı, tıkanıyor. Temizlik zamanı.');
  if (heater && Math.abs(w.temp - heater.set) > 2.5 && S.t - (heater.added || 0) > 12 * HOUR) warnOnce(S, 'heat', 24, 'Isıtıcı ayarlanan sıcaklığa ulaşamıyor.');
  if (w.green > .4) warnOnce(S, 'green', 96, 'Su yeşile döndü (yeşil su).', 'warn');
  if (S.algae.cyano > .35) warnOnce(S, 'cyano', 96, 'Zeminde mavi-yeşil, kaygan bir tabaka var (siyanobakteri).', 'warn');
  if (S.algae.hair > .4) warnOnce(S, 'hair', 96, 'Saç yosunu yayılıyor.', 'warn');
  if (S.algae.bba > .35) warnOnce(S, 'bba', 120, 'Taşlarda ve yaprak kenarlarında siyah püsküller (siyah sakal yosunu).', 'warn');
  if (S.algae.diatom > .35) warnOnce(S, 'diatom', 120, 'Cam ve yapraklarda kahverengi bir toz tabakası var (diatom).');
  if (S.algae.gsa > .4) warnOnce(S, 'gsa', 120, 'Camda sert yeşil noktalar çoğaldı.');
  const pests = S.colonies.filter(c => SPECIES[c.sp].pest).reduce((s, c) => s + colonyCount(c), 0);
  if (pests > 60) warnOnce(S, 'pest', 168, 'Salyangoz sayısı patladı. Fazla yem veriyor olabilirsin.', 'warn');
  if (S.flags.hitchhiker && S.t - S.flags.hitchhiker > 12 * DAY && pests > 0) { S.flags.hitchhiker = 0; log(S, 'Camda minik salyangozlar fark ettin. Bitkilerle birlikte gelmiş olmalılar.'); }
}

// ------------------------------------------------------------------ beslenme
const ACCESS = {
  top: { top: 1, mid: .8, all: .9, bottom: .08, shrimp: 0, snail: .03 },
  col: { top: .7, mid: 1, all: 1, bottom: .35, shrimp: .15, snail: 0 },
  bot: { top: .15, mid: .35, all: .7, bottom: 1, shrimp: 1, snail: 1 }
};
function consumers(S, ls) {
  const out = [];
  const night = ls.frac === 0;
  for (const a of S.animals) {
    if (a.dead) continue;
    const d = SPECIES[a.sp];
    const ms = speciesMass(a.sp, a.size);
    const zone = d.kind === 'fish' ? d.zone : d.kind;
    let act = 1;
    if (d.nocturnal) act = night ? 1.2 : .35; else if (night) act = .25;
    if (a.health < .3) act *= .3;
    out.push({ ref: a, d, mass: ms, cap: 15 * ms, zone, act, fry: a.size < Math.max(1, d.cm * .25) });
  }
  for (const c of S.colonies) {
    const d = SPECIES[c.sp], n = colonyCount(c);
    if (!n) continue;
    const ms = speciesMass(c.sp, d.cm) * n * .7;
    out.push({ ref: c, d, mass: ms, cap: 15 * ms, zone: d.kind, act: night ? 1 : .8, colony: true });
  }
  return out;
}
function feedAnimals(S, dt, ls) {
  const cs = consumers(S, ls);
  if (!cs.length) return;
  for (const f of S.food) {
    const F = FOODS[f.f];
    const avail = f.slow ? (f.avail || 0) : f.mg;
    if (avail <= 0) continue;
    let W = 0;
    const wants = cs.map(c => {
      let pref = c.d.eats[f.f] || 0;
      if (c.fry && !c.colony) pref = F.fry ? 1 : F.part <= 1 ? .5 : (F.part <= 2 ? .15 : 0);
      if (c.d.scavenger && f.loc === 'bot') pref = Math.max(pref, .4);
      const acc = ACCESS[f.loc][c.zone] ?? .5;
      const appetite = Math.max(0, 1 - c.ref.stomach);
      const want = appetite * c.cap * 4 * dt * pref * acc * c.act;
      W += want; return want;
    });
    if (W <= 0) continue;
    const k = Math.min(1, avail / W);
    let eaten = 0;
    cs.forEach((c, i) => {
      const got = wants[i] * k; if (got <= 0) return;
      c.ref.stomach = Math.min(1.2, c.ref.stomach + got / c.cap);
      c.ref.reserve = Math.min(1, c.ref.reserve + got / (c.mass * 70));
      c.ref.lastAte = S.t;
      eaten += got;
      S.gut.tan += got * F.prot * .16 * .7 * 1.286;
      S.gut.po4 += got * F.P * .6 * 3.07;
      S.det.sub += got * .22;
    });
    if (f.slow) f.avail -= eaten; else f.mg -= eaten;
  }
  // yosun, biyofilm ve çürüntüden beslenenler
  const g = geo(S), A = S.algae;
  const algaeMass = (A.diatom + A.gsa * .5 + A.hair + A.bba * .3) * 30 * g.area;
  const biofilm = .02 * g.area * Math.min(1, (S.t - S.created) / DAY / 30) * (1 + S.plants.length * .05);
  for (const c of cs) {
    const al = c.d.algae || 0;
    if (!al && !c.d.scavenger && !c.fry) continue;
    const appetite = Math.max(0, 1 - c.ref.stomach);
    if (appetite <= 0) continue;
    let want = appetite * c.cap * .3 * dt * c.act;
    let got = 0;
    if (al) { const g1 = Math.min(want * al, algaeMass * .02 * dt + biofilm * dt * al); got += g1; grazeAlgae(S, c, g1); }
    if (c.d.scavenger && S.det.sub > 0) { const g2 = Math.min(want * .25, S.det.sub * .01 * dt); got += g2; S.det.sub -= g2; }
    if (c.colony || c.d.kind !== 'fish') got += biofilm * dt * .3 * Math.min(1, c.mass / 2);
    else if (c.fry) got += biofilm * dt * .05 * (S.d.coverIdx || 0);
    c.ref.stomach = Math.min(1.2, c.ref.stomach + got / c.cap);
    c.ref.reserve = Math.min(1, c.ref.reserve + got / (c.mass * 70));
  }
}
function grazeAlgae(S, c, mg) {
  const g = geo(S), A = S.algae, k = mg / (30 * g.area);
  const d = c.d;
  if (d.gsaEater) A.gsa = Math.max(0, A.gsa - k * .8);
  if (d.hairEater || d.bbaEater || d.sp === 'moli') A.hair = Math.max(0, A.hair - k * 1.2);
  if (d.bbaEater) A.bba = Math.max(0, A.bba - k * .6);
  A.diatom = Math.max(0, A.diatom - k * 1.5);
  A.gsa = Math.max(0, A.gsa - k * .1);
}

// ------------------------------------------------------------------ canlı bağlamı
function animalContext(S, c, cover) {
  const ctx = { bySp: {}, nippers: 0, fryEaters: 0, shrimpEaters: 0, bigShrimpEaters: 0, assassins: 0, bettaMales: 0, gouramiMales: 0, cmSum: 0, predators: [] };
  for (const a of S.animals) {
    if (a.dead) continue;
    const d = SPECIES[a.sp];
    (ctx.bySp[a.sp] = ctx.bySp[a.sp] || []).push(a);
    if (a.size > d.cm * .5) {
      if (d.nipper) ctx.nippers++;
      ctx.fryEaters += (d.eatsFry || 0);
      ctx.shrimpEaters += (d.eatsShrimplet || 0);
      if ((d.predator || 0) && a.size >= d.cm * .7) ctx.predators.push(a);
      if (d.cm >= 8 && (d.eatsShrimplet || 0) > .5) ctx.bigShrimpEaters += 1;
    }
    if (d.snailEater) ctx.assassins++;
    if (a.sp === 'beta' && a.sex === 'm') ctx.bettaMales++;
    if (a.sp === 'cucegurami' && a.sex === 'm') ctx.gouramiMales++;
    if (d.kind === 'fish') ctx.cmSum += a.size;
  }
  ctx.stock = ctx.cmSum / geo(S).Vn; // cm balık / litre
  ctx.cover = cover;
  return ctx;
}

function envDamage(S, d, c, a) {
  // saatlik hasar (0..), sebep
  let dmg = 0, why = null;
  const sens = (d.sens || 1) * (a.tol || 1);
  const add = (v, w) => { if (v > 0) { dmg += v; if (!why || v > why[1]) why = [w, v]; } };
  add(Math.max(0, c.nh3 - .03) * .25 * sens, 'amonyak zehirlenmesi');
  add(Math.max(0, c.no2 / (1 + c.salt * 3) - .5) * .015 * sens, 'nitrit zehirlenmesi');
  add(Math.max(0, c.no3 - 80) * .0003 * sens, 'yüksek nitrat');
  const o2need = d.labyrinth ? 1.2 : d.kind === 'snail' ? 2 : 3.5;
  add(Math.max(0, o2need - c.o2) * .04, 'oksijensizlik');
  add(Math.max(0, c.co2 - 30) * .004 * sens * (d.labyrinth ? .3 : 1), 'aşırı CO2');
  const [tmin, tmax] = d.temp;
  const dev = c.temp < tmin - 2 ? tmin - 2 - c.temp : c.temp > tmax + 2 ? c.temp - tmax - 2 : 0;
  add(dev * .003 * sens * (dev > 4 ? 5 : 1), c.temp < tmin ? 'soğuk su' : 'aşırı sıcak');
  const [pmin, pmax] = d.ph;
  const pdev = c.ph < pmin - .2 ? pmin - .2 - c.ph : c.ph > pmax + .2 ? c.ph - pmax - .2 : 0;
  add(pdev * .002 * sens, 'uygunsuz pH');
  if ((S.d.phSwing || 0) > .7) add(.006 * sens, 'ani pH değişimi');
  if (d.kind !== 'fish') { const [gmin, gmax] = d.gh; const gdev = c.gh < gmin ? gmin - c.gh : c.gh > gmax ? c.gh - gmax : 0; add(gdev * .0012 * sens, d.kind === 'snail' ? 'kabuk erimesi (GH uygunsuz)' : 'kabuk değiştirememe (GH uygunsuz)'); }
  add(Math.max(0, c.cl - .02) * .25, 'klor');
  if (d.copperDie) add(c.ich * .15, 'ilaç zehirlenmesi');
  if (d.saltHate || d.kind === 'snail' || d.kind === 'shrimp') add(Math.max(0, c.salt - 1.5) * .006, 'tuz');
  if (c.carbon > 2.5 && d.kind === 'shrimp') add((c.carbon - 2.5) * .01, 'sıvı karbon fazlası');
  return { dmg, why: why && why[0] };
}

function animalTick(S, a, dt, c, tf, ctx, ls) {
  if (a.dead) return;
  const d = SPECIES[a.sp];
  const ageD = (S.t - a.born) / DAY;
  const adult = ageD >= d.mature;
  const fry = a.size < Math.max(1, d.cm * .25);
  // sindirim ve rezerv
  a.stomach = Math.max(0, a.stomach - .1 * tf * dt);
  const small = Math.pow(3 / Math.max(a.size, .5), .3);
  a.reserve = Math.max(0, a.reserve - tf * small * (fry ? 2.5 : 1) * (.4 + .6 * a.reserve) * dt / (14 * 24));
  // büyüme
  const L = adultSize(a);
  if (a.size < L) a.size += (2.3 / (d.mature * 24 * 1.5)) * (L - a.size) * (a.reserve > .4 ? 1 : .25) * Math.min(1.3, tf) * dt * (L / Math.max(L - a.size, .01) > 50 ? 0 : 1);
  S.gut.tan += speciesMass(a.sp, a.size) * .008 * tf * dt; // içsel boşaltım

  // stres hedefi
  let st = 0;
  const mates = (ctx.bySp[a.sp] || []).length;
  if (d.school > 1 && mates < d.school) st += .45 * (1 - mates / d.school);
  if (d.shy && ctx.cover < .25) st += .25;
  if (ctx.stock > 1) st += .3 * (ctx.stock - 1);
  if (d.finsLong && ctx.nippers) st += .3;
  if (d.calmWater && (S.d.turnover || 0) > 7) st += .25;
  if (a.sp === 'beta' && a.sex === 'm' && ctx.bettaMales > 1) st += .6;
  if (a.sp === 'cucegurami' && a.sex === 'm' && ctx.gouramiMales > 1) st += .4;
  if (d.sandLike && SUBSTRATES[S.substrate.type].pebble) st += .1;
  if (a.shock) { st += .4 * a.shock; a.shock = Math.max(0, a.shock - .02 * dt); }
  a.stress += (clamp(st, 0, 1) - a.stress) * Math.min(1, .05 * dt);

  // hastalık
  const ichLoad = ctx.ichLoad ?? (ctx.ichLoad = S.animals.reduce((s, x) => s + (x.dead ? 0 : x.ich), 0));
  if (d.kind === 'fish') {
    const cold = (S.d.tempDrop || 0) > 2 ? .002 : 0;
    const present = S.flags.ich && S.t - S.flags.ich < 60 * DAY;
    const pIch = (present ? 1e-4 * a.stress + cold * .5 + ichLoad * .002 : (cold ? 1e-4 : 0) + (a.stress > .5 ? 2e-6 : 0)) * (has(S, 'uv') ? .5 : 1);
    if (a.ich === 0 && Math.random() < pIch * dt) { a.ich = .02; if (!present) S.flags.ich = S.t; }
    if (a.ich > 0) {
      S.flags.ich = Math.max(S.flags.ich || 0, S.t);
      let r = .008 * tf * (.4 + a.stress);
      if (c.ich > .2) r = -.05; else if (c.temp >= 29.5) r = -.02; else if (c.salt >= 2) r = -.012;
      if (a.health > .85 && a.stress < .3) r -= .0045;
      a.ich = clamp(a.ich + r * dt, 0, 1);
      if (a.ich === 0) a.ichCured = S.t;
    }
    const dirty = c.doc > 12 || c.no3 > 60 || c.nh3 > .02;
    const pFr = (dirty ? 5e-4 : 0) * (1 + a.stress * 3) + (d.finsLong && ctx.nippers ? 1e-3 : 0);
    if (a.finrot === 0 && Math.random() < pFr * dt) a.finrot = .02;
    if (a.finrot > 0) { let r = dirty ? .004 : .001; if (c.ab > .2) r = -.03; else if (!dirty && a.stress < .3) r = -.002; a.finrot = clamp(a.finrot + r * dt, 0, 1); }
  }

  // sağlık
  const env = envDamage(S, d, c, a);
  let dmg = env.dmg, why = env.why;
  if (a.reserve < .05) { dmg += .01; why = why || 'açlık'; }
  if (a.ich > .3) { dmg += (a.ich - .3) * .025; why = why || 'beyaz benek'; }
  if (a.finrot > .3) { dmg += (a.finrot - .3) * .012; why = why || 'yüzgeç çürümesi'; }
  if (a.sp === 'beta' && a.sex === 'm' && ctx.bettaMales > 1) { dmg += .004; why = why || 'erkek betaların kavgası'; }
  if (ageD > d.life) { dmg += (ageD - d.life) / d.life * .03; why = why || 'yaşlılık'; }
  if (dmg < .002 && a.reserve > .2) a.health = Math.min(1, a.health + .008 * dt);
  a.health -= dmg * dt * (1 + a.stress * .5);
  a.lastWhy = why;
  if (a.health <= 0) { die(S, a, why || 'bilinmeyen sebep'); return; }

  // zıplama
  if (d.jumper && !has(S, 'lid') && Math.random() < .002 / 24 * d.jumper * dt) { a.dead = S.t; a.gone = true; a.jumped = true; log(S, `Bir ${d.n} akvaryumdan dışarı atladı! Kapak gerekiyor.`, 'bad'); return; }

  // avlanma (büyük balık küçüğü yer)
  for (const p of ctx.predators) {
    if (p === a || p.dead) continue;
    const pd = SPECIES[p.sp];
    if (a.size < p.size / pd.predator && Math.random() < .0015 * dt * (1 - ctx.cover * .6)) { a.dead = S.t; a.gone = true; log(S, null, fry ? 'info' : 'bad', { key: 'eat:' + p.sp + a.sp + fry, fmt: n => `${pd.n} ${n > 1 ? n + ' ' : 'bir '}${d.n}${fry ? ' yavrusu' : ''} yedi.` }); return; }
  }
  // yavru avlanması
  if (fry) {
    const pressure = 1 - Math.exp(-ctx.fryEaters * .35);
    const sizeF = clamp(1 - a.size / Math.max(1.5, d.cm * .4), 0, 1);
    let h = .012 * pressure * (1 - .92 * ctx.cover) * sizeF;
    if (a.size < .8) h += .002 * (S.d.fs?.suck || 0);
    if (Math.random() < h * dt) { a.dead = S.t; a.gone = true; a.eaten = true; S.stats = S.stats || {}; S.stats.fryEaten = (S.stats.fryEaten || 0) + 1; return; }
  }

  // üreme
  if (adult && a.health > .6 && a.reserve > .4 && c.temp >= d.temp[0] && c.temp <= d.temp[1] + 1) breedTick(S, a, d, dt, c, ctx);
}

function die(S, a, why) {
  a.dead = S.t; a.cause = why;
  const d = SPECIES[a.sp];
  const fry = a.size < Math.max(1, d.cm * .25);
  if (fry) { a.gone = true; return; }
  log(S, null, 'bad', { key: 'die:' + a.sp + why, win: 72, fmt: n => `${n > 1 ? n + ' ' + d.n + ' öldü' : 'Bir ' + d.n + ' öldü'} (${why}).` + (d.kind === 'fish' ? (n > 1 ? ' Cesetlerini çıkar.' : ' Cesedini çıkar.') : '') });
}

function breedTick(S, a, d, dt, c, ctx) {
  const same = ctx.bySp[a.sp] || [];
  const hasMale = same.some(o => o.sex === 'm' && (S.t - o.born) / DAY >= d.mature && o.health > .5);
  if (d.breed === 'canli' && a.sex === 'f') {
    if (!a.preg) {
      if (hasMale && Math.random() < .02 * dt) { a.preg = S.t; a.sperm = 3; }
      else if (!hasMale && a.sperm > 0 && Math.random() < .01 * dt) { a.preg = S.t; a.sperm--; }
    } else if ((S.t - a.preg) / DAY >= d.gest) {
      const n = Math.max(1, Math.round(rint(d.clutch[0], d.clutch[1]) * clamp(a.size / d.cm, .4, 1.3) * (.5 + a.reserve * .5)));
      for (let i = 0; i < n; i++) { const fry = newAnimal(S, a.sp, Math.random() < .7 ? a.v : rint(0, d.variants.length - 1), Math.random() < .5 ? 'm' : 'f', 0); fry.size = .6; fry.reserve = .7; S.animals.push(fry); }
      a.preg = null; a.reserve -= .15;
      log(S, `Bir ${d.n} doğum yaptı: ${n} yavru. Saklanacak yer yoksa çoğu yenecek.`, 'good');
    }
    return;
  }
  if (d.breed === 'yok' || d.breed === 'canli' || d.breed === 'tasir' || d.breed === 'pest') return;
  if (a.sex !== 'f' || !hasMale || S.t < a.nextSpawn) return;
  if (S.animals.length > 260) return;
  // koşullar
  if (d.softBreed && (c.gh > 8 || c.ph > 7.2)) return;
  if (d.coolChangeBreed && !(S.lastChange && S.t - S.lastChange.t < 12 * HOUR && S.lastChange.dT < -.5)) { if (Math.random() > .05) return; }
  if (d.needsFlat && !S.decor.some(x => DECOR[x.sp].flat) && !S.plants.some(p => PLANTS[p.sp].broad)) return;
  if (d.needsBroad && !S.plants.some(p => PLANTS[p.sp].broad)) return;
  if (d.breed === 'magara' && !S.decor.some(x => DECOR[x.sp].cave)) return;
  if (d.breed === 'kopuk' && (S.d.turnover || 0) > 6) return;
  if (d.breed === 'gizemli' && !has(S, 'lid')) return;
  const p = 1 / (d.every * 24) * .5;
  if (Math.random() > p * dt) return;
  a.nextSpawn = S.t + d.every * DAY * rnd(.8, 1.3);
  const clutch = rint(d.clutch[0], d.clutch[1]);
  let surv = (d.eggSurv || .1) * (1 + ctx.cover * 1.5) * (d.breed === 'magara' || d.breed === 'kopuk' ? 1.5 : 1);
  if (ctx.fryEaters > 3) surv *= .5;
  const n = Math.min(40, sround(clutch * surv));
  const loc = d.breed === 'gizemli' ? 'glass' : 'hidden';
  S.eggs.push({ sp: a.sp, v: a.v, vs: [a.v], n, hatch: S.t + (d.breed === 'gizemli' ? 21 : 3) * DAY, loc, x: rnd(-.4, .4), laid: S.t });
  const where = { sacar: 'bitkilerin arasına saçtı', kopuk: 'yüzeydeki köpük yuvaya bıraktı', yaprak: 'yaprağa ya da taşa yapıştırdı', magara: 'mağaraya bıraktı', gizemli: 'su seviyesinin üstüne, cama bıraktı' }[d.breed] || 'bıraktı';
  log(S, `${d.n} yumurtalarını ${where}.` + (n ? '' : ' Yumurtaların hepsi yenecek gibi görünüyor.'), 'good');
}

function colonyTick(S, c, dt, ch, tf, ctx) {
  const d = SPECIES[c.sp];
  const n = colonyCount(c);
  if (n <= 0) { S.colonies = S.colonies.filter(x => x !== c); return; }
  c.stomach = Math.max(0, c.stomach - .1 * tf * dt);
  c.reserve = Math.max(0, c.reserve - tf * (.4 + .6 * c.reserve) * dt / (16 * 24));
  const env = envDamage(S, d, ch, c);
  let dmg = env.dmg;
  if (c.reserve < .05) dmg += .006;
  if (dmg < .002 && c.reserve > .2) c.health = Math.min(1, c.health + .008 * dt);
  c.health = clamp(c.health - dmg * dt, 0, 1);
  c.lastWhy = env.why;
  // ölüm oranı (saatlik)
  let mort = 1 / (d.life * 24) + Math.max(0, .6 - c.health) * .03 + (c.health <= 0 ? .2 : 0);
  if (d.pest) mort += Math.max(0, .3 - c.reserve) * .02;
  if (d.kind === 'shrimp') mort += ctx.bigShrimpEaters * .004 * (1 - ctx.cover * .7);
  if (d.pest || (d.kind === 'snail' && !d.snailEater)) mort += ctx.assassins * .02 / Math.max(10, n);
  const deadA = sround(c.adults * Math.min(1, mort * dt));
  if (deadA > 0) {
    c.adults -= deadA;
    if (!d.pest && (env.why || c.health < .5)) log(S, null, 'bad', { key: 'cdie:' + c.sp + env.why, n: deadA, fmt: n => `${n} ${d.n} öldü${env.why ? ' (' + env.why + ')' : ''}.` });
    S.det.sub += deadA * speciesMass(c.sp, d.cm) * 200;
  }
  // gençler
  for (const j of c.juv) {
    j.age += dt / 24;
    let jm = mort * 1.5 + .0004;
    if (d.kind === 'shrimp') jm += ctx.shrimpEaters * .006 * (1 - ctx.cover * .9) + .0015 * (S.d.fs?.suck || 0) * (j.age < 10 ? 1 : .2);
    j.n -= sround(j.n * Math.min(1, jm * dt));
  }
  const grown = c.juv.filter(j => j.age >= d.mature);
  for (const j of grown) c.adults += j.n;
  c.juv = c.juv.filter(j => j.age < d.mature && j.n > 0);
  // üreme
  if (d.breed === 'tasir') {
    const females = Math.floor(c.adults / 2) - c.berried.length;
    const ok = c.health > .6 && c.reserve > .35 && ch.temp >= d.temp[0] && ch.temp <= d.temp[1] && ch.gh >= d.gh[0] - 1 && ch.gh <= d.gh[1] + 2;
    if (females > 0 && c.adults >= 2 && ok) {
      const nb = sround(females * dt / (d.every * 24) * .7);
      for (let i = 0; i < nb; i++) c.berried.push({ due: S.t + d.hatch * DAY });
      if (nb && !c.berriedLogged) { c.berriedLogged = true; log(S, `${d.n} dişileri yumurta taşıyor.`, 'good'); }
    }
    const due = c.berried.filter(b => S.t >= b.due);
    if (due.length) {
      let born = 0;
      for (const b of due) born += rint(d.clutch[0], d.clutch[1]);
      c.juv.push({ n: born, age: 0 });
      c.berried = c.berried.filter(b => S.t < b.due);
      if (!c.firstBirth) { c.firstBirth = S.t; log(S, `İlk ${d.n} yavruları doğdu (${born} tane).`, 'good'); }
    }
    if (c.health < .5) c.berried = c.berried.filter(() => Math.random() > .02 * dt); // stresli dişi yumurtayı atar
  } else if (d.breed === 'pest') {
    const r = .04 / 24 * clamp(c.reserve * 1.4 - .3, 0, 1) * (ch.temp > 18 ? 1 : .3);
    const born = sround(c.adults * r * dt);
    if (born > 0 && c.adults >= 1) c.juv.push({ n: born, age: 0 });
    // aynı saatlik kohortları birleştir
    if (c.juv.length > 40) { const a = c.juv.shift(), b = c.juv[0]; b.n += a.n; b.age = (a.age + b.age) / 2; }
  }
}

// ------------------------------------------------------------------ bitkiler
function plantsTick(S, dt, c, tf, ls, g) {
  const sub = S.substrate;
  const lightNeed = [10, 28, 55];
  const subN = sub.nutr.N + sub.tabs.reduce((s, t) => s + t.N, 0) + S.det.sub * .03;
  const subP = sub.nutr.P + sub.tabs.reduce((s, t) => s + t.P, 0) + S.det.sub * .006;
  const subK = sub.nutr.K + sub.tabs.reduce((s, t) => s + t.K, 0);
  const subFe = sub.nutr.Fe + sub.tabs.reduce((s, t) => s + t.Fe, 0);
  const sv = Math.max(1, g.subVol);
  // su sütunu besinleri (Monod)
  const N = c.no3 + c.tan * 3, Pp = c.po4, K = c.k, Fe = c.fe;
  const carbon = c.co2 + c.carbon * 6;
  const plantEaters = S.animals.filter(a => !a.dead && SPECIES[a.sp].plantEater).reduce((s, a) => s + SPECIES[a.sp].plantEater * speciesMass(a.sp, a.size), 0);
  const born = [];
  let uN = 0, uP = 0, uK = 0, uFe = 0, totalGrowthMass = 0;
  for (const p of S.plants) {
    const P = PLANTS[p.sp];
    p._o2 = 0; p._co2 = 0;
    const hMid = (p.parent ? (p.ly || 0) : 0) + (P.form === 'stem' ? p.hgt * .7 : P.h * .5);
    const par = P.place === 'yuzen' ? ls.par30 * ls.frac * Math.pow(30 / 6, 1.3) : parAt(S, hMid, ls);
    p._par = par;
    const need = lightNeed[P.light];
    const lf = par / (par + need) * 1.6;
    const kc = [1.5, 5, 12][P.co2];
    const cf = P.place === 'yuzen' ? 1 : carbon / (carbon + kc);
    let nN = N / (N + 1.5), nP = Pp / (Pp + .05), nK = K / (K + 1), nFe = Fe / (Fe + .02);
    if (P.rootFeeder) {
      nN = Math.max(nN, (subN / sv) / ((subN / sv) + 30)); nP = Math.max(nP, (subP / sv) / ((subP / sv) + 5));
      nK = Math.max(nK, (subK / sv) / ((subK / sv) + 20)); nFe = Math.max(nFe, (subFe / sv) / ((subFe / sv) + 1));
    }
    const nf = Math.min(nN, nP, nK, Math.max(nFe, .5));
    const tOk = c.temp >= P.temp[0] && c.temp <= P.temp[1] + 1;
    const r = Math.LN2 / P.dbl / 8; // ışıklı saat başına
    let growth = ls.frac > 0 ? r * Math.min(lf, 1.2) * cf * nf * (tOk ? Math.min(1.2, tf) : .2) * ls.frac : 0;
    // zarar
    let dmg = 0;
    if (ls.frac > 0 && par < need * .35) dmg += .0012;
    if (P.co2 === 2 && carbon < 8) dmg += .001;
    if (!tOk) dmg += .002;
    if (c.salt > 2) dmg += (c.salt - 2) * .003;
    if (P.carbonHate && c.carbon > 1.5) dmg += .01;
    if (p.buried) dmg += .0025;
    if (nf < .15) dmg += .0008;
    // ışıksız günler: sadece solunum
    if (ls.frac === 0) growth = -.0004 * r * 8;
    if (p.melt > 0) { growth = -.004; p.melt -= dt / (24 * 9); if (p.melt <= 0) { p.melt = 0; } }
    p.health = clamp(p.health + (dmg > 0 ? -dmg : .003 * (growth > 0 ? 1 : 0)) * dt, 0, 1);
    if (p.health < .35) growth -= .002 * (1 - p.health);
    const before = p.b;
    // büyüme: lojistik sınır (üst sınır yayılmayla aşılır)
    let bmax = P.spread === 'carpet' || P.spread === 'moss' ? 6 : P.place === 'yuzen' ? 30 : 1.25;
    p.b = Math.max(0, p.b + p.b * growth * (growth > 0 ? (1 - p.b / bmax) : 1) * dt);
    if (P.form === 'stem' && growth > 0) {
      const maxH = g.waterTop - (p.y ?? g.d) + 2;
      p.hgt = Math.min(maxH, p.hgt + P.h * growth * 1.8 * dt);
      if (p.hgt >= maxH - 1) p.atSurface = true; else p.atSurface = false;
    }
    if (plantEaters > 0 && !P.slow) p.b = Math.max(0, p.b - plantEaters * .00002 * dt);
    // kütle değişimiyle besin alımı
    const dm = (p.b - before) * plantMass({ ...p, b: 1 });
    if (dm > 0) {
      totalGrowthMass += dm;
      const needN = dm * .04 * 4.43, needP = dm * .005 * 3.07, needK = dm * .03, needFe = dm * .0003;
      uN += needN; uP += needP; uK += needK; uFe += needFe;
      p._co2 = dm * .4 * 3.67 / dt; p._o2 = p._co2 * .73;
      if (P.allelo) S.d.allelo = (S.d.allelo || 0) + dm;
    } else if (dm < 0) { S.det.sub += -dm * .7; p._o2 = 0; }
    if (ls.frac === 0) { const resp = plantMass(p) * .00015; p._o2 = -resp; p._co2 = -resp * 1.375; }
    // yayılma
    const spreadOk = p.health > .6 && growth > 0;
    if (spreadOk && S.plants.length + born.length < 160) {
      if ((P.spread === 'runner' || P.spread === 'plantlet') && p.b > .95 && Math.random() < .004 * dt) {
        p.b -= .25;
        const ang = rnd(0, 6.28), dist = P.w * rnd(.4, .9);
        const nx = clamp(p.x + Math.cos(ang) * dist, -g.L / 2 + 2, g.L / 2 - 2), nz = clamp(p.z + Math.sin(ang) * dist * .6, -g.W / 2 + 2, g.W / 2 - 2);
        if (P.spread === 'plantlet' && p.parent) born.push({ sp: p.sp, pos: { x: p.x + rnd(-3, 3), z: p.z + rnd(-2, 2), y: p.y, parent: p.parent, lx: (p.lx || 0) + rnd(-3, 3), ly: p.ly, lz: (p.lz || 0) + rnd(-2, 2) } });
        else born.push({ sp: p.sp, pos: { x: nx, z: nz } });
      }
      if (P.form === 'stem' && p.hgt > P.h * .6 && (p.stems || 1) < 7 && Math.random() < .002 * dt) p.stems = (p.stems || 1) + 1;
    }
    if (p.b < .04) p.dead = true;
  }
  for (const nb of born) { const np = addPlant(S, nb.sp, nb.pos, { b: .2, quiet: true, tc: true, noMelt: true }); np.health = .8; }
  const dead = S.plants.filter(p => p.dead);
  for (const p of dead) { log(S, `${PLANTS[p.sp].n} eriyip öldü.`, 'bad'); S.det.sub += 40; }
  if (dead.length) S.plants = S.plants.filter(p => !p.dead);
  // besin tüketimini sudan (ve zeminden) düş
  const w = S.water, m = w.m;
  const takeTAN = Math.min(m.tan * .3, uN / 3 * .3);
  m.tan -= takeTAN;
  let remN = uN - takeTAN * 3;
  const fromW = Math.min(m.no3, remN * .7); m.no3 -= fromW; remN -= fromW;
  takeSub(S, 'N', remN);
  const pW = Math.min(m.po4, uP * .7); m.po4 -= pW; takeSub(S, 'P', uP - pW);
  const kW = Math.min(m.k, uK * .7); m.k -= kW; takeSub(S, 'K', uK - kW);
  const fW = Math.min(m.fe, uFe * .7); m.fe -= fW; takeSub(S, 'Fe', uFe - fW);
  S.d.plantGrowth = (S.d.plantGrowth || 0) * Math.exp(-dt / 24) + totalGrowthMass;
  // kök tabletleri zamanla tükenir
  for (const t of sub.tabs) for (const k of ['N', 'P', 'K', 'Fe']) t[k] *= Math.exp(-dt / (24 * 75));
  sub.tabs = sub.tabs.filter(t => t.N > 20);
  // zemin besinleri suya yavaşça sızar
  for (const k of ['N', 'P', 'K', 'Fe']) { const r = sub.nutr[k] * .00005 * dt; sub.nutr[k] -= r; m[{ N: 'no3', P: 'po4', K: 'k', Fe: 'fe' }[k]] += r * (k === 'N' ? 4.43 : k === 'P' ? 3.07 : 1); }
}
function takeSub(S, k, amt) {
  if (amt <= 0) return;
  const sub = S.substrate;
  let r = amt * (k === 'N' ? 1 / 4.43 : k === 'P' ? 1 / 3.07 : 1);
  const t = Math.min(sub.nutr[k], r); sub.nutr[k] -= t; r -= t;
  for (const tb of sub.tabs) { const x = Math.min(tb[k], r); tb[k] -= x; r -= x; if (r <= 0) break; }
}

// ------------------------------------------------------------------ yosun
function algaeTick(S, dt, c, ls, turnover, subAge) {
  const A = S.algae, w = S.water;
  const g = geo(S);
  const lit = ls.frac;
  const parN = parAt(S, 10, ls) / 50;
  const pp = photoperiod(S);
  const longDay = pp > 9 ? 1 + (pp - 9) * .15 : 1;
  const plantComp = clamp((S.d.plantGrowth || 0) / (g.Vn * 6), 0, .85) + clamp((S.d.allelo || 0) / (g.Vn * 20), 0, .1);
  S.d.allelo = (S.d.allelo || 0) * Math.exp(-dt / 48);
  S.d.plantComp = plantComp;
  const starved = c.no3 < 1 && c.po4 < .03 ? .3 : 1;
  const tankAge = (S.t - S.created) / DAY;
  const youth = clamp(1 - tankAge / 45, 0, 1);
  const spike = c.tan > .1 ? 1.6 : c.tan > .03 ? .8 : .35;
  const d = dt / 24; // gün
  const grow = (k, rate) => { A[k] = clamp(A[k] + (rate * (A[k] + .003) * (1 - A[k])) * d, 0, 1); };
  const L = lit * 3; // ışıklı saatlerde ~3x (8 saat / gün)
  const lx = parN * longDay * (1 - plantComp) * starved; // bitkilerin kullanamadığı fazla ışık
  const imbalance = c.co2 < 10 && parN > 1.2 ? .6 : 0;
  grow('diatom', .5 * (youth + .08) * (lit > 0 ? 1.5 : 0) - (youth < .1 ? .08 : 0));
  grow('gsa', (.35 * lx * (c.po4 < .2 ? 1.4 : .5)) * L - .06);
  grow('hair', (.5 * lx * (spike + imbalance)) * L - .12 - c.carbon * .15);
  grow('bba', (.25 * ((S.d.co2Range || 0) > 15 ? 1.6 : .15) * (turnover < 5 ? 1.3 : .6) * Math.max(.3, parN)) * L - .04 - c.carbon * .25);
  grow('cyano', .4 * ((c.doc > 8 || S.det.sub > g.area * 40) ? 1 : .15) * (c.no3 < 5 ? 1.6 : .4) * (turnover < 4 ? 1.3 : .5) * (lit > 0 ? 1 : .3) - c.ab * .8 - (S.t < S.blackoutUntil ? .5 : 0) - .03);
  w.green = clamp(w.green + ((.8 * lx * spike * (youth * .7 + .3)) * L * (w.green + .002) * (1 - w.green) - .12 * w.green - (S.t < S.blackoutUntil ? .6 : 0) * w.green) * d, 0, 1);
  if (lit === 0 && S.t < S.blackoutUntil) for (const k of ['hair', 'gsa', 'diatom']) A[k] *= Math.exp(-.15 * d);
  // yosun besin tüketir
  const tot = A.gsa + A.hair + A.diatom + A.cyano + w.green * 2;
  w.m.no3 = Math.max(0, w.m.no3 - tot * .02 * g.Vn * d * lit * 3);
  w.m.po4 = Math.max(0, w.m.po4 - tot * .002 * g.Vn * d * lit * 3);
}

// ------------------------------------------------------------------ özet bilgiler (arayüz)
export function hungerText(x) {
  if (x.stomach > .7) return 'tok';
  if (x.stomach > .3) return 'doymuş';
  if (x.reserve > .6) return 'acıkmış';
  if (x.reserve > .25) return 'aç';
  return 'çok aç, zayıflıyor';
}
export function healthText(h) { return h > .85 ? 'sağlıklı' : h > .6 ? 'idare eder' : h > .35 ? 'hasta' : 'çok kötü'; }
export function ageText(days) {
  if (days < 1) return 'yeni doğmuş';
  if (days < 30) return Math.floor(days) + ' günlük';
  if (days < 365) return Math.floor(days / 30) + ' aylık';
  const y = Math.floor(days / 365), mo = Math.floor((days % 365) / 30);
  return y + ' yaşında' + (mo ? ', ' + mo + ' aylık' : '');
}
export function tankAgeText(S) { return ageText((S.t - S.created) / DAY).replace('yaşında', 'yıllık').replace('yeni doğmuş', 'yeni kuruldu'); }

// ------------------------------------------------------------------ demo tank
export function demoState(onDay) {
  const start = Date.now() - 70 * DAY;
  const S = newState({ size: 't60', substrate: 'soil', depth: 6, bg: 'siyah', t: start });
  S.tap = { ...TAP_DEFAULT };
  for (const t of ['kanister', 'isitici50', 'isik_bitki', 'co2_tup', 'dropchecker', 'termometre', 'kapak']) addEquip(S, t);
  equipOf(S, 'co2')[0].bps = 1.6;
  equipOf(S, 'light')[0].start = 11; equipOf(S, 'light')[0].end = 19;
  S.water.temp = 24;
  // hardscape: seiryu taşları + örümcek kökü
  const r1 = addDecor(S, 'seiryu', 'l', { x: -12, z: -2, ry: .4 });
  const r2 = addDecor(S, 'seiryu', 'm', { x: -1, z: 3, ry: 2.1 });
  const r3 = addDecor(S, 'seiryu', 's', { x: 6, z: 6, ry: 1.2 });
  const w1 = addDecor(S, 'orumcek', 'm', { x: 14, z: -4, ry: -.6 });
  r1.seed = 1234; r2.seed = 5678; r3.seed = 91011; w1.seed = 4242;
  S.decor.forEach(d => d.added = start - 100 * DAY);
  const P = (sp, x, z, o = {}) => addPlant(S, sp, { x, z, ...o }, { quiet: true, tc: true, noMelt: true, b: o.b ?? .55, hgt: o.hgt, stems: o.stems });
  P('vallis', -24, -11); P('vallis', -19, -12); P('vallis', -27, -8);
  P('rotala', 20, -11, { hgt: 16, stems: 4 }); P('rotala', 24, -9, { hgt: 14, stems: 3 });
  P('ludwigia', 10, -12, { hgt: 15, stems: 4 }); P('higrofila', 2, -12, { hgt: 14, stems: 3 });
  P('kripto', -6, -3); P('kripto', 4, -1, { b: .45 });
  P('kilic', -16, -7, { b: .5 });
  P('montecarlo', -8, 9, { b: 1.2 }); P('montecarlo', 8, 10, { b: 1 }); P('montecarlo', 19, 9, { b: .8 });
  P('sacotu', -20, 9, { b: 1 });
  P('anubias', -12, -2, { parent: r1.id, lx: 2, ly: 4, lz: 3 });
  P('egrelti', 14, -4, { parent: w1.id, lx: -2, ly: 6, lz: 1 });
  P('javayosunu', 14, -4, { parent: w1.id, lx: 4, ly: 3, lz: 2, b: .8 });
  P('bucephalandra', -1, 3, { parent: r2.id, lx: 1, ly: 3, lz: 2 });
  S.plants.forEach(p => { p.buried = false; p.planted = start; });
  // canlılar
  addAnimals(S, 'kardinal', 0, 10, 'mix', { silent: true, age: 220 });
  addAnimals(S, 'coridoras', 1, 6, 'mix', { silent: true, age: 320 });
  addAnimals(S, 'otosinklus', 0, 3, 'mix', { silent: true, age: 370 });
  addColony(S, 'neokaridina', 0, 14, { silent: true });
  addAnimals(S, 'nerit', 0, 3, 'mix', { silent: true, age: 220 });
  S.animals.forEach(a => { a.ich = 0; a.stress = .2; a.shock = 0; a.preg = null; });
  // olgun tank: bakteriler yerleşik
  S.bact.A = 4; S.bact.N = 4;
  S.substrate.nh4 = 0;
  for (const k of ['N', 'P', 'K', 'Fe']) S.substrate.nutr[k] *= .55;
  S.water.m.kh = 3 * S.water.vol; S.water.m.gh = 8 * S.water.vol;
  S.water.m.no3 = 12 * S.water.vol; S.water.m.po4 = .6 * S.water.vol; S.water.m.k = 8 * S.water.vol; S.water.m.fe = .08 * S.water.vol;
  // 70 günlük geçmişi hızlıca simüle et: günde iki öğün, haftalık %35 su değişimi + gübre
  S.onLog = null;
  const days = 70;
  for (let dd = 0; dd < days; dd++) {
    for (let h = 0; h < 24; h += .5) {
      const hour = new Date(S.t).getHours();
      step(S, .5);
      if (h === 9) feed(S, 'pul', 'orta');
      if (h === 19) { feed(S, 'granul', 'az'); if (dd % 2) feed(S, 'tablet', 'az'); }
      if (h === 20 && dd % 2) dose(S, 'sivigubre');
      void hour;
      if (onDay) onDay(S, dd, h);
    }
    if (dd % 7 === 6) { waterChange(S, .35, { conditioner: true, vacuum: true }); scrapeGlass(S); }
    if (dd % 21 === 20) for (const p of S.plants) if (PLANTS[p.sp].form === 'stem' && p.hgt > 20) trimPlant(S, p.id, { toH: 14 });
  }
  S._prelog = S.log.slice(-120);
  S.log = [];
  log(S, 'Hoş geldin! Bu akvaryum 10 haftadır kurulu: döngüsü tamam, bitkiler yerleşmiş.', 'good');
  return S;
}
