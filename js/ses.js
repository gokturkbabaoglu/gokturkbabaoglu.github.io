/* Shared Web Audio engine (aquarium + studio). Everything is synthesised, no samples.
   Channels: each has its own volume and its own reverb/delay sends, so a channel at 0 is fully silent. */
var Ses = (function () {
  'use strict';
  var ctx = null, master, bus, lofi, revIn, dlyIn, noiseBuf, crackleSrc = null;
  var channels = {}, vols = {}, masterVol = 0.8, ksCache = {};

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
    var AC = window.AudioContext || window.webkitAudioContext;
    ctx = new AC();
    var comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.006; comp.release.value = 0.25;
    master = ctx.createGain(); master.gain.value = masterVol;
    lofi = ctx.createBiquadFilter(); lofi.type = 'lowpass'; lofi.frequency.value = 18000; lofi.Q.value = 0.4;
    lofi.connect(master); master.connect(comp); comp.connect(ctx.destination);
    bus = lofi;

    var rev = ctx.createConvolver(); rev.buffer = impulse(3.2, 3);
    var revLp = ctx.createBiquadFilter(); revLp.type = 'lowpass'; revLp.frequency.value = 5000;
    revIn = ctx.createGain(); revIn.connect(rev); rev.connect(revLp); revLp.connect(bus);

    var dly = ctx.createDelay(1.5), fb = ctx.createGain(), dlf = ctx.createBiquadFilter();
    dly.delayTime.value = 0.42; fb.gain.value = 0.3; dlf.type = 'lowpass'; dlf.frequency.value = 2000;
    dlyIn = ctx.createGain(); dlyIn.connect(dly); dly.connect(dlf); dlf.connect(fb); fb.connect(dly); dlf.connect(bus);

    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    var d = noiseBuf.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  function impulse(sec, decay) {
    var len = ctx.sampleRate * sec, b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
    return b;
  }
  function gain(v, to) { var g = ctx.createGain(); g.gain.value = v; if (to) g.connect(to); return g; }

  function channel(name) {
    name = name || 'main';
    if (!channels[name]) {
      var v = vols[name] == null ? 1 : vols[name];
      channels[name] = { dry: gain(v, bus), rev: gain(v, revIn), dly: gain(v, dlyIn) };
    }
    return channels[name];
  }
  function setChannel(name, v) {
    vols[name] = v;
    var c = channels[name];
    if (c && ctx) [c.dry, c.rev, c.dly].forEach(function (g) { g.gain.setTargetAtTime(v, ctx.currentTime, 0.03); });
  }
  function route(node, o) {
    var c = channel(o && o.ch);
    node.connect(c.dry);
    if (o && o.rev) node.connect(gain(o.rev, c.rev));
    if (o && o.dly) node.connect(gain(o.dly, c.dly));
  }
  // percussive envelope
  function env(g, t, peak, a, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
  }
  // sustained envelope: attack, hold until t+dur, release
  function adsr(g, t, peak, a, dur, rel) {
    peak = Math.max(peak, 0.0002);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.setValueAtTime(peak, t + Math.max(a, dur));
    g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(a, dur) + rel);
    return t + Math.max(a, dur) + rel;
  }
  function osc(type, f, t, stop) { var o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f, t); o.start(t); o.stop(stop + 0.05); return o; }
  function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
  function now() { return ctx ? ctx.currentTime : 0; }
  function noise(t, dur) { var s = ctx.createBufferSource(); s.buffer = noiseBuf; s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05); return s; }
  function vibrato(target, t, end, rate, depth, delay) {
    var l = osc('sine', rate, t, end), lg = ctx.createGain();
    lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(depth, t + (delay || 0.3));
    l.connect(lg); lg.connect(target);
  }

  // Karplus-Strong plucked string, rendered once per pitch and cached
  function ksBuffer(midi, kind) {
    var key = kind + midi;
    if (ksCache[key]) return ksCache[key];
    var sr = ctx.sampleRate, f = mtof(midi), N = Math.max(2, Math.round(sr / f));
    var len = Math.floor(sr * (kind === 'bass' ? 2.2 : 2.6)), out = new Float32Array(len), buf = new Float32Array(N);
    var bright = kind === 'bass' ? 0.25 : kind === 'harp' ? 0.85 : 0.6, prev = 0;
    for (var i = 0; i < N; i++) { var r = Math.random() * 2 - 1; prev = prev + (r - prev) * bright; buf[i] = prev; }
    var decay = kind === 'bass' ? 0.9985 : 0.997, idx = 0;
    for (i = 0; i < len; i++) {
      var cur = buf[idx], nx = buf[(idx + 1) % N];
      buf[idx] = (cur + nx) * 0.5 * decay;
      out[i] = cur; idx = (idx + 1) % N;
    }
    var b = ctx.createBuffer(1, len, sr); b.getChannelData(0).set(out);
    ksCache[key] = b;
    return b;
  }

  var VOICES = {
    rhodes: function (f, t, v, dur, out) {
      var end = t + Math.max(dur, 0.4) + 1.6;
      var car = osc('sine', f, t, end), mod = osc('sine', f, t, end), mg = ctx.createGain();
      mg.gain.setValueAtTime(f * 1.6, t); mg.gain.exponentialRampToValueAtTime(f * 0.08, t + 0.8);
      mod.connect(mg); mg.connect(car.frequency);
      var g = ctx.createGain(); car.connect(g); g.connect(out);
      env(g, t, v * 0.5, 0.005, Math.max(dur, 0.4) + 1.5);
      return end;
    },
    piyano: function (f, t, v, dur, out) {
      var dec = 2.2 + 200 / f, end = t + dec;
      [1, .45, .22, .12, .06, .03].forEach(function (a, i) {
        var n = i + 1, o = osc('sine', f * n * Math.sqrt(1 + 0.0004 * n * n), t, end), g = ctx.createGain();
        o.connect(g); g.connect(out); env(g, t, v * 0.32 * a, 0.003, dec / (1 + i * 0.6));
      });
      var h = noise(t, 0.02), hp = ctx.createBiquadFilter(), hg = ctx.createGain();
      hp.type = 'bandpass'; hp.frequency.value = f * 4; h.connect(hp); hp.connect(hg); hg.connect(out); env(hg, t, v * 0.05, 0.001, 0.02);
      return end;
    },
    kalimba: function (f, t, v, dur, out) {
      var end = t + 1.6, a = osc('sine', f, t, end), b = osc('sine', f * 5.4, t, t + 0.3), bg = ctx.createGain(), g = ctx.createGain();
      b.connect(bg); bg.connect(out); env(bg, t, v * 0.15, 0.002, 0.1);
      a.connect(g); g.connect(out); env(g, t, v * 0.55, 0.003, 1.5);
      return end;
    },
    marimba: function (f, t, v, dur, out) {
      var end = t + 1, a = osc('sine', f, t, end), b = osc('sine', f * 3.93, t, t + 0.2), g = ctx.createGain(), bg = ctx.createGain();
      a.connect(g); g.connect(out); env(g, t, v * 0.6, 0.002, 0.7);
      b.connect(bg); bg.connect(out); env(bg, t, v * 0.18, 0.001, 0.07);
      return end;
    },
    vibrafon: function (f, t, v, dur, out) {
      var end = t + 3, a = osc('sine', f, t, end), b = osc('sine', f * 4, t, t + 0.5), g = ctx.createGain(), bg = ctx.createGain(), tg = ctx.createGain();
      a.connect(g); b.connect(bg); bg.connect(g); g.connect(tg); tg.connect(out);
      env(g, t, v * 0.45, 0.002, 2.8); env(bg, t, 0.3, 0.001, 0.3);
      var tr = osc('sine', 5.5, t, end), trg = ctx.createGain(); trg.gain.value = 0.3; tr.connect(trg); trg.connect(tg.gain);
      return end;
    },
    can: function (f, t, v, dur, out) { // bell (FM, inharmonic ratio)
      var end = t + 3.5, car = osc('sine', f, t, end), mod = osc('sine', f * 3.5, t, end), mg = ctx.createGain(), g = ctx.createGain();
      mg.gain.setValueAtTime(f * 3, t); mg.gain.exponentialRampToValueAtTime(f * 0.2, t + 2);
      mod.connect(mg); mg.connect(car.frequency); car.connect(g); g.connect(out);
      env(g, t, v * 0.32, 0.002, 3.3);
      return end;
    },
    muzikkutusu: function (f, t, v, dur, out) {
      var end = t + 1.8, a = osc('sine', f * 2, t, end), b = osc('triangle', f * 4, t, t + 0.4), g = ctx.createGain(), bg = ctx.createGain();
      a.connect(g); g.connect(out); env(g, t, v * 0.35, 0.001, 1.6);
      b.connect(bg); bg.connect(out); env(bg, t, v * 0.06, 0.001, 0.2);
      return end;
    },
    flut: function (f, t, v, dur, out) {
      dur = Math.max(dur, 0.25);
      var end = t + dur + 0.3, a = osc('sine', f, t, end), b = osc('sine', f * 2, t, end), bg = ctx.createGain(), g = ctx.createGain();
      bg.gain.value = 0.12; b.connect(bg); bg.connect(g); a.connect(g); g.connect(out);
      adsr(g, t, v * 0.4, 0.07, dur, 0.25);
      vibrato(a.frequency, t, end, 5, f * 0.006, 0.25); vibrato(b.frequency, t, end, 5, f * 0.012, 0.25);
      var n = noise(t, dur + 0.3), bp = ctx.createBiquadFilter(), ng = ctx.createGain();
      bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 2; n.connect(bp); bp.connect(ng); ng.connect(out);
      adsr(ng, t, v * 0.05, 0.05, dur, 0.2);
      return end;
    },
    lead: function (f, t, v, dur, out) {
      dur = Math.max(dur, 0.2);
      var end = t + dur + 0.3, a = osc('sawtooth', f, t, end), b = osc('square', f * 1.004, t, end), lp = ctx.createBiquadFilter(), g = ctx.createGain(), bg = ctx.createGain();
      bg.gain.value = 0.5; b.connect(bg); bg.connect(lp); a.connect(lp);
      lp.type = 'lowpass'; lp.Q.value = 3; lp.frequency.setValueAtTime(f * 2, t); lp.frequency.exponentialRampToValueAtTime(f * 6, t + 0.05); lp.frequency.exponentialRampToValueAtTime(f * 2.5, t + 0.4);
      lp.connect(g); g.connect(out); adsr(g, t, v * 0.16, 0.01, dur, 0.2);
      vibrato(a.frequency, t, end, 5.5, f * 0.008, 0.3);
      return end;
    },
    gitar: function (f, t, v, dur, out, midi) {
      var s = ctx.createBufferSource(); s.buffer = ksBuffer(midi, 'gtr');
      var lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 3500;
      s.connect(lp); lp.connect(g); g.connect(out); g.gain.value = v * 0.9;
      s.start(t); return t + 2.6;
    },
    arp: function (f, t, v, dur, out, midi) { // harp
      var s = ctx.createBufferSource(); s.buffer = ksBuffer(midi, 'harp');
      var g = ctx.createGain(); s.connect(g); g.connect(out); g.gain.value = v * 0.8;
      s.start(t); return t + 2.6;
    },
    org: function (f, t, v, dur, out) {
      dur = Math.max(dur, 0.2);
      var end = t + dur + 0.15, g = ctx.createGain();
      [[1, 1], [2, .6], [3, .35], [4, .25], [6, .1]].forEach(function (p) { var o = osc('sine', f * p[0], t, end), og = gain(p[1], g); o.connect(og); });
      var tg = ctx.createGain(); g.connect(tg); tg.connect(out);
      var tr = osc('sine', 6.2, t, end), trg = ctx.createGain(); trg.gain.value = 0.15; tr.connect(trg); trg.connect(tg.gain);
      adsr(g, t, v * 0.12, 0.015, dur, 0.1);
      return end;
    },
    yayli: function (f, t, v, dur, out) { // strings
      dur = Math.max(dur, 0.4);
      var end = t + dur + 0.8, lp = ctx.createBiquadFilter(), g = ctx.createGain();
      lp.type = 'lowpass'; lp.frequency.value = Math.min(4000, f * 5); lp.connect(g); g.connect(out);
      [-9, 0, 8].forEach(function (c) { var o = osc('sawtooth', f, t, end); o.detune.value = c; o.connect(lp); vibrato(o.frequency, t, end, 5 + c * 0.03, f * 0.004, 0.5); });
      adsr(g, t, v * 0.09, 0.35, dur, 0.7);
      return end;
    },
    pad: function (f, t, v, dur, out) {
      dur = Math.max(dur, 0.5);
      var end = t + dur + 1.5, lp = ctx.createBiquadFilter(), g = ctx.createGain();
      lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(g); g.connect(out);
      var a = osc('sine', f, t, end), b = osc('triangle', f, t, end); b.detune.value = 7; a.connect(lp);
      var bg = gain(0.5, lp); b.connect(bg);
      adsr(g, t, v * 0.22, Math.min(0.8, dur / 3), dur, 1.4);
      return end;
    },
    // bass voices
    sub: function (f, t, v, dur, out) {
      dur = Math.max(dur, 0.15);
      var end = t + dur + 0.1, a = osc('sine', f, t, end), b = osc('triangle', f, t, end), g = ctx.createGain(), bg = gain(0.25, g);
      a.connect(g); b.connect(bg); g.connect(out); adsr(g, t, v * 0.7, 0.008, dur * 0.85, 0.1);
      return end;
    },
    synthbas: function (f, t, v, dur, out) {
      dur = Math.max(dur, 0.15);
      var end = t + dur + 0.1, a = osc('sawtooth', f, t, end), s = osc('sine', f / 2, t, end), lp = ctx.createBiquadFilter(), g = ctx.createGain();
      lp.type = 'lowpass'; lp.Q.value = 6; lp.frequency.setValueAtTime(f * 8, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.25);
      a.connect(lp); lp.connect(g); var sg = gain(0.5, g); s.connect(sg); g.connect(out);
      adsr(g, t, v * 0.35, 0.005, dur * 0.85, 0.08);
      return end;
    },
    kontrbas: function (f, t, v, dur, out, midi) {
      var s = ctx.createBufferSource(); s.buffer = ksBuffer(midi, 'bass');
      var lp = ctx.createBiquadFilter(), g = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 900;
      s.connect(lp); lp.connect(g); g.connect(out);
      adsr(g, t, v * 1.6, 0.004, Math.max(dur, 0.2), 0.25);
      s.start(t); return t + Math.max(dur, 0.2) + 0.3;
    },
    bloop: function (f, t, v, dur, out) {
      var end = t + 0.35, w = osc('sine', f * 0.55, t, end), g = ctx.createGain();
      w.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.09);
      w.connect(g); g.connect(out); env(g, t, v * 0.5, 0.004, 0.25);
      return end;
    }
  };

  /* note(midi, time, {type, vel, dur, ch, rev, dly}) */
  function note(midi, t, o) {
    if (!ctx) return;
    o = o || {}; t = t || ctx.currentTime;
    var voice = VOICES[o.type] || VOICES.rhodes, out = ctx.createGain();
    voice(mtof(midi), t, o.vel == null ? 0.5 : o.vel, o.dur || 0.3, out, midi);
    route(out, { ch: o.ch, rev: o.rev == null ? 0.3 : o.rev, dly: o.dly || 0 });
  }
  function chord(midis, t, o) { midis.forEach(function (m, i) { note(m, t + (o && o.strum ? i * o.strum : 0), o); }); }

  /* ---------- drums: kit = lofi | 808 | akustik ---------- */
  function kick(t, v, kit, ch) {
    v = v || 1; var g = ctx.createGain(), o;
    if (kit === '808') {
      o = osc('sine', 125, t, t + 1.1); o.frequency.exponentialRampToValueAtTime(44, t + 0.09);
      env(g, t, v * 0.95, 0.002, 1.0);
    } else if (kit === 'akustik') {
      o = osc('sine', 115, t, t + 0.4); o.frequency.exponentialRampToValueAtTime(52, t + 0.08);
      env(g, t, v * 0.9, 0.002, 0.3);
      var n = noise(t, 0.02), lp = ctx.createBiquadFilter(), ng = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 3000;
      n.connect(lp); lp.connect(ng); env(ng, t, v * 0.25, 0.001, 0.015); route(ng, { ch: ch });
    } else {
      o = osc('sine', 140, t, t + 0.5); o.frequency.exponentialRampToValueAtTime(42, t + 0.13);
      env(g, t, v * 0.9, 0.002, 0.42);
    }
    o.connect(g); route(g, { ch: ch });
  }
  function snare(t, v, kit, ch) {
    v = v || 1;
    var n = noise(t, 0.35), f = ctx.createBiquadFilter(), g = ctx.createGain();
    f.type = kit === '808' ? 'highpass' : 'bandpass'; f.frequency.value = kit === '808' ? 1500 : kit === 'akustik' ? 2800 : 1700; f.Q.value = 0.6;
    n.connect(f); f.connect(g); env(g, t, v * (kit === 'lofi' || !kit ? 0.4 : 0.45), 0.002, kit === 'akustik' ? 0.26 : 0.18);
    route(g, { ch: ch, rev: kit === 'akustik' ? 0.3 : 0.2 });
    (kit === 'akustik' ? [180, 330] : [kit === '808' ? 230 : 185]).forEach(function (fr) {
      var o = osc('triangle', fr, t, t + 0.15), og = ctx.createGain(); env(og, t, v * 0.28, 0.002, 0.09); o.connect(og); route(og, { ch: ch });
    });
  }
  function clap(t, v, kit, ch) {
    v = v || 1;
    var bp = ctx.createBiquadFilter(), g = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = 1200; bp.Q.value = 0.8; bp.connect(g);
    [0, 0.011, 0.023].forEach(function (d) { var n = noise(t + d, 0.02), ng = ctx.createGain(); n.connect(ng); ng.connect(bp); env(ng, t + d, 1, 0.001, 0.012); });
    var tail = noise(t + 0.03, 0.2), tg = ctx.createGain(); tail.connect(tg); tg.connect(bp); env(tg, t + 0.03, 0.6, 0.002, 0.15);
    g.gain.value = v * 0.5; route(g, { ch: ch, rev: 0.25 });
  }
  function hat(t, v, kit, ch, open) {
    v = v || 1;
    var src = ctx.createGain(), hp = ctx.createBiquadFilter(), g = ctx.createGain(), dec = open ? 0.32 : 0.045;
    if (kit === '808') { // classic: six detuned square waves
      [205.3, 304.4, 369.6, 522.7, 540, 800].forEach(function (fr) { var o = osc('square', fr * 2, t, t + dec + 0.05); o.connect(src); });
      src.gain.value = 0.25;
    } else { var n = noise(t, dec + 0.05); n.connect(src); }
    hp.type = 'highpass'; hp.frequency.value = kit === 'akustik' ? 6500 : 7500;
    src.connect(hp); hp.connect(g); env(g, t, v * (kit === '808' ? 0.22 : 0.18), 0.001, dec);
    route(g, { ch: ch });
  }
  function rim(t, v, kit, ch) {
    v = v || 1;
    var g = ctx.createGain();
    if (kit === 'akustik') { var n = noise(t, 0.05), bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1300; bp.Q.value = 4; n.connect(bp); bp.connect(g); env(g, t, v * 0.6, 0.001, 0.04); }
    else { var o = osc(kit === '808' ? 'triangle' : 'square', 1700, t, t + 0.05), b2 = ctx.createBiquadFilter(); b2.type = 'bandpass'; b2.frequency.value = 1800; b2.Q.value = 3; o.connect(b2); b2.connect(g); env(g, t, v * 0.25, 0.001, 0.035); }
    route(g, { ch: ch, rev: 0.25 });
  }
  function shaker(t, v, kit, ch) {
    v = v || 1;
    var n = noise(t, 0.1), bp = ctx.createBiquadFilter(), g = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = 6000; bp.Q.value = 1;
    n.connect(bp); bp.connect(g);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v * 0.14, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    route(g, { ch: ch });
  }

  /* aquarium bubble: a short rising sine blip */
  function bubble(t, size, ch, vel) {
    if (!ctx) return;
    t = t || ctx.currentTime;
    var f = 1400 / (0.6 + size), o = osc('sine', f, t, t + 0.12), g = ctx.createGain();
    o.frequency.exponentialRampToValueAtTime(f * 2.2, t + 0.06);
    o.connect(g); env(g, t, (vel || 0.12), 0.003, 0.07);
    route(g, { ch: ch || 'ortam', rev: 0.2 });
  }

  function crackle(on, ch) {
    if (!ctx) return;
    if (!on) { if (crackleSrc) { crackleSrc.stop(); crackleSrc = null; } return; }
    if (crackleSrc) return;
    var len = ctx.sampleRate * 3, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.012 + (Math.random() < 0.0004 ? (Math.random() * 2 - 1) * 0.6 : 0);
    var s = ctx.createBufferSource(), hp = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = b; s.loop = true; hp.type = 'highpass'; hp.frequency.value = 900; g.gain.value = 0.3;
    s.connect(hp); hp.connect(g); g.connect(channel(ch).dry); s.start(); crackleSrc = s;
  }

  function setLofi(hz) { if (lofi) lofi.frequency.setTargetAtTime(hz, ctx.currentTime, 0.05); }
  function setVolume(v) { masterVol = v; if (master) master.gain.setTargetAtTime(v, ctx.currentTime, 0.05); }
  function analyser() { var a = ctx.createAnalyser(); a.fftSize = 1024; master.connect(a); return a; }

  return { init: init, note: note, chord: chord, kick: kick, snare: snare, clap: clap, hat: hat, rim: rim, shaker: shaker,
    bubble: bubble, crackle: crackle, setChannel: setChannel, setLofi: setLofi, setVolume: setVolume, analyser: analyser,
    mtof: mtof, now: now, voices: Object.keys(VOICES), get ctx() { return ctx; } };
})();
