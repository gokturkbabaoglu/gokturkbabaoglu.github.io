/* Akvaryum 3D: arayüz panelleri. */
import { TANKS, BACKGROUNDS, SUBSTRATES, EQUIP, FOODS, PINCH, ADDITIVES, ALGAE, PLANTS, DECOR, SIZES, SPECIES, GROUP_ORDER, TAP_DEFAULT } from './katalog.js';
import * as sim from './sim.js';

const DAY = 864e5, HOUR = 36e5;
function h(tag, a = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in a) {
    const v = a[k];
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'cls') e.className = v;
    else if (k === 'html') e.innerHTML = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(e.style, v);
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  for (const c of kids.flat(9)) if (c != null && c !== false) e.append(c.nodeType ? c : document.createTextNode(c));
  return e;
}
const fmt = (v, d = 1) => (Math.round(v * 10 ** d) / 10 ** d).toLocaleString('tr-TR');
const hhmm = t => new Date(t).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
const dayStr = t => new Date(t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
function grouped(obj, order) {
  const g = new Map();
  for (const o of order || []) g.set(o, []);
  for (const [k, v] of Object.entries(obj)) { if (!g.has(v.group)) g.set(v.group, []); g.get(v.group).push([k, v]); }
  return [...g].filter(([, l]) => l.length);
}
const LV = ['az', 'orta', 'yüksek'], CO = ['gerekmez', 'sever', 'şart'];

export class UI {
  constructor(app) {
    this.app = app;
    this.tab = 'ekle'; this.sub = 'canli';
    this.open = new Set();
    this.panel = document.getElementById('panel');
    this.body = document.getElementById('pbody');
    this.card = document.getElementById('card');
    this.toastBox = document.getElementById('toasts');
    document.querySelectorAll('#tabs button[data-t]').forEach(b => b.addEventListener('click', () => this.setTab(b.dataset.t)));
    document.getElementById('ptoggle').addEventListener('click', () => document.body.classList.toggle('pclosed'));
    this.body.addEventListener('pointerdown', () => { this.touched = performance.now(); });
    this.body.addEventListener('input', () => { this.touched = performance.now(); });
    this.render();
  }
  get S() { return this.app.S; }
  act(fn, msg) { const r = fn(this.S); this.app.changed(); if (msg) this.toast(msg); this.render(); return r; }
  toast(m, k = 'info') {
    const t = h('div', { cls: 'toast ' + k }, m);
    this.toastBox.append(t);
    setTimeout(() => t.classList.add('out'), 4200); setTimeout(() => t.remove(), 4800);
  }
  setTab(t) { this.tab = t; document.querySelectorAll('#tabs button[data-t]').forEach(b => b.classList.toggle('on', b.dataset.t === t)); document.body.classList.remove('pclosed'); this.render(); }
  // panel düzenli tazelenir ama kullanıcı etkileşimdeyse dokunulmaz
  tick() {
    this.hud();
    if (this.sel) this.showCard(this.sel, true);
    const busy = performance.now() - (this.touched || 0) < 6000 || this.panel.contains(document.activeElement) && document.activeElement.tagName !== 'BUTTON';
    if (!busy && (this.tab === 'tank' || this.tab === 'olcum' || this.tab === 'gunluk')) this.render();
  }
  render() {
    const st = this.body.scrollTop;
    this.body.replaceChildren(this['tab_' + this.tab]());
    this.body.scrollTop = st;
    this.hud();
  }
  det(key, summary, content, cls = '') {
    const d = h('details', { cls, open: this.open.has(key) }, h('summary', {}, summary), typeof content === 'function' ? h('div', { cls: 'dc' }) : content);
    d.addEventListener('toggle', () => {
      if (d.open) { this.open.add(key); if (typeof content === 'function' && !d._f) { d._f = 1; d.lastChild.replaceWith(content()); } }
      else this.open.delete(key);
    });
    if (d.open && typeof content === 'function') { d._f = 1; d.lastChild.replaceWith(content()); }
    return d;
  }

  // -------------------------------------------------------------- üst bilgi
  hud() {
    const S = this.S, ls = sim.lightState(S);
    const th = sim.equipOf(S, 'thermo')[0];
    const el = document.getElementById('hud');
    const alive = S.animals.filter(a => !a.dead).length + S.colonies.reduce((s, c) => s + sim.colonyCount(c), 0);
    const dead = S.animals.filter(a => a.dead && !a.gone).length;
    el.replaceChildren(
      h('div', { cls: 'hrow' }, h('b', {}, hhmm(S.t)), h('span', {}, dayStr(S.t)), this.app.hiz > 1 ? h('em', { cls: 'test' }, 'TEST ×' + this.app.hiz) : null),
      h('div', { cls: 'hrow sm' },
        h('span', {}, ls.on ? '💡 Işık açık' : S.t < S.blackoutUntil ? '⬛ Karartma' : ls.moon ? '🌙 Ay ışığı' : '🌑 Işık kapalı'),
        h('span', {}, th ? '🌡 ' + fmt(S.water.temp) + ' °C' : '🌡 ?'),
        h('span', {}, '🐟 ' + alive), dead ? h('span', { cls: 'bad' }, '☠ ' + dead) : null),
      h('div', { cls: 'hrow sm dim' }, 'Tank ' + sim.tankAgeText(S) + ' · ' + TANKS[S.tank.size].n));
  }

  // -------------------------------------------------------------- EKLE
  tab_ekle() {
    const subs = [['canli', 'Canlılar'], ['bitki', 'Bitkiler'], ['dekor', 'Taş ve kök'], ['ekipman', 'Ekipman'], ['kurulum', 'Tank']];
    const box = h('div', {});
    box.append(h('div', { cls: 'subtabs' }, subs.map(([k, n]) => h('button', { cls: this.sub === k ? 'on' : '', onclick: () => { this.sub = k; this.render(); } }, n))));
    box.append(this['add_' + this.sub]());
    return box;
  }
  add_canli() {
    const S = this.S, c = sim.chem(S);
    const wrap = h('div', {});
    for (const [grp, list] of grouped(SPECIES, GROUP_ORDER.canli)) {
      wrap.append(h('h4', {}, grp));
      for (const [k, d] of list) {
        const warn = [];
        if (c.temp < d.temp[0] - 1 || c.temp > d.temp[1] + 1) warn.push('sıcaklık');
        if (c.ph < d.ph[0] - .2 || c.ph > d.ph[1] + .2) warn.push('pH');
        if (c.gh < d.gh[0] - 1 || c.gh > d.gh[1] + 2) warn.push('sertlik');
        const head = h('span', { cls: 'itm' }, h('span', { cls: 'sw', style: { background: d.variants[0].side || d.variants[0].c } }), d.n, warn.length ? h('i', { cls: 'warn', title: 'Mevcut suya uymuyor: ' + warn.join(', ') }, '⚠') : null);
        wrap.append(this.det('a:' + k, head, () => this.animalForm(k, d, warn)));
      }
    }
    return wrap;
  }
  animalForm(k, d, warn) {
    let v = 0, n = d.colony ? 10 : d.school > 3 ? Math.max(6, d.school) : d.kind === 'snail' ? 2 : d.school > 1 ? d.school : 1, sex = 'mix', acc = true;
    const f = h('div', { cls: 'form' });
    f.append(h('p', { cls: 'info' }, d.info));
    f.append(h('div', { cls: 'facts' },
      h('span', {}, d.cm + ' cm'), h('span', {}, fmt(d.temp[0], 0) + '–' + fmt(d.temp[1], 0) + ' °C'), h('span', {}, 'pH ' + fmt(d.ph[0]) + '–' + fmt(d.ph[1])), h('span', {}, 'GH ' + d.gh[0] + '–' + d.gh[1]),
      d.school > 1 && d.kind === 'fish' ? h('span', {}, 'en az ' + d.school + ' tane') : null, d.life ? h('span', {}, '~' + sim.ageText(d.life).replace(' yaşında', ' yıl') + ' yaşar') : null));
    if (warn.length) f.append(h('p', { cls: 'warnp' }, 'Şu anki su bu türe uymuyor (' + warn.join(', ') + '). Ölçüm sekmesinden kontrol et.'));
    if (d.variants.length > 1) f.append(h('label', {}, 'Renk / çeşit ', h('select', { onchange: e => v = +e.target.value }, d.variants.map((x, i) => h('option', { value: i }, x.n)))));
    const cnt = h('input', { type: 'number', min: 1, max: 60, value: n, oninput: e => n = Math.max(1, Math.min(60, +e.target.value || 1)) });
    f.append(h('label', {}, 'Adet ', cnt));
    if (d.kind === 'fish' && d.breed !== 'yok') f.append(h('label', {}, 'Cinsiyet ', h('select', { onchange: e => sex = e.target.value }, h('option', { value: 'mix' }, 'Karışık'), h('option', { value: 'm' }, 'Hepsi erkek'), h('option', { value: 'f' }, 'Hepsi dişi'))));
    f.append(h('label', { cls: 'chk' }, h('input', { type: 'checkbox', checked: true, onchange: e => acc = e.target.checked }), ' Poşeti yüzdürüp yavaşça alıştır'));
    f.append(h('button', { cls: 'pri', onclick: () => this.act(S => sim.addAnimals(S, k, v, n, sex, { acclimate: acc }), `${n} ${d.n} akvaryuma kondu.`) }, 'Akvaryuma koy'));
    return f;
  }
  add_bitki() {
    const wrap = h('div', {}, h('p', { cls: 'hint' }, 'Bitkiyi seç, sonra akvaryumda dikmek istediğin yere tıkla. Epifitler taşa ya da köke tıklanarak bağlanır. R tuşu döndürür, Esc vazgeçer.'));
    for (const [grp, list] of grouped(PLANTS, GROUP_ORDER.bitki)) {
      wrap.append(h('h4', {}, grp));
      for (const [k, P] of list) {
        const head = h('span', { cls: 'itm' }, h('span', { cls: 'sw', style: { background: P.col } }), P.n);
        wrap.append(this.det('p:' + k, head, () => h('div', { cls: 'form' },
          h('p', { cls: 'sci' }, P.sci), h('p', { cls: 'info' }, P.info),
          h('div', { cls: 'facts' }, h('span', {}, 'Işık: ' + LV[P.light]), h('span', {}, 'CO2: ' + CO[P.co2]), P.h ? h('span', {}, 'Boy ' + P.h + ' cm') : null, h('span', {}, 'Büyüme: ' + (P.dbl < 12 ? 'hızlı' : P.dbl < 35 ? 'orta' : 'yavaş'))),
          h('button', { cls: 'pri', onclick: () => this.place('plant', { sp: k }) }, P.place === 'yuzen' ? 'Suya bırak' : P.place === 'epifit' ? 'Bağlanacak yeri seç' : 'Dikilecek yeri seç'))));
      }
    }
    return wrap;
  }
  add_dekor() {
    const wrap = h('div', {}, h('p', { cls: 'hint' }, 'Seç, boyutunu belirle, sonra zeminde bir yere tıkla. R ile döndür.'));
    for (const [grp, list] of grouped(DECOR, GROUP_ORDER.dekor)) {
      wrap.append(h('h4', {}, grp));
      for (const [k, D] of list) {
        let size = 'm';
        wrap.append(this.det('d:' + k, h('span', { cls: 'itm' }, D.n), () => h('div', { cls: 'form' },
          h('p', { cls: 'info' }, D.info),
          h('label', {}, 'Boyut ', h('select', { onchange: e => size = e.target.value }, Object.entries(SIZES).map(([sk, s]) => h('option', { value: sk, selected: sk === 'm' }, s.n)))),
          h('button', { cls: 'pri', onclick: () => this.place('decor', { sp: k, size }) }, 'Yerleştir'))));
      }
    }
    return wrap;
  }
  add_ekipman() {
    const S = this.S, wrap = h('div', {});
    for (const [grp, list] of grouped(EQUIP, GROUP_ORDER.ekipman)) {
      wrap.append(h('h4', {}, grp));
      for (const [k, E] of list) {
        const have = S.equip.some(e => e.type === k);
        const same = S.equip.find(e => EQUIP[e.type].cat === E.cat && E.cat !== 'filter');
        wrap.append(this.det('e:' + k, h('span', { cls: 'itm' }, E.n, have ? h('i', { cls: 'ok' }, '✓ takılı') : null), () => h('div', { cls: 'form' },
          h('p', { cls: 'info' }, E.info),
          h('div', { cls: 'facts' }, E.flow ? h('span', {}, E.flow + ' L/sa') : null, E.watt ? h('span', {}, E.watt + ' W') : null, E.par ? h('span', {}, 'PAR ~' + E.par) : null),
          same && !have ? h('p', { cls: 'hint' }, 'Takınca mevcut ' + EQUIP[same.type].n + ' sökülür.') : null,
          have && E.cat !== 'filter' ? h('button', { onclick: () => { this.tab = 'tank'; this.setTab('tank'); } }, 'Ayarlarına git') : h('button', { cls: 'pri', onclick: () => this.act(S => sim.addEquip(S, k), E.n + ' takıldı.') }, 'Tak'))));
      }
    }
    return wrap;
  }
  add_kurulum() {
    const S = this.S;
    return h('div', { cls: 'form' },
      h('h4', {}, 'Arka plan'),
      h('div', { cls: 'chips' }, Object.entries(BACKGROUNDS).map(([k, b]) => h('button', { cls: S.tank.bg === k ? 'on' : '', onclick: () => this.act(S => { S.tank.bg = k; }) }, b.n))),
      h('h4', {}, 'Musluk suyu'),
      h('p', { cls: 'hint' }, 'Su değişiminde eklenen suyun değerleri. Kendi şehrinin değerlerini girebilirsin.'),
      this.tapForm(),
      h('h4', {}, 'Baştan kur'),
      h('p', { cls: 'info' }, 'Şu an: ' + TANKS[S.tank.size].n + ', ' + SUBSTRATES[S.substrate.type].n + ' (' + S.substrate.depth + ' cm). Tank boyunu ya da zemini değiştirmek için akvaryumu boşaltıp yeniden kurmak gerekir.'),
      h('button', { cls: 'pri', onclick: () => this.wizard() }, 'Yeni akvaryum kur'),
      h('button', { onclick: () => { if (confirm('Hazır demo akvaryum yüklensin mi? Mevcut tank silinir.')) this.app.loadDemo(); } }, 'Demo akvaryuma dön'));
  }
  tapForm() {
    const S = this.S, t = S.tap;
    const row = (k, n, step) => h('label', {}, n, h('input', { type: 'number', step, value: t[k], onchange: e => { t[k] = +e.target.value; this.app.changed(); } }));
    return h('div', { cls: 'grid2' }, row('kh', 'KH (°dH)', 1), row('gh', 'GH (°dH)', 1), row('no3', 'Nitrat (mg/L)', 1), row('po4', 'Fosfat', .05), row('cl', 'Klor', .1),
      h('button', { onclick: () => { Object.assign(S.tap, TAP_DEFAULT); this.app.changed(); this.render(); } }, 'Varsayılan'));
  }
  place(kind, spec) {
    document.body.classList.add('placing');
    this.toast(kind === 'plant' ? 'Yerleştirmek için akvaryumda bir yere tıkla (R: döndür, Esc: vazgeç).' : 'Zeminde bir yere tıkla (R: döndür, Esc: vazgeç).');
    if (innerWidth < 800) document.body.classList.add('pclosed');
    this.app.sahne.startPlacing(kind, spec, pos => {
      this.act(S => kind === 'plant' ? sim.addPlant(S, spec.sp, pos) : sim.addDecor(S, spec.sp, spec.size, pos));
    });
  }
  move(kind, id) {
    const S = this.S;
    const o = kind === 'plant' ? S.plants.find(p => p.id === id) : S.decor.find(d => d.id === id);
    if (!o) return;
    document.body.classList.add('placing');
    this.toast('Yeni yerine tıkla (R: döndür, Esc: vazgeç).');
    this.app.sahne.startPlacing(kind, { sp: o.sp, size: o.size, seed: o.seed, ry: o.ry }, pos => {
      this.act(() => {
        o.x = pos.x; o.z = pos.z; o.ry = pos.ry;
        if (kind === 'plant') {
          o.parent = pos.parent ?? null; o.lx = pos.lx; o.ly = pos.ly; o.lz = pos.lz;
          if (PLANTS[o.sp].place === 'epifit') o.buried = !o.parent;
          if (PLANTS[o.sp].place === 'zemin') o.health = Math.max(.3, o.health - .1); // yer değiştirme stresi
        } else for (const p of S.plants) if (p.parent === id) { /* bağlı bitkiler taşla birlikte gelir */ }
      });
    }, id);
  }

  // -------------------------------------------------------------- AKVARYUMUM
  tab_tank() {
    const S = this.S, wrap = h('div', {});
    // canlılar
    const bySp = new Map();
    for (const a of S.animals) if (!a.gone) { if (!bySp.has(a.sp)) bySp.set(a.sp, []); bySp.get(a.sp).push(a); }
    const deadN = S.animals.filter(a => a.dead && !a.gone).length;
    wrap.append(h('h4', {}, 'Canlılar'));
    if (deadN) wrap.append(h('button', { cls: 'danger wide', onclick: () => this.act(S => { const n = S.animals.filter(a => a.dead).length; S.animals = S.animals.filter(a => !a.dead); sim.log(S, n + ' ölü canlı akvaryumdan çıkarıldı.'); }, 'Ölüler çıkarıldı.') }, `☠ ${deadN} ölü canlıyı çıkar`));
    if (!bySp.size && !S.colonies.length) wrap.append(h('p', { cls: 'hint' }, 'Henüz canlı yok.'));
    for (const [sp, list] of bySp) {
      const d = SPECIES[sp], alive = list.filter(a => !a.dead);
      const fry = alive.filter(a => (S.t - a.born) / DAY < d.mature * .5).length;
      wrap.append(this.det('ta:' + sp, h('span', { cls: 'itm' }, d.n, h('i', {}, alive.length + (fry ? ` (${fry} yavru)` : ''))), () => {
        const box = h('div', { cls: 'rows' });
        for (const a of list) {
          const v = d.variants[a.v % d.variants.length];
          box.append(h('div', { cls: 'row' + (a.dead ? ' deadrow' : '') },
            h('span', { cls: 'sw', style: { background: v.side || v.c } }),
            h('span', { cls: 'grow' }, (d.breed !== 'yok' && d.kind === 'fish' ? (a.sex === 'm' ? '♂ ' : '♀ ') : '') + v.n, h('small', {}, a.dead ? ' öldü: ' + (a.cause || '?') : ' · ' + sim.ageText((S.t - a.born) / DAY) + ' · ' + sim.healthText(a.health) + (a.preg ? ' · gebe' : ''))),
            h('button', { cls: 'mini', title: 'Göster', onclick: () => { this.app.sahne.select({ kind: 'animal', id: a.id }); this.showCard({ kind: 'animal', id: a.id }); } }, '◎'),
            h('button', { cls: 'mini', title: 'Çıkar', onclick: () => this.act(S => { sim.removeAnimal(S, a.id); sim.log(S, (a.dead ? 'Ölü bir ' : 'Bir ') + d.n + ' çıkarıldı.'); }) }, '✕')));
        }
        box.append(h('button', { cls: 'danger', onclick: () => { if (confirm('Tüm ' + d.n + ' çıkarılsın mı?')) this.act(S => { S.animals = S.animals.filter(a => a.sp !== sp); sim.log(S, 'Tüm ' + d.n + ' çıkarıldı.'); }); } }, 'Hepsini çıkar'));
        return box;
      }));
    }
    for (const c of S.colonies) {
      const d = SPECIES[c.sp], n = sim.colonyCount(c), juv = n - c.adults;
      wrap.append(this.det('tc:' + c.id, h('span', { cls: 'itm' }, d.n + (d.variants.length > 1 ? ' (' + d.variants[c.v].n + ')' : ''), h('i', {}, n + (juv ? ` (${juv} yavru)` : ''))), () => {
        let k = Math.min(5, n);
        return h('div', { cls: 'form' },
          h('div', { cls: 'facts' }, h('span', {}, c.adults + ' yetişkin'), h('span', {}, juv + ' yavru'), c.berried?.length ? h('span', {}, c.berried.length + ' yumurtalı dişi') : null, h('span', {}, sim.healthText(c.health)), h('span', {}, sim.hungerText(c))),
          d.pest ? h('p', { cls: 'hint' }, 'Zararlı salyangoz. Tamamen yok etmek zor: elle toplamak, yemi azaltmak ya da suikastçı salyangoz işe yarar.') : null,
          h('label', {}, 'Çıkarılacak ', h('input', { type: 'number', min: 1, max: n, value: k, oninput: e => k = +e.target.value })),
          h('button', { onclick: () => this.act(S => { sim.removeColony(S, c.id, k); sim.log(S, k + ' ' + d.n + ' çıkarıldı.'); }) }, 'Çıkar'),
          h('button', { cls: 'danger', onclick: () => this.act(S => { sim.removeColony(S, c.id); sim.log(S, 'Tüm ' + d.n + ' çıkarıldı.'); }) }, 'Hepsini çıkar'));
      }));
    }
    // bitkiler
    wrap.append(h('h4', {}, 'Bitkiler'));
    if (!S.plants.length) wrap.append(h('p', { cls: 'hint' }, 'Bitki yok.'));
    const byP = new Map(); for (const p of S.plants) { if (!byP.has(p.sp)) byP.set(p.sp, []); byP.get(p.sp).push(p); }
    for (const [sp, list] of byP) {
      const P = PLANTS[sp];
      wrap.append(this.det('tp:' + sp, h('span', { cls: 'itm' }, h('span', { cls: 'sw', style: { background: P.col } }), P.n, h('i', {}, list.length > 1 ? list.length + ' öbek' : '')), () => {
        const box = h('div', { cls: 'rows' });
        for (const p of list) box.append(h('div', { cls: 'row' },
          h('span', { cls: 'grow' }, this.plantLine(p)),
          h('button', { cls: 'mini', title: 'Göster', onclick: () => { this.app.sahne.select({ kind: 'plant', id: p.id }); this.showCard({ kind: 'plant', id: p.id }); } }, '◎'),
          h('button', { cls: 'mini', title: 'Buda', onclick: () => this.act(S => sim.trimPlant(S, p.id, { replant: false })) }, '✂'),
          P.place !== 'yuzen' ? h('button', { cls: 'mini', title: 'Taşı', onclick: () => this.move('plant', p.id) }, '✥') : null,
          h('button', { cls: 'mini', title: 'Sök', onclick: () => this.act(S => { sim.removePlant(S, p.id); sim.log(S, P.n + ' söküldü.'); }) }, '✕')));
        return box;
      }));
    }
    // dekor
    wrap.append(h('h4', {}, 'Taş, kök, süs'));
    if (!S.decor.length) wrap.append(h('p', { cls: 'hint' }, 'Boş.'));
    for (const d of S.decor) {
      const D = DECOR[d.sp];
      wrap.append(h('div', { cls: 'row' }, h('span', { cls: 'grow' }, D.n, h('small', {}, ' · ' + SIZES[d.size].n.toLowerCase())),
        h('button', { cls: 'mini', title: 'Taşı', onclick: () => this.move('decor', d.id) }, '✥'),
        h('button', { cls: 'mini', title: 'Çıkar', onclick: () => this.act(S => { sim.removeDecor(S, d.id); sim.log(S, D.n + ' çıkarıldı.'); }) }, '✕')));
    }
    // ekipman
    wrap.append(h('h4', {}, 'Ekipman'));
    if (!S.equip.length) wrap.append(h('p', { cls: 'hint' }, 'Hiç ekipman yok: filtre, ısıtıcı ve ışık ekle.'));
    for (const e of S.equip) wrap.append(this.det('te:' + e.id, h('span', { cls: 'itm' }, EQUIP[e.type].n, e.on === false ? h('i', { cls: 'warn' }, 'kapalı') : null), () => this.equipForm(e)));
    return wrap;
  }
  plantLine(p) {
    const P = PLANTS[p.sp], bits = [];
    if (P.form === 'stem') bits.push(Math.round(p.hgt) + ' cm', (p.stems || 1) + ' sap');
    else bits.push(p.b < .3 ? 'küçük' : p.b < .8 ? 'gelişiyor' : p.b < 1.4 ? 'gür' : 'çok gür');
    bits.push(p.melt > .3 ? 'eriyor' : p.buried ? 'rizomu gömülü!' : sim.healthText(p.health));
    return P.n + ' · ' + bits.join(' · ');
  }
  equipForm(e) {
    const S = this.S, E = EQUIP[e.type], f = h('div', { cls: 'form' });
    const set = (k, v) => { e[k] = v; this.app.changed(); };
    const num = (label, k, min, max, step = 1, suf = '') => h('label', {}, label, h('input', { type: 'number', min, max, step, value: e[k], onchange: ev => set(k, Math.max(min, Math.min(max, +ev.target.value))) }), suf);
    f.append(h('label', { cls: 'chk' }, h('input', { type: 'checkbox', checked: e.on !== false, onchange: ev => { set('on', ev.target.checked); sim.log(S, E.n + (ev.target.checked ? ' açıldı.' : ' kapatıldı.')); } }), ' Çalışıyor'));
    if (E.cat === 'heater') f.append(num('Ayar sıcaklığı ', 'set', 18, 32, .5, ' °C'));
    if (E.cat === 'light') {
      f.append(h('div', { cls: 'grid2' }, num('Açılış ', 'start', 0, 23, .5, ' sa'), num('Kapanış ', 'end', 0, 24, .5, ' sa')));
      f.append(h('label', {}, 'Parlaklık ', h('input', { type: 'range', min: 10, max: 100, value: e.dim ?? 100, onchange: ev => set('dim', +ev.target.value) })));
      f.append(h('label', { cls: 'chk' }, h('input', { type: 'checkbox', checked: !!e.moon, onchange: ev => set('moon', ev.target.checked) }), ' Gece ay ışığı modu'));
      f.append(h('p', { cls: 'hint' }, 'Günde ' + fmt(sim.photoperiod(S)) + ' saat. 6-8 saat çoğu tank için yeterli; fazlası yosun yapar.'));
    }
    if (E.cat === 'co2') {
      if (!E.diy) f.append(num('Kabarcık / saniye ', 'bps', 0, 6, .1));
      const left = E.diy ? Math.max(0, 18 - (S.t - e.refill) / DAY) : Math.max(0, 120 - (S.t - e.refill) / DAY);
      f.append(h('p', { cls: 'hint' }, (E.diy ? 'Maya karışımı ' : 'Tüp ') + '~' + Math.round(left) + ' gün daha yeter.'));
      f.append(h('button', { onclick: () => this.act(S => sim.refillCO2(S), 'CO2 yenilendi.') }, E.diy ? 'Karışımı yenile' : 'Tüpü doldur'));
    }
    if (E.cat === 'filter') {
      f.append(h('p', { cls: 'hint' }, 'Tıkanıklık: %' + Math.round(Math.min(1, (e.clog || 0) / 2) * 100) + (e.cleaned ? ' · son temizlik ' + Math.floor((S.t - e.cleaned) / DAY) + ' gün önce' : '')));
      f.append(h('button', { onclick: () => this.act(S => sim.cleanFilter(S, e.id, 'tank')) }, 'Tank suyunda çalkala'), h('button', { onclick: () => this.act(S => sim.cleanFilter(S, e.id, 'musluk')) }, 'Musluk suyunda yıka'));
    }
    if (E.cat === 'feeder') {
      f.append(h('label', {}, 'Saatler ', h('input', { type: 'text', value: (e.times || []).join(', '), onchange: ev => set('times', ev.target.value.split(/[ ,;]+/).map(Number).filter(x => x >= 0 && x < 24)) })));
      f.append(h('label', {}, 'Yem ', h('select', { onchange: ev => set('food', ev.target.value) }, Object.entries(FOODS).filter(([, F]) => !F.chunk && !F.slow && !F.liquid && !F.live).map(([k, F]) => h('option', { value: k, selected: e.food === k }, F.n)))));
      f.append(h('label', {}, 'Miktar ', h('select', { onchange: ev => set('pinch', ev.target.value) }, Object.entries(PINCH).map(([k, p]) => h('option', { value: k, selected: e.pinch === k }, p.n)))));
    }
    f.append(h('button', { cls: 'danger', onclick: () => this.act(S => sim.removeEquip(S, e.id)) }, 'Sök'));
    return f;
  }

  // -------------------------------------------------------------- BAKIM
  tab_bakim() {
    const S = this.S, wrap = h('div', {});
    // besleme
    let food = this.lastFood || 'pul', pinch = 'az';
    const need = sim.dailyNeed(S);
    const today = S.food.reduce((s, f) => s + f.mg, 0);
    wrap.append(h('h4', {}, 'Besleme'));
    wrap.append(h('div', { cls: 'form' },
      h('label', {}, 'Yem ', h('select', { onchange: e => { food = this.lastFood = e.target.value; info.textContent = FOODS[food].info; } },
        grouped(FOODS).map(([g, l]) => h('optgroup', { label: g }, l.map(([k, F]) => h('option', { value: k, selected: k === food }, F.n)))))),
      h('label', {}, 'Miktar ', h('select', { onchange: e => pinch = e.target.value }, Object.entries(PINCH).map(([k, p]) => h('option', { value: k }, p.n)))),
      h('button', { cls: 'pri', onclick: () => { this.act(S => sim.feed(S, food, pinch)); this.toast(FOODS[food].n + ' verildi.'); } }, 'Yem ver'),
      h('p', { cls: 'hint' }, 'Canlıların günlük ihtiyacı ~' + Math.max(1, Math.round(need)) + ' mg (bir tutam ≈ 12 mg). Suda henüz yenmemiş ' + Math.round(today) + ' mg yem var. 2-3 dakikada bitmeyen yem dipte çürür.')));
    const info = h('p', { cls: 'info' }, FOODS[food].info);
    wrap.lastChild.insertBefore(info, wrap.lastChild.children[1]);
    // su değişimi
    let pct = 30, cond = true, temp = true, vac = true, ro = 0;
    wrap.append(h('h4', {}, 'Su değişimi'));
    const pl = h('b', {}, '%30');
    wrap.append(h('div', { cls: 'form' },
      h('label', {}, 'Değiştirilecek ', pl, h('input', { type: 'range', min: 5, max: 90, step: 5, value: pct, oninput: e => { pct = +e.target.value; pl.textContent = '%' + pct; } })),
      h('label', { cls: 'chk' }, h('input', { type: 'checkbox', checked: true, onchange: e => cond = e.target.checked }), ' Su düzenleyici kat (klor)'),
      h('label', { cls: 'chk' }, h('input', { type: 'checkbox', checked: true, onchange: e => temp = e.target.checked }), ' Sıcaklığı eşitle'),
      h('label', { cls: 'chk' }, h('input', { type: 'checkbox', checked: true, onchange: e => vac = e.target.checked }), ' Dibi sifonla'),
      h('label', {}, 'RO suyu oranı ', h('select', { onchange: e => ro = +e.target.value }, [0, .25, .5, .75, 1].map(x => h('option', { value: x }, '%' + x * 100)))),
      h('button', { cls: 'pri', onclick: () => this.act(S => sim.waterChange(S, pct / 100, { conditioner: cond, tempMatch: temp, vacuum: vac, ro })) }, 'Suyu değiştir'),
      h('button', { onclick: () => { const a = this.act(S => sim.topOff(S)); if (!a) this.toast('Su seviyesi zaten tam.'); } }, 'Buharlaşanı tamamla (' + fmt(Math.max(0, sim.geo(S).Vn - S.water.vol)) + ' L)')));
    // temizlik
    wrap.append(h('h4', {}, 'Temizlik'));
    const filters = sim.equipOf(S, 'filter');
    wrap.append(h('div', { cls: 'btns' },
      h('button', { onclick: () => this.act(S => sim.scrapeGlass(S)) }, 'Camları sil'),
      filters.length ? h('button', { onclick: () => this.act(S => filters.forEach(f => sim.cleanFilter(S, f.id, 'tank'))) }, 'Filtreyi temizle') : null,
      h('button', { onclick: () => this.act(S => { let n = 0; for (const p of [...S.plants]) if (PLANTS[p.sp].form === 'stem' && p.hgt > (sim.geo(S).waterTop - sim.geo(S).d) * .55) { sim.trimPlant(S, p.id, { replant: true }); n++; } if (!n) this.toast('Budanacak uzun gövdeli bitki yok.'); }) }, 'Gövdeli bitkileri buda'),
      h('button', { onclick: () => this.act(S => { let n = 0; for (const p of S.plants) if (PLANTS[p.sp].place === 'yuzen' && p.b > .6) { sim.trimPlant(S, p.id); n++; } if (!n) this.toast('Yüzen bitkiler zaten seyrek.'); }) }, 'Yüzen bitkileri seyrelt'),
      S.eggs.some(e => e.loc === 'glass') ? h('button', { onclick: () => this.act(S => sim.removeEggs(S)) }, 'Camdaki yumurtaları al') : null,
      S.food.some(f => f.loc === 'bot') ? h('button', { onclick: () => this.act(S => { S.food = S.food.filter(f => f.loc !== 'bot'); sim.log(S, 'Dipteki artık yem alındı.'); }) }, 'Artık yemi al') : null,
      h('button', { onclick: () => { const d = +prompt('Kaç gün karartma? (yeşil su ve siyanobakteriye karşı)', '3'); if (d > 0) this.act(S => sim.blackout(S, Math.min(7, d))); } }, 'Karartma uygula')));
    // katkılar
    wrap.append(h('h4', {}, 'Katkılar ve ilaçlar'));
    for (const [g, list] of grouped(ADDITIVES)) {
      wrap.append(this.det('ad:' + g, h('span', { cls: 'itm' }, g), () => h('div', { cls: 'rows' }, list.map(([k, A]) => h('div', { cls: 'row col' },
        h('div', { cls: 'rhead' }, h('b', {}, A.n), h('button', { cls: 'mini pri', onclick: () => this.act(S => sim.dose(S, k), A.n + ' eklendi.') }, 'Ekle')),
        h('small', {}, A.info))))));
    }
    return wrap;
  }

  // -------------------------------------------------------------- ÖLÇÜM
  tab_olcum() {
    const S = this.S, wrap = h('div', {});
    const last = S.tests[S.tests.length - 1];
    wrap.append(h('h4', {}, 'Su testi'));
    wrap.append(h('button', { cls: 'pri wide', onclick: () => { this.act(S => sim.testWater(S)); } }, '🧪 Test kitiyle ölç'));
    if (last) {
      const ago = (S.t - last.t) / HOUR;
      wrap.append(h('p', { cls: 'hint' }, 'Son ölçüm: ' + (ago < 1 ? 'az önce' : ago < 24 ? Math.round(ago) + ' saat önce' : Math.round(ago / 24) + ' gün önce') + '. Renkler kit skalasına göre okunur.'));
      wrap.append(this.testTable(last));
    } else wrap.append(h('p', { cls: 'hint' }, 'Su değerlerini görmek için test kitini kullan. Gözle bakarak suyun kimyası anlaşılmaz.'));
    // sıcaklık ve CO2
    wrap.append(h('h4', {}, 'Göstergeler'));
    const th = sim.equipOf(S, 'thermo')[0], dc = sim.equipOf(S, 'dropchecker')[0], ht = sim.equipOf(S, 'heater')[0];
    const g = h('div', { cls: 'gauges' });
    g.append(h('div', { cls: 'gauge' }, h('small', {}, 'Termometre'), h('b', {}, th ? fmt(S.water.temp) + ' °C' : '—'), h('small', {}, th ? (ht ? 'ısıtıcı ' + ht.set + ' °C' : 'ısıtıcı yok') : 'termometre tak')));
    if (dc) { const c = S.water.co2, t = Math.max(0, Math.min(1, (c - 10) / 25)); const col = t < .35 ? '#2a5aff' : t < .7 ? '#2ad050' : '#e8d020'; g.append(h('div', { cls: 'gauge' }, h('small', {}, 'Drop checker'), h('i', { cls: 'dot', style: { background: col } }), h('small', {}, t < .35 ? 'mavi: CO2 az' : t < .7 ? 'yeşil: iyi' : 'sarı: fazla!'))); }
    const lvl = S.water.vol / sim.geo(S).Vn;
    g.append(h('div', { cls: 'gauge' }, h('small', {}, 'Su seviyesi'), h('b', {}, '%' + Math.round(lvl * 100)), h('small', {}, lvl < .93 ? 'tamamlanmalı' : 'iyi')));
    wrap.append(g);
    if (last && S.tests.length > 1) {
      wrap.append(this.det('hist', 'Geçmiş ölçümler', () => {
        const tb = h('table', { cls: 'hist' }, h('tr', {}, ['Tarih', 'pH', 'NH₃/₄', 'NO₂', 'NO₃', 'KH', 'GH'].map(x => h('th', {}, x))));
        for (const r of S.tests.slice(-12).reverse()) tb.append(h('tr', {}, h('td', {}, new Date(r.t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' })), [r.ph, r.tan, r.no2, r.no3, r.kh, r.gh].map(v => h('td', {}, fmt(v, 2)))));
        return tb;
      }));
    }
    // gözlemler
    wrap.append(h('h4', {}, 'Gözlemler'));
    wrap.append(h('ul', { cls: 'obs' }, this.observations().map(o => h('li', { cls: o[1] || '' }, o[0]))));
    return wrap;
  }
  testTable(r) {
    const sw = {
      ph: [[6, '#e8c020'], [6.6, '#c8c830'], [7, '#80b040'], [7.4, '#3a9a6a'], [7.8, '#2a7aa0'], [8.2, '#3a4ab0'], [8.8, '#5a2aa0']],
      tan: [[0, '#f0e060'], [.25, '#d0e060'], [.5, '#a0d070'], [1, '#70c080'], [2, '#40a070'], [4, '#208060'], [8, '#106040']],
      no2: [[0, '#e8f0f0'], [.25, '#e0b0d0'], [.5, '#d090c0'], [1, '#c070b0'], [2, '#a04090'], [5, '#802070']],
      no3: [[0, '#fff0d0'], [5, '#ffd8a0'], [10, '#ffb070'], [20, '#ff8050'], [40, '#e05040'], [80, '#b02030'], [160, '#801020']],
      po4: [[0, '#f0f0f0'], [.25, '#d8e8f8'], [.5, '#b0d0f0'], [1, '#80b0e0'], [2, '#5080c0'], [5, '#2050a0'], [10, '#103080']]
    };
    const col = (k, v) => { let c = sw[k][0][1]; for (const [x, cc] of sw[k]) if (v >= x - 1e-6) c = cc; return c; };
    const good = { ph: v => v >= 6.2 && v <= 8 ? '' : 'warn', tan: v => v === 0 ? '' : v <= .25 ? 'warn' : 'bad', no2: v => v === 0 ? '' : v <= .25 ? 'warn' : 'bad', no3: v => v <= 40 ? '' : v <= 80 ? 'warn' : 'bad', po4: v => v <= 2 ? '' : 'warn', kh: v => v >= 2 ? '' : 'warn', gh: () => '' };
    const rows = [['pH', 'ph', ''], ['Amonyak (NH₃/NH₄)', 'tan', 'mg/L'], ['Nitrit (NO₂)', 'no2', 'mg/L'], ['Nitrat (NO₃)', 'no3', 'mg/L'], ['Fosfat (PO₄)', 'po4', 'mg/L'], ['KH', 'kh', '°dH'], ['GH', 'gh', '°dH'], ['Oksijen', 'o2', 'mg/L'], ['TDS', 'tds', 'ppm']];
    return h('table', { cls: 'tests' }, rows.map(([n, k, u]) => h('tr', { cls: good[k] ? good[k](r[k]) : '' },
      h('td', {}, sw[k] ? h('i', { cls: 'tube', style: { background: col(k, r[k]) } }) : null), h('td', {}, n), h('td', { cls: 'v' }, fmt(r[k], 2) + ' ' + u))));
  }
  observations() {
    const S = this.S, o = [], A = S.algae, w = S.water, ls = sim.lightState(S);
    const alive = S.animals.filter(a => !a.dead);
    const dead = S.animals.filter(a => a.dead && !a.gone);
    if (dead.length) o.push([`${dead.length} ölü canlı görüyorsun. Çürümeden çıkarmalısın.`, 'bad']);
    if (w.green > .15) o.push(['Su yeşilimsi ve bulanık: yeşil su (serbest yüzen yosun).', 'warn']);
    else if (w.turb > .2) o.push(['Su bulanık.', 'warn']);
    if (w.m.tannin / w.vol > .3) o.push(['Su çay rengine dönmüş (tanen).']);
    const names = { diatom: 'Camda ve taşlarda kahverengi toz gibi bir tabaka var', gsa: 'Camda sert yeşil noktalar var', hair: 'Bitkilerde ve taşlarda yeşil iplikler var', bba: 'Yaprak kenarlarında ve taşlarda siyah püsküller var', cyano: 'Zeminde kaygan mavi-yeşil bir tabaka var' };
    for (const k in names) if (A[k] > .12) o.push([names[k] + (A[k] > .45 ? ' (yoğun)' : '') + '. ' + ALGAE[k].info, A[k] > .45 ? 'bad' : 'warn']);
    const gasp = alive.filter(a => SPECIES[a.sp].kind === 'fish' && (w.o2 < 4 || w.co2 > 40));
    if (gasp.length) o.push(['Balıklar yüzeyde hızlı hızlı soluyor!', 'bad']);
    const ich = alive.filter(a => a.ich > .1);
    if (ich.length) o.push([`${ich.length} balığın üstünde beyaz tuz tanesi gibi benekler var (beyaz benek).`, 'bad']);
    const fin = alive.filter(a => a.finrot > .15);
    if (fin.length) o.push([`${fin.length} balığın yüzgeç kenarları yıpranmış.`, 'warn']);
    const hungry = alive.filter(a => a.reserve < .4);
    if (hungry.length > alive.length * .3 && alive.length) o.push(['Canlılar zayıf görünüyor, yeterince beslenmiyorlar.', 'warn']);
    const stressed = alive.filter(a => a.stress > .6);
    if (stressed.length > 1) o.push([`${stressed.length} balık soluk renkli ve ürkek: stres altında.`, 'warn']);
    const botFood = S.food.filter(f => f.loc === 'bot').reduce((s, f) => s + f.mg, 0);
    if (botFood > 20) o.push(['Dipte yenmemiş yem birikmiş.', 'warn']);
    const eggs = S.eggs.filter(e => e.loc === 'glass');
    if (eggs.length) o.push(['Camda yumurta öbekleri var.']);
    const pests = S.colonies.filter(c => SPECIES[c.sp].pest).reduce((s, c) => s + sim.colonyCount(c), 0);
    if (pests > 15) o.push([`Camlarda ve zeminde çok sayıda küçük salyangoz var (~${pests}).`, pests > 60 ? 'warn' : '']);
    const lvl = w.vol / sim.geo(S).Vn;
    if (lvl < .9) o.push(['Su seviyesi buharlaşmayla belirgin şekilde düşmüş.', 'warn']);
    const melt = S.plants.filter(p => p.melt > .3); if (melt.length) o.push(['Bazı kripto yaprakları eriyor (yeni ortama uyum, genelde geçer).']);
    const poor = S.plants.filter(p => p.health < .5); if (poor.length) o.push([`${poor.length} bitki sararmış ya da delik delik.`, 'warn']);
    const buried = S.plants.filter(p => p.buried); if (buried.length) o.push(['Epifit bitkinin rizomu zemine gömülü, çürüyecek. Bir taşa ya da köke taşı.', 'warn']);
    if (ls.on && w.o2 > 9.2 && S.plants.length) o.push(['Bitki yapraklarından minik oksijen kabarcıkları yükseliyor.', 'good']);
    if (S.flags.fuzz && S.t - S.flags.fuzz < 14 * DAY) o.push(['Yeni kökün üstünde beyaz, pamuk gibi bir küf var. Zararsız, birkaç haftada geçer.']);
    const fry = alive.filter(a => (S.t - a.born) / DAY < SPECIES[a.sp].mature * .4); if (fry.length) o.push([`${fry.length} yavru balık görüyorsun.`, 'good']);
    const sh = S.colonies.filter(c => SPECIES[c.sp].kind === 'shrimp' && c.berried?.length); if (sh.length) o.push(['Karnının altında yumurta taşıyan karidesler var.', 'good']);
    if (!o.length) o.push(['Her şey yolunda görünüyor.', 'good']);
    return o;
  }

  // -------------------------------------------------------------- GÜNLÜK
  tab_gunluk() {
    const S = this.S;
    const list = h('div', { cls: 'log' });
    let lastDay = '';
    for (const e of [...S.log].reverse().slice(0, 200)) {
      const d = new Date(e.t).toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
      if (d !== lastDay) { list.append(h('h5', {}, d)); lastDay = d; }
      list.append(h('div', { cls: 'le ' + (e.k || '') }, h('time', {}, hhmm(e.t)), h('span', {}, e.m)));
    }
    if (!S.log.length) list.append(h('p', { cls: 'hint' }, 'Henüz kayıt yok.'));
    return list;
  }

  // -------------------------------------------------------------- seçim kartı
  showCard(sel, refresh) {
    this.sel = sel;
    const S = this.S, c = this.card;
    if (!sel) { c.hidden = true; return; }
    if (refresh && (performance.now() - (this._cardT || 0) < 2000)) return;
    this._cardT = performance.now();
    let title = '', lines = [], acts = [];
    if (sel.kind === 'animal') {
      const a = S.animals.find(x => x.id === sel.id); if (!a) return this.hideCard();
      const d = SPECIES[a.sp], v = d.variants[a.v % d.variants.length];
      title = d.n;
      lines = [v.n + (d.kind === 'fish' && d.breed !== 'yok' ? (a.sex === 'm' ? ' · erkek' : ' · dişi') : ''), sim.ageText((S.t - a.born) / DAY) + ' · ' + fmt(a.size) + ' cm'];
      if (a.dead) lines.push('Öldü: ' + (a.cause || 'bilinmiyor'));
      else { lines.push('Sağlık: ' + sim.healthText(a.health) + ' · ' + sim.hungerText(a)); if (a.stress > .55) lines.push('Stresli görünüyor'); if (a.ich > .1) lines.push('Üstünde beyaz benekler var'); if (a.finrot > .15) lines.push('Yüzgeçleri yıpranmış'); if (a.preg) lines.push('Karnı şiş: gebe'); }
      acts.push(h('button', { onclick: () => { this.act(S => { sim.removeAnimal(S, a.id); sim.log(S, (a.dead ? 'Ölü bir ' : 'Bir ') + d.n + ' çıkarıldı.'); }); this.hideCard(); } }, a.dead ? 'Cesedi çıkar' : 'Akvaryumdan çıkar'));
    } else if (sel.kind === 'colony') {
      const col = S.colonies.find(x => x.id === sel.id); if (!col) return this.hideCard();
      const d = SPECIES[col.sp];
      title = d.n; const n = sim.colonyCount(col);
      lines = [d.variants[col.v].n + ' · ' + n + ' tane (' + col.adults + ' yetişkin)', 'Sağlık: ' + sim.healthText(col.health) + ' · ' + sim.hungerText(col)];
      acts.push(h('button', { onclick: () => { this.setTab('tank'); this.open.add('tc:' + col.id); this.render(); } }, 'Yönet'));
    } else if (sel.kind === 'plant') {
      const p = S.plants.find(x => x.id === sel.id); if (!p) return this.hideCard();
      const P = PLANTS[p.sp]; title = P.n;
      lines = [P.sci, this.plantLine(p).split(' · ').slice(1).join(' · '), 'Işık burada: ' + (p._par != null ? Math.round(p._par) + ' PAR' : '?') + ' · ihtiyaç ' + LV[P.light]];
      acts.push(h('button', { onclick: () => this.act(S => sim.trimPlant(S, p.id, { replant: P.form === 'stem' })) }, P.form === 'stem' ? 'Buda ve uçları dik' : 'Buda'));
      if (P.place !== 'yuzen') acts.push(h('button', { onclick: () => { this.hideCard(); this.move('plant', p.id); } }, 'Taşı'));
      acts.push(h('button', { onclick: () => { this.act(S => { sim.removePlant(S, p.id); sim.log(S, P.n + ' söküldü.'); }); this.hideCard(); } }, 'Sök'));
    } else if (sel.kind === 'decor') {
      const d = S.decor.find(x => x.id === sel.id); if (!d) return this.hideCard();
      const D = DECOR[d.sp]; title = D.n; lines = [SIZES[d.size].n, D.info];
      acts.push(h('button', { onclick: () => { this.hideCard(); this.move('decor', d.id); } }, 'Taşı'));
      acts.push(h('button', { onclick: () => { this.act(S => { sim.removeDecor(S, d.id); sim.log(S, D.n + ' çıkarıldı.'); }); this.hideCard(); } }, 'Çıkar'));
    } else if (sel.kind === 'equip') {
      const e = S.equip.find(x => x.id === sel.id); if (!e) return this.hideCard();
      title = EQUIP[e.type].n; lines = [EQUIP[e.type].info];
      acts.push(h('button', { onclick: () => { this.setTab('tank'); this.open.add('te:' + e.id); this.render(); } }, 'Ayarlar'));
    }
    c.replaceChildren(h('button', { cls: 'x', onclick: () => this.hideCard() }, '✕'), h('b', {}, title), ...lines.map(l => h('p', {}, l)), h('div', { cls: 'btns' }, acts));
    c.hidden = false;
  }
  hideCard() { this.sel = null; this.card.hidden = true; this.app.sahne.select(null); }

  // -------------------------------------------------------------- yeni tank sihirbazı
  wizard() {
    const o = { size: 't60', substrate: 'kum', depth: 5, bg: 'siyah' };
    const m = h('div', { cls: 'modal' });
    const close = () => m.remove();
    const opt = (k, obj) => h('div', { cls: 'chips' }, Object.entries(obj).map(([kk, v]) => {
      const b = h('button', { cls: o[k] === kk ? 'on' : '', title: v.info || '', onclick: () => { o[k] = kk; b.parentNode.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); } }, v.n);
      return b;
    }));
    m.append(h('div', { cls: 'mbox' },
      h('h3', {}, 'Yeni akvaryum kur'),
      h('p', { cls: 'info' }, 'Boş, döngüsü yapılmamış bir tank kurulur. Su musluk suyudur, bakteri yoktur. Canlı eklemeden önce azot döngüsünün tamamlanmasını beklemelisin (3-6 hafta) ya da bakteri kültürü kullanmalısın.'),
      h('h4', {}, 'Tank'), opt('size', TANKS),
      h('h4', {}, 'Zemin'), opt('substrate', SUBSTRATES),
      h('label', {}, 'Zemin kalınlığı ', h('select', { onchange: e => o.depth = +e.target.value }, [3, 4, 5, 6, 8].map(x => h('option', { value: x, selected: x === 5 }, x + ' cm')))),
      h('h4', {}, 'Arka plan'), opt('bg', BACKGROUNDS),
      h('div', { cls: 'btns' }, h('button', { onclick: close }, 'Vazgeç'), h('button', { cls: 'pri', onclick: () => { close(); this.app.newTank(o); } }, 'Kur'))));
    m.addEventListener('click', e => { if (e.target === m) close(); });
    document.body.append(m);
  }
  summary(lines, hours) {
    const m = h('div', { cls: 'modal' });
    const d = hours / 24;
    m.append(h('div', { cls: 'mbox' },
      h('h3', {}, 'Sen yokken'),
      h('p', { cls: 'info' }, (d >= 1 ? Math.floor(d) + ' gün ' + Math.round(hours % 24) + ' saat' : Math.round(hours) + ' saat') + ' geçti. Akvaryumda olanlar:'),
      h('div', { cls: 'log' }, lines.length ? lines.slice(-40).map(e => h('div', { cls: 'le ' + (e.k || '') }, h('time', {}, new Date(e.t).toLocaleDateString('tr-TR', { day: 'numeric', month: 'short' }) + ' ' + hhmm(e.t)), h('span', {}, e.m))) : h('p', {}, 'Kayda değer bir şey olmadı.')),
      h('div', { cls: 'btns' }, h('button', { cls: 'pri', onclick: () => m.remove() }, 'Tamam'))));
    document.body.append(m);
  }
}
