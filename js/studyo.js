/* Stüdyo: 16-step sequencer with key/scale, chord progressions and four tracks
   (melody, chords, bass, drums). The pattern repeats each bar; the chord changes every bar (4-bar loop). */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  var NOTE = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
  var SOLF = ['Do', 'Do#', 'Re', 'Mi♭', 'Mi', 'Fa', 'Fa#', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
  var SCALES = {
    majpent: { n: 'Pentatonik majör', iv: [0, 2, 4, 7, 9], parent: 'major' },
    minpent: { n: 'Pentatonik minör', iv: [0, 3, 5, 7, 10], parent: 'minor' },
    major: { n: 'Majör', iv: [0, 2, 4, 5, 7, 9, 11] },
    minor: { n: 'Doğal minör', iv: [0, 2, 3, 5, 7, 8, 10] },
    dorian: { n: 'Dorian', iv: [0, 2, 3, 5, 7, 9, 10] },
    mixo: { n: 'Miksolidyen', iv: [0, 2, 4, 5, 7, 9, 10] },
    lydian: { n: 'Lidyen', iv: [0, 2, 4, 6, 7, 9, 11] },
    phryg: { n: 'Frigyen (Kürdi)', iv: [0, 1, 3, 5, 7, 8, 10] },
    harm: { n: 'Harmonik minör (Nihavend)', iv: [0, 2, 3, 5, 7, 8, 11] },
    hicaz: { n: 'Hicaz', iv: [0, 1, 4, 5, 7, 8, 10] },
    blues: { n: 'Blues', iv: [0, 3, 5, 6, 7, 10], parent: 'minor' },
    krom: { n: 'Kromatik (serbest)', iv: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], parent: 'major' }
  };
  var PROGS = {
    lofi: { n: 'Lo-fi (4-3-2-1)', d: ['3', '2', '1', '0'] },
    pop: { n: 'Pop (1-5-6-4)', d: ['0', '4', '5', '3'] },
    huzun: { n: 'Hüzünlü (6-4-1-5)', d: ['5', '3', '0', '4'] },
    elli: { n: "50'ler (1-6-4-5)", d: ['0', '5', '3', '4'] },
    caz: { n: 'Caz (2-5-1-6)', d: ['1', '4', '0', '5'] },
    royal: { n: 'Royal road (4-5-3-6)', d: ['3', '4', '2', '5'] },
    endulus: { n: 'Endülüs (1-7-6-5)', d: ['0', '6', '5', '4+'] },
    epik: { n: 'Epik (1-6-7-1)', d: ['0', '5', '6', '0'] },
    blues: { n: 'Blues (1-4-1-5)', d: ['0', '3', '0', '4'] },
    dron: { n: 'Tek akor (dron)', d: ['0', '0', '0', '0'] },
    ozel: { n: 'Özel (kendin seç)', d: null }
  };
  var MEL_INST = [['rhodes', '🎹 Rhodes'], ['piyano', '🎹 Piyano'], ['kalimba', '🪘 Kalimba'], ['marimba', '🪵 Marimba'], ['vibrafon', '✨ Vibrafon'],
    ['can', '🔔 Çan'], ['muzikkutusu', '🎁 Müzik kutusu'], ['flut', '🪈 Flüt'], ['lead', '🎛️ Synth lead'], ['gitar', '🎸 Gitar'], ['arp', '🪉 Arp'], ['org', '⛪ Org'], ['yayli', '🎻 Yaylılar']];
  var CHD_INST = [['pad', '☁️ Yumuşak pad'], ['yayli', '🎻 Yaylılar'], ['rhodes', '🎹 Rhodes'], ['piyano', '🎹 Piyano'], ['gitar', '🎸 Gitar'], ['org', '⛪ Org'], ['vibrafon', '✨ Vibrafon'], ['arp', '🪉 Arp']];
  var CHD_STYLE = [['pad', 'Uzun basış'], ['vurus', 'Vuruş (senkoplu)'], ['arpej', 'Arpej'], ['kirik', 'Kırık akor'], ['strum', 'Tıngırtı (strum)'], ['kapali', 'Kapalı']];
  var BAS_INST = [['sub', '🔊 Sub bas'], ['synthbas', '🎛️ Synth bas'], ['kontrbas', '🎻 Kontrbas']];
  var BAS_STYLE = [['lofi', 'Lo-fi'], ['kok', 'Kök (uzun)'], ['oktav', 'Oktav'], ['yuruyen', 'Yürüyen (caz)'], ['kapali', 'Kapalı']];
  var KITS = [['lofi', '📼 Lo-fi kit'], ['808', '🔴 808'], ['akustik', '🥁 Akustik']];
  var DR = ['Kick', 'Snare', 'Clap', 'Hat', 'Açık hat', 'Rim', 'Shaker'];
  var DR_HUE = [18, 345, 30, 48, 62, 300, 140];
  var KEYS = ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'ş', 'i', ',']; // low -> high

  var NM = 12, ND = DR.length, ROWS = NM + ND, STEPS = 16;
  var grid = new Uint8Array(ROWS * STEPS);
  var DEF = { bpm: 84, sw: 20, lf: 35, key: 0, sc: 'majpent', pr: 'lofi', cust: ['3', '2', '1', '0'], s7: 1, mi: 'rhodes', ci: 'rhodes', cs: 'vurus',
    bi: 'sub', bst: 'lofi', kit: 'lofi', cr: 0, vm: 80, vc: 70, vb: 80, vd: 85 };
  var st = JSON.parse(JSON.stringify(DEF));
  var MEL = [];       // midi per melody row (top = high)
  var playing = false, step = 0, bar = 0, nextTime = 0, timer = null, queue = [], curStep = -1, curTime = 0, curBar = 0, rec = false;
  var cells = [], cols = [], labs = [];

  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  var toastT;
  function toast(m) { var t = $('toast'); t.textContent = m; t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('show'); }, 2400); }
  function opts(el, list) { el.innerHTML = list.map(function (o) { return '<option value="' + o[0] + '">' + o[1] + '</option>'; }).join(''); }

  /* ---------- harmony ---------- */
  function scale() { return SCALES[st.sc] || SCALES.majpent; }
  function parentIv() { var s = scale(); return s.parent ? SCALES[s.parent].iv : s.iv; }
  function buildMel() {
    var iv = scale().iv, base = 60 + st.key - (st.key > 6 ? 12 : 0);
    if (iv.length <= 6) base -= 12;  // pentatonic/blues: start an octave lower so 12 rows cover ~2.4 octaves
    var out = [];
    for (var i = 0; out.length < NM; i++) out.push(base + iv[i % iv.length] + 12 * Math.floor(i / iv.length));
    MEL = out.reverse();
  }
  function progDegrees() { return st.pr === 'ozel' ? st.cust : PROGS[st.pr].d; }
  function chordAt(b) {
    var P = parentIv(), spec = String(progDegrees()[b % 4]), d = parseInt(spec, 10), forceMaj = spec.indexOf('+') >= 0;
    var nt = function (i) { return P[i % 7] + 12 * Math.floor(i / 7); };
    var iv = [nt(d), nt(d + 2), nt(d + 4)];
    if (st.s7) iv.push(nt(d + 6));
    if (forceMaj) iv[1] = iv[0] + 4;
    var root = 48 + st.key + iv[0];
    if (root > 57) root -= 12;
    var notes = iv.map(function (x) { return root + (x - iv[0]); });
    return { notes: notes, root: root, name: chordName(notes), deg: spec };
  }
  function chordName(n) {
    var r = n[0] % 12, a = n[1] - n[0], b = n[2] - n[0], c = n[3] != null ? n[3] - n[0] : null, q = '';
    if (a === 3 && b === 6) q = c === 10 ? 'm7♭5' : c === 9 ? 'dim7' : 'dim';
    else if (a === 4 && b === 8) q = 'aug';
    else if (a === 3) q = c === 10 ? 'm7' : c === 11 ? 'm(maj7)' : 'm';
    else q = c === 11 ? 'maj7' : c === 10 ? '7' : '';
    if (q === '' && c == null && b === 6) q = '♭5';
    return NOTE[r] + q;
  }
  var ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

  /* ---------- grid ui ---------- */
  function build() {
    var html = '';
    for (var r = 0; r < ROWS; r++) {
      if (r === NM) html += '<div class="gap"></div>';
      var hue = r >= NM ? DR_HUE[r - NM] : 180 + r * 11;
      html += '<div class="lab" data-r="' + r + '"></div>';
      for (var s = 0; s < STEPS; s++) html += '<div class="cell' + (s % 4 === 0 ? ' q' : '') + '" data-r="' + r + '" data-s="' + s + '" style="--h:' + hue + '"></div>';
    }
    $('grid').innerHTML = html;
    $('grid').querySelectorAll('.cell').forEach(function (c) {
      var r = +c.dataset.r, s = +c.dataset.s;
      cells[r * STEPS + s] = c; (cols[s] = cols[s] || []).push(c);
    });
    $('grid').querySelectorAll('.lab').forEach(function (l) { labs[+l.dataset.r] = l; });
  }
  function labels() {
    for (var r = 0; r < ROWS; r++) {
      if (r < NM) { var m = MEL[r]; labs[r].innerHTML = SOLF[m % 12] + (Math.floor(m / 12) - 1) + ' <kbd>' + KEYS[NM - 1 - r].toLocaleUpperCase('tr') + '</kbd>'; }
      else labs[r].textContent = DR[r - NM];
    }
  }
  function paint() { for (var i = 0; i < grid.length; i++) cells[i].classList.toggle('on', !!grid[i]); }
  function set(r, s, v) { grid[r * STEPS + s] = v; cells[r * STEPS + s].classList.toggle('on', !!v); persist(); }

  function showChord(b) {
    var ch = chordAt(b), pcs = ch.notes.map(function (n) { return n % 12; });
    for (var r = 0; r < NM; r++) {
      var on = pcs.indexOf(MEL[r] % 12) >= 0;
      labs[r].classList.toggle('ct', on);
      for (var s = 0; s < STEPS; s++) cells[r * STEPS + s].classList.toggle('ct', on);
    }
    $('prog').querySelectorAll('button').forEach(function (bt, i) { bt.classList.toggle('cur', i === b % 4); });
  }
  function progChips() {
    var h = '';
    for (var b = 0; b < 4; b++) { var c = chordAt(b); h += '<button data-b="' + b + '">' + c.name + '<small>' + ROMAN[parseInt(c.deg, 10)] + '</small></button>'; }
    $('prog').innerHTML = h;
    showChord(playing ? curBar : 0);
  }
  $('prog').addEventListener('click', function (e) {
    var bt = e.target.closest('button'); if (!bt) return;
    var b = +bt.dataset.b;
    if (st.pr !== 'ozel') { st.cust = progDegrees().slice(); st.pr = 'ozel'; $('pr').value = 'ozel'; }
    st.cust[b] = String((parseInt(st.cust[b], 10) + 1) % 7);
    progChips(); persist();
    Ses.init(); var c = chordAt(b); Ses.chord(c.notes, Ses.now() + .01, { type: st.ci, vel: .3, dur: .8, ch: 'chd', rev: .4, strum: .02 });
  });

  // click / drag painting
  var paintVal = null;
  $('grid').addEventListener('pointerdown', function (e) {
    var c = e.target.closest('.cell'); if (!c) return;
    Ses.init();
    var r = +c.dataset.r, s = +c.dataset.s;
    paintVal = grid[r * STEPS + s] ? 0 : 1;
    set(r, s, paintVal);
    if (paintVal && !playing) preview(r, s);
    e.preventDefault();
  });
  $('grid').addEventListener('pointerover', function (e) {
    if (paintVal === null || !(e.buttons & 1)) return;
    var c = e.target.closest('.cell'); if (!c) return;
    var r = +c.dataset.r, s = +c.dataset.s;
    if (grid[r * STEPS + s] !== paintVal) { set(r, s, paintVal); if (paintVal && !playing) preview(r, s); }
  });
  window.addEventListener('pointerup', function () { paintVal = null; });

  function preview(r, s) {
    var t = Ses.now() + .01;
    if (r < NM) Ses.note(MEL[r], t, { type: st.mi, vel: .45, dur: .3, ch: 'mel', rev: .35 });
    else drum(r - NM, t, s);
  }
  function drum(d, t, s) {
    var k = st.kit;
    if (d === 0) Ses.kick(t, 1, k, 'drm');
    else if (d === 1) Ses.snare(t, .9, k, 'drm');
    else if (d === 2) Ses.clap(t, .9, k, 'drm');
    else if (d === 3) Ses.hat(t, s % 4 === 0 ? .9 : s % 2 ? .5 : .7, k, 'drm', false);
    else if (d === 4) Ses.hat(t, .8, k, 'drm', true);
    else if (d === 5) Ses.rim(t, .9, k, 'drm');
    else Ses.shaker(t, s % 2 ? .6 : 1, k, 'drm');
  }

  /* ---------- scheduler (lookahead) ---------- */
  function spb() { return 60 / st.bpm / 4; }
  function swingOff(s) { return s % 2 ? spb() * st.sw / 100 : 0; }
  function tick() {
    var ctx = Ses.ctx;
    while (nextTime < ctx.currentTime + .12) {
      playStep(step, bar, nextTime + swingOff(step));
      queue.push({ s: step, t: nextTime + swingOff(step), bar: bar });
      nextTime += spb();
      step = (step + 1) % STEPS;
      if (step === 0) bar++;
    }
  }
  var SUSTAIN = { flut: 1, lead: 1, org: 1, yayli: 1 };
  function playStep(s, b, t) {
    var d = spb(), r;
    for (r = 0; r < NM; r++) if (grid[r * STEPS + s]) {
      var len = 1; if (SUSTAIN[st.mi]) while (s + len < STEPS && !grid[r * STEPS + s + len] && len < 4) len++;
      Ses.note(MEL[r], t, { type: st.mi, vel: .42, dur: d * len * .9, ch: 'mel', rev: .35, dly: .12 });
    }
    for (r = 0; r < ND; r++) if (grid[(NM + r) * STEPS + s]) drum(r, t, s);

    var ch = chordAt(b), n = ch.notes;
    switch (st.cs) {
      case 'pad': if (s === 0) Ses.chord(n, t, { type: st.ci, ch: 'chd', rev: .45, vel: .3, dur: d * 15 }); break;
      case 'vurus': if (s === 0 || s === 6 || s === 10) Ses.chord(n, t, { type: st.ci, ch: 'chd', rev: .4, vel: s ? .26 : .32, dur: d * 2.5, strum: .006 }); break;
      case 'arpej': if (s % 2 === 0) Ses.note(n[(s / 2) % n.length] + (s >= 8 ? 12 : 0), t, { type: st.ci, ch: 'chd', rev: .4, vel: .3, dur: d * 2 }); break;
      case 'kirik': if (s % 2 === 0) Ses.note(n[[0, 2, 1, 2][(s / 2) % 4]], t, { type: st.ci, ch: 'chd', rev: .4, vel: .3, dur: d * 2 }); break;
      case 'strum':
        var pat = { 0: 1, 3: -1, 6: 1, 8: 1, 11: -1, 14: -1 };
        if (pat[s]) Ses.chord(pat[s] > 0 ? n : n.slice().reverse(), t, { type: st.ci, ch: 'chd', rev: .3, vel: pat[s] > 0 ? .3 : .2, dur: d * 3, strum: .014 });
        break;
    }

    var root = ch.root - 12, nxt = chordAt(b + 1).root - 12, bo = { type: st.bi, ch: 'bas', rev: .05 };
    switch (st.bst) {
      case 'lofi': if (s === 0 || s === 7 || s === 10) { bo.vel = .8; bo.dur = d * (s === 0 ? 6 : 3); Ses.note(root, t, bo); } break;
      case 'kok': if (s === 0) { bo.vel = .8; bo.dur = d * 15; Ses.note(root, t, bo); } break;
      case 'oktav': if (s % 2 === 0) { bo.vel = s % 4 ? .6 : .8; bo.dur = d * 1.6; Ses.note(root + (s % 4 ? 12 : 0), t, bo); } break;
      case 'yuruyen':
        if (s % 4 === 0) {
          var walk = [root, n[1] - 12, n[2] - 12, nxt + (nxt > root ? -1 : 1)];
          bo.vel = .8; bo.dur = d * 3.6; Ses.note(walk[s / 4], t, bo);
        }
        break;
    }
  }

  function start() {
    Ses.init();
    if (playing) return;
    playing = true; step = 0; bar = 0; queue = [];
    nextTime = Ses.now() + .06;
    timer = setInterval(tick, 25); tick();
    $('play').textContent = '❚❚'; $('play').classList.add('on');
  }
  function stop() {
    playing = false; clearInterval(timer);
    $('play').textContent = '▶'; $('play').classList.remove('on');
    if (curStep >= 0) cols[curStep].forEach(function (c) { c.classList.remove('ph'); });
    curStep = -1; showChord(0);
  }
  $('play').onclick = function () { playing ? stop() : start(); };

  /* ---------- visuals ---------- */
  var viz = $('viz'), vg = viz.getContext('2d'), an = null, buf = null;
  function sizeViz() { var d = Math.min(2, devicePixelRatio || 1); viz.width = viz.clientWidth * d; viz.height = viz.clientHeight * d; vg.setTransform(d, 0, 0, d, 0, 0); }
  window.addEventListener('resize', sizeViz); sizeViz();

  function frame() {
    if (playing && Ses.ctx) {
      var now = Ses.ctx.currentTime;
      while (queue.length && queue[0].t <= now) {
        var q = queue.shift();
        if (curStep >= 0) cols[curStep].forEach(function (c) { c.classList.remove('ph'); });
        curStep = q.s; curTime = q.t;
        cols[curStep].forEach(function (c) {
          c.classList.add('ph');
          if (c.classList.contains('on')) { c.classList.add('hit'); setTimeout(function () { c.classList.remove('hit'); }, 110); }
        });
        if (q.s === 0) { curBar = q.bar; showChord(q.bar); }
      }
    }
    var w = viz.clientWidth, h = viz.clientHeight;
    vg.clearRect(0, 0, w, h);
    if (Ses.ctx && !an) { an = Ses.analyser(); buf = new Uint8Array(an.fftSize); }
    if (an) an.getByteTimeDomainData(buf);
    var gr = vg.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#5ee0d0'); gr.addColorStop(.5, '#9b87ff'); gr.addColorStop(1, '#ff8a3d');
    vg.strokeStyle = gr; vg.lineWidth = 2; vg.shadowColor = '#9b87ff'; vg.shadowBlur = 12;
    vg.beginPath();
    var tn = performance.now() / 1000;
    for (var x = 0; x <= w; x += 3) {
      var v = an ? (buf[Math.floor(x / w * (buf.length - 1))] - 128) / 128 : 0;
      var y = h / 2 + v * h * .45 + Math.sin(x * .02 + tn * 1.5) * 3;
      x ? vg.lineTo(x, y) : vg.moveTo(x, y);
    }
    vg.stroke(); vg.shadowBlur = 0;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------- controls ---------- */
  opts($('key'), NOTE.map(function (n, i) { return [i, 'Ton: ' + n + ' (' + SOLF[i] + ')']; }));
  opts($('sc'), Object.keys(SCALES).map(function (k) { return [k, SCALES[k].n]; }));
  opts($('pr'), Object.keys(PROGS).map(function (k) { return [k, PROGS[k].n]; }));
  opts($('mi'), MEL_INST); opts($('ci'), CHD_INST); opts($('cs'), CHD_STYLE);
  opts($('bi'), BAS_INST); opts($('bst'), BAS_STYLE); opts($('kit'), KITS);

  function lofiHz(v) { return 900 * Math.pow(18000 / 900, 1 - v / 100); }
  var masterVol = load('ses.studyo', 80);
  function applyAudio() {
    Ses.setVolume(masterVol / 100);
    Ses.setChannel('mel', st.vm / 100); Ses.setChannel('chd', st.vc / 100); Ses.setChannel('bas', st.vb / 100); Ses.setChannel('drm', st.vd / 100);
    if (Ses.ctx) { Ses.setLofi(lofiHz(st.lf)); Ses.crackle(!!st.cr, 'drm'); }
  }
  function applyParams() {
    [['bpm', ''], ['sw', '%'], ['lf', '%'], ['vm', '%'], ['vc', '%'], ['vb', '%'], ['vd', '%']].forEach(function (p) { $(p[0]).value = st[p[0]]; $(p[0] + '-v').textContent = st[p[0]] + p[1]; });
    $('vol').value = masterVol; $('vol-v').textContent = masterVol + '%';
    ['key', 'sc', 'pr', 'mi', 'ci', 'cs', 'bi', 'bst', 'kit'].forEach(function (k) { $(k).value = st[k]; });
    $('cr').classList.toggle('on', !!st.cr); $('s7').classList.toggle('on', !!st.s7);
    buildMel(); labels(); progChips(); applyAudio();
  }
  ['bpm', 'sw', 'lf', 'vm', 'vc', 'vb', 'vd'].forEach(function (k) {
    $(k).oninput = function () { st[k] = +this.value; $(k + '-v').textContent = st[k] + (k === 'bpm' ? '' : '%'); applyAudio(); persist(); };
  });
  $('vol').oninput = function () { masterVol = +this.value; $('vol-v').textContent = masterVol + '%'; save('ses.studyo', masterVol); applyAudio(); };
  ['key', 'sc', 'pr'].forEach(function (k) {
    $(k).onchange = function () {
      st[k] = k === 'key' ? +this.value : this.value;
      if (k === 'pr' && st.pr === 'ozel' && !st.cust) st.cust = ['0', '0', '0', '0'];
      buildMel(); labels(); progChips(); persist();
    };
  });
  ['mi', 'ci', 'cs', 'bi', 'bst', 'kit'].forEach(function (k) {
    $(k).onchange = function () {
      st[k] = this.value; persist(); Ses.init(); var t = Ses.now() + .01, c = chordAt(0);
      if (k === 'mi') Ses.note(MEL[5], t, { type: st.mi, vel: .45, dur: .5, ch: 'mel', rev: .35 });
      if (k === 'ci') Ses.chord(c.notes, t, { type: st.ci, vel: .3, dur: .9, ch: 'chd', rev: .4, strum: .02 });
      if (k === 'bi') Ses.note(c.root - 12, t, { type: st.bi, vel: .8, dur: .5, ch: 'bas' });
      if (k === 'kit') { Ses.kick(t, 1, st.kit, 'drm'); Ses.snare(t + spb() * 4, .9, st.kit, 'drm'); Ses.hat(t + spb() * 2, .7, st.kit, 'drm'); }
    };
  });
  $('cr').onclick = function () { Ses.init(); st.cr = st.cr ? 0 : 1; this.classList.toggle('on', !!st.cr); applyAudio(); persist(); };
  $('s7').onclick = function () { st.s7 = st.s7 ? 0 : 1; this.classList.toggle('on', !!st.s7); progChips(); persist(); };
  $('rec').onclick = function () { rec = !rec; this.classList.toggle('on', rec); toast(rec ? 'Kayıt açık: A … İ , ile çaldıkların ızgaraya yazılır' : 'Kayıt kapandı'); if (rec) start(); };
  $('clr').onclick = function () { grid.fill(0); paint(); persist(); };

  // the AudioContext is created lazily on the first gesture; apply volumes/filters right after
  var origInit = Ses.init;
  Ses.init = function () { var fresh = !Ses.ctx, c = origInit(); if (fresh) applyAudio(); return c; };

  /* ---------- presets & random ---------- */
  // melody notes are [step, row counted from the bottom], so presets work in any key/scale
  var PRESETS = {
    gece: { bpm: 80, sw: 25, lf: 40, key: 5, sc: 'major', pr: 'lofi', s7: 1, mi: 'rhodes', ci: 'rhodes', cs: 'vurus', bi: 'sub', bst: 'lofi', kit: 'lofi', cr: 1,
      d: ['x.........x.x...', '....x.......x...', '................', 'x.x.x.x.x.x.x.x.', '..............x.', '.......x........', '................'],
      m: [[0, 7], [3, 9], [6, 11], [8, 8], [11, 6], [14, 4]] },
    yagmur: { bpm: 72, sw: 15, lf: 55, key: 9, sc: 'minpent', pr: 'huzun', s7: 1, mi: 'kalimba', ci: 'arp', cs: 'arpej', bi: 'sub', bst: 'kok', kit: 'lofi', cr: 1,
      d: ['x.......x.......', '....x.......x...', '................', '..x...x...x...x.', '................', '................', 'x.xxx.xxx.xxx.xx'],
      m: [[0, 10], [2, 8], [4, 6], [6, 8], [8, 9], [10, 7], [12, 5], [14, 7]] },
    sahil: { bpm: 96, sw: 10, lf: 15, key: 7, sc: 'majpent', pr: 'pop', s7: 0, mi: 'marimba', ci: 'gitar', cs: 'strum', bi: 'kontrbas', bst: 'oktav', kit: 'akustik', cr: 0,
      d: ['x......xx.......', '....x.......x...', '................', 'x.x.x.x.x.x.x.x.', '................', '................', '.x.x.x.x.x.x.x.x'],
      m: [[0, 5], [2, 6], [4, 7], [6, 8], [7, 7], [10, 6], [12, 5], [14, 4]] },
    caz: { bpm: 104, sw: 45, lf: 20, key: 10, sc: 'major', pr: 'caz', s7: 1, mi: 'vibrafon', ci: 'piyano', cs: 'vurus', bi: 'kontrbas', bst: 'yuruyen', kit: 'akustik', cr: 1,
      d: ['x.........x.....', '................', '................', 'x..xx..xx..xx..x', '................', '....x.......x...', '................'],
      m: [[0, 9], [3, 8], [5, 7], [6, 6], [8, 4], [11, 5], [14, 8]] },
    hicaz: { bpm: 90, sw: 5, lf: 25, key: 2, sc: 'hicaz', pr: 'ozel', cust: ['0', '6', '6', '0'], s7: 0, mi: 'gitar', ci: 'yayli', cs: 'pad', bi: 'kontrbas', bst: 'kok', kit: 'akustik', cr: 0,
      d: ['x.....x...x.....', '....x.......x...', '................', '..x...x...x...x.', '................', 'x..x..x...x..x..', '................'],
      m: [[0, 7], [2, 6], [3, 5], [4, 4], [6, 5], [8, 4], [9, 3], [10, 2], [12, 1], [14, 0]] },
    trap: { bpm: 70, sw: 0, lf: 20, key: 1, sc: 'minor', pr: 'epik', s7: 0, mi: 'can', ci: 'pad', cs: 'pad', bi: 'sub', bst: 'lofi', kit: '808', cr: 0,
      d: ['x......x..x.....', '........x.......', '........x.......', 'x.xxx.x.xxx.xxxx', '......x.........', '................', '................'],
      m: [[0, 7], [3, 7], [6, 9], [10, 8], [12, 6]] }
  };
  function loadPreset(p) {
    grid.fill(0);
    p.d.forEach(function (row, i) { for (var s = 0; s < STEPS; s++) if (row[s] === 'x') grid[(NM + i) * STEPS + s] = 1; });
    p.m.forEach(function (n) { grid[(NM - 1 - n[1]) * STEPS + n[0]] = 1; });
    Object.keys(DEF).forEach(function (k) { if (p[k] != null) st[k] = Array.isArray(p[k]) ? p[k].slice() : p[k]; });
    paint(); applyParams(); persist();
  }
  $('preset').onchange = function () { if (PRESETS[this.value]) { Ses.init(); loadPreset(PRESETS[this.value]); start(); } this.value = ''; };

  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  $('rnd').onclick = function () {
    Ses.init();
    var d = ['', '', '', '', '', '', ''], s, kicks = [0], pool = [6, 7, 8, 10, 11, 14];
    for (s = 0; s < 2 + Math.floor(Math.random() * 2); s++) kicks.push(pick(pool));
    var useClap = Math.random() < .35, shk = Math.random() < .4;
    for (s = 0; s < STEPS; s++) {
      d[0] += kicks.indexOf(s) >= 0 ? 'x' : '.';
      var back = s === 4 || s === 12 || (s === 15 && Math.random() < .25);
      d[1] += back && !useClap ? 'x' : '.';
      d[2] += back && useClap ? 'x' : '.';
      d[3] += (s % 2 === 0 || Math.random() < .2) ? 'x' : '.';
      d[4] += (s === 14 && Math.random() < .5) ? 'x' : '.';
      d[5] += (Math.random() < .1 && s % 4 !== 0) ? 'x' : '.';
      d[6] += shk && s % 2 === 1 ? 'x' : '.';
    }
    var m = [], idx = 4 + Math.floor(Math.random() * 4);
    for (s = 0; s < STEPS; s += 1 + Math.floor(Math.random() * 3)) {
      idx = Math.max(0, Math.min(NM - 1, idx + Math.floor(Math.random() * 5) - 2));
      if (Math.random() < .75) m.push([s, idx]);
    }
    var prs = Object.keys(PROGS).filter(function (k) { return k !== 'ozel' && k !== 'dron'; });
    loadPreset({ bpm: 70 + Math.floor(Math.random() * 30), sw: 5 + Math.floor(Math.random() * 35), lf: 15 + Math.floor(Math.random() * 40),
      key: Math.floor(Math.random() * 12), sc: pick(['majpent', 'minpent', 'major', 'minor', 'dorian', 'mixo']), pr: pick(prs), s7: Math.random() < .6 ? 1 : 0,
      mi: pick(MEL_INST)[0], ci: pick(CHD_INST)[0], cs: pick(['pad', 'vurus', 'arpej', 'kirik', 'strum']), bi: pick(BAS_INST)[0], bst: pick(['lofi', 'kok', 'oktav', 'yuruyen']),
      kit: pick(KITS)[0], cr: Math.random() < .4 ? 1 : 0, d: d, m: m });
    start();
    toast('🎲 ' + NOTE[st.key] + ' ' + SCALES[st.sc].n + ' · ' + (PROGS[st.pr].n));
  };

  /* ---------- save / share ---------- */
  var PKEYS = ['bpm', 'sw', 'lf', 'key', 'sc', 'pr', 's7', 'mi', 'ci', 'cs', 'bi', 'bst', 'kit', 'cr', 'vm', 'vc', 'vb', 'vd'];
  function encode() {
    var hex = '';
    for (var r = 0; r < ROWS; r++) { var v = 0; for (var s = 0; s < STEPS; s++) if (grid[r * STEPS + s]) v |= 1 << s; hex += ('000' + v.toString(16)).slice(-4); }
    var q = 'v=2&g=' + hex + '&' + PKEYS.map(function (k) { return k + '=' + encodeURIComponent(st[k]); }).join('&');
    if (st.pr === 'ozel') q += '&cu=' + st.cust.join('.');
    return q;
  }
  function decode(str) {
    var p = new URLSearchParams(str), hex = p.get('g');
    if (p.get('v') !== '2' || !hex || !/^[0-9a-f]+$/i.test(hex) || hex.length !== ROWS * 4) return false;
    for (var r = 0; r < ROWS; r++) { var v = parseInt(hex.substr(r * 4, 4), 16); for (var s = 0; s < STEPS; s++) grid[r * STEPS + s] = (v >> s) & 1; }
    var num = function (k, lo, hi) { var n = parseInt(p.get(k), 10); return isNaN(n) ? DEF[k] : Math.max(lo, Math.min(hi, n)); };
    var oneOf = function (k, list) { var v = p.get(k); return list.indexOf(v) >= 0 ? v : DEF[k]; };
    var ids = function (l) { return l.map(function (x) { return x[0]; }); };
    st.bpm = num('bpm', 60, 140); st.sw = num('sw', 0, 60); st.lf = num('lf', 0, 100); st.key = num('key', 0, 11);
    st.sc = oneOf('sc', Object.keys(SCALES)); st.pr = oneOf('pr', Object.keys(PROGS)); st.s7 = num('s7', 0, 1);
    st.mi = oneOf('mi', ids(MEL_INST)); st.ci = oneOf('ci', ids(CHD_INST)); st.cs = oneOf('cs', ids(CHD_STYLE));
    st.bi = oneOf('bi', ids(BAS_INST)); st.bst = oneOf('bst', ids(BAS_STYLE)); st.kit = oneOf('kit', ids(KITS)); st.cr = num('cr', 0, 1);
    st.vm = num('vm', 0, 100); st.vc = num('vc', 0, 100); st.vb = num('vb', 0, 100); st.vd = num('vd', 0, 100);
    var cu = (p.get('cu') || '').split('.').filter(function (x) { return /^[0-6]\+?$/.test(x); });
    st.cust = cu.length === 4 ? cu : DEF.cust.slice();
    return true;
  }
  var saveT;
  function persist() { clearTimeout(saveT); saveT = setTimeout(function () { save('studyo.beat2', encode()); }, 300); }
  $('share').onclick = function () {
    var url = location.href.split('#')[0] + '#' + encode();
    history.replaceState(null, '', url);
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(function () { toast('Link kopyalandı 🔗'); }, function () { toast('Link adres çubuğunda, oradan kopyalayabilirsin'); });
  };

  /* ---------- keyboard jam ---------- */
  document.addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT' || e.ctrlKey || e.metaKey || e.altKey || e.repeat) return;
    if (e.key === ' ') { e.preventDefault(); playing ? stop() : start(); return; }
    var k = KEYS.indexOf(e.key.toLocaleLowerCase('tr'));
    if (k < 0) return;
    var r = NM - 1 - k;
    Ses.init();
    Ses.note(MEL[r], 0, { type: st.mi, vel: .5, dur: .4, ch: 'mel', rev: .4, dly: .12 });
    labs[r].style.color = 'var(--lab-hit)'; setTimeout(function () { labs[r].style.color = ''; }, 150);
    if (rec && playing && curStep >= 0) {
      var s = (curStep + Math.round((Ses.now() - curTime) / spb()) + STEPS) % STEPS;
      set(r, s, 1);
    }
  });

  /* ---------- start ---------- */
  build();
  var fromHash = location.hash.length > 3 && decode(location.hash.slice(1));
  if (!fromHash) { var saved = load('studyo.beat2', null); if (!(saved && decode(saved))) loadPreset(PRESETS.gece); }
  else toast('Paylaşılan beat yüklendi, ▶ ile çal');
  paint(); applyParams();
})();
