/* Mini radio: a small, unobtrusive player in the bottom-right corner.
   Self-contained (injects its own markup and styles). Shares "Listem" (localStorage radyo.liste) with radyo.html. */
(function () {
  'use strict';
  var PAGE = (location.pathname.split('/').pop() || 'index.html').replace('.html', '') || 'index';
  var VOLKEY = 'radyo.ses.' + PAGE; // each page keeps its own radio volume
  var SERVERS = ['https://de1.api.radio-browser.info', 'https://de2.api.radio-browser.info'];
  var HLS_SRC = 'vendor/hls.light.min.js';

  var css = '' +
    '#mr{position:fixed;right:16px;bottom:16px;z-index:50;font:13px "DM Sans",system-ui,sans-serif;color:#f4ede2;user-select:none}' +
    '#mr .pill{display:flex;align-items:center;gap:2px;background:rgba(20,17,13,.78);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);border:1px solid rgba(255,255,255,.1);border-radius:999px;padding:4px;box-shadow:0 6px 24px rgba(0,0,0,.25);transition:opacity .2s}' +
    '#mr.idle .pill{opacity:.55}#mr.idle .pill:hover{opacity:1}' +
    '#mr button{border:0;background:transparent;color:inherit;cursor:pointer;width:30px;height:30px;border-radius:50%;display:grid;place-items:center;font-size:13px;padding:0}' +
    '#mr button:hover{background:rgba(255,255,255,.1)}' +
    '#mr .tog{width:34px;height:34px;font-size:16px;position:relative}' +
    '#mr .led{position:absolute;right:5px;top:5px;width:7px;height:7px;border-radius:50%;background:#4a3f33}' +
    '#mr .led.on{background:#6fe36b;box-shadow:0 0 6px #6fe36b}#mr .led.wait{background:#ffb43c;animation:mrb .8s infinite}#mr .led.err{background:#ff4b3c}' +
    '@keyframes mrb{50%{opacity:.3}}' +
    '#mr .body{display:none;align-items:center;gap:2px}#mr.open .body{display:flex}' +
    '#mr .nm{max-width:150px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:0 6px;cursor:pointer}' +
    '#mr .nm small{display:block;font-size:10.5px;color:#a08b74;line-height:1.1}' +
    '#mr .pp{background:#e0661b;color:#1a120a}#mr .pp:hover{background:#f07a2d}' +
    '#mr .pop{position:absolute;right:0;bottom:48px;width:260px;max-height:340px;display:none;flex-direction:column;background:rgba(20,17,13,.92);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);border:1px solid rgba(255,255,255,.1);border-radius:14px;overflow:hidden;box-shadow:0 10px 30px rgba(0,0,0,.35)}' +
    '#mr.list .pop{display:flex}' +
    '#mr .pop ol{list-style:none;margin:0;padding:6px;overflow:auto;flex:1}' +
    '#mr .pop li{display:flex;gap:8px;align-items:center;padding:6px 8px;border-radius:8px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}' +
    '#mr .pop li:hover{background:rgba(255,255,255,.08)}#mr .pop li.cur{color:#ffb070}' +
    '#mr .pop li b{font:700 11px "JetBrains Mono",monospace;color:#7d6650;min-width:18px;text-align:right}' +
    '#mr .pop .ft{display:flex;align-items:center;gap:8px;padding:8px 10px;border-top:1px solid rgba(255,255,255,.08);font-size:12px;color:#a08b74}' +
    '#mr .pop input{flex:1;accent-color:#e0661b}' +
    '#mr .pop a{color:#ffb070;text-decoration:none;white-space:nowrap}';

  var html = '' +
    '<div class="pop"><ol></ol><div class="ft"><span>Ses</span><input type="range" min="0" max="100"><a href="radyo.html" target="_blank" rel="noopener">Tam sayfa ↗</a></div></div>' +
    '<div class="pill">' +
      '<div class="body">' +
        '<div class="nm" title="Kanal listesi"><span>Radyo</span><small>kapalı</small></div>' +
        '<button class="pv" title="Önceki kanal">⏮</button>' +
        '<button class="pp" title="Çal / durdur">▶</button>' +
        '<button class="nx" title="Sonraki kanal">⏭</button>' +
        '<button class="ls" title="Kanal listesi">☰</button>' +
        '<button class="fs" title="Radyoyu ayrı sayfada aç">↗</button>' +
      '</div>' +
      '<button class="tog" title="Radyo"><span>📻</span><i class="led"></i></button>' +
    '</div>';

  function load(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(s) { return String(s || '').replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }

  var st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
  var root = document.createElement('div'); root.id = 'mr'; root.className = 'idle'; root.innerHTML = html;
  document.body.appendChild(root);
  var q = function (s) { return root.querySelector(s); };
  var audio = new Audio(); audio.preload = 'none';
  var hls = null, list = load('radyo.liste', null) || [], idx = -1, playing = false, timer = null, triedHls = false;

  var last = load('radyo.son', null);
  if (last) { idx = list.findIndex(function (s) { return s.id === last.id; }); }

  var vol = q('.pop input');
  vol.value = load(VOLKEY, 60); audio.volume = vol.value / 100;
  vol.oninput = function () { audio.volume = vol.value / 100; save(VOLKEY, +vol.value); };

  function ensureList() {
    if (list.length) return Promise.resolve(list);
    // first visit: same seed as radyo.html (12 most played Turkish stations)
    var i = 0;
    function tryNext() {
      if (i >= SERVERS.length) return Promise.reject(new Error('liste alınamadı'));
      return fetch(SERVERS[i++] + '/json/stations/search?countrycode=TR&hidebroken=true&order=clickcount&reverse=true&limit=40')
        .then(function (r) { return r.json(); }).catch(tryNext);
    }
    return tryNext().then(function (rows) {
      var seen = {};
      list = rows.filter(function (x) { var k = (x.name || '').toLowerCase().replace(/\W/g, ''); if (!x.url_resolved || seen[k]) return false; seen[k] = 1; return true; })
        .slice(0, 12).map(function (x) { return { id: x.stationuuid, name: x.name.trim(), url: x.url_resolved, icon: x.favicon || '', tags: (x.tags || '').split(',').slice(0, 3).join(', '), cc: x.countrycode, country: x.country, codec: x.codec, br: x.bitrate, hls: !!x.hls, il: '' }; });
      save('radyo.liste', list);
      return list;
    });
  }

  // on an https page (GitHub Pages) http streams are blocked, so ask the station for https
  var SECURE = location.protocol === 'https:';
  function secure(u) { return SECURE && /^http:/i.test(u) ? u.replace(/^http:/i, 'https:') : u; }
  function withHls(cb) {
    if (window.Hls) return cb();
    var s = document.createElement('script'); s.src = HLS_SRC; s.onload = cb; s.onerror = cb; document.head.appendChild(s);
  }

  function led(c, sub) {
    q('.led').className = 'led' + (c ? ' ' + c : '');
    q('.nm small').textContent = sub;
    q('.pp').textContent = (c === 'on' || c === 'wait') ? '❚❚' : '▶';
    playing = c === 'on' || c === 'wait';
    root.classList.toggle('idle', !playing && !root.classList.contains('open'));
  }

  function teardown() {
    clearTimeout(timer);
    if (hls) { hls.destroy(); hls = null; }
    audio.pause(); audio.removeAttribute('src'); audio.load();
  }

  function tune(i, forceHls) {
    if (!list.length) return;
    idx = (i + list.length) % list.length;
    var s = list[idx];
    teardown(); triedHls = !!forceHls;
    save('radyo.son', s);
    q('.nm span').textContent = (idx + 1) + '. ' + s.name;
    led('wait', 'bağlanıyor…');
    paintList();
    var needHls = forceHls || s.hls || /\.m3u8(\?|$)|\/playlist/i.test(s.url);
    var go = function () {
      if (needHls && window.Hls && Hls.isSupported() && !audio.canPlayType('application/vnd.apple.mpegurl')) {
        triedHls = true;
        hls = new Hls();
        hls.on(Hls.Events.ERROR, function (_, d) { if (d.fatal) fail(); });
        hls.loadSource(secure(s.url)); hls.attachMedia(audio);
        hls.on(Hls.Events.MANIFEST_PARSED, function () { audio.play().catch(function () {}); });
      } else { audio.src = secure(s.url); audio.play().catch(function () {}); }
    };
    if (needHls) withHls(go); else go();
    timer = setTimeout(function () { if (audio.paused || audio.readyState < 2) fail(); }, 15000);
    if ('mediaSession' in navigator) try { navigator.mediaSession.metadata = new MediaMetadata({ title: s.name, artist: 'Radyo', artwork: s.icon ? [{ src: s.icon }] : [] }); } catch (e) {}
  }

  function fail() {
    if (idx < 0) return;
    if (!triedHls) { withHls(function () { if (window.Hls && Hls.isSupported()) tune(idx, true); else { teardown(); led('err', 'açılamadı'); } }); return; }
    teardown(); led('err', SECURE && /^http:/i.test(list[idx].url) ? 'https desteklemiyor' : 'yayın açılamadı');
  }
  function stop() { teardown(); led('', 'durduruldu'); }

  audio.addEventListener('playing', function () { clearTimeout(timer); led('on', 'yayında'); });
  audio.addEventListener('waiting', function () { if (playing) led('wait', 'tamponlanıyor'); });
  audio.addEventListener('error', function () { if (audio.getAttribute('src') && !hls) fail(); });

  function paintList() {
    q('.pop ol').innerHTML = list.length ? list.map(function (s, i) {
      return '<li data-i="' + i + '"' + (i === idx ? ' class="cur"' : '') + '><b>' + (i + 1) + '</b>' + esc(s.name) + '</li>';
    }).join('') : '<li>Liste yükleniyor…</li>';
  }

  function play() { ensureList().then(function () { tune(idx < 0 ? 0 : idx); }).catch(function () { led('err', 'liste alınamadı'); }); }

  q('.tog').onclick = function () {
    root.classList.toggle('open');
    if (!root.classList.contains('open')) root.classList.remove('list');
    root.classList.toggle('idle', !playing && !root.classList.contains('open'));
    if (idx >= 0 && list[idx]) q('.nm span').textContent = (idx + 1) + '. ' + list[idx].name;
  };
  q('.pp').onclick = function () { playing ? stop() : play(); };
  q('.pv').onclick = function () { ensureList().then(function () { tune(idx - 1); }); };
  q('.nx').onclick = function () { ensureList().then(function () { tune(idx + 1); }); };
  q('.ls').onclick = q('.nm').onclick = function () { root.classList.toggle('list'); ensureList().then(paintList); paintList(); };
  q('.pop ol').onclick = function (e) { var li = e.target.closest('li[data-i]'); if (li) tune(+li.dataset.i); };
  // opening the full page: stop here so the two players don't overlap
  var full = function () { stop(); };
  q('.pop a').addEventListener('click', full);
  q('.fs').onclick = function () { stop(); window.open('radyo.html', '_blank', 'noopener'); };

  // pick up list edits made in radyo.html (another tab)
  window.addEventListener('storage', function (e) { if (e.key === 'radyo.liste') { list = load('radyo.liste', []) || []; paintList(); } });
  document.addEventListener('pointerdown', function (e) { if (!root.contains(e.target)) root.classList.remove('list'); });
})();
