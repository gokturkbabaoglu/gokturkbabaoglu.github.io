/* İnternet radyosu: Radio Browser API + kanal listesi (localStorage).
   Alıcı mantığı: her listede istasyonlar numaralı, CH± o anki çalma listesinde gezer. */
(function () {
  'use strict';

  var SERVERS = ['https://de1.api.radio-browser.info', 'https://de2.api.radio-browser.info', 'https://fi1.api.radio-browser.info'];
  var IL = ['Adana','Adıyaman','Afyonkarahisar','Ağrı','Aksaray','Amasya','Ankara','Antalya','Ardahan','Artvin','Aydın','Balıkesir','Bartın','Batman','Bayburt','Bilecik','Bingöl','Bitlis','Bolu','Burdur','Bursa','Çanakkale','Çankırı','Çorum','Denizli','Diyarbakır','Düzce','Edirne','Elazığ','Erzincan','Erzurum','Eskişehir','Gaziantep','Giresun','Gümüşhane','Hakkari','Hatay','Iğdır','Isparta','İstanbul','İzmir','Kahramanmaraş','Karabük','Karaman','Kars','Kastamonu','Kayseri','Kilis','Kırıkkale','Kırklareli','Kırşehir','Kocaeli','Konya','Kütahya','Malatya','Manisa','Mardin','Mersin','Muğla','Muş','Nevşehir','Niğde','Ordu','Osmaniye','Rize','Sakarya','Samsun','Şanlıurfa','Siirt','Sinop','Şırnak','Sivas','Tekirdağ','Tokat','Trabzon','Tunceli','Uşak','Van','Yalova','Yozgat','Zonguldak'];
  // a few common alternative spellings / district names that point to a province
  var IL_ALIAS = { antakya: 'Hatay', iskenderun: 'Hatay', urfa: 'Şanlıurfa', maras: 'Kahramanmaraş', izmit: 'Kocaeli', adapazari: 'Sakarya', icel: 'Mersin', antep: 'Gaziantep', istambul: 'İstanbul', bodrum: 'Muğla', alanya: 'Antalya', eregli: 'Zonguldak', selcuklu: 'Konya', meram: 'Konya', aksehir: 'Konya', eregli_konya: 'Konya' };
  var PAGE = 300;

  var $ = function (id) { return document.getElementById(id); };
  var audio = $('audio');
  var hls = null;

  var S = {
    tab: 'liste',
    tr: null,          // all Turkish stations (loaded once)
    world: null,       // last world search result
    view: [],          // stations currently listed
    shown: PAGE,
    queue: [], qi: -1, // playback context
    cur: null,
    fav: load('radyo.liste', null),
    triedHls: false,
    timer: null,
    digits: '', digitTimer: null
  };

  /* ---------- helpers ---------- */
  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function norm(s) {
    return String(s || '').toLocaleLowerCase('tr').replace(/[çğıöşüâîû]/g, function (c) { return { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' }[c]; }).replace(/̇/g, '');
  }
  function pad(n) { return n < 10 ? '0' + n : String(n); }
  var IL_N = IL.map(norm);

  function api(path) {
    var i = 0;
    function next() {
      if (i >= SERVERS.length) return Promise.reject(new Error('Radio Browser sunucularına ulaşılamadı'));
      var base = SERVERS[i++];
      return fetch(base + path).then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(next);
    }
    return next();
  }

  function slim(x) {
    return {
      id: x.stationuuid, name: (x.name || '').trim(), url: x.url_resolved || x.url,
      icon: x.favicon || '', tags: (x.tags || '').split(',').filter(Boolean).slice(0, 4).join(', '),
      state: (x.state || '').trim(), cc: x.countrycode || '', country: x.country || '',
      codec: x.codec && x.codec !== 'UNKNOWN' ? x.codec : '', br: x.bitrate || 0, hls: !!x.hls
    };
  }

  function findIl(s) {
    var text = norm(s.name + ' ' + s.state + ' ' + s.tags);
    var tokens = text.split(/[^a-z0-9]+/);
    for (var t = 0; t < tokens.length; t++) {
      var tok = tokens[t];
      if (!tok) continue;
      if (IL_ALIAS[tok]) return IL_ALIAS[tok];
      for (var k = 0; k < IL_N.length; k++) {
        var p = IL_N[k];
        if (tok === p || (p.length >= 5 && tok.indexOf(p) === 0)) return IL[k];
      }
    }
    return '';
  }

  /* ---------- data ---------- */
  function loadTR() {
    if (S.tr) return Promise.resolve(S.tr);
    var cached = null;
    try { cached = JSON.parse(sessionStorage.getItem('radyo.tr') || 'null'); } catch (e) {}
    if (cached) { S.tr = cached; return Promise.resolve(cached); }
    return api('/json/stations/search?countrycode=TR&hidebroken=true&order=clickcount&reverse=true&limit=3000').then(function (rows) {
      var seen = {}, out = [];
      rows.forEach(function (x) {
        var s = slim(x);
        if (!s.url || !s.name) return;
        var key = norm(s.name).replace(/[^a-z0-9]/g, '');
        if (seen[key]) return;           // same station listed twice: keep the most played one
        seen[key] = 1;
        s.il = findIl(s);
        out.push(s);
      });
      S.tr = out;
      try { sessionStorage.setItem('radyo.tr', JSON.stringify(out)); } catch (e) {}
      return out;
    });
  }

  function fillIl() {
    var c = {};
    S.tr.forEach(function (s) { if (s.il) c[s.il] = (c[s.il] || 0) + 1; });
    var sel = $('tr-il');
    sel.innerHTML = '<option value="">Tüm iller (' + S.tr.length + ')</option>' +
      IL.filter(function (n) { return c[n]; }).map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + ' (' + c[n] + ')</option>'; }).join('');
  }

  /* ---------- views ---------- */
  function setTab(t) {
    S.tab = t;
    document.querySelectorAll('.tabs button').forEach(function (b) { b.classList.toggle('on', b.dataset.tab === t); });
    ['liste', 'tr', 'dunya'].forEach(function (n) { $('f-' + n).hidden = n !== t; });
    S.shown = PAGE;
    if (t === 'liste') { S.view = S.fav || []; render(); }
    else if (t === 'tr') {
      if (!S.tr) busy('Türkiye istasyonları yükleniyor…');
      loadTR().then(function () { fillIl(); applyTR(); }).catch(fail);
    } else {
      if (S.world) { S.view = S.world; render(); } else worldSearch();
    }
  }

  function applyTR() {
    if (S.tab !== 'tr') return;
    var q = norm($('tr-q').value.trim()), il = $('tr-il').value, sort = $('tr-sort').value;
    var v = S.tr.filter(function (s) {
      if (il && s.il !== il) return false;
      if (q && norm(s.name + ' ' + s.tags + ' ' + s.state).indexOf(q) < 0) return false;
      return true;
    });
    if (sort === 'ad') v = v.slice().sort(function (a, b) { return a.name.localeCompare(b.name, 'tr'); });
    S.view = v; S.shown = PAGE; render();
  }

  function worldSearch() {
    busy('Aranıyor…');
    var p = ['hidebroken=true', 'order=clickcount', 'reverse=true', 'limit=300'];
    var q = $('w-q').value.trim(), tag = $('w-tag').value, cc = $('w-cc').value;
    if (q) p.push('name=' + encodeURIComponent(q));
    if (tag) p.push('tag=' + encodeURIComponent(tag));
    if (cc) p.push('countrycode=' + cc);
    api('/json/stations/search?' + p.join('&')).then(function (rows) {
      S.world = rows.map(slim).filter(function (s) { return s.url && s.name; });
      if (S.tab === 'dunya') { S.view = S.world; S.shown = PAGE; render(); }
    }).catch(fail);
  }

  function busy(msg) { $('count').textContent = ''; $('list').innerHTML = '<li class="empty">' + esc(msg) + '</li>'; }
  function fail(e) { $('count').textContent = ''; $('list').innerHTML = '<li class="empty">Hata: ' + esc(e.message || e) + '</li>'; }

  function isFav(s) { return (S.fav || []).some(function (f) { return f.id === s.id; }); }

  function sub(s) {
    var a = [];
    if (S.tab !== 'tr' && s.country && s.cc !== 'TR') a.push(s.country);
    if (s.il) a.push(s.il);
    if (s.tags) a.push(s.tags);
    if (s.br) a.push(s.br + ' kbps');
    return a.join(' · ');
  }

  function render() {
    var v = S.view, list = $('list');
    if (!v.length) {
      list.innerHTML = '<li class="empty">' + (S.tab === 'liste' ? 'Listen boş. Türkiye ya da Dünya sekmesinden ☆ ile istasyon ekle.' : 'Sonuç yok.') + '</li>';
      $('count').textContent = '';
      return;
    }
    var n = Math.min(v.length, S.shown), html = '';
    for (var i = 0; i < n; i++) {
      var s = v[i], cur = S.cur && S.cur.id === s.id;
      var ic = s.icon
        ? '<img class="ic" loading="lazy" referrerpolicy="no-referrer" src="' + esc(s.icon) + '" alt="" onerror="this.style.visibility=\'hidden\'">'
        : '<span class="ic"></span>';
      var acts = S.tab === 'liste'
        ? '<button data-a="up" title="Yukarı">▲</button><button data-a="down" title="Aşağı">▼</button><button data-a="del" title="Listeden çıkar">✕</button>'
        : '<button data-a="fav" class="f' + (isFav(s) ? ' on' : '') + '" title="Listeme ekle">' + (isFav(s) ? '★' : '☆') + '</button>';
      html += '<li class="st' + (cur ? ' cur' : '') + '" data-i="' + i + '"><span class="n">' + (i + 1) + '</span>' + ic +
        '<span class="t"><b>' + esc(s.name) + '</b><small>' + esc(sub(s)) + '</small></span><span class="acts">' + acts + '</span></li>';
    }
    if (v.length > n) html += '<li class="empty"><button class="btn" data-a="more">Daha fazla göster (' + (v.length - n) + ')</button></li>';
    list.innerHTML = html;
    $('count').textContent = v.length + ' istasyon';
    paintStations();
  }

  $('list').addEventListener('click', function (e) {
    var b = e.target.closest('button'), li = e.target.closest('.st');
    if (b && b.dataset.a === 'more') { S.shown += PAGE; render(); return; }
    if (!li) return;
    var i = +li.dataset.i, s = S.view[i];
    if (!b) { play(S.view, i); return; }
    var a = b.dataset.a;
    if (a === 'fav') toggleFav(s);
    else if (a === 'del') { S.fav.splice(i, 1); saveFav(); }
    else if (a === 'up' && i > 0) { S.fav.splice(i - 1, 0, S.fav.splice(i, 1)[0]); saveFav(); }
    else if (a === 'down' && i < S.fav.length - 1) { S.fav.splice(i + 1, 0, S.fav.splice(i, 1)[0]); saveFav(); }
  });

  function saveFav() {
    save('radyo.liste', S.fav);
    if (S.tab === 'liste') S.view = S.fav;
    if (S.queueIsFav) { S.queue = S.fav.slice(); S.qi = S.cur ? S.queue.findIndex(function (f) { return f.id === S.cur.id; }) : -1; }
    render(); paintCur();
  }
  function toggleFav(s) {
    if (!s) return;
    S.fav = S.fav || [];
    var k = S.fav.findIndex(function (f) { return f.id === s.id; });
    if (k >= 0) S.fav.splice(k, 1); else S.fav.push({ id: s.id, name: s.name, url: s.url, icon: s.icon, tags: s.tags, state: s.state, cc: s.cc, country: s.country, codec: s.codec, br: s.br, hls: s.hls, il: s.il || '' });
    saveFav();
  }

  /* ---------- skala: frekans ve ibre ---------- */
  var F0 = 87.5, F1 = 108, PADL = 5, PADR = 4.5;
  function fx(f) { return PADL + (f - F0) / (F1 - F0) * (100 - PADL - PADR); }
  // istasyonun adında frekans yazıyorsa onu kullan (ör. "Kral FM 92.0"), yoksa her istasyona sabit bir frekans ver
  function freqOf(s) {
    if (!s) return null;
    var m = String(s.name + ' ' + (s.tags || '')).match(/(?:^|[^\d.,])((?:8[7-9]|9\d|10[0-7])[.,]\d{1,2})(?!\d)/);
    if (m) { var f = parseFloat(m[1].replace(',', '.')); if (f >= F0 && f <= F1) return Math.round(f * 10) / 10; }
    var key = String(s.id || s.name), h = 2166136261;
    for (var i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 16777619);
    return Math.round((87.6 + ((h >>> 0) % 203) / 10) * 10) / 10;
  }
  function buildScale() {
    var html = '<span class="band">FM</span><span class="band mw">MW</span><span class="rule"></span><span class="rule mw"></span>';
    ['İSTANBUL', 'ANKARA', 'İZMİR', 'KONYA', 'LONDRA', 'PARİS', 'ROMA', 'BERLİN', 'MOSKOVA'].forEach(function (c, i, a) {
      html += '<span class="city" style="left:' + (PADL + 4 + i * (100 - PADL - PADR - 8) / (a.length - 1)) + '%">' + c + '</span>';
    });
    for (var t = 88; t <= 108; t += .5) html += '<span class="tk' + (t % 1 ? '' : ' m') + '" style="left:' + fx(t) + '%"></span>';
    for (var n = 88; n <= 108; n += 2) html += '<span class="num' + (n % 4 ? ' x' : '') + '" style="left:' + fx(n) + '%">' + n + '</span>';
    [530, 600, 700, 800, 1000, 1200, 1400, 1600].forEach(function (k, i, a) { html += '<span class="mwn' + (i % 2 ? ' x' : '') + '" style="left:' + (PADL + 6 + i * (100 - PADL - PADR - 10) / (a.length - 1)) + '%">' + k + '</span>'; });
    html += '<span id="stns"></span>';
    $('scale').innerHTML = html;
  }
  buildScale();
  // skaladaki küçük noktalar: o anki listedeki istasyonlar (tıklayınca çalar)
  function paintStations() {
    var list = S.queue.length ? (S.queueIsFav ? S.fav : S.queue) : S.view, box = $('stns');
    if (!box) return;
    if (!list || list.length > 80) { box.innerHTML = ''; return; }
    var html = '';
    list.forEach(function (st, i) {
      html += '<button class="stn' + (S.cur && S.cur.id === st.id ? ' cur' : '') + '" data-i="' + i + '" style="left:' + fx(freqOf(st)) + '%" title="' + esc(st.name) + ' · ' + freqOf(st).toFixed(1) + '"></button>';
    });
    box.innerHTML = html;
    box.onclick = function (e) { var b = e.target.closest('.stn'); if (b) play(list, +b.dataset.i); };
  }
  var lastF = null;
  function setDial(s, sweep) {
    var f = freqOf(s);
    $('freq').textContent = f ? f.toFixed(1) : '--.-';
    $('needle').style.left = (f ? fx(f) : PADL) + '%';
    $('tuneknob').firstElementChild.style.transform = 'rotate(' + ((f || F0) - F0) * 34 + 'deg)';
    if (sweep && f && lastF !== null && lastF !== f) hiss(Math.min(1, Math.abs(f - lastF) / 8));
    lastF = f;
    paintStations();
  }
  // kanal değiştirirken kısa bir parazit sesi (ses düğmesine bağlı, çok kısık)
  var actx = null, noiseBuf = null;
  function hiss(amount) {
    try {
      if (!actx) {
        actx = new (window.AudioContext || window.webkitAudioContext)();
        noiseBuf = actx.createBuffer(1, actx.sampleRate * 1.2, actx.sampleRate);
        var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
      if (actx.state === 'suspended') actx.resume();
      var t = actx.currentTime, dur = .35 + amount * .6;
      var src = actx.createBufferSource(); src.buffer = noiseBuf;
      var bp = actx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.4;
      bp.frequency.setValueAtTime(900, t); bp.frequency.exponentialRampToValueAtTime(2600, t + dur * .5); bp.frequency.exponentialRampToValueAtTime(1200, t + dur);
      var g = actx.createGain(), peak = .06 * audio.volume;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak + .0001, t + .05); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      src.connect(bp); bp.connect(g); g.connect(actx.destination);
      src.start(t); src.stop(t + dur + .05);
    } catch (e) {}
  }

  /* ---------- playback ---------- */
  function play(list, i) {
    if (!list.length) return;
    S.queue = list.slice();
    S.queueIsFav = list === S.fav;
    S.qi = (i + list.length) % list.length;
    tune(S.queue[S.qi]);
  }

  function step(d) {
    if (!S.queue.length) { if (S.view.length) play(S.view, 0); return; }
    play(S.queueIsFav ? S.fav : S.queue, S.qi + d);
  }

  function teardown() {
    clearTimeout(S.timer);
    if (hls) { hls.destroy(); hls = null; }
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
  }

  // on an https page (GitHub Pages) http streams are blocked, so ask the station for https
  var SECURE = location.protocol === 'https:';
  function secure(u) { return SECURE && /^http:/i.test(u) ? u.replace(/^http:/i, 'https:') : u; }
  function isHls(s) { return s.hls || /\.m3u8(\?|$)/i.test(s.url) || /\/playlist(\.m3u8)?(\?|$)/i.test(s.url); }

  function tune(s, forceHls) {
    teardown();
    S.cur = s;
    S.triedHls = !!forceHls;
    save('radyo.son', s);
    paintCur();
    if (!forceHls) setDial(s, true);
    led('wait', 'Bağlanıyor');
    var useHls = (forceHls || isHls(s)) && window.Hls && Hls.isSupported() && !audio.canPlayType('application/vnd.apple.mpegurl');
    if (useHls) {
      S.triedHls = true;
      hls = new Hls({ lowLatencyMode: false });
      hls.on(Hls.Events.ERROR, function (_, d) { if (d.fatal) broken('Yayın açılamadı'); });
      hls.loadSource(secure(s.url));
      hls.attachMedia(audio);
      hls.on(Hls.Events.MANIFEST_PARSED, function () { audio.play().catch(function () {}); });
    } else {
      audio.src = secure(s.url);
      audio.play().catch(function () {});
    }
    S.timer = setTimeout(function () { if (audio.paused || audio.readyState < 2) broken('Yayın yanıt vermiyor'); }, 15000);
    if (s.id) fetch(SERVERS[0] + '/json/url/' + encodeURIComponent(s.id)).catch(function () {}); // Radio Browser click counter
    media(s);
  }

  function broken(msg) {
    if (!S.cur) return;
    // some streams are HLS without saying so: try once with hls.js
    if (!S.triedHls && window.Hls && Hls.isSupported()) { tune(S.cur, true); return; }
    teardown();
    led('err', SECURE && /^http:/i.test(S.cur.url) ? 'Bu yayın güvenli bağlantıyı (https) desteklemiyor' : msg);
  }

  function stop() { teardown(); led('', 'Durduruldu'); }

  audio.addEventListener('playing', function () { clearTimeout(S.timer); led('on', 'Yayında'); });
  audio.addEventListener('waiting', function () { if (S.cur) led('wait', 'Tamponlanıyor'); });
  audio.addEventListener('error', function () { if (S.cur && audio.getAttribute('src') && !hls) broken('Yayın açılamadı'); });

  function led(cls, txt) {
    $('led').className = 'led' + (cls ? ' ' + cls : '');
    $('status').textContent = txt;
    document.body.classList.toggle('playing', cls === 'on' || cls === 'wait');
  }

  function paintCur() {
    var s = S.cur;
    if (!s) return;
    var num = S.qi >= 0 ? S.qi + 1 : '--';
    $('ch').textContent = typeof num === 'number' ? pad(num) : num;
    if (lastF === null) setDial(s, false);
    $('name').textContent = s.name;
    var m = [];
    if (s.il) m.push(s.il); else if (s.country) m.push(s.country);
    if (s.tags) m.push(s.tags);
    if (s.codec) m.push(s.codec + (s.br ? ' ' + s.br + ' kbps' : ''));
    $('meta').textContent = m.join(' · ') || ' ';
    $('src').textContent = S.queueIsFav ? 'Listem' : (S.queue.length ? (S.queue[0].cc === 'TR' && S.queue.every(function (x) { return x.cc === 'TR'; }) ? 'Türkiye' : 'Dünya') : '');
    var logo = $('logo');
    logo.classList.remove('ok');
    if (s.icon) { logo.onload = function () { logo.classList.add('ok'); }; logo.onerror = function () { logo.classList.remove('ok'); }; logo.src = s.icon; }
    else logo.removeAttribute('src');
    $('fav').textContent = isFav(s) ? '★' : '☆';
    $('fav').classList.toggle('on', isFav(s));
    document.title = s.name + ' | Radyo';
    document.querySelectorAll('.st').forEach(function (li) { li.classList.toggle('cur', S.view[+li.dataset.i] && S.view[+li.dataset.i].id === s.id); });
  }

  // Media Session: Firefox passes this to MPRIS, so the station name shows in the desktop media panel
  function media(s) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({ title: s.name, artist: (s.il || s.country || 'İnternet radyosu'), album: 'Radyo', artwork: s.icon ? [{ src: s.icon }] : [] });
    } catch (e) {}
  }
  if ('mediaSession' in navigator) {
    var ms = navigator.mediaSession;
    try {
      ms.setActionHandler('play', function () { if (S.cur) tune(S.cur); });
      ms.setActionHandler('pause', stop);
      ms.setActionHandler('stop', stop);
      ms.setActionHandler('previoustrack', function () { step(-1); });
      ms.setActionHandler('nexttrack', function () { step(1); });
    } catch (e) {}
  }

  /* ---------- controls ---------- */
  function toggle() {
    if (!S.cur) { if (S.view.length) play(S.view, 0); return; }
    if (document.body.classList.contains('playing')) stop(); else tune(S.cur);
  }
  $('play').onclick = toggle;
  $('prev').onclick = function () { step(-1); };
  $('next').onclick = function () { step(1); };
  $('fav').onclick = function () { toggleFav(S.cur); };

  var vol = $('vol');
  vol.value = load('radyo.ses', 80);
  audio.volume = vol.value / 100;
  vol.oninput = function () { audio.volume = vol.value / 100; save('radyo.ses', +vol.value); paintVol(); };
  var vk = $('volknob');
  function paintVol() { vk.firstElementChild.style.transform = 'rotate(' + (-135 + vol.value * 2.7) + 'deg)'; vk.setAttribute('aria-valuenow', vol.value); vk.title = 'Ses: %' + vol.value; }
  function setVol(v) { vol.value = Math.max(0, Math.min(100, Math.round(v))); vol.oninput(); }
  paintVol();
  // düğmeler: sürükle (yukarı/sağa = artır) ya da fare tekerleği
  function dragKnob(el, onDelta) {
    var last = null;
    el.addEventListener('pointerdown', function (e) { last = [e.clientX, e.clientY]; el.setPointerCapture(e.pointerId); e.preventDefault(); });
    el.addEventListener('pointermove', function (e) { if (!last) return; var d = (e.clientX - last[0]) - (e.clientY - last[1]); last = [e.clientX, e.clientY]; onDelta(d); });
    el.addEventListener('pointerup', function () { last = null; });
    el.addEventListener('pointercancel', function () { last = null; });
    el.addEventListener('wheel', function (e) { e.preventDefault(); onDelta(e.deltaY < 0 ? 12 : -12, true); }, { passive: false });
  }
  dragKnob(vk, function (d) { setVol(+vol.value + d * .5); });
  vk.addEventListener('keydown', function (e) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); setVol(+vol.value + (e.key === 'ArrowRight' ? 5 : -5)); }
  });
  var tuneAcc = 0, tuneT = 0;
  dragKnob($('tuneknob'), function (d, wheel) {
    if (wheel) { var now = Date.now(); if (now - tuneT < 250) return; tuneT = now; step(d > 0 ? 1 : -1); return; }
    tuneAcc += d; if (Math.abs(tuneAcc) > 40) { step(tuneAcc > 0 ? 1 : -1); tuneAcc = 0; }
  });

  document.querySelectorAll('.tabs button').forEach(function (b) { b.onclick = function () { setTab(b.dataset.tab); }; });
  var deb;
  $('tr-q').oninput = function () { clearTimeout(deb); deb = setTimeout(applyTR, 150); };
  $('tr-il').onchange = applyTR;
  $('tr-sort').onchange = applyTR;
  $('w-go').onclick = worldSearch;
  $('w-q').onkeydown = function (e) { if (e.key === 'Enter') worldSearch(); };
  $('w-tag').onchange = worldSearch;
  $('w-cc').onchange = worldSearch;

  // receiver keys: digits = channel number, ↑↓ / PgUp PgDn = CH±, space = play/stop, F = add to list
  document.addEventListener('keydown', function (e) {
    var tag = (e.target.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'select' || tag === 'textarea' || e.ctrlKey || e.altKey || e.metaKey) return;
    if (/^[0-9]$/.test(e.key)) {
      S.digits = (S.digits + e.key).slice(-4);
      $('ch').textContent = S.digits;
      clearTimeout(S.digitTimer);
      S.digitTimer = setTimeout(function () {
        var n = parseInt(S.digits, 10); S.digits = '';
        if (n >= 1 && n <= S.view.length) play(S.view, n - 1);
        else if (S.cur) paintCur();
        else $('ch').textContent = '--';
      }, 1200);
      return;
    }
    if (e.key === 'ArrowUp' || e.key === 'PageUp') { e.preventDefault(); step(-1); }
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') { e.preventDefault(); step(1); }
    else if (e.key === ' ') { e.preventDefault(); toggle(); }
    else if (e.key === 'f' || e.key === 'F') toggleFav(S.cur);
  });

  /* ---------- start ---------- */
  var last = load('radyo.son', null);
  if (S.fav === null) {
    // first visit: seed "Listem" with the 12 most listened Turkish stations
    S.fav = [];
    busy('İlk açılış: Türkiye listesi hazırlanıyor…');
    loadTR().then(function (tr) {
      S.fav = tr.slice(0, 12).map(function (s) { return s; });
      save('radyo.liste', S.fav);
      setTab('liste');
    }).catch(fail);
  } else {
    setTab('liste');
  }
  if (last) {
    S.cur = last;
    var k = (S.fav || []).findIndex(function (f) { return f.id === last.id; });
    if (k >= 0) { S.queue = S.fav.slice(); S.queueIsFav = true; S.qi = k; }
    paintCur();
    led('', 'Hazır');
  }
})();
