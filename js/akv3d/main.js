/* Akvaryum 3D: giriş noktası. Gerçek zamanlı simülasyon, kayıt ve kapalıyken geçen zamanın hesaplanması. */
import * as sim from './sim.js';
import { Sahne } from './sahne.js';
import { UI } from './ui.js';

const qs = new URLSearchParams(location.search);
const HIZ = Math.max(1, Math.min(20000, +qs.get('hiz') || 1)); // yalnızca test için gizli parametre
const KEY = HIZ > 1 ? 'akv3d.test' : 'akv3d.v1';
const MAX_CATCH = 90 * 24; // saat
const HOUR = 36e5;

const loading = document.getElementById('loading');
const say = m => { if (loading) loading.querySelector('p').textContent = m; };
const nextFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));

function load() {
  try {
    if (qs.has('sifirla')) localStorage.removeItem(KEY);
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const S = JSON.parse(raw);
    if (S.v !== 1) return null;
    return S;
  } catch (e) { console.warn(e); return null; }
}

const app = {
  hiz: HIZ, S: null, sahne: null, ui: null, dirty: false,
  changed() { this.dirty = true; this.sahne.sync(this.S); },
  save() {
    const S = this.S; if (!S) return;
    const { onLog, onFeed, d, ...rest } = S;
    rest.d = { hist: d.hist };
    rest.real = Date.now();
    try { localStorage.setItem(KEY, JSON.stringify(rest)); this.dirty = false; } catch (e) { console.warn('kayıt olmadı', e); }
  },
  attach(S) {
    S.d = S.d || {};
    S.onLog = e => { if (e.k === 'bad' || e.k === 'warn' || e.k === 'good') this.ui?.toast(e.m, e.k); };
    this.S = S;
  },
  async loadDemo() {
    loading.hidden = false; say('Demo akvaryum hazırlanıyor (10 haftalık geçmiş hesaplanıyor)…');
    await nextFrame();
    const S = sim.demoState();
    if (HIZ > 1) S.real = Date.now();
    this.attach(S); this.sahne.build(S); this.ui.render(); this.save();
    loading.hidden = true;
  },
  newTank(o) {
    const S = sim.newState({ ...o, t: HIZ > 1 ? this.S.t : Date.now() });
    S.tap = { ...this.S.tap };
    sim.log(S, 'Yeni akvaryum kuruldu: zemin serildi, musluk suyu dolduruldu. Önce ekipmanları tak, sonra döngüyü başlat.', 'good');
    this.attach(S); this.sahne.build(S); this.ui.render(); this.save();
  }
};
window.akvApp = app; // test için

async function start() {
  const canvas = document.getElementById('scene');
  let sahne;
  try { sahne = new Sahne(canvas); }
  catch (e) { say('Bu tarayıcı WebGL desteklemiyor: 3D akvaryum açılamadı.'); throw e; }
  app.sahne = sahne;
  let S = load();
  let caught = null;
  if (!S) {
    say('Demo akvaryum hazırlanıyor (10 haftalık geçmiş hesaplanıyor)…');
    await nextFrame();
    S = sim.demoState();
    S.real = Date.now();
  } else {
    // kapalıyken geçen zaman
    const realGap = Date.now() - (S.real || S.t);
    let hours = Math.min(MAX_CATCH, realGap * HIZ / HOUR);
    if (HIZ === 1) hours = Math.min(MAX_CATCH, (Date.now() - S.t) / HOUR);
    if (hours > .02) {
      say('Sen yokken geçen ' + (hours > 48 ? Math.round(hours / 24) + ' gün' : Math.round(hours) + ' saat') + ' hesaplanıyor…');
      await nextFrame();
      const logStart = S.log.length, t0 = S.t;
      S.d = S.d || {};
      let left = hours;
      while (left > 0) { const c = Math.min(left, 24 * 5); sim.step(S, c); left -= c; if (hours > 240) { say('Hesaplanıyor… %' + Math.round((1 - left / hours) * 100)); await nextFrame(); } }
      if (HIZ === 1 && Date.now() - S.t > MAX_CATCH * HOUR) { sim.log(S, 'Uzun süre bakılmadı; son 90 gün hesaplandı.', 'warn'); S.t = Date.now(); }
      const fresh = S.log.slice(logStart).filter(e => e.t >= t0);
      if (hours > 1) caught = { lines: fresh, hours };
    }
  }
  app.attach(S);
  sahne.build(S);
  app.ui = new UI(app);
  sahne.onSelect = hit => app.ui.showCard(hit);
  sahne.onPlaceEnd = () => document.body.classList.remove('placing');
  loading.hidden = true;
  if (caught) app.ui.summary(caught.lines, caught.hours);
  app.save();

  // döngü: grafik her karede, simülasyon 200 ms'de bir
  let last = performance.now(), simAcc = 0, syncAcc = 0, uiAcc = 0, saveAcc = 0;
  const loop = now => {
    const dt = Math.min(.25, (now - last) / 1000); last = now;
    simAcc += dt; syncAcc += dt; uiAcc += dt; saveAcc += dt;
    if (simAcc >= .2) {
      const S = app.S;
      if (HIZ === 1) { const h = (Date.now() - S.t) / HOUR; if (h > 0) sim.step(S, Math.min(h, 24)); }
      else sim.step(S, simAcc * HIZ / 3600);
      simAcc = 0;
    }
    if (syncAcc >= (HIZ > 1 ? .5 : 1)) { sahne.sync(app.S); syncAcc = 0; }
    if (uiAcc >= 1) { app.ui.tick(); uiAcc = 0; }
    if (saveAcc >= 15) { app.save(); saveAcc = 0; }
    sahne.frame(dt, app.S);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
  addEventListener('pagehide', () => app.save());
  document.addEventListener('visibilitychange', () => { if (document.hidden) app.save(); else last = performance.now(); });
  document.getElementById('frontview').addEventListener('click', () => sahne.frontView());
}
start().catch(e => { console.error(e); say('Hata: ' + e.message); window.__akvErr = e; });
