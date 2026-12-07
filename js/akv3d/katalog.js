/* Akvaryum 3D: katalog.
   Süreler gün, uzunluklar cm, sıcaklık °C cinsinden. Değerler hobi kaynaklarındaki tipik aralıklara göre. */

// ---------------------------------------------------------------- tank ve oda
export const TANKS = {
  nano: { n: 'Nano 30 L', L: 40, W: 30, H: 30, info: 'Küçük ama değerleri hızlı değişir, hata affetmez.' },
  t60: { n: 'Standart 60 cm (54 L)', L: 60, W: 30, H: 36, info: 'En yaygın başlangıç boyu.' },
  t80: { n: '80 cm (112 L)', L: 80, W: 35, H: 45, info: 'Daha kararlı su, daha çok seçenek.' },
  t100: { n: '100 cm (200 L)', L: 100, W: 40, H: 50, info: 'Melek ve diskus için uygun.' }
};

export const BACKGROUNDS = {
  yok: { n: 'Yok (duvar görünür)', c: null },
  siyah: { n: 'Siyah folyo', c: '#07090a' },
  mavi: { n: 'Mavi folyo', c: '#0f3550' },
  buzlu: { n: 'Buzlu beyaz (arkadan ışıklı)', c: '#c9dfe4', glow: true },
  kaya: { n: '3D kaya panel', c: '#3b352d', rock: true }
};

// ---------------------------------------------------------------- zeminler
// bio: nitrifikasyon yüzeyi çarpanı; nutr: başlangıç besin stoğu (mg / L zemin); nh4: amonyak salımı (mg / L zemin)
export const SUBSTRATES = {
  kum: { n: 'Nehir kumu', group: 'İnert', grain: .08, colors: ['#d9c49a', '#c7ad80', '#efe0bf', '#a88d63'], bio: .6, info: 'İnce, doğal kum. Coridoras bıyıklarına zarar vermez. Besin içermez.' },
  siyahkum: { n: 'Siyah kum', group: 'İnert', grain: .07, colors: ['#26272a', '#3a3b3f', '#121314', '#56575c'], bio: .6, info: 'Renkleri öne çıkarır, besin içermez.' },
  cakil: { n: 'Doğal çakıl (3-5 mm)', group: 'İnert', grain: .4, colors: ['#9c9284', '#c8bfae', '#6e665c', '#ddd3c2', '#857563'], bio: 1, pebble: true, info: 'Klasik zemin. Arasında kir birikir, düzenli sifon ister.' },
  dere: { n: 'Dere taşı (8-15 mm)', group: 'İnert', grain: 1, colors: ['#8a8378', '#b4ab9b', '#5f594f', '#cfc5b3'], bio: .9, pebble: true, info: 'İri ve yuvarlak, köklü bitkilere zor.' },
  soil: { n: 'Aqua soil', group: 'Besinli', grain: .25, colors: ['#3a2c20', '#2a1f16', '#4a3828', '#1c140e'], bio: 1.2, nutr: { N: 900, P: 120, K: 600, Fe: 30 }, nh4: 260, khSink: 1, info: 'Bitki zemini. Besin verir, KH ve pH düşürür. İlk haftalarda amonyak salar, balık koymadan önce döngü şart.' },
  lav: { n: 'Volkanik lav kumu', group: 'Besinli', grain: .35, colors: ['#4a2420', '#2a1614', '#6a3a30', '#1a0e0c'], bio: 1.6, nutr: { N: 0, P: 0, K: 50, Fe: 40 }, info: 'Gözenekli, bakteriler için ideal yüzey. Demir içerir.' },
  mercan: { n: 'Kırık mercan', group: 'Tamponlu', grain: .3, colors: ['#f2ede2', '#ddd5c4', '#fffaf0', '#cfc4ae'], bio: .9, khSource: 1, info: 'KH ve pH yükseltir. Canlı doğuranlara iyi, tetralara ve bitkilere uygun değil.' }
};

// ---------------------------------------------------------------- ekipman
export const EQUIP = {
  // filtreler: flow L/sa, bio (mg TAN/sa kapasite), mech (mekanik tutma), suck (yavru emme riski)
  sungerfiltre: { n: 'Sünger filtre', group: 'Filtre', cat: 'filter', flow: 150, bio: 6, mech: .5, suck: 0, needsAir: true, info: 'Hava motoruyla çalışır. Yavru ve karides için en güvenlisi.' },
  icfiltre: { n: 'İç filtre', group: 'Filtre', cat: 'filter', flow: 350, bio: 5, mech: .8, suck: .5, info: 'Ucuz, tank içinde durur. Akıntısı güçlü olabilir.' },
  askifiltre: { n: 'Askı filtre (HOB)', group: 'Filtre', cat: 'filter', flow: 450, bio: 8, mech: .9, suck: .4, agit: .25, info: 'Tankın arkasına asılır, şelale gibi akar ve suyu havalandırır.' },
  kanister: { n: 'Dış kanister filtre', group: 'Filtre', cat: 'filter', flow: 850, bio: 22, mech: 1, suck: .3, info: 'En güçlü biyolojik filtreleme. Bakımı seyrek gerekir.' },
  // ısıtıcılar
  isitici25: { n: 'Isıtıcı 25 W', group: 'Isıtma / soğutma', cat: 'heater', watt: 25, info: 'Nano tanklar için.' },
  isitici50: { n: 'Isıtıcı 50 W', group: 'Isıtma / soğutma', cat: 'heater', watt: 50, info: '30-60 L için.' },
  isitici100: { n: 'Isıtıcı 100 W', group: 'Isıtma / soğutma', cat: 'heater', watt: 100, info: '60-120 L için.' },
  isitici200: { n: 'Isıtıcı 200 W', group: 'Isıtma / soğutma', cat: 'heater', watt: 200, info: '120-250 L için.' },
  fan: { n: 'Soğutma fanı', group: 'Isıtma / soğutma', cat: 'fan', info: 'Yüzeye üfler, buharlaştırarak 2-3 °C soğutur. Yazın işe yarar, buharlaşmayı artırır.' },
  // ışıklar: par = 30 cm derinlikte PAR (µmol), watt
  isik_basit: { n: 'Basit LED', group: 'Aydınlatma', cat: 'light', par: 18, watt: 6, color: 0xfff1dc, info: 'Düşük ışık. Anubias, eğrelti ve yosun yeter.' },
  isik_std: { n: 'Standart LED', group: 'Aydınlatma', cat: 'light', par: 38, watt: 12, color: 0xfff6ea, info: 'Orta ışık. Çoğu kolay bitki büyür.' },
  isik_bitki: { n: 'Bitki LED (RGB)', group: 'Aydınlatma', cat: 'light', par: 75, watt: 26, color: 0xfff0f4, info: 'Yüksek ışık. CO2 ve gübre olmadan yosun yapar.' },
  isik_pro: { n: 'Güçlü bitki LED', group: 'Aydınlatma', cat: 'light', par: 140, watt: 50, color: 0xfffaf4, info: 'Çok yüksek ışık, halı bitkileri için. Basınçlı CO2 şart.' },
  // CO2
  co2_maya: { n: 'Mayalı CO2 (DIY)', group: 'CO2 ve hava', cat: 'co2', diy: true, info: 'Şeker + maya. Ucuz ama düzensiz, 2-3 haftada bir yenilenmeli.' },
  co2_tup: { n: 'Basınçlı CO2 tüpü', group: 'CO2 ve hava', cat: 'co2', info: 'Solenoid ışıkla birlikte açılır. Kabarcık hızı ayarlanabilir. Fazlası balıkları boğar.' },
  dropchecker: { n: 'Drop checker', group: 'CO2 ve hava', cat: 'dropchecker', info: 'Renginden CO2 seviyesi okunur: mavi az, yeşil iyi, sarı fazla.' },
  hava: { n: 'Hava motoru + hava taşı', group: 'CO2 ve hava', cat: 'air', info: 'Oksijeni artırır, CO2yi dışarı atar.' },
  // diğer
  termometre: { n: 'Termometre', group: 'Diğer', cat: 'thermo', info: 'Olmadan sıcaklığı bilemezsin.' },
  kapak: { n: 'Cam kapak', group: 'Diğer', cat: 'lid', info: 'Buharlaşmayı ve ısı kaybını azaltır, zıplayan balıkları içeride tutar.' },
  uv: { n: 'UV sterilizatör', group: 'Diğer', cat: 'uv', info: 'Yeşil suyu ve sudaki serbest parazitleri öldürür. Bitki gübresinin bir kısmını da bozar.' },
  yemlik: { n: 'Otomatik yemlik', group: 'Diğer', cat: 'feeder', info: 'Belirlediğin saatlerde yem verir.' },
  sifon: { n: 'Yüzey sıyırıcı', group: 'Diğer', cat: 'skimmer', info: 'Yüzeydeki yağ tabakasını alır, gaz alışverişini artırır.' },
  koruyucu: { n: 'Filtre girişi süngeri', group: 'Diğer', cat: 'prefilter', info: 'Filtrenin yavru ve karides yavrusu emmesini önler.' }
};

// ---------------------------------------------------------------- yemler
// prot: protein, sink: dakika cinsinden yüzeyde kalma, part: parça boyu (mm), rot: çürüme hızı çarpanı
export const FOODS = {
  pul: { n: 'Pul yem', group: 'Kuru', prot: .46, P: .012, float: 6, part: 2, rot: 1, color: '#d98a3a', shape: 'flake', info: 'Yüzeyde kalır, yavaşça batar. Çoğu balığın temel yemi.' },
  granul: { n: 'Mikro granül', group: 'Kuru', prot: .48, P: .012, float: 1, part: .8, rot: 1, color: '#b8662a', shape: 'grain', info: 'Yavaş batar, orta su balıkları için.' },
  tablet: { n: 'Batan tablet', group: 'Kuru', prot: .4, P: .011, float: 0, part: 6, rot: .8, color: '#8a6a3a', shape: 'tablet', info: 'Hızla dibe iner. Coridoras ve dip balıkları için.' },
  spirulina: { n: 'Spirulina yosun tableti', group: 'Kuru', prot: .3, P: .008, float: 0, part: 8, rot: .7, color: '#2f5a2a', shape: 'wafer', plant: true, info: 'Vantuzlar, otosinklus, salyangoz ve karidesler için.' },
  karidesyemi: { n: 'Karides yemi', group: 'Kuru', prot: .35, P: .01, float: 0, part: 3, rot: .6, color: '#7a5030', shape: 'stick', plant: true, info: 'Mineralli, suyu az kirletir.' },
  tozyem: { n: 'Toz yavru yemi', group: 'Yavru', prot: .5, P: .012, float: 3, part: .2, rot: 1.6, color: '#c89a5a', shape: 'dust', fry: true, info: 'İlk haftalarda yavrular için. Kolay kirletir.' },
  infusoria: { n: 'Sıvı yavru yemi (infusoria)', group: 'Yavru', prot: .4, P: .01, float: 0, part: .05, rot: 2, color: '#d8d0b0', shape: 'mist', fry: true, liquid: true, info: 'Yumurtadan yeni çıkan, ağzı çok küçük yavrular için.' },
  artemianauplii: { n: 'Canlı artemia larvası', group: 'Canlı / donuk', prot: .55, P: .01, float: 0, part: .5, rot: .2, color: '#ff8a40', shape: 'live', fry: true, live: true, info: 'Yavrular ve küçük balıklar için en iyi yem. Canlı olduğu için hemen çürümez.' },
  kankurdu: { n: 'Donuk kan kurdu', group: 'Canlı / donuk', prot: .6, P: .014, float: 0, part: 10, rot: 2.2, color: '#9a1a1a', shape: 'worm', info: 'Etoburların favorisi. Çok besleyici, fazlası suyu hızla bozar.' },
  artemia: { n: 'Donuk artemia', group: 'Canlı / donuk', prot: .52, P: .012, float: .5, part: 5, rot: 1.8, color: '#d86a5a', shape: 'shrimp', info: 'Çoğu balığın sevdiği hafif bir protein.' },
  dafnia: { n: 'Donuk dafnia', group: 'Canlı / donuk', prot: .45, P: .011, float: .5, part: 2, rot: 1.6, color: '#8a5a3a', shape: 'grain', info: 'Lifli, sindirime iyi gelir. Kabızlığa karşı.' },
  kabak: { n: 'Haşlanmış kabak', group: 'Sebze', prot: .12, P: .004, float: 0, part: 30, rot: 1.2, color: '#9ac060', shape: 'slice', plant: true, chunk: true, info: 'Vantuz, salyangoz ve karidesler bayılır. 24 saat içinde kalanını çıkar.' },
  tatil: { n: 'Tatil yemi (7 gün)', group: 'Sebze', prot: .3, P: .01, float: 0, part: 25, rot: .5, color: '#e0d8c0', shape: 'block', slow: 168, info: 'Bir hafta boyunca yavaşça çözünür. Suyu biraz kirletir, kalsiyum ekler.' }
};
export const PINCH = { az: { n: 'Bir tutam (az)', mg: 12 }, orta: { n: 'İki tutam', mg: 30 }, cok: { n: 'Avuç (çok)', mg: 80 } };

// ---------------------------------------------------------------- katkılar ve ilaçlar
export const ADDITIVES = {
  duzenleyici: { n: 'Su düzenleyici', group: 'Su', info: 'Musluk suyundaki klor ve kloramini nötrler. Amonyağı 24 saat bağlar.' },
  bakteri: { n: 'Bakteri kültürü', group: 'Su', info: 'Nitrifikasyon bakterisi ekler, döngüyü hızlandırır.' },
  amonyak: { n: 'Amonyak (balıksız döngü)', group: 'Su', info: '2 ppm amonyak ekler. Balıksız döngüde bakterileri beslemek için.' },
  sivigubre: { n: 'Sıvı gübre (her şey bir arada)', group: 'Gübre', info: 'Azot, fosfor, potasyum ve iz elementler.' },
  demir: { n: 'Demir gübresi', group: 'Gübre', info: 'Kırmızı bitkilerin rengi ve yeni yapraklar için.' },
  potasyum: { n: 'Potasyum', group: 'Gübre', info: 'Yapraklarda delik varsa eksik olan budur.' },
  koktablet: { n: 'Kök tableti', group: 'Gübre', info: 'Zemine gömülür, köklü bitkileri (kılıç, kripto, vallis) 2-3 ay besler.' },
  sivikarbon: { n: 'Sıvı karbon', group: 'Gübre', info: 'CO2 yerine geçen karbon kaynağı. Siyah sakal yosununu öldürür. Vallisneria ve karidesler hassas.' },
  phdusur: { n: 'pH düşürücü', group: 'Kimya', info: 'KH değerini 1 derece düşürür. Ani pH değişimi stres yapar.' },
  phyukselt: { n: 'pH/KH yükseltici', group: 'Kimya', info: 'KH değerini 1 derece yükseltir.' },
  mineral: { n: 'GH mineral tuzu', group: 'Kimya', info: 'Kalsiyum ve magnezyum ekler, GH 2 derece artar. Karides kabuk değişimi için gerekli.' },
  badem: { n: 'Hint bademi yaprağı', group: 'Kimya', info: 'Suyu çay rengine boyar, pH düşürür, hafif antiseptik. Beta ve karidesler sever.' },
  tuz: { n: 'Akvaryum tuzu', group: 'İlaç', info: 'Litreye 1 g. Nitrit zehirlenmesine ve beyaz beneğe karşı yardımcı. Bitkiler ve coridoras sevmez.' },
  ichilac: { n: 'Beyaz benek ilacı', group: 'İlaç', info: 'Malahit yeşili + formalin. Karidesleri ve salyangozları öldürebilir, onları önce çıkar.' },
  antibiyotik: { n: 'Antibakteriyel ilaç', group: 'İlaç', info: 'Yüzgeç çürümesini ve siyanobakteriyi tedavi eder, filtre bakterilerine de zarar verir.' }
};

// ---------------------------------------------------------------- yosunlar
export const ALGAE = {
  diatom: { n: 'Kahverengi diatom', info: 'Yeni tanklarda olur, genelde kendiliğinden geçer. Otosinklus ve nerit yer.' },
  gsa: { n: 'Yeşil nokta yosunu', info: 'Camda ve yavaş büyüyen yapraklarda sert yeşil noktalar. Fosfat azsa ve ışık çoksa artar.' },
  hair: { n: 'Saç yosunu', info: 'Uzun yeşil iplikler. Fazla ışık, amonyak sıçraması ve dengesiz gübre. Amano karidesi yer.' },
  bba: { n: 'Siyah sakal yosunu', info: 'Dalgalanan CO2 ve zayıf akıntı. Çok inatçı. Sıvı karbon ve siyam yosun yiyici çözer.' },
  cyano: { n: 'Siyanobakteri', info: 'Zemini kaplayan, kötü kokulu mavi-yeşil tabaka. Kir, zayıf akıntı, düşük nitrat. Karartma ve antibakteriyel ilaç çözer.' },
  green: { n: 'Yeşil su', info: 'Suyu bulanık yeşile çevirir. Fazla ışık + amonyak. UV ya da birkaç günlük karartma çözer.' }
};

// ---------------------------------------------------------------- bitkiler
// place: zemin | epifit | yuzen | serbest (yosun: her yere)
// light: 0 az, 1 orta, 2 yüksek; co2: 0 gerekmez, 1 sever, 2 şart
// dbl: ideal koşulda biyokütle ikiye katlanma süresi (gün); h: azami boy (cm); spread: yayılma şekli
export const PLANTS = {
  montecarlo: { n: 'Monte Carlo', sci: 'Micranthemum tweediei', group: 'Halı ve ön plan', place: 'zemin', form: 'carpet', leaf: 'round', light: 2, co2: 1, dbl: 14, h: 3, w: 6, spread: 'carpet', col: '#5fb848', col2: '#8ad468', temp: [20, 28], info: 'Minik yuvarlak yapraklarla zemini halı gibi kaplar. Yüksek ışık ister.' },
  sacotu: { n: 'Cüce saç otu', sci: 'Eleocharis acicularis', group: 'Halı ve ön plan', place: 'zemin', form: 'grass', leaf: 'needle', light: 1, co2: 1, dbl: 18, h: 6, w: 5, spread: 'carpet', col: '#5ea53c', col2: '#9ad070', temp: [18, 28], info: 'İnce iğne yapraklı çim. Kök sürgünleriyle yayılır.' },
  sagittaria: { n: 'Cüce sagittaria', sci: 'Sagittaria subulata', group: 'Halı ve ön plan', place: 'zemin', form: 'rosette', leaf: 'strap', light: 0, co2: 0, dbl: 20, h: 8, w: 6, spread: 'runner', col: '#4f9a3a', col2: '#7cc25a', rootFeeder: true, temp: [20, 28], info: 'Az ışıkta bile sürgün vererek halı yapan dayanıklı bitki.' },
  kripto: { n: 'Kriptokorin wendtii', sci: 'Cryptocoryne wendtii', group: 'Orta plan', place: 'zemin', form: 'rosette', leaf: 'crypt', light: 0, co2: 0, dbl: 40, h: 14, w: 12, spread: 'runner', col: '#5a6a34', col2: '#8a5a3a', rootFeeder: true, melt: .8, temp: [22, 28], info: 'Dalgalı kahverengi-yeşil yapraklar. Yeni dikilince yapraklarını döker (kripto erimesi), sonra toparlanır.' },
  kilic: { n: 'Amazon kılıcı', sci: 'Echinodorus bleheri', group: 'Orta plan', place: 'zemin', form: 'rosette', leaf: 'sword', light: 1, co2: 0, dbl: 30, h: 35, w: 30, spread: 'runner', col: '#3e8a32', col2: '#6ab24a', rootFeeder: true, broad: true, temp: [22, 28], info: 'Geniş yapraklı, büyük bir bitki. Kök tableti ister. Melekler yumurtalarını yapraklarına bırakır.' },
  nilufer: { n: 'Kırmızı kaplan nilüferi', sci: 'Nymphaea lotus', group: 'Orta plan', place: 'zemin', form: 'lotus', leaf: 'lily', light: 1, co2: 0, dbl: 25, h: 30, w: 25, spread: 'none', col: '#7a2a2a', col2: '#b04a3a', rootFeeder: true, broad: true, temp: [22, 30], info: 'Soğandan büyür. Kırmızı benekli yaprakları zamanla yüzeye uzanır.' },
  anubias: { n: 'Anubias nana', sci: 'Anubias barteri var. nana', group: 'Epifit (taşa / köke)', place: 'epifit', form: 'rhizome', leaf: 'oval', light: 0, co2: 0, dbl: 70, h: 8, w: 10, spread: 'rhizome', col: '#2f6a28', col2: '#4a8a3a', slow: true, temp: [22, 28], info: 'Koyu yeşil, kalın yapraklar. Rizomu gömülürse çürür; taşa ya da köke bağlanır.' },
  egrelti: { n: 'Java eğreltisi', sci: 'Microsorum pteropus', group: 'Epifit (taşa / köke)', place: 'epifit', form: 'rhizome', leaf: 'fern', light: 0, co2: 0, dbl: 50, h: 20, w: 15, spread: 'plantlet', col: '#2c6428', col2: '#4c8a3a', slow: true, temp: [20, 28], info: 'Çok dayanıklı. Yaprak uçlarında yavru bitkiler oluşur. Gömülmemeli.' },
  bucephalandra: { n: 'Bucephalandra', sci: 'Bucephalandra sp.', group: 'Epifit (taşa / köke)', place: 'epifit', form: 'rhizome', leaf: 'buce', light: 0, co2: 0, dbl: 90, h: 6, w: 6, spread: 'rhizome', col: '#2a3e30', col2: '#5a3a5a', slow: true, temp: [22, 28], info: 'Mavimsi parlak yaprakları olan, çok yavaş büyüyen bir epifit.' },
  vallis: { n: 'Vallisneria spiralis', sci: 'Vallisneria spiralis', group: 'Arka plan', place: 'zemin', form: 'rosette', leaf: 'ribbon', light: 0, co2: 0, dbl: 12, h: 60, w: 10, spread: 'runner', col: '#5a9a3a', col2: '#8ac05a', rootFeeder: true, carbonHate: true, temp: [18, 28], info: 'Uzun şerit yapraklar. Kök sürgünleriyle hızla çoğalır. Sıvı karbona hassas.' },
  rotala: { n: 'Rotala rotundifolia', sci: 'Rotala rotundifolia', group: 'Arka plan', place: 'zemin', form: 'stem', leaf: 'small', light: 1, co2: 1, dbl: 10, h: 50, w: 6, spread: 'stem', col: '#6aa040', col2: '#e07a8a', redTips: true, temp: [20, 28], info: 'İnce yapraklı gövdeli bitki. Güçlü ışıkta tepesi pembeleşir.' },
  ludwigia: { n: 'Ludwigia repens', sci: 'Ludwigia repens', group: 'Arka plan', place: 'zemin', form: 'stem', leaf: 'oval', light: 1, co2: 0, dbl: 12, h: 50, w: 7, spread: 'stem', col: '#7a6a30', col2: '#c04a2a', redTips: true, temp: [20, 28], info: 'Işıkta ve demirde kırmızıya dönen gövdeli bitki.' },
  higrofila: { n: 'Hygrophila polysperma', sci: 'Hygrophila polysperma', group: 'Arka plan', place: 'zemin', form: 'stem', leaf: 'lance', light: 0, co2: 0, dbl: 8, h: 50, w: 8, spread: 'stem', col: '#5a9a3a', col2: '#8ac05a', temp: [20, 30], info: 'Çok hızlı büyür, nitratı emer. Yeni başlayanlar için harika.' },
  glisin: { n: 'Su glisinisi', sci: 'Hygrophila difformis', group: 'Arka plan', place: 'zemin', form: 'stem', leaf: 'lacy', light: 0, co2: 0, dbl: 9, h: 45, w: 12, spread: 'stem', col: '#4a9a40', col2: '#7ac060', temp: [22, 30], info: 'Dantel gibi oyuk yapraklı, hızlı büyüyen bir bitki.' },
  kabomba: { n: 'Kabomba', sci: 'Cabomba caroliniana', group: 'Arka plan', place: 'zemin', form: 'stem', leaf: 'fan', light: 2, co2: 1, dbl: 9, h: 55, w: 7, spread: 'stem', col: '#5aaa40', col2: '#90d060', temp: [22, 28], info: 'Yelpaze gibi ince yapraklar. Az ışıkta dağılır.' },
  boynuzotu: { n: 'Boynuz otu', sci: 'Ceratophyllum demersum', group: 'Arka plan', place: 'zemin', form: 'stem', leaf: 'needlewhorl', light: 0, co2: 0, dbl: 6, h: 60, w: 9, spread: 'stem', col: '#3a7a2a', col2: '#5a9a3a', noRoots: true, allelo: true, temp: [15, 30], info: 'Köksüz, çılgınca büyür ve yosunu bastırır. Yüzdürülebilir ya da dikilebilir.' },
  javayosunu: { n: 'Java yosunu', sci: 'Taxiphyllum barbieri', group: 'Yosunlar', place: 'serbest', form: 'moss', leaf: 'moss', light: 0, co2: 0, dbl: 30, h: 4, w: 8, spread: 'moss', col: '#2a5a24', col2: '#4a7a34', cover: 1, temp: [18, 28], info: 'Taş ve köklerin üstünü kaplar. Karides ve balık yavrularının saklanma yeri.' },
  marimo: { n: 'Marimo topu', sci: 'Aegagropila linnaei', group: 'Yosunlar', place: 'zemin', form: 'ball', leaf: 'moss', light: 0, co2: 0, dbl: 365, h: 4, w: 4, spread: 'none', col: '#2e6a2a', col2: '#4a8a3a', temp: [10, 26], info: 'Yılda yalnızca birkaç milimetre büyüyen, top şeklinde bir alg kolonisi.' },
  mercimek: { n: 'Su mercimeği', sci: 'Lemna minor', group: 'Yüzen', place: 'yuzen', form: 'float', leaf: 'duckweed', light: 0, co2: 0, dbl: 3, h: 0, w: 1, spread: 'float', col: '#6ab83a', col2: '#9ad85a', temp: [12, 30], info: 'Yüzeyi birkaç haftada kaplayabilir. Nitratı çok iyi emer, alttaki ışığı keser.' },
  salvinia: { n: 'Salvinia', sci: 'Salvinia minima', group: 'Yüzen', place: 'yuzen', form: 'float', leaf: 'salvinia', light: 0, co2: 0, dbl: 6, h: 0, w: 2, spread: 'float', col: '#4a8a30', col2: '#7ab050', temp: [18, 30], info: 'Tüylü küçük yaprakları olan yüzen bitki.' },
  frogbit: { n: 'Amazon frogbit', sci: 'Limnobium laevigatum', group: 'Yüzen', place: 'yuzen', form: 'float', leaf: 'frogbit', light: 0, co2: 0, dbl: 8, h: 0, w: 4, spread: 'float', col: '#3a8a2a', col2: '#6ab04a', roots: true, temp: [18, 30], info: 'Uzun sarkan kökleri olan yuvarlak yapraklı yüzen bitki. Yavrulara saklanma yeri.' }
};

// ---------------------------------------------------------------- hardscape ve süsler
// kh/gh: zamanla suya kattığı sertlik; tannin: tanen; bio: bakteri yüzeyi; cave: saklanma yeri; flat: yumurtlama yüzeyi
export const DECOR = {
  seiryu: { n: 'Seiryu taşı', group: 'Taşlar', kind: 'rock', style: 'seiryu', kh: .015, gh: .02, bio: .3, info: 'Gri, beyaz damarlı, keskin hatlı. Iwagumi düzenlerinin klasiği. Suyu biraz sertleştirir.' },
  ejder: { n: 'Ejder taşı', group: 'Taşlar', kind: 'rock', style: 'dragon', bio: .6, info: 'Turuncu-kahverengi, derin oyuklu, hafif bir taş. Suyu etkilemez.' },
  lav: { n: 'Lav taşı', group: 'Taşlar', kind: 'rock', style: 'lava', bio: 1.2, info: 'Gözenekli kırmızı-siyah taş, bakteri yuvası. Yosun bağlamak kolay.' },
  kayrak: { n: 'Kayrak taşı', group: 'Taşlar', kind: 'rock', style: 'slate', flat: true, bio: .2, info: 'Düz katmanlı taş. Ram ve melekler yumurtalarını üstüne bırakır.' },
  deretasi: { n: 'Dere taşı', group: 'Taşlar', kind: 'rock', style: 'river', bio: .2, info: 'Pürüzsüz yuvarlak taşlar.' },
  mopani: { n: 'Mopani kökü', group: 'Kökler', kind: 'wood', style: 'mopani', tannin: 1, bio: .4, cave: .3, info: 'Ağır, iki renkli kök. İlk haftalarda suyu çay rengine boyar.' },
  orumcek: { n: 'Örümcek kökü', group: 'Kökler', kind: 'wood', style: 'spider', tannin: .4, bio: .4, fuzz: true, info: 'İnce dallı açık renkli kök. İlk günlerde beyaz zararsız bir küf tutar, salyangozlar temizler.' },
  manzanita: { n: 'Manzanita dalı', group: 'Kökler', kind: 'wood', style: 'manzanita', tannin: .3, bio: .3, info: 'Kırmızımsı, ağaç gibi dallanan kök.' },
  magara: { n: 'Seramik mağara', group: 'Süs ve saklanma', kind: 'cave', style: 'cave', cave: 1, bio: .2, info: 'Ancistrus ve çiklitlerin yumurtlama ve saklanma yeri.' },
  hindistan: { n: 'Hindistan cevizi kabuğu', group: 'Süs ve saklanma', kind: 'cave', style: 'coconut', cave: .8, tannin: .1, bio: .1, info: 'Doğal bir mağara. Karidesler ve küçük balıklar saklanır.' },
  saksi: { n: 'Kil saksı', group: 'Süs ve saklanma', kind: 'cave', style: 'pot', cave: .8, bio: .2, info: 'Yatık konan pişmiş toprak saksı. Klasik bir yumurtlama yeri.' }
};
export const SIZES = { s: { n: 'Küçük', k: .65 }, m: { n: 'Orta', k: 1 }, l: { n: 'Büyük', k: 1.45 } };

// ---------------------------------------------------------------- canlılar
// zone: top/mid/bottom/all; temp/ph/gh: [min, max] rahat aralık; life/mature gün
// breed: canli | sacar | kopuk | yaprak | magara | tasir (karides) | yok | pest (hızlı çoğalan salyangoz)
// eats: yemlere iştah (0..1); algae: yosun yeme; school: rahat ettiği en az sayı
// body: 3D şekil (h: boy/uzunluk, w: en/uzunluk, tail, dorsal, anal ...)
const F = {};
function fish(id, o) { o.kind = 'fish'; F[id] = o; }

fish('lepistes', { n: 'Lepistes (guppy)', group: 'Canlı doğuranlar', cm: 3.5, temp: [22, 28], ph: [6.8, 8.2], gh: [8, 25], zone: 'top', school: 3, life: 730, mature: 90, breed: 'canli', gest: 28, clutch: [8, 30], every: 30, sens: .8, finsLong: true,
  eats: { pul: 1, granul: .9, tozyem: .9, artemianauplii: 1, kankurdu: .7, artemia: 1, dafnia: 1, spirulina: .3, karidesyemi: .4, infusoria: .5, tatil: .3 }, eatsFry: .5, eatsShrimplet: .2,
  body: { h: .27, w: .16, tail: 'fan', tailL: .9, dorsal: [.48, .3, .35], anal: [.62, .12, .15] }, sexDim: { f: { scale: 1.35, tail: 'round', tailL: .35, plain: true } },
  info: 'Canlı doğurur, çok üretkendir. Yavrular saklanacak yer bulamazsa yetişkinler yer.',
  variants: [{ n: 'Kırmızı kobra', back: '#7d8a80', side: '#c9c2b5', belly: '#efe9e0', fin: '#ff4a22', edge: '#ffd23f', spot: '#2a7bff', pat: 'guppy' },
    { n: 'Mavi Moskova', back: '#1d3a8a', side: '#3a6ad8', belly: '#a6c2ff', fin: '#2a5bff', edge: '#7fe0ff', pat: 'plain' },
    { n: 'Sarı tuxedo', back: '#7d8a80', side: '#d8d4c0', belly: '#f4f0e0', fin: '#ffcc22', edge: '#fff4a0', pat: 'tuxedo', mark: '#141414' },
    { n: 'Pembe beyaz', back: '#b0a0a8', side: '#f0e4ea', belly: '#fff', fin: '#ff7ab0', edge: '#ffd0e4', pat: 'plain' }] });
fish('endler', { n: 'Endler', group: 'Canlı doğuranlar', cm: 2.5, temp: [22, 28], ph: [7, 8.2], gh: [8, 25], zone: 'top', school: 4, life: 700, mature: 75, breed: 'canli', gest: 24, clutch: [4, 15], every: 25, sens: .7,
  eats: { pul: 1, granul: .9, tozyem: 1, artemianauplii: 1, artemia: .8, dafnia: 1, infusoria: .5, spirulina: .3 }, eatsFry: .4, eatsShrimplet: .15,
  body: { h: .26, w: .16, tail: 'fork', tailL: .45, dorsal: [.5, .25, .3], anal: [.62, .12, .14] }, sexDim: { f: { scale: 1.3, plain: true } },
  info: 'Lepistesin küçük, yabani akrabası. Erkekler neon turuncu ve yeşil desenlidir.',
  variants: [{ n: 'Kaplan', back: '#3a5a3a', side: '#7aa060', belly: '#e0ecd0', fin: '#ff7a1a', edge: '#ffd040', pat: 'endler', neon: '#7dff4a', mark: '#141414' },
    { n: 'Kara kuyruk', back: '#2a2a3a', side: '#5a6aa0', belly: '#d0d8f0', fin: '#151515', edge: '#ff7a1a', pat: 'endler', neon: '#4af0ff', mark: '#ff7a1a' }] });
fish('moli', { n: 'Moli', group: 'Canlı doğuranlar', cm: 7, temp: [24, 28], ph: [7.2, 8.4], gh: [12, 30], zone: 'mid', school: 3, life: 1100, mature: 120, breed: 'canli', gest: 35, clutch: [10, 40], every: 35, sens: 1, algae: .4,
  eats: { pul: 1, granul: .9, spirulina: .9, kabak: .8, artemia: .9, dafnia: .9, kankurdu: .7, karidesyemi: .5, tatil: .4 }, eatsFry: .6, eatsShrimplet: .4,
  body: { h: .36, w: .17, tail: 'fan', tailL: .45, dorsal: [.42, .3, .38] }, sexDim: { m: { dorsalK: 1.9 }, f: { scale: 1.1 } },
  info: 'Uysal, yosun didikleyen canlı doğuran. Sert ve hafif tuzlu suyu sever.',
  variants: [{ n: 'Siyah', back: '#0c0c0e', side: '#1a1a1e', belly: '#2a2a30', fin: '#18181c', pat: 'plain' },
    { n: 'Dalmaçyalı', back: '#e8e6e0', side: '#f6f4f0', belly: '#fff', fin: '#f0eee8', pat: 'spots', mark: '#111' },
    { n: 'Altın', back: '#e8a01a', side: '#ffc040', belly: '#fff0b0', fin: '#ffc850', pat: 'plain' }] });
fish('plati', { n: 'Plati', group: 'Canlı doğuranlar', cm: 5, temp: [20, 27], ph: [7, 8.2], gh: [10, 25], zone: 'mid', school: 3, life: 1100, mature: 100, breed: 'canli', gest: 28, clutch: [10, 40], every: 30, sens: .8,
  eats: { pul: 1, granul: .9, spirulina: .6, artemia: .9, dafnia: .9, kankurdu: .7, kabak: .4, karidesyemi: .4, tatil: .4 }, eatsFry: .6, eatsShrimplet: .35,
  body: { h: .38, w: .18, tail: 'round', tailL: .38, dorsal: [.42, .22, .3] }, sexDim: { f: { scale: 1.12 } },
  info: 'Tombul, dayanıklı ve neşeli. Renk çeşidi çok fazla.',
  variants: [{ n: 'Kırmızı', back: '#b01a10', side: '#e0301a', belly: '#ff7a5a', fin: '#e0301a', pat: 'plain' },
    { n: 'Gün batımı', back: '#e86a10', side: '#ffb020', belly: '#fff0a0', fin: '#ff5a10', pat: 'plain' },
    { n: 'Mickey Mouse', back: '#e8b01a', side: '#ffd040', belly: '#fff4c0', fin: '#ffd040', pat: 'mickey', mark: '#111' },
    { n: 'Mavi', back: '#2a4a7a', side: '#7a9ac8', belly: '#dce6f4', fin: '#8aa8d8', pat: 'plain' }] });
fish('kilic', { n: 'Kılıç kuyruk', group: 'Canlı doğuranlar', cm: 10, temp: [22, 28], ph: [7, 8.3], gh: [12, 30], zone: 'mid', school: 3, life: 1400, mature: 120, breed: 'canli', gest: 30, clutch: [15, 60], every: 32, sens: .9, jumper: .5,
  eats: { pul: 1, granul: .9, spirulina: .6, artemia: .9, dafnia: .9, kankurdu: .8, kabak: .4, tatil: .4 }, eatsFry: .7, eatsShrimplet: .5,
  body: { h: .28, w: .15, tail: 'round', tailL: .32, dorsal: [.44, .2, .3] }, sexDim: { m: { tail: 'sword' } },
  info: 'Erkeklerin kuyruğunun alt ucu kılıç gibi uzar. Zıplayabilir, kapak ister.',
  variants: [{ n: 'Kırmızı', back: '#a0140c', side: '#e02a18', belly: '#ff8a6a', fin: '#e02a18', edge: '#151515', pat: 'plain' },
    { n: 'Yeşil', back: '#4a6a3a', side: '#9ac080', belly: '#eef4e0', fin: '#c0d0a0', edge: '#151515', pat: 'line', mark: '#d0302a' }] });

fish('neon', { n: 'Neon tetra', group: 'Tetralar', cm: 3.2, temp: [21, 26], ph: [5.5, 7.5], gh: [1, 12], zone: 'mid', school: 8, life: 1800, mature: 180, breed: 'sacar', clutch: [40, 120], every: 30, eggSurv: .02, sens: 1.2, softBreed: true,
  eats: { pul: 1, granul: 1, tozyem: .8, artemianauplii: 1, artemia: .9, dafnia: .9, kankurdu: .5, infusoria: .3 }, eatsFry: .3, eatsShrimplet: .1,
  body: { h: .24, w: .13, tail: 'fork', tailL: .32, dorsal: [.48, .16, .14], anal: [.62, .1, .2], adipose: true }, irid: .7,
  info: 'Sürü balığıdır, en az 8 tane olunca rahat eder. Yumuşak suda ürer, yumurtaların çoğu yenir.',
  variants: [{ n: 'Neon', back: '#4a5a6a', side: '#c9d6dc', belly: '#f1f4f2', fin: '#e6eef0', pat: 'neon', neon: '#33e0ff', red: '#ff2a3a' }] });
fish('kardinal', { n: 'Kardinal tetra', group: 'Tetralar', cm: 3.8, temp: [24, 29], ph: [5, 7], gh: [1, 8], zone: 'mid', school: 8, life: 1800, mature: 200, breed: 'sacar', clutch: [40, 120], every: 30, eggSurv: .015, sens: 1.5, softBreed: true,
  eats: { pul: 1, granul: 1, tozyem: .8, artemianauplii: 1, artemia: .9, dafnia: .9, kankurdu: .5 }, eatsFry: .3, eatsShrimplet: .1,
  body: { h: .24, w: .13, tail: 'fork', tailL: .32, dorsal: [.48, .16, .14], anal: [.62, .1, .2], adipose: true }, irid: .7,
  info: 'Neona benzer ama kırmızı şerit tüm karnı kaplar. Daha sıcak ve yumuşak su ister, daha hassastır.',
  variants: [{ n: 'Kardinal', back: '#4a5a6a', side: '#c9d6dc', belly: '#f1f4f2', fin: '#e6eef0', pat: 'kardinal', neon: '#2ad8ff', red: '#ff1a2a' }] });
fish('kirmiziburun', { n: 'Kırmızı burun tetra', group: 'Tetralar', cm: 4.5, temp: [24, 28], ph: [5.5, 7], gh: [1, 10], zone: 'mid', school: 8, life: 2000, mature: 220, breed: 'sacar', clutch: [30, 80], every: 30, eggSurv: .015, sens: 1.6, softBreed: true,
  eats: { pul: 1, granul: 1, artemianauplii: 1, artemia: .9, dafnia: .9, kankurdu: .6 }, eatsFry: .3, eatsShrimplet: .15,
  body: { h: .22, w: .13, tail: 'fork', tailL: .34, dorsal: [.48, .16, .14], anal: [.62, .1, .2], adipose: true },
  info: 'Kırmızı burnu su kalitesinin göstergesidir: su bozulunca rengi solar. Çok sıkı sürü yapar.',
  variants: [{ n: 'Klasik', back: '#a0a8a8', side: '#e4ecec', belly: '#fff', fin: '#f4f8f8', pat: 'rummy', red: '#e01a2a', mark: '#111' }] });
fish('ember', { n: 'Ember tetra', group: 'Tetralar', cm: 2, temp: [23, 29], ph: [5.5, 7.5], gh: [1, 12], zone: 'mid', school: 10, life: 1100, mature: 150, breed: 'sacar', clutch: [20, 50], every: 25, eggSurv: .03, sens: 1, softBreed: true,
  eats: { pul: 1, granul: 1, tozyem: 1, artemianauplii: 1, artemia: .6, dafnia: .9, infusoria: .4 }, eatsFry: .2, eatsShrimplet: .05,
  body: { h: .26, w: .14, tail: 'fork', tailL: .32, dorsal: [.48, .16, .14], anal: [.62, .1, .2], adipose: true },
  info: 'Minicik, kor gibi turuncu bir tetra. Karidesli bitki tankları için ideal.',
  variants: [{ n: 'Ember', back: '#c8501a', side: '#ff7a2a', belly: '#ffc08a', fin: '#ff6a1a', pat: 'plain' }] });

fish('danyo', { n: 'Zebra danyo', group: 'Danyo, barbus, rasbora', cm: 4.5, temp: [18, 26], ph: [6.5, 8], gh: [5, 20], zone: 'top', school: 6, life: 1400, mature: 100, breed: 'sacar', clutch: [100, 300], every: 14, eggSurv: .01, sens: .5, jumper: 1,
  eats: { pul: 1, granul: 1, tozyem: .8, artemia: .9, dafnia: 1, kankurdu: .7, artemianauplii: 1 }, eatsFry: .7, eatsShrimplet: .3,
  body: { h: .2, w: .12, tail: 'fork', tailL: .36, dorsal: [.52, .14, .16], anal: [.6, .12, .2] },
  info: 'Durmadan yüzen, neredeyse ölümsüz bir sürü balığı. Döngüsü bitmemiş tankları bile tolere eder. Zıplar.',
  variants: [{ n: 'Zebra', back: '#5a5030', side: '#e8d890', belly: '#fff8e0', fin: '#e8e0b0', pat: 'zebra', mark: '#1a3ac0' },
    { n: 'Leopar', back: '#6a5a30', side: '#f0e0a0', belly: '#fffae8', fin: '#f0e8c0', pat: 'spots', mark: '#2a3a70' }] });
fish('galaksi', { n: 'Galaksi rasbora', group: 'Danyo, barbus, rasbora', cm: 2.2, temp: [20, 26], ph: [6.5, 7.5], gh: [5, 15], zone: 'mid', school: 8, life: 1100, mature: 90, breed: 'sacar', clutch: [10, 30], every: 7, eggSurv: .05, sens: 1, shy: true,
  eats: { pul: .7, granul: 1, tozyem: 1, artemianauplii: 1, dafnia: 1, artemia: .6, infusoria: .4 }, eatsFry: .3, eatsShrimplet: .05,
  body: { h: .26, w: .13, tail: 'round', tailL: .3, dorsal: [.5, .16, .18], anal: [.58, .12, .2] },
  info: 'Yoğun bitkili tankları seven, ürkek, yıldız benekli mini balık.',
  variants: [{ n: 'Galaksi', back: '#2a3a4a', side: '#4a6070', belly: '#e0a070', fin: '#ff6a2a', edge: '#151515', pat: 'celestial', mark: '#f0e0b0' }] });
fish('rasbora', { n: 'Arlekin rasbora', group: 'Danyo, barbus, rasbora', cm: 4.5, temp: [22, 28], ph: [6, 7.5], gh: [2, 12], zone: 'mid', school: 8, life: 1800, mature: 180, breed: 'yaprak', clutch: [20, 60], every: 30, eggSurv: .05, sens: .9,
  eats: { pul: 1, granul: 1, artemia: .9, dafnia: .9, kankurdu: .6, artemianauplii: 1 }, eatsFry: .4, eatsShrimplet: .15,
  body: { h: .3, w: .13, tail: 'fork', tailL: .36, dorsal: [.48, .18, .16], anal: [.6, .12, .2] },
  info: 'Bakır renkli, siyah üçgen desenli, zarif bir sürü balığı. Yumurtalarını geniş yaprakların altına bırakır.',
  variants: [{ n: 'Arlekin', back: '#a05a3a', side: '#f0a080', belly: '#ffe8dc', fin: '#ff9a7a', pat: 'triangle', mark: '#111' }] });
fish('kaplanbarbus', { n: 'Kaplan barbus', group: 'Danyo, barbus, rasbora', cm: 6, temp: [22, 27], ph: [6, 8], gh: [5, 19], zone: 'mid', school: 6, life: 1800, mature: 150, breed: 'sacar', clutch: [100, 300], every: 21, eggSurv: .01, sens: .7, nipper: 1,
  eats: { pul: 1, granul: 1, artemia: 1, dafnia: 1, kankurdu: 1, spirulina: .3, kabak: .3 }, eatsFry: .8, eatsShrimplet: .7,
  body: { h: .42, w: .16, tail: 'fork', tailL: .38, dorsal: [.42, .26, .2], anal: [.6, .14, .18] },
  info: 'Hareketli ve yaramaz. Uzun yüzgeçli balıkların (beta, melek, gurami, lepistes) yüzgeçlerini ısırır.',
  variants: [{ n: 'Kaplan', back: '#c8901a', side: '#f4d070', belly: '#fff4d0', fin: '#ff3a1a', pat: 'bands', mark: '#111', bands: [.18, .38, .62, .86] },
    { n: 'Yeşil', back: '#1a3a2a', side: '#2a5a3a', belly: '#c8d8a0', fin: '#ff3a1a', pat: 'plain' }] });
fish('kirazbarbus', { n: 'Kiraz barbus', group: 'Danyo, barbus, rasbora', cm: 5, temp: [20, 27], ph: [6, 8], gh: [5, 19], zone: 'mid', school: 6, life: 1500, mature: 120, breed: 'sacar', clutch: [100, 300], every: 14, eggSurv: .015, sens: .6,
  eats: { pul: 1, granul: 1, artemia: 1, dafnia: 1, kankurdu: .8, spirulina: .4 }, eatsFry: .6, eatsShrimplet: .3,
  body: { h: .32, w: .15, tail: 'fork', tailL: .36, dorsal: [.46, .2, .18], anal: [.6, .12, .18] },
  info: 'Barış sever bir barbus. Erkekler kiraz kırmızısıdır.',
  variants: [{ n: 'Kiraz', back: '#901a1a', side: '#e0402a', belly: '#ff9a7a', fin: '#e0402a', pat: 'line', mark: '#5a0a0a' }] });

fish('beta', { n: 'Beta (savaşçı)', group: 'Labirent balıkları', cm: 6, temp: [24, 30], ph: [6, 8], gh: [2, 20], zone: 'top', school: 1, life: 1100, mature: 120, breed: 'kopuk', clutch: [50, 300], every: 21, eggSurv: .1, sens: .8, labyrinth: true, finsLong: true, aggressive: 'male', jumper: .5, slow: true,
  eats: { pul: .8, granul: 1, kankurdu: 1, artemia: 1, dafnia: .9, artemianauplii: .8 }, eatsFry: .6, eatsShrimplet: .6, calmWater: true,
  body: { h: .3, w: .14, tail: 'veil', tailL: 1.2, dorsal: [.5, .45, .5], anal: [.45, .5, .55] }, sexDim: { f: { tail: 'round', tailL: .4, dorsalK: .5, analK: .5, scale: .85 } },
  info: 'Yüzeyden hava solur. Tankta yalnızca bir erkek olmalı. Erkek yüzeyde köpükten yuva yapar. Güçlü akıntıyı sevmez.',
  variants: [{ n: 'Royal mavi', back: '#173ea8', side: '#1f4fd1', belly: '#2d63e6', fin: '#3f7bff', edge: '#a6d4ff', pat: 'sheen' },
    { n: 'Kırmızı', back: '#7c0a1e', side: '#a8102a', belly: '#c3243c', fin: '#e0243f', edge: '#ffa3b4', pat: 'sheen' },
    { n: 'Koi', back: '#e9e0d4', side: '#f3ebe2', belly: '#fff', fin: '#e2401c', edge: '#fff1e6', pat: 'spots', mark: '#e2401c' },
    { n: 'Gece', back: '#110c14', side: '#17111c', belly: '#2a1f30', fin: '#45174d', edge: '#d0356a', pat: 'sheen' }] });
fish('cucegurami', { n: 'Cüce gurami', group: 'Labirent balıkları', cm: 6, temp: [24, 28], ph: [6, 7.5], gh: [4, 15], zone: 'top', school: 1, life: 1400, mature: 150, breed: 'kopuk', clutch: [100, 400], every: 21, eggSurv: .05, sens: 1.1, labyrinth: true, threads: true, aggressive: 'male', calmWater: true,
  eats: { pul: 1, granul: 1, kankurdu: .9, artemia: 1, dafnia: .9, spirulina: .3 }, eatsFry: .6, eatsShrimplet: .5,
  body: { h: .48, w: .14, tail: 'round', tailL: .34, dorsal: [.38, .18, .45], anal: [.42, .22, .55] },
  info: 'Karın yüzgeçleri ince iplik gibidir, çevresini onlarla yoklar. Erkekler birbirine saldırır.',
  variants: [{ n: 'Kırmızı', back: '#a0281a', side: '#e0482a', belly: '#ff9a6a', fin: '#e05a3a', pat: 'gourami', mark: '#3a8ae0' },
    { n: 'Pudra mavi', back: '#2a4a9a', side: '#4a7ad8', belly: '#a0c0ff', fin: '#5a8ae0', pat: 'plain' }] });
fish('balgurami', { n: 'Bal gurami', group: 'Labirent balıkları', cm: 5, temp: [22, 28], ph: [6, 7.5], gh: [4, 15], zone: 'top', school: 1, life: 1500, mature: 150, breed: 'kopuk', clutch: [100, 300], every: 21, eggSurv: .05, sens: .8, labyrinth: true, threads: true, calmWater: true,
  eats: { pul: 1, granul: 1, kankurdu: .8, artemia: 1, dafnia: .9 }, eatsFry: .5, eatsShrimplet: .4,
  body: { h: .44, w: .14, tail: 'round', tailL: .34, dorsal: [.38, .16, .45], anal: [.42, .2, .55] },
  info: 'Cüce guramiden daha sakin ve dayanıklı, bal renkli bir gurami.',
  variants: [{ n: 'Bal', back: '#c8781a', side: '#f4b040', belly: '#fff0c0', fin: '#f4a030', pat: 'plain' }] });

fish('ram', { n: 'Ram çiklit', group: 'Çiklitler', cm: 6, temp: [26, 30], ph: [5, 7], gh: [1, 10], zone: 'bottom', school: 1, life: 1100, mature: 180, breed: 'yaprak', needsFlat: true, clutch: [100, 300], every: 30, eggSurv: .1, sens: 1.6, territorial: true,
  eats: { pul: .8, granul: 1, kankurdu: 1, artemia: 1, dafnia: .9, tablet: .5 }, eatsFry: .5, eatsShrimplet: .7,
  body: { h: .42, w: .16, tail: 'round', tailL: .34, dorsal: [.35, .25, .55], anal: [.6, .18, .25] },
  info: 'Küçük, renkli bir çiklit. Sıcak ve temiz su ister. Çiftler yumurtalarını düz bir taşa bırakır.',
  variants: [{ n: 'Mavi', back: '#5a6a8a', side: '#c8b080', belly: '#ffd890', fin: '#4a8ae0', edge: '#ff4a3a', pat: 'ram', mark: '#111', head: '#f0c040' },
    { n: 'Altın', back: '#c8901a', side: '#ffd060', belly: '#fff0c0', fin: '#ffc040', edge: '#ff6a3a', pat: 'plain' }] });
fish('apisto', { n: 'Apistogramma kakadu', group: 'Çiklitler', cm: 7, temp: [24, 29], ph: [5.5, 7.5], gh: [2, 12], zone: 'bottom', school: 1, life: 1400, mature: 200, breed: 'magara', clutch: [40, 80], every: 30, eggSurv: .3, sens: 1.1, territorial: true,
  eats: { pul: .7, granul: 1, kankurdu: 1, artemia: 1, dafnia: .9, tablet: .5 }, eatsFry: .4, eatsShrimplet: .7,
  body: { h: .32, w: .15, tail: 'lyre', tailL: .4, dorsal: [.32, .3, .58], anal: [.6, .16, .22] },
  info: 'Sırt yüzgeci kakadu tepeliği gibi. Dişi mağarada yumurtlar ve yavruları korur.',
  variants: [{ n: 'Turuncu tepe', back: '#8a7a3a', side: '#d8c070', belly: '#fff0b0', fin: '#ff5a1a', edge: '#151515', pat: 'line', mark: '#2a2010' }] });
fish('melek', { n: 'Melek balığı', group: 'Çiklitler', cm: 15, temp: [24, 30], ph: [6, 7.8], gh: [3, 15], zone: 'mid', school: 1, life: 3600, mature: 300, breed: 'yaprak', needsBroad: true, clutch: [100, 600], every: 21, eggSurv: .05, sens: 1, finsLong: true, slow: true, predator: 3.5,
  eats: { pul: 1, granul: 1, kankurdu: 1, artemia: 1, dafnia: .8, tablet: .3 }, eatsFry: 1, eatsShrimplet: 1,
  body: { h: .95, w: .1, tail: 'lyre', tailL: .5, dorsal: [.38, .9, .25], anal: [.42, .95, .25], ventral: 'thread', disc: true },
  info: 'Uzun yüzgeçli çiklit. Büyüyünce neon gibi küçük balıkları ve karidesleri yer. En az 45 cm su yüksekliği ister.',
  variants: [{ n: 'Gümüş', back: '#9aa3a8', side: '#dfe5e8', belly: '#f6f8f8', fin: '#e6ecf0', pat: 'bands', mark: '#19191c', bands: [.2, .45, .75] },
    { n: 'Altın', back: '#d9a52c', side: '#f2cc66', belly: '#fff3cc', fin: '#ffe08c', pat: 'plain' },
    { n: 'Siyah', back: '#141414', side: '#262626', belly: '#3a3a3a', fin: '#282828', pat: 'plain' }] });
fish('diskus', { n: 'Diskus', group: 'Çiklitler', cm: 15, temp: [28, 31], ph: [5, 7], gh: [1, 8], zone: 'mid', school: 5, life: 3600, mature: 365, breed: 'yaprak', needsFlat: true, clutch: [100, 300], every: 21, eggSurv: .1, sens: 2, slow: true, predator: 2,
  eats: { granul: 1, kankurdu: 1, artemia: 1, pul: .5 }, eatsFry: .6, eatsShrimplet: .8,
  body: { h: .95, w: .1, tail: 'round', tailL: .22, dorsal: [.35, .18, .6], anal: [.4, .18, .55], disc: true },
  info: 'Akvaryumun kralı. Sıcak, yumuşak ve çok temiz su ister: sık su değişimi şart.',
  variants: [{ n: 'Kırmızı turkuaz', back: '#c6431f', side: '#e2602e', belly: '#f28a4a', fin: '#e66e3c', pat: 'waves', mark: '#2ee6e0' },
    { n: 'Mavi elmas', back: '#2a7fb0', side: '#3aa0d0', belly: '#6cc6e8', fin: '#50aadc', pat: 'plain' }] });

fish('coridoras', { n: 'Coridoras', group: 'Dip balıkları', cm: 6, temp: [20, 27], ph: [6, 8], gh: [2, 20], zone: 'bottom', school: 6, life: 2500, mature: 300, breed: 'yaprak', coolChangeBreed: true, clutch: [20, 80], every: 21, eggSurv: .1, sens: 1, saltHate: true, sandLike: true, gulps: true, scavenger: true,
  eats: { tablet: 1, granul: .8, kankurdu: 1, pul: .5, karidesyemi: .7, spirulina: .4, dafnia: .7, artemia: .7 }, eatsFry: .1, eatsShrimplet: .1,
  body: { h: .36, w: .22, tail: 'fork', tailL: .32, dorsal: [.35, .3, .16], anal: [.66, .1, .1], flatBelly: true, barbels: true, adipose: true },
  info: 'Dipte bıyıklarıyla yem arar, dibe düşen yemi temizler. Sürü ister. Keskin çakıl bıyıklarını aşındırır.',
  variants: [{ n: 'Bronz', back: '#4a5a3a', side: '#a09060', belly: '#efe4cc', fin: '#d8c8a0', pat: 'sheen' },
    { n: 'Panda', back: '#d8d0c0', side: '#f4f0e8', belly: '#fff', fin: '#f0ece0', pat: 'panda', mark: '#111' },
    { n: 'Sterbai', back: '#4a4038', side: '#8a7a6a', belly: '#e0d4c4', fin: '#ff9a3a', pat: 'dots', mark: '#f0ece0' }] });
fish('kuhli', { n: 'Kuhli yılan balığı', group: 'Dip balıkları', cm: 9, temp: [24, 30], ph: [5.5, 7.5], gh: [2, 10], zone: 'bottom', school: 5, life: 3600, mature: 500, breed: 'sacar', clutch: [50, 200], every: 60, eggSurv: .02, sens: 1.1, nocturnal: true, shy: true, scavenger: true, sandLike: true,
  eats: { tablet: 1, kankurdu: 1, granul: .7, karidesyemi: .6, dafnia: .6 }, eatsFry: .2, eatsShrimplet: .2,
  body: { eel: true, h: .1, w: .08, tail: 'round', tailL: .08 },
  info: 'Yılana benzeyen utangaç bir dip balığı. Gündüz saklanır, gece ortaya çıkar. Kum sever.',
  variants: [{ n: 'Çizgili', back: '#2a1a10', side: '#f0a040', belly: '#ffe0b0', fin: '#f0a040', pat: 'kuhli', mark: '#2a1a10' }] });

fish('ancistrus', { n: 'Ancistrus (vatoz)', group: 'Yosun yiyiciler', cm: 12, temp: [22, 28], ph: [6, 8], gh: [2, 20], zone: 'bottom', school: 1, life: 3600, mature: 365, breed: 'magara', clutch: [20, 100], every: 30, eggSurv: .5, sens: .6, algae: 1, nocturnal: true, sucker: true, woodEater: true, scavenger: true,
  eats: { spirulina: 1, kabak: 1, tablet: .7, karidesyemi: .5, kankurdu: .3, tatil: .5 }, eatsFry: .1, eatsShrimplet: .05,
  body: { h: .22, w: .3, tail: 'round', tailL: .3, dorsal: [.36, .25, .3], flatBelly: true, sucker: true, adipose: true },
  info: 'Camdaki ve taşlardaki yosunu kazır, kök kemirir. Erkeğin burnunda püsküller olur. Mağarada ürer.',
  variants: [{ n: 'Kahverengi', back: '#3a3028', side: '#5a4a3a', belly: '#8a7a64', fin: '#4a3e30', pat: 'starry', mark: '#c8bca0' },
    { n: 'Albino', back: '#e0b090', side: '#f4d0b0', belly: '#fff0e0', fin: '#f0c8a8', pat: 'plain' }] });
fish('otosinklus', { n: 'Otosinklus', group: 'Yosun yiyiciler', cm: 4, temp: [21, 27], ph: [6, 7.5], gh: [2, 15], zone: 'bottom', school: 4, life: 1800, mature: 365, breed: 'yaprak', clutch: [5, 20], every: 60, eggSurv: .1, sens: 1.3, algae: .7, sucker: true, starves: true,
  eats: { spirulina: 1, kabak: 1, karidesyemi: .3 }, eatsFry: 0, eatsShrimplet: 0,
  body: { h: .2, w: .18, tail: 'fork', tailL: .3, dorsal: [.38, .2, .2], flatBelly: true, sucker: true },
  info: 'Minik yosun yiyici, karides tankının dostu. Yosun ve sebze bulamazsa açlıktan ölür.',
  variants: [{ n: 'Klasik', back: '#7a7a60', side: '#c8c4a8', belly: '#f4f2e8', fin: '#d8d4c0', pat: 'line', mark: '#2a2418' }] });
fish('sae', { n: 'Siyam yosun yiyici', group: 'Yosun yiyiciler', cm: 14, temp: [22, 26], ph: [6.5, 8], gh: [5, 20], zone: 'all', school: 1, life: 3600, mature: 500, breed: 'yok', sens: .7, algae: .9, bbaEater: true, jumper: .5,
  eats: { pul: .9, granul: .9, spirulina: 1, kabak: .8, tablet: .7, kankurdu: .7 }, eatsFry: .5, eatsShrimplet: .3,
  body: { h: .2, w: .14, tail: 'fork', tailL: .36, dorsal: [.42, .18, .16] },
  info: 'Siyah sakal yosununu yiyen ender canlılardan. Büyüyünce tembelleşir.',
  variants: [{ n: 'SAE', back: '#6a6a5a', side: '#c8c4b0', belly: '#f0eee4', fin: '#d8d4c0', pat: 'line', mark: '#151515' }] });

fish('japon', { n: 'Japon balığı (oranda)', group: 'Soğuk su', cm: 15, temp: [14, 24], ph: [6.5, 8.2], gh: [6, 25], zone: 'all', school: 1, life: 5000, mature: 365, breed: 'sacar', clutch: [500, 1500], every: 30, eggSurv: .005, sens: .6, bioload: 3, plantEater: .6, digger: true,
  eats: { pul: 1, granul: 1, tablet: .8, spirulina: .8, kabak: .9, kankurdu: 1, artemia: 1, dafnia: 1, karidesyemi: .6, tatil: .6 }, eatsFry: 1, eatsShrimplet: 1, predator: 2,
  body: { h: .55, w: .3, tail: 'double', tailL: .75, dorsal: [.38, .3, .32], wen: true },
  info: 'Soğuk su balığıdır, tropik balıklarla uyumsuz. Çok kirletir, bitkileri yer ve söker.',
  variants: [{ n: 'Kırmızı başlıklı', back: '#f4f1ec', side: '#fff', belly: '#fff', fin: '#ffffff', pat: 'scales', mark: '#e8341c' },
    { n: 'Turuncu', back: '#ff7a12', side: '#ff9a33', belly: '#ffd79a', fin: '#ff9a40', pat: 'scales', mark: '#ff4a12' },
    { n: 'Kaliko', back: '#c8d0e0', side: '#eef0f4', belly: '#fff', fin: '#e0e4f0', pat: 'calico', mark: '#ff7a3a' }] });

// karidesler: breed tasir; colony = koloni olarak sayılır
const SH = {
  neokaridina: { n: 'Neokaridina karides', group: 'Karidesler', kind: 'shrimp', colony: true, cm: 2.5, temp: [18, 28], ph: [6.5, 8.2], gh: [6, 20], life: 450, mature: 75, breed: 'tasir', clutch: [10, 30], every: 30, hatch: 28, sens: 1.2, algae: .3, scavenger: true, copperDie: true,
    eats: { karidesyemi: 1, spirulina: 1, kabak: 1, pul: .7, tablet: .8, granul: .6, kankurdu: .5, tatil: .5 },
    info: 'Renkli cüce karides. Dişiler yumurtaları karnının altında taşır, minik karidesler doğar. Bakır ve ilaçlar öldürür.',
    variants: [{ n: 'Red Cherry', c: '#d0141e', c2: '#ff5a50' }, { n: 'Blue Dream', c: '#1f4fd8', c2: '#6a9aff' }, { n: 'Sarı', c: '#f2c21a', c2: '#fff08a' },
      { n: 'Turuncu Sunkist', c: '#ff7a10', c2: '#ffb060' }, { n: 'Yeşil Jade', c: '#2a8a3a', c2: '#7ad08a' }, { n: 'Kara gül', c: '#141016', c2: '#4a3a50' }] },
  kristal: { n: 'Kristal karides', group: 'Karidesler', kind: 'shrimp', colony: true, cm: 2.5, temp: [18, 25], ph: [5.5, 7], gh: [4, 7], life: 500, mature: 100, breed: 'tasir', clutch: [10, 25], every: 40, hatch: 30, sens: 2, algae: .2, scavenger: true, copperDie: true,
    eats: { karidesyemi: 1, spirulina: .9, kabak: .8, tablet: .6, pul: .5, granul: .5 },
    info: 'Beyaz bantlı değerli karides. Yumuşak, asidik ve çok temiz su ister: genelde aqua soil + RO suyla tutulur.',
    variants: [{ n: 'Kristal kırmızı', c: '#ffffff', c2: '#d0141e', bands: true }, { n: 'Kristal siyah', c: '#ffffff', c2: '#141016', bands: true }] },
  amano: { n: 'Amano karidesi', group: 'Karidesler', kind: 'shrimp', colony: true, cm: 5, temp: [18, 28], ph: [6, 8], gh: [4, 20], life: 1100, mature: 200, breed: 'yok', sens: .8, algae: 1, hairEater: true, scavenger: true, copperDie: true,
    eats: { karidesyemi: 1, spirulina: 1, kabak: .9, tablet: 1, pul: .9, granul: .8, kankurdu: .8, tatil: .5 },
    info: 'İri, çalışkan bir yosun yiyici, saç yosununa karşı en iyisi. Yavruları tuzlu suda geliştiği için tatlı suda üremez.',
    variants: [{ n: 'Amano', c: 'rgba(190,190,170,.55)', c2: '#6a5a40', dots: true }] }
};

// salyangozlar
const SN = {
  nerit: { n: 'Nerit salyangoz', group: 'Salyangozlar', kind: 'snail', shell: 'nerite', cm: 2.2, temp: [20, 28], ph: [6.8, 8.5], gh: [6, 25], life: 900, mature: 200, breed: 'yok', sens: .8, algae: 1, gsaEater: true, copperDie: true, eggsOnly: true,
    eats: { spirulina: 1, kabak: 1, karidesyemi: .5, tablet: .5 },
    info: 'Camdaki yeşil nokta yosununu bile kazıyan en iyi salyangoz. Taşlara beyaz yumurta bırakır ama tatlı suda açılmaz.',
    variants: [{ n: 'Zebra', c: '#d8b040', c2: '#141008', pat: 'zebra' }, { n: 'Zeytin', c: '#5a6a2a', c2: '#3a4418', pat: 'plain' }, { n: 'Kaplan', c: '#e07a1a', c2: '#2a1408', pat: 'tiger' }] },
  gizemli: { n: 'Gizemli salyangoz', group: 'Salyangozlar', kind: 'snail', shell: 'globe', cm: 4.5, temp: [20, 28], ph: [7, 8.5], gh: [8, 20], life: 400, mature: 120, breed: 'gizemli', clutch: [50, 200], every: 30, eggSurv: .1, sens: .8, algae: .5, scavenger: true, copperDie: true, plantEater: .1,
    eats: { spirulina: 1, kabak: 1, tablet: .9, karidesyemi: .8, pul: .8, granul: .6 },
    info: 'İri ve renkli. Dişi yumurtalarını yüzeyin üstüne, cama bırakır: kapak boşluğu gerekir.',
    variants: [{ n: 'Altın', c: '#e8a820', c2: '#8a5a10', body: '#f0d898' }, { n: 'Mavi', c: '#4a6ac0', c2: '#1a2a60', body: '#5a5a6a' }, { n: 'Fildişi', c: '#f0e8d4', c2: '#c8b898', body: '#f0e8d4' }] },
  boynuz: { n: 'Boynuz salyangozu', group: 'Salyangozlar', kind: 'snail', colony: true, pest: true, shell: 'ramshorn', cm: 1.5, temp: [15, 30], ph: [6.5, 8.5], gh: [5, 25], life: 365, mature: 45, breed: 'pest', sens: .6, algae: .4, scavenger: true, copperDie: true,
    eats: { spirulina: 1, kabak: 1, tablet: 1, karidesyemi: 1, pul: 1, granul: 1, kankurdu: .8, artemia: .8, dafnia: .8, tatil: .8 },
    info: 'Kıvrık kabuklu, çok üretken. Artık yem varsa patlama yapar, yem azalınca kendiliğinden azalır.',
    variants: [{ n: 'Kırmızı', c: '#b02a2a', c2: '#7a1010', body: '#d04040' }, { n: 'Kahverengi', c: '#6a4a28', c2: '#3a2a10', body: '#5a4a40' }] },
  mts: { n: 'Malezya kum salyangozu', group: 'Salyangozlar', kind: 'snail', colony: true, pest: true, shell: 'cone', cm: 2, temp: [18, 30], ph: [6.5, 8.5], gh: [5, 25], life: 450, mature: 90, breed: 'pest', sens: .5, algae: .2, scavenger: true, burrow: true, copperDie: true,
    eats: { spirulina: 1, kabak: 1, tablet: 1, karidesyemi: 1, pul: 1, granul: 1, kankurdu: .8, tatil: .8 },
    info: 'Kuma gömülüp zemini havalandırır. Gece ortaya çıkar. Yem fazlaysa çok çoğalır.',
    variants: [{ n: 'Klasik', c: '#8a6a4a', c2: '#3a2a1a', body: '#6a5a4a' }] },
  suikastci: { n: 'Suikastçı salyangoz', group: 'Salyangozlar', kind: 'snail', shell: 'cone', cm: 2, temp: [22, 28], ph: [7, 8.5], gh: [6, 20], life: 700, mature: 180, breed: 'yok', sens: .7, snailEater: true, scavenger: true, copperDie: true,
    eats: { kankurdu: 1, tablet: .7, artemia: .6 },
    info: 'Diğer salyangozları avlar: boynuz ve kum salyangozu patlamasına doğal çözüm. Nerit ve gizemliye de saldırabilir.',
    variants: [{ n: 'Suikastçı', c: '#e8c040', c2: '#3a2010', body: '#4a4038', pat: 'zebra' }] }
};

export const SPECIES = { ...F, ...SH, ...SN };
export const GROUP_ORDER = {
  canli: ['Canlı doğuranlar', 'Tetralar', 'Danyo, barbus, rasbora', 'Labirent balıkları', 'Çiklitler', 'Dip balıkları', 'Yosun yiyiciler', 'Soğuk su', 'Karidesler', 'Salyangozlar'],
  bitki: ['Halı ve ön plan', 'Orta plan', 'Epifit (taşa / köke)', 'Arka plan', 'Yosunlar', 'Yüzen'],
  dekor: ['Taşlar', 'Kökler', 'Süs ve saklanma'],
  ekipman: ['Filtre', 'Isıtma / soğutma', 'Aydınlatma', 'CO2 ve hava', 'Diğer']
};

// musluk suyu (Konya benzeri sert su; ayarlardan değişir)
export const TAP_DEFAULT = { ph: 7.6, kh: 9, gh: 14, no3: 8, po4: .05, k: 2, cl: .4, temp: 12 };
