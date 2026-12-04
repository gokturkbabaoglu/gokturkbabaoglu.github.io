/* Akvaryum katalogları: türler, bitkiler, dekorlar, zeminler.
   Zaman birimi: ay (1× hızda 1 ay = 60 sn). life/mature/every/gest/hatch hep ay cinsinden. */
var AKV = window.AKV || {};
(function () {
  'use strict';

  // ---- balıklar -------------------------------------------------------------------------
  // breed: canli (canlı doğurur) | yumurta (saçar) | yaprak (yaprağa/kayaya yapıştırır) | kopuk (köpük yuva) | yok
  var FISH = {
    lepistes: { n: 'Lepistes (Guppy)', e: '🐟', cm: 4, size: 20, h: .34, ped: .32, tail: 'fan', tailL: .95, dorsal: [-.05, -.4, .45], anal: [-.2, -.4, .2],
      pat: 'guppy', zone: 'upper', school: true, speed: 1, life: 24, mature: 3, breed: 'canli', gest: 1, clutch: [3, 7], every: 1.2, load: .5, diff: 'Çok kolay',
      sexDim: { f: { size: 1.25, tailL: .42, tail: 'round', plain: true, dorsal: [-.05, -.3, .3] } },
      info: 'Canlı doğurur, çok üretkendir. Erkekler küçük ve rengârenk, dişiler iri ve sade. Yavrular annenin rengini ya da babanınkini alır.',
      variants: [{ n: 'Kırmızı kobra', back: '#7d8a80', side: '#c9c2b5', belly: '#efe9e0', fin: '#ff4a22', edge: '#ffd23f', spot: '#2a7bff' },
        { n: 'Mavi Moskova', back: '#1d3a8a', side: '#3a6ad8', belly: '#a6c2ff', fin: '#2a5bff', edge: '#7fe0ff', spot: '#0a1a50' },
        { n: 'Sarı tuxedo', back: '#7d8a80', side: '#d8d4c0', belly: '#f4f0e0', fin: '#ffcc22', edge: '#fff4a0', spot: '#111' },
        { n: 'Neon yeşil', back: '#2a6a5a', side: '#5ac0a0', belly: '#d8f4e8', fin: '#22d0a0', edge: '#bafff0', spot: '#ff3a6a' },
        { n: 'Pembe beyaz', back: '#b0a0a8', side: '#f0e4ea', belly: '#fff', fin: '#ff7ab0', edge: '#ffd0e4', spot: '#ff3a8a' }] },
    endler: { n: 'Endler', e: '🔥', cm: 2.5, size: 15, h: .34, ped: .32, tail: 'fork', tailL: .5, dorsal: [0, -.35, .35], anal: [-.2, -.4, .2],
      pat: 'endler', zone: 'upper', school: true, speed: 1.1, life: 24, mature: 2.5, breed: 'canli', gest: .8, clutch: [2, 5], every: 1, load: .3, diff: 'Çok kolay',
      sexDim: { f: { size: 1.2, plain: true } },
      info: 'Lepistesin küçük, yabani akrabası. Erkekler neon turuncu ve yeşil desenlidir.',
      variants: [{ n: 'Kaplan', back: '#3a5a3a', side: '#7aa060', belly: '#e0ecd0', fin: '#ff7a1a', edge: '#ffd040', spot: '#111', neon: '#7dff4a' },
        { n: 'Kara kuyruk', back: '#2a2a3a', side: '#5a6aa0', belly: '#d0d8f0', fin: '#111', edge: '#ff7a1a', spot: '#ff7a1a', neon: '#4af0ff' }] },
    moli: { n: 'Moli', e: '🖤', cm: 8, size: 32, h: .46, ped: .32, tail: 'fan', tailL: .5, dorsal: [.05, -.35, .5], anal: [-.15, -.35, .2],
      pat: 'plain', zone: 'mid', speed: .8, life: 36, mature: 4, breed: 'canli', gest: 1.2, clutch: [3, 8], every: 1.5, load: 1.2, diff: 'Kolay',
      sexDim: { m: { dorsal: [.12, -.4, .9, 1] }, f: { size: 1.12 } },
      info: 'Uysal, canlı doğuran bir balık. Yosunu da didikler. Erkeklerin sırt yüzgeci yelken gibidir.',
      variants: [{ n: 'Siyah', back: '#0c0c0e', side: '#18181c', belly: '#2a2a30', fin: '#18181c' },
        { n: 'Dalmaçyalı', back: '#e8e6e0', side: '#f6f4f0', belly: '#fff', fin: '#f0eee8', pat: 'spots', spotC: '#111' },
        { n: 'Altın', back: '#e8a01a', side: '#ffc040', belly: '#fff0b0', fin: '#ffc850' },
        { n: 'Balon altın', back: '#e8a01a', side: '#ffc040', belly: '#fff0b0', fin: '#ffc850', h: .6, belly2: 1.35 }] },
    plati: { n: 'Plati', e: '🧡', cm: 5, size: 24, h: .46, ped: .34, tail: 'round', tailL: .42, dorsal: [.05, -.3, .35], anal: [-.15, -.35, .2],
      pat: 'plain', zone: 'mid', speed: .85, life: 36, mature: 3, breed: 'canli', gest: 1, clutch: [3, 7], every: 1.3, load: .8, diff: 'Çok kolay',
      sexDim: { f: { size: 1.12 } },
      info: 'Tombul, neşeli ve dayanıklı. Renk çeşitliliği çok fazladır.',
      variants: [{ n: 'Kırmızı', back: '#b01a10', side: '#e0301a', belly: '#ff7a5a', fin: '#e0301a' },
        { n: 'Gün batımı', back: '#e86a10', side: '#ffb020', belly: '#fff0a0', fin: '#ff5a10' },
        { n: 'Mickey Mouse', back: '#e8b01a', side: '#ffd040', belly: '#fff4c0', fin: '#ffd040', pat: 'mickey' },
        { n: 'Mavi', back: '#2a4a7a', side: '#7a9ac8', belly: '#dce6f4', fin: '#8aa8d8' }] },
    kilic: { n: 'Kılıç kuyruk', e: '⚔️', cm: 10, size: 34, h: .36, ped: .3, tail: 'round', tailL: .38, dorsal: [.1, -.3, .38], anal: [-.15, -.38, .2],
      pat: 'plain', zone: 'mid', speed: 1, life: 48, mature: 4, breed: 'canli', gest: 1.1, clutch: [4, 8], every: 1.5, load: 1.2, diff: 'Kolay',
      sexDim: { m: { tail: 'sword' } },
      info: 'Erkeklerin kuyruğunun alt ucu kılıç gibi uzar. Hızlı ve hareketli bir balık.',
      variants: [{ n: 'Kırmızı', back: '#a0140c', side: '#e02a18', belly: '#ff8a6a', fin: '#e02a18', edge: '#111' },
        { n: 'Yeşil', back: '#4a6a3a', side: '#9ac080', belly: '#eef4e0', fin: '#c0d0a0', edge: '#111', pat: 'stripeRed', stripe: '#d0302a' },
        { n: 'Ananas', back: '#e0901a', side: '#ffc04a', belly: '#fff0c8', fin: '#ff9a20', edge: '#111' }] },
    tetra: { n: 'Tetra', e: '✨', cm: 3.5, size: 17, h: .3, ped: .32, tail: 'fork', tailL: .42, dorsal: [0, -.12, .28], anal: [-.12, -.35, .18],
      pat: 'neon', zone: 'mid', school: true, speed: 1.1, life: 60, mature: 6, breed: 'yumurta', hatch: .15, clutch: [6, 14], surv: .3, every: 2.5, load: .4, diff: 'Kolay',
      info: 'Sürü balığıdır, en az 6 tane olunca rahat eder. Yumurta saçar, yumurtaların çoğu yenir.',
      variants: [{ n: 'Neon', back: '#4a5a6a', side: '#c9d6dc', belly: '#f1f4f2', fin: '#dce8ec', stripe: '#33e0ff', red: '#ff2a3a' },
        { n: 'Kardinal', back: '#4a5a6a', side: '#c9d6dc', belly: '#f1f4f2', fin: '#dce8ec', stripe: '#2ad8ff', red: '#ff1a2a', pat: 'kardinal' },
        { n: 'Kırmızı burun', back: '#a0a8a8', side: '#e4ecec', belly: '#fff', fin: '#f4f8f8', pat: 'rummy', red: '#e01a2a' },
        { n: 'Limon', back: '#c0b030', side: '#f0e46a', belly: '#fffbd0', fin: '#f4e870', edge: '#111', pat: 'sheen' }] },
    danyo: { n: 'Danyo', e: '🦓', cm: 5, size: 22, h: .26, ped: .32, tail: 'fork', tailL: .45, dorsal: [-.05, -.25, .3], anal: [-.1, -.38, .22],
      pat: 'zebra', zone: 'upper', school: true, speed: 1.4, life: 48, mature: 4, breed: 'yumurta', hatch: .1, clutch: [8, 16], surv: .25, every: 2, load: .6, diff: 'Çok kolay',
      info: 'Durmadan yüzen, enerjik bir sürü balığı. Yüzeye yakın takılır.',
      variants: [{ n: 'Zebra', back: '#5a5030', side: '#e8d890', belly: '#fff8e0', fin: '#e8e0b0', stripe: '#1a3ac0' },
        { n: 'Leopar', back: '#6a5a30', side: '#f0e0a0', belly: '#fffae8', fin: '#f0e8c0', pat: 'spots', spotC: '#2a3a70' },
        { n: 'Altın', back: '#c09030', side: '#ffe080', belly: '#fffbe8', fin: '#fff0b0', stripe: '#e0a040' }] },
    rasbora: { n: 'Arlekin rasbora', e: '🔺', cm: 4.5, size: 20, h: .36, ped: .3, tail: 'fork', tailL: .45, dorsal: [.0, -.2, .35], anal: [-.1, -.35, .2],
      pat: 'triangle', zone: 'mid', school: true, speed: 1, life: 60, mature: 6, breed: 'yaprak', hatch: .1, clutch: [6, 12], surv: .4, every: 2.5, load: .5, diff: 'Kolay',
      info: 'Bakır renkli, gövdesinde siyah üçgen olan zarif bir sürü balığı. Yumurtalarını yaprakların altına bırakır.',
      variants: [{ n: 'Arlekin', back: '#a05a3a', side: '#f0a080', belly: '#ffe8dc', fin: '#ff9a7a', mark: '#111' }] },
    barbus: { n: 'Barbus', e: '🐯', cm: 6, size: 26, h: .5, ped: .3, tail: 'fork', tailL: .45, dorsal: [.12, -.15, .5], anal: [-.12, -.35, .25],
      pat: 'plain', zone: 'mid', school: true, speed: 1.2, life: 60, mature: 5, breed: 'yumurta', hatch: .12, clutch: [8, 14], surv: .3, every: 2.5, load: .8, diff: 'Kolay',
      warn: 'Kaplan barbus uzun yüzgeçli balıkların (beta, melek, gurami) yüzgeçlerini ısırabilir.',
      info: 'Hareketli, gruplar hâlinde yaşayan bir balık.',
      variants: [{ n: 'Kaplan', back: '#c8901a', side: '#f4d070', belly: '#fff4d0', fin: '#ff3a1a', pat: 'bands', band: '#111', bands: [.3, .1, -.12, -.36] },
        { n: 'Kiraz', back: '#901a1a', side: '#e0402a', belly: '#ff9a7a', fin: '#e0402a', pat: 'stripeRed', stripe: '#5a0a0a' },
        { n: 'Odessa', back: '#6a7070', side: '#d8dcd8', belly: '#f4f4f0', fin: '#a0a0a0', pat: 'stripeRed', stripe: '#e01a2a' }] },
    beta: { n: 'Beta', e: '🎏', cm: 6, size: 40, h: .34, ped: .3, tail: 'veil', tailL: 1.15, dorsal: [.05, -.42, .9, 1], anal: [.15, -.45, 1.05, 1],
      pat: 'sheen', zone: 'upper', speed: .55, life: 36, mature: 4, breed: 'kopuk', hatch: .1, clutch: [8, 20], surv: .4, every: 3, load: 1, diff: 'Kolay',
      sexDim: { f: { tail: 'round', tailL: .45, dorsal: [.05, -.3, .35], anal: [.1, -.4, .3], size: .85 } },
      warn: 'Tankta yalnızca bir erkek beta olmalı. Erkek beta, süslü kuyruklu lepistes erkeklerine saldırabilir.',
      info: 'Labirent balığı, yüzeyden hava solur. Erkek, yüzeyde köpükten yuva yapıp yumurtaları korur.',
      variants: [{ n: 'Royal mavi', back: '#173ea8', side: '#1f4fd1', belly: '#2d63e6', fin: '#3f7bff', edge: '#a6d4ff' },
        { n: 'Kırmızı', back: '#7c0a1e', side: '#a8102a', belly: '#c3243c', fin: '#e0243f', edge: '#ffa3b4' },
        { n: 'Mor', back: '#3f1470', side: '#5b1f9e', belly: '#7432c0', fin: '#9046e0', edge: '#e6bcff' },
        { n: 'Turkuaz', back: '#0b5f66', side: '#0f7f86', belly: '#17a0a6', fin: '#22c3c9', edge: '#bafff8' },
        { n: 'Koi beta', back: '#e9e0d4', side: '#f3ebe2', belly: '#fff', fin: '#e2401c', edge: '#fff1e6', pat: 'spots', spotC: '#e2401c' },
        { n: 'Gece', back: '#110c14', side: '#17111c', belly: '#2a1f30', fin: '#45174d', edge: '#d0356a' },
        { n: 'Beyaz opal', back: '#dcdce4', side: '#f0f0f6', belly: '#fff', fin: '#f4f4fa', edge: '#c8d8ff' }] },
    gurami: { n: 'Gurami', e: '🎐', cm: 6, size: 28, h: .62, ped: .3, tail: 'round', tailL: .38, dorsal: [.0, -.35, .35], anal: [.15, -.42, .4],
      pat: 'gourami', zone: 'upper', speed: .6, life: 48, mature: 5, breed: 'kopuk', hatch: .1, clutch: [10, 20], surv: .35, every: 3, load: 1.2, diff: 'Kolay', threads: true,
      info: 'Karın yüzgeçleri ince iplik gibidir, çevresini onlarla yoklar. Beta gibi köpük yuva yapar.',
      variants: [{ n: 'Cüce kırmızı', back: '#a0281a', side: '#e0482a', belly: '#ff9a6a', fin: '#e05a3a', bar: '#3a8ae0' },
        { n: 'Bal', back: '#c8781a', side: '#f4b040', belly: '#fff0c0', fin: '#f4a030', bar: 'rgba(0,0,0,0)' },
        { n: 'İnci', back: '#6a6050', side: '#c8bca8', belly: '#f0e8dc', fin: '#c8bca8', pat: 'pearl', bar: '#3a3028' }] },
    ram: { n: 'Ram çiklit', e: '💎', cm: 6, size: 28, h: .55, ped: .3, tail: 'round', tailL: .4, dorsal: [.2, -.35, .5], anal: [-.05, -.4, .3],
      pat: 'ram', zone: 'low', speed: .7, life: 36, mature: 5, breed: 'yaprak', hatch: .12, clutch: [8, 16], surv: .5, every: 3, load: 1, diff: 'Orta',
      info: 'Küçük, renkli ve sevimli bir çiklit. Çiftler yumurtalarını düz bir taşa bırakıp birlikte korur.',
      variants: [{ n: 'Mavi', back: '#5a6a8a', side: '#c8b080', belly: '#ffd890', fin: '#4a8ae0', edge: '#ff4a3a', head: '#f0c040' },
        { n: 'Altın', back: '#c8901a', side: '#ffd060', belly: '#fff0c0', fin: '#ffc040', edge: '#ff6a3a', head: '#ffb020' },
        { n: 'Elektrik mavi', back: '#1a4ab0', side: '#3a7ae0', belly: '#9ac0ff', fin: '#5aa0ff', edge: '#ff4a6a', head: '#ff9a2a' }] },
    melek: { n: 'Melek balığı', e: '🪽', cm: 15, size: 44, h: .95, ped: .2, tail: 'lyre', tailL: .55, dorsal: [.12, -.25, 1.2, 1], anal: [.1, -.25, 1.25, 1],
      pat: 'bands', zone: 'mid', speed: .5, life: 120, mature: 10, breed: 'yaprak', hatch: .15, clutch: [10, 25], surv: .45, every: 3, load: 3, diff: 'Orta',
      warn: 'Büyüyünce neon gibi küçük balıkları ve yavru karidesleri yiyebilir.',
      info: 'Zarif ve uzun yüzgeçli bir çiklit. Çiftler yumurtalarını geniş bir yaprağa yapıştırır.',
      variants: [{ n: 'Gümüş', back: '#9aa3a8', side: '#dfe5e8', belly: '#f6f8f8', fin: '#e6ecf0', band: 'rgba(25,25,28,.85)', bands: [.28, .05, -.22] },
        { n: 'Altın', back: '#d9a52c', side: '#f2cc66', belly: '#fff3cc', fin: '#ffe08c', band: 'rgba(120,70,10,.35)', bands: [.28, .05, -.22] },
        { n: 'Siyah', back: '#141414', side: '#262626', belly: '#3a3a3a', fin: '#282828', bands: [] },
        { n: 'Mermer', back: '#d0d4d8', side: '#eef0f2', belly: '#fff', fin: '#e8ecf0', pat: 'marble', mark: '#111' }] },
    diskus: { n: 'Diskus', e: '🥏', cm: 15, size: 48, h: .95, ped: .2, tail: 'round', tailL: .28, dorsal: [.25, -.42, .18], anal: [.2, -.42, .16],
      pat: 'waves', zone: 'mid', speed: .45, life: 120, mature: 12, breed: 'yaprak', hatch: .15, clutch: [10, 20], surv: .5, every: 4, load: 4, diff: 'Zor',
      warn: 'Hassastır: su kalitesi düşerse ilk o hastalanır.',
      info: 'Akvaryumun kralı. Yavrular ilk günlerde ebeveynlerinin derisindeki salgıyla beslenir.',
      variants: [{ n: 'Kırmızı turkuaz', back: '#c6431f', side: '#e2602e', belly: '#f28a4a', fin: '#e66e3c', wave: '#2ee6e0' },
        { n: 'Mavi elmas', back: '#2a7fb0', side: '#3aa0d0', belly: '#6cc6e8', fin: '#50aadc', pat: 'plain' },
        { n: 'Güvercin kanı', back: '#e86a1a', side: '#ffa040', belly: '#fff0c0', fin: '#ff9a40', pat: 'pepper' },
        { n: 'Kaplan', back: '#e8b833', side: '#ffd65a', belly: '#fff0b0', fin: '#ffd25a', wave: '#e2402e' }] },
    japon: { n: 'Japon balığı', e: '🐠', cm: 18, size: 54, h: .66, ped: .3, tail: 'double', tailL: .8, dorsal: [.12, -.3, .38], anal: [-.15, -.38, .25],
      pat: 'scales', zone: 'all', speed: .7, life: 180, mature: 12, breed: 'yumurta', hatch: .12, clutch: [10, 20], surv: .25, every: 3, load: 5, diff: 'Kolay',
      warn: 'Soğuk su balığıdır, tropik balıklarla ideal değildir. Karidesleri yiyebilir.',
      info: 'Uzun ömürlü ve büyük bir balık, çok kirletir. Oranda çeşidinin başında kabarık bir başlık olur.',
      variants: [{ n: 'Oranda kırmızı başlık', back: '#f4f1ec', side: '#fff', belly: '#fff', fin: '#ffffff', wen: '#e8341c' },
        { n: 'Turuncu oranda', back: '#ff7a12', side: '#ff9a33', belly: '#ffd79a', fin: '#ff9a40', wen: '#ff4a12' },
        { n: 'Siyah teleskop', back: '#1a1716', side: '#2a2522', belly: '#4a403a', fin: '#2b2522', eyes: 'teleskop' },
        { n: 'Ryukin', back: '#e8401c', side: '#ff6a3a', belly: '#fff0e0', fin: '#fff5ec', h: .78 },
        { n: 'Kaliko', back: '#c8d0e0', side: '#eef0f4', belly: '#fff', fin: '#e0e4f0', pat: 'calico', wen: '#ff7a3a' }] },
    coridoras: { n: 'Coridoras', e: '🧽', cm: 6, size: 24, h: .44, ped: .32, tail: 'fork', tailL: .38, dorsal: [.15, -.05, .45], anal: [-.15, -.35, .15],
      pat: 'plain', zone: 'bottom', school: true, speed: .6, life: 60, mature: 8, breed: 'yaprak', hatch: .12, clutch: [6, 14], surv: .5, every: 3, load: .8, diff: 'Kolay', belly: .75, barbels: true, bottom: true,
      info: 'Dipte bıyıklarıyla yem arar, dibe düşen yemleri temizler. Arada bir yüzeye çıkıp hava yutar.',
      variants: [{ n: 'Bronz', back: '#4a5a3a', side: '#a09060', belly: '#efe4cc', fin: '#d8c8a0', pat: 'sheen', edge: '#5ae0a0' },
        { n: 'Panda', back: '#d8d0c0', side: '#f4f0e8', belly: '#fff', fin: '#f0ece0', pat: 'panda', mark: '#111' },
        { n: 'Albino', back: '#e8c8b8', side: '#fbe8e0', belly: '#fff', fin: '#fbe8e0', eye: '#d0203a' },
        { n: 'Sterbai', back: '#4a4038', side: '#8a7a6a', belly: '#e0d4c4', fin: '#ff9a3a', pat: 'dots', spotC: '#f0ece0' }] },
    ancistrus: { n: 'Ancistrus (vatoz)', e: '🪨', cm: 12, size: 36, h: .32, ped: .3, tail: 'round', tailL: .32, dorsal: [.2, -.1, .9], anal: [-.2, -.35, .15],
      pat: 'starry', zone: 'bottom', speed: .35, life: 120, mature: 10, breed: 'yaprak', hatch: .15, clutch: [4, 10], surv: .7, every: 4, load: 2.5, diff: 'Kolay', belly: .55, sucker: true, algae: 1.2, bottom: true,
      sexDim: { m: { bristle: true } },
      info: 'Vantuz ağzıyla camdaki ve taşlardaki yosunu kazır. Erkeklerin burnunda dallı püsküller olur.',
      variants: [{ n: 'Kahverengi', back: '#3a3028', side: '#5a4a3a', belly: '#8a7a64', fin: '#4a3e30', spotC: '#c8bca0' },
        { n: 'Albino', back: '#e0b090', side: '#f4d0b0', belly: '#fff0e0', fin: '#f0c8a8', spotC: 'rgba(255,255,255,.6)', eye: '#d0203a' },
        { n: 'Yıldızlı', back: '#141414', side: '#202024', belly: '#3a3a40', fin: '#202024', spotC: '#f0f0f0' }] },
    otosinklus: { n: 'Otosinklus', e: '🧹', cm: 4, size: 18, h: .26, ped: .3, tail: 'fork', tailL: .38, dorsal: [.1, -.1, .4], anal: [-.2, -.35, .15],
      pat: 'otoline', zone: 'low', school: true, speed: .5, life: 60, mature: 8, breed: 'yaprak', hatch: .12, clutch: [3, 6], surv: .4, every: 4, load: .5, diff: 'Orta', sucker: true, algae: .8,
      info: 'Minik bir yosun yiyici. Yapraklara ve cama yapışıp ince yosunu temizler.',
      variants: [{ n: 'Klasik', back: '#7a7a60', side: '#c8c4a8', belly: '#f4f2e8', fin: '#d8d4c0', mark: '#2a2418' }] },
    kuhli: { n: 'Kuhli yılan balığı', e: '🐍', cm: 10, size: 40, h: .14, zone: 'bottom', speed: .5, life: 120, mature: 12, breed: 'yumurta', hatch: .15, clutch: [4, 8], surv: .5, every: 5, load: .6, diff: 'Orta', eel: true, bottom: true,
      info: 'Yılana benzeyen, utangaç bir dip balığı. Gündüzleri saklanır, gece ortaya çıkar.',
      variants: [{ n: 'Çizgili', back: '#2a1a10', side: '#f0a040', belly: '#ffe0b0', fin: '#f0a040', band: '#2a1a10' },
        { n: 'Siyah', back: '#1a1410', side: '#3a2a20', belly: '#5a4a3a', fin: '#3a2a20', band: '#1a1410' }] }
  };
  Object.keys(FISH).forEach(function (k) { FISH[k].kind = 'fish'; });

  // ---- karidesler ve salyangozlar ------------------------------------------------------------
  var SHRIMP = {
    neokaridina: { n: 'Neokaridina karides', e: '🦐', cm: 2.5, size: 18, life: 18, mature: 3, breed: 'tasir', gest: .9, clutch: [4, 10], surv: .8, every: 1.2, load: .08, diff: 'Kolay',
      info: 'Renkli cüce karides. Dişi yumurtaları karnının altında taşır (yumurtalı), minik karidesler doğar. Yosunu ve artık yemi temizler.',
      variants: [{ n: 'Red Cherry', c: '#d0141e', c2: '#ff5a50' }, { n: 'Blue Dream', c: '#1f4fd8', c2: '#6a9aff' }, { n: 'Sarı', c: '#f2c21a', c2: '#fff08a' },
        { n: 'Turuncu Sunkist', c: '#ff7a10', c2: '#ffb060' }, { n: 'Yeşil Jade', c: '#2a8a3a', c2: '#7ad08a' }, { n: 'Kara gül', c: '#141016', c2: '#4a3a50' },
        { n: 'Mavi Velvet', c: '#2a8ad8', c2: '#a0d8ff' }, { n: 'Şeffaf', c: 'rgba(220,220,210,.45)', c2: 'rgba(255,255,255,.6)', clear: true }] },
    kristal: { n: 'Kristal karides', e: '💠', cm: 2.5, size: 18, life: 20, mature: 4, breed: 'tasir', gest: 1.1, clutch: [3, 8], surv: .6, every: 1.6, load: .08, diff: 'Orta',
      info: 'Beyaz bantlı, değerli bir karides. Temiz su ister.',
      variants: [{ n: 'Kristal kırmızı', c: '#ffffff', c2: '#d0141e', bands: true }, { n: 'Kristal siyah', c: '#ffffff', c2: '#141016', bands: true }, { n: 'Kral kong', c: '#141016', c2: '#2a2030' }] },
    amano: { n: 'Amano karides', e: '🧼', cm: 5, size: 30, life: 36, mature: 5, breed: 'yok', load: .15, diff: 'Kolay', algae: .6,
      info: 'İri ve çalışkan bir yosun yiyici. Yavruları tuzlu suda gelişir, bu yüzden tatlı su akvaryumunda üremez.',
      variants: [{ n: 'Amano', c: 'rgba(170,170,150,.55)', c2: '#6a5a40', dots: true }] }
  };
  Object.keys(SHRIMP).forEach(function (k) { SHRIMP[k].kind = 'shrimp'; });

  var SNAIL = {
    gizemli: { n: 'Gizemli salyangoz', e: '🐌', cm: 5, size: 22, shell: 'globe', life: 14, mature: 3, breed: 'gizemli', hatch: .6, clutch: [3, 8], surv: .7, every: 2, load: .5, diff: 'Çok kolay', algae: .4,
      info: 'Uzun dokungaçlı, iri ve renkli bir salyangoz. Dişi yumurtalarını su yüzeyinin üstüne, cama bırakır.',
      variants: [{ n: 'Altın', c: '#f0b020', c2: '#a06a10', body: '#f4d890' }, { n: 'Mavi', c: '#4a6ac0', c2: '#1a2a60', body: '#5a5a6a' },
        { n: 'Fildişi', c: '#f4ecd8', c2: '#c8b898', body: '#f4ecd8' }, { n: 'Mor', c: '#8a4ab0', c2: '#3a1a5a', body: '#6a6070' }, { n: 'Siyah', c: '#2a2420', c2: '#0a0806', body: '#4a4440' }] },
    nerit: { n: 'Nerit salyangoz', e: '🦓', cm: 2.5, size: 15, shell: 'nerite', life: 24, mature: 4, breed: 'nerit', every: 2, load: .2, diff: 'Kolay', algae: .9,
      info: 'Gördüğü yosunu yiyen bir salyangoz. Taşlara beyaz noktalar gibi yumurta bırakır ama bunlar tatlı suda açılmaz.',
      variants: [{ n: 'Zebra', c: '#e8c040', c2: '#141008', pat: 'zebra' }, { n: 'Kaplan', c: '#e07a1a', c2: '#2a1408', pat: 'tiger' },
        { n: 'Boynuzlu', c: '#5a4a2a', c2: '#2a2010', pat: 'horn' }, { n: 'Zeytin', c: '#5a6a2a', c2: '#3a4418', pat: 'plain' }] },
    boynuz: { n: 'Boynuz salyangozu', e: '🌀', cm: 1.5, size: 11, shell: 'ramshorn', life: 12, mature: 2, breed: 'hermafrodit', hatch: .4, clutch: [2, 5], surv: .7, every: 1, load: .1, diff: 'Çok kolay', algae: .5,
      info: 'Kıvrık, yassı kabuklu ve çok üretken bir salyangoz. Hem erkek hem dişidir, iki tanesi yeterlidir.',
      variants: [{ n: 'Kırmızı', c: '#c02a2a', c2: '#7a1010', body: '#d04040' }, { n: 'Mavi', c: '#4a6ab0', c2: '#2a3a6a', body: '#7a7a8a' },
        { n: 'Pembe', c: '#f08ab0', c2: '#b04a7a', body: '#f0a0c0' }, { n: 'Kahverengi', c: '#7a5a30', c2: '#3a2a10', body: '#5a4a40' }] },
    mts: { n: 'Malezya kum salyangozu', e: '📍', cm: 2, size: 12, shell: 'cone', life: 18, mature: 3, breed: 'tekbasina', gest: 1, clutch: [1, 3], surv: .8, every: 2, load: .08, diff: 'Çok kolay', algae: .2, burrow: true,
      info: 'Kumu karıştırıp havalandırır. Gündüz kuma gömülür, gece çıkar. Tek başına bile çoğalır.',
      variants: [{ n: 'Klasik', c: '#8a6a4a', c2: '#3a2a1a', body: '#6a5a4a' }] }
  };
  Object.keys(SNAIL).forEach(function (k) { SNAIL[k].kind = 'snail'; });

  var SPECIES = {};
  [FISH, SHRIMP, SNAIL].forEach(function (g) { Object.keys(g).forEach(function (k) { SPECIES[k] = g[k]; }); });

  // ---- bitkiler -------------------------------------------------------------------------------
  // grow: ayda büyüme (0..1 ölçek), spread: ayda yeni sürgün olasılığı, oxy: su kalitesine katkı
  var PLANTS = {
    vallis: { n: 'Vallisneria', e: '🌾', h: .85, grow: .25, spread: .25, oxy: 1, light: 'Az-orta', info: 'Uzun şerit yapraklar, arka plan bitkisi. Kök sürgünleriyle yayılır.' },
    kilic: { n: 'Amazon kılıcı', e: '🌿', h: .3, grow: .12, spread: 0, oxy: 1.2, light: 'Orta', info: 'Geniş yapraklı, gösterişli bir orta plan bitkisi.' },
    egrelti: { n: 'Java eğreltisi', e: '🪴', h: .26, grow: .06, spread: .05, oxy: .6, light: 'Az', info: 'Çok dayanıklıdır, yavaş büyür. Kaya ya da köke tutturulur.' },
    anubias: { n: 'Anubias', e: '🍃', h: .14, grow: .04, spread: .03, oxy: .5, light: 'Az', info: 'Koyu yeşil, kalın yaprakları vardır. Neredeyse ölümsüz, çok yavaş büyür.' },
    ludwigia: { n: 'Ludwigia', e: '🍂', h: .5, grow: .3, spread: .1, oxy: 1, light: 'Çok', info: 'Işıkta tepesi kızaran gövdeli bir bitki.' },
    rotala: { n: 'Rotala', e: '🌸', h: .45, grow: .35, spread: .15, oxy: 1, light: 'Çok', info: 'İnce yapraklı, pembe uçlu ve hızlı büyüyen bir gövdeli bitki.' },
    kabomba: { n: 'Kabomba', e: '🎋', h: .55, grow: .4, spread: .1, oxy: 1.3, light: 'Çok', info: 'Yelpaze gibi ince yaprakları vardır, çok hızlı büyür.' },
    kripto: { n: 'Kriptokorin', e: '🥬', h: .12, grow: .08, spread: .12, oxy: .7, light: 'Az', info: 'Ön plan için alçak, dalgalı yapraklı bir bitki.' },
    boynuzotu: { n: 'Boynuz otu', e: '🌲', h: .6, grow: .5, spread: .05, oxy: 1.6, light: 'Az-orta', info: 'Yosuna karşı süper bir bitki. Çok hızlı büyür ve suyu temizler.' },
    hali: { n: 'Monte Carlo halı', e: '🟩', h: .03, grow: .2, spread: 0, oxy: .8, light: 'Çok', carpet: true, info: 'Zemini kaplayan minik yuvarlak yapraklar. Yana doğru yayılır.' },
    yosun: { n: 'Java yosunu', e: '🧶', h: .06, grow: .1, spread: 0, oxy: .5, light: 'Az', info: 'Kaya ve köklerin üstünü kaplayan yumuşak yosun. Karidesler bayılır.' },
    marimo: { n: 'Marimo topu', e: '🟢', h: .03, grow: .02, spread: 0, oxy: .3, light: 'Az', info: 'Kendiliğinden top şeklini alan sevimli bir yosun.' },
    nilufer: { n: 'Kaplan nilüferi', e: '🪷', h: 1, grow: .2, spread: 0, oxy: 1, light: 'Orta', info: 'Kırmızı benekli yaprakları vardır. Büyüyünce yüzeye yaprak salar.' },
    mercimek: { n: 'Su mercimeği', e: '☘️', h: 0, grow: 0, spread: 0, oxy: 1.2, light: 'Az', floating: true, info: 'Yüzeyde yüzer ve çılgınca çoğalır. Alttaki ışığı keser, ara sıra temizlemek gerekir.' }
  };

  var DECOR = {
    seiryu: { n: 'Seiryu taşı', e: '🪨', w: 70, h: 55, info: 'Gri, beyaz damarlı ve keskin hatlı bir taş. Iwagumi düzenlerinin klasiğidir.' },
    ejder: { n: 'Ejder taşı', e: '🟫', w: 80, h: 50, info: 'Turuncu-kahverengi, gözenekli, hafif bir taş.' },
    lav: { n: 'Lav taşı', e: '🌋', w: 55, h: 40, info: 'Siyah-kırmızı, süngerimsi bir taş. Bakteriler için ideal bir yüzey.' },
    kok: { n: 'Kök / odun', e: '🪵', w: 180, h: 110, info: 'Dallı bir kök. Suya hafif tanen salar, ancistrus kemirmeye bayılır.' },
    testi: { n: 'Antik testi', e: '🏺', w: 110, h: 45, info: 'Yatık, yarı gömülü bir testi. Ara sıra içinden kabarcık çıkar.' },
    magara: { n: 'Taş mağara', e: '🕳️', w: 110, h: 70, info: 'Utangaç balıkların ve ancistrusun saklanma yeri.' },
    havatasi: { n: 'Hava taşı', e: '🫧', w: 24, h: 10, info: 'Sürekli kabarcık çıkarır, suya oksijen katar.' },
    sandik: { n: 'Hazine sandığı', e: '🧰', w: 60, h: 42, info: 'Ara sıra kapağı açılıp kabarcık püskürtür.' }
  };

  var SUBSTRATES = {
    kum: { n: 'Altın kum', top: '#e2cc9c', mid: '#c8ad7a', bot: '#8c7450', grains: ['rgba(255,245,220,.35)', 'rgba(110,85,50,.3)', 'rgba(170,140,100,.35)'] },
    siyah: { n: 'Siyah kum', top: '#3a3a3e', mid: '#242428', bot: '#121214', grains: ['rgba(255,255,255,.12)', 'rgba(0,0,0,.4)', 'rgba(120,120,130,.2)'] },
    cakil: { n: 'Renkli çakıl', top: '#c8c0b0', mid: '#a09888', bot: '#605850', pebbles: true },
    soil: { n: 'Aqua soil', top: '#4a3a2a', mid: '#362a1e', bot: '#1e1610', grains: ['rgba(120,90,60,.4)', 'rgba(0,0,0,.35)', 'rgba(90,70,50,.3)'] }
  };
  var BACKS = {
    mavi: { n: 'Okyanus mavisi', a: '#4fb3c2', b: '#1f7890', c: '#0b3a4e', plants: true },
    siyah: { n: 'Gece siyahı', a: '#2a3a40', b: '#141c20', c: '#06090b', plants: false },
    yesil: { n: 'Orman', a: '#6ab09a', b: '#2a6a50', c: '#0e2e22', plants: true },
    beyaz: { n: 'Buzlu beyaz', a: '#c8e4ea', b: '#8ac0cc', c: '#4a8a9a', plants: false }
  };

  var NAMES = ['Pamuk', 'Limon', 'Tarçın', 'Mercan', 'Fıstık', 'Bulut', 'Zeytin', 'Şeker', 'Kehribar', 'Safir', 'Nar', 'Karamel', 'Lokum', 'Gece', 'Simit', 'Badem', 'Mavi',
    'Ayva', 'Pırlanta', 'Duman', 'Kiraz', 'Poğaça', 'Boncuk', 'Hurma', 'Leblebi', 'Melek', 'Tombik', 'Yakamoz', 'Çilek', 'Kumru', 'Mısır', 'Pofuduk', 'Kaju', 'Tospik', 'Beze',
    'Fındık', 'Elmas', 'İnci', 'Köpük', 'Gofret', 'Lale', 'Papatya', 'Sümbül', 'Fesleğen', 'Nane', 'Reyhan', 'Kestane', 'Ceviz', 'İncir', 'Vişne', 'Erik', 'Muz', 'Kivi',
    'Mango', 'Pırasa', 'Turşu', 'Helva', 'Baklava', 'Sütlaç', 'Kadayıf', 'Lahmacun', 'Mantı', 'Börek', 'Gözleme', 'Ayran', 'Şalgam', 'Boza', 'Salep', 'Pekmez', 'Tahin',
    'Rüzgar', 'Yıldız', 'Ay', 'Güneş', 'Deniz', 'Dalga', 'Kum', 'Mercan', 'Sedef', 'Lacivert', 'Turkuaz', 'Zümrüt', 'Yakut', 'Akik', 'Opal', 'Topaz', 'Kuvars'];

  AKV.SPECIES = SPECIES; AKV.FISH = FISH; AKV.SHRIMP = SHRIMP; AKV.SNAIL = SNAIL;
  AKV.PLANTS = PLANTS; AKV.DECOR = DECOR; AKV.SUBSTRATES = SUBSTRATES; AKV.BACKS = BACKS; AKV.NAMES = NAMES;
  window.AKV = AKV;
})();
