/* Akvaryum 3D: sahne, ışık, su, canlıların hareketi, seçme ve yerleştirme. Birim cm, y=0 tank tabanı. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/RoomEnvironment.js';
import { GU, addCaustics, buildDecor, buildPlant, buildFish, buildShrimp, buildSnail, buildEquip, foodGeo, FOOD_PART_MG } from './modeller.js';
import { substrateTex, substrateSideTex, waterNormal, glassAlgaeTex, woodTex, wallTex, rockPanelTex, leafTex, hex } from './doku.js';
import { SUBSTRATES, BACKGROUNDS, PLANTS, DECOR, SPECIES, FOODS, EQUIP } from './katalog.js';
import * as sim from './sim.js';

const V3 = THREE.Vector3;
const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;

export class Sahne {
  constructor(canvas) {
    this.canvas = canvas;
    const R = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    R.setPixelRatio(Math.min(devicePixelRatio, 2));
    R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.05;
    R.outputColorSpace = THREE.SRGBColorSpace;
    R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0b0c0d);
    const pm = new THREE.PMREMGenerator(R);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), .04).texture;
    this.scene.environmentIntensity = .35;
    this.camera = new THREE.PerspectiveCamera(36, 1, 1, 3000);
    this.controls = new OrbitControls(this.camera, canvas);
    Object.assign(this.controls, { enableDamping: true, dampingFactor: .08, rotateSpeed: .55, zoomSpeed: .8, panSpeed: .5, minPolarAngle: .55, maxPolarAngle: 1.78, minAzimuthAngle: -1.25, maxAzimuthAngle: 1.25 });
    this.controls.keys = {};
    this.tank = new THREE.Group(); this.scene.add(this.tank);
    this.room = new THREE.Group(); this.scene.add(this.room);
    this.ents = { decor: new Map(), plant: new Map(), equip: new Map(), animal: new Map(), colony: new Map(), leaf: new Map() };
    this.agents = [];
    this.particles = new Map();
    this.bubbles = [];
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2();
    this.selected = null;
    this.placing = null;
    this.clock = 0;
    this._initLights();
    this._initPools();
    this._bindPointer();
    this.resize();
    addEventListener('resize', () => this.resize());
  }

  // ---------------------------------------------------------------- kurulum
  _initLights() {
    const s = this.scene;
    this.sun = new THREE.DirectionalLight(0xffffff, 0);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -.0004; this.sun.shadow.normalBias = .03; this.sun.shadow.radius = 4;
    s.add(this.sun, this.sun.target);
    this.fill = new THREE.HemisphereLight(0xbfe6ff, 0x3a3222, 0); s.add(this.fill);
    this.moon = new THREE.DirectionalLight(0x6a8cff, 0); s.add(this.moon, this.moon.target);
    this.roomLight = new THREE.HemisphereLight(0xfff1e0, 0x221a14, .3); s.add(this.roomLight);
    this.lamp = new THREE.PointLight(0xffc890, 0, 600, 1.2); this.lamp.position.set(-160, 120, 120); s.add(this.lamp);
  }
  _initPools() {
    // kabarcıklar
    const bg = new THREE.SphereGeometry(1, 8, 6);
    const bm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0, metalness: 0, transparent: true, opacity: .35, clearcoat: 1, envMapIntensity: 1.5 });
    this.bubbleMesh = new THREE.InstancedMesh(bg, bm, 600); this.bubbleMesh.count = 0; this.bubbleMesh.frustumCulled = false;
    this.scene.add(this.bubbleMesh);
    // yem parçacıkları: şekil başına bir InstancedMesh
    this.foodMeshes = {};
    const shapes = new Set(Object.values(FOODS).map(f => f.shape));
    for (const sh of shapes) {
      const m = new THREE.InstancedMesh(foodGeo(sh), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .7 }), sh === 'dust' || sh === 'mist' || sh === 'live' ? 500 : 250);
      m.count = 0; m.frustumCulled = false; m.castShadow = sh !== 'dust' && sh !== 'mist';
      m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(m.instanceMatrix.count * 3), 3);
      this.scene.add(m); this.foodMeshes[sh] = m;
    }
    // yosun püskülleri
    const tg = new THREE.ConeGeometry(.08, 1, 3); tg.translate(0, .5, 0);
    this.tufts = { hair: new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0x4f8a2a, roughness: .8 }), 900), bba: new THREE.InstancedMesh(tg, new THREE.MeshStandardMaterial({ color: 0x15140f, roughness: .9 }), 700) };
    for (const t of Object.values(this.tufts)) { t.count = 0; t.frustumCulled = false; this.scene.add(t); }
    // seçim işareti
    const rg = new THREE.RingGeometry(1, 1.25, 40); rg.rotateX(-Math.PI / 2);
    this.marker = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffa860, transparent: true, opacity: .8, depthTest: false }));
    this.marker.renderOrder = 10; this.marker.visible = false; this.scene.add(this.marker);
  }

  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  // tank / zemin / arka plan değişince her şeyi yeniden kur
  build(S) {
    this.S = S;
    for (const k in this.ents) { for (const e of this.ents[k].values()) this._dispose(e.obj); this.ents[k].clear(); }
    this.agents.forEach(a => this.scene.remove(a.obj)); this.agents = [];
    this.tank.clear(); this.room.clear();
    const g = this.g = sim.geo(S);
    const { L, W, H } = g;
    this.ground = (x, z) => sim.subTop(S, x, z);
    this.bounds = { x: L / 2 - .7, z: W / 2 - .7 };
    this.sig = { tank: S.tank.size + S.substrate.type + S.substrate.depth + S.tank.bg };
    // zemin
    const sd = SUBSTRATES[S.substrate.type];
    const st = substrateTex(sd, S.substrate.type);
    const sg = new THREE.PlaneGeometry(L - .2, W - .2, 120, 60); sg.rotateX(-Math.PI / 2);
    const p = sg.attributes.position, uv = sg.attributes.uv;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, this.ground(x, z)); uv.setXY(i, x / 17, z / 17); }
    sg.computeVertexNormals();
    const smat = addCaustics(new THREE.MeshStandardMaterial({ map: st.map, normalMap: st.nmap, normalScale: new THREE.Vector2(.8, .8), roughness: .95 }), 1.1);
    this.subMesh = new THREE.Mesh(sg, smat); this.subMesh.receiveShadow = true; this.subMesh.userData.ground = true;
    this.tank.add(this.subMesh);
    // zeminin cam arkasından görünen yan kesiti
    const side = substrateSideTex(sd, S.substrate.type);
    const skirt = (x0, z0, x1, z1) => {
      const n = 60, pos = [], uvs = [], idx = [];
      for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(x0, x1, t), z = lerp(z0, z1, t), y = this.ground(x, z); pos.push(x, 0, z, x, y, z); const u = (Math.abs(x1 - x0) > Math.abs(z1 - z0) ? x : z) / 17; uvs.push(u, 0, u, y / 17 * 4); }
      for (let i = 0; i < n; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2)); gg.setIndex(idx); gg.computeVertexNormals();
      const m = new THREE.Mesh(gg, new THREE.MeshStandardMaterial({ map: side, roughness: 1, side: THREE.DoubleSide })); this.tank.add(m);
    };
    skirt(-L / 2 + .1, W / 2 - .1, L / 2 - .1, W / 2 - .1); skirt(-L / 2 + .1, -W / 2 + .1, -L / 2 + .1, W / 2 - .1); skirt(L / 2 - .1, -W / 2 + .1, L / 2 - .1, W / 2 - .1);
    // cam
    const gm = new THREE.MeshPhysicalMaterial({ color: 0xe8f4f0, roughness: .02, metalness: 0, transparent: true, opacity: .1, clearcoat: 1, envMapIntensity: 1.2, depthWrite: false });
    const pane = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), gm); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 5; this.tank.add(m); };
    pane(L, H, 0, H / 2, W / 2, 0); pane(L, H, 0, H / 2, -W / 2, Math.PI); pane(W, H, L / 2, H / 2, 0, Math.PI / 2); pane(W, H, -L / 2, H / 2, 0, -Math.PI / 2);
    const edge = new THREE.MeshPhysicalMaterial({ color: 0x8fb8aa, roughness: .1, transparent: true, opacity: .55, depthWrite: false });
    const sil = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: .6 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const c = new THREE.Mesh(new THREE.BoxGeometry(.7, H, .7), edge); c.position.set(sx * L / 2, H / 2, sz * W / 2); this.tank.add(c); const s2 = new THREE.Mesh(new THREE.BoxGeometry(.3, H - .4, .3), sil); s2.position.set(sx * (L / 2 - .5), H / 2, sz * (W / 2 - .5)); this.tank.add(s2); }
    for (const y of [0, H]) { for (const sz of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(L, .7, .7), edge); b.position.set(0, y, sz * W / 2); this.tank.add(b); } for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.BoxGeometry(.7, .7, W), edge); b.position.set(sx * L / 2, y, 0); this.tank.add(b); } }
    const bottom = new THREE.Mesh(new THREE.BoxGeometry(L, .8, W), new THREE.MeshStandardMaterial({ color: 0x0e1210, roughness: .3 })); bottom.position.y = -.45; this.tank.add(bottom);
    // cam yosunu katmanları
    this.glassAlgae = {};
    for (const kind of ['gsa', 'diatom', 'green']) {
      const mat = new THREE.MeshBasicMaterial({ map: glassAlgaeTex(kind), transparent: true, opacity: 0, depthWrite: false, color: kind === 'green' ? 0x3a7a5a : 0xffffff });
      const grp = new THREE.Group();
      const mk = (w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; m.renderOrder = 4; grp.add(m); };
      const h = g.waterTop - .5;
      if (kind === 'green') { const m = new THREE.Mesh(this.subMesh.geometry, mat); m.position.y = .08; m.renderOrder = 3; grp.add(m); }
      else { mk(L - 1, h, 0, h / 2, W / 2 - .45, Math.PI); mk(L - 1, h, 0, h / 2, -W / 2 + .45, 0); mk(W - 1, h, L / 2 - .45, h / 2, 0, -Math.PI / 2); mk(W - 1, h, -L / 2 + .45, h / 2, 0, Math.PI / 2); }
      mat.map.repeat.set(L / 40, h / 40);
      this.glassAlgae[kind] = mat; this.tank.add(grp);
    }
    // su yüzeyi
    const wn = waterNormal(); wn.repeat.set(L / 30, W / 30);
    this.waterMat = new THREE.MeshPhysicalMaterial({ color: 0xa8dce4, roughness: .04, metalness: 0, transparent: true, opacity: .32, normalMap: wn, normalScale: new THREE.Vector2(.18, .18), side: THREE.DoubleSide, depthWrite: false, clearcoat: 1 });
    this.water = new THREE.Mesh(new THREE.PlaneGeometry(L - .3, W - .3), this.waterMat); this.water.rotation.x = -Math.PI / 2; this.water.renderOrder = 6;
    this.tank.add(this.water);
    // arka plan
    const B = BACKGROUNDS[S.tank.bg];
    if (B.c) {
      const mat = B.rock ? new THREE.MeshStandardMaterial({ map: rockPanelTex(), roughness: .95, fog: false }) : new THREE.MeshStandardMaterial({ color: B.c, roughness: .9, fog: false, emissive: B.glow ? 0xdfeef0 : 0x000000, emissiveIntensity: 0 });
      const bgm = new THREE.Mesh(new THREE.PlaneGeometry(L, H), mat); bgm.position.set(0, H / 2, -W / 2 - .5); this.room.add(bgm);
      this.bgMat = mat; this.bgGlow = !!B.glow;
    } else { this.bgMat = null; }
    // oda: duvar, dolap, zemin
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(1400, 700), new THREE.MeshStandardMaterial({ map: wallTex(), roughness: 1, fog: false })); wall.material.map.repeat.set(10, 5); wall.position.set(0, 120, -W / 2 - 40); this.room.add(wall);
    const wood = woodTex(); wood.repeat.set(2, 1);
    const stand = new THREE.Mesh(new THREE.BoxGeometry(L + 6, 74, W + 6), new THREE.MeshStandardMaterial({ map: wood, roughness: .55, fog: false })); stand.position.set(0, -38, 0); stand.receiveShadow = true; this.room.add(stand);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshStandardMaterial({ color: 0x241f1a, roughness: .8, fog: false })); floor.rotation.x = -Math.PI / 2; floor.position.y = -75; this.room.add(floor);
    // ışık hedefi ve gölge kutusu
    this.sun.position.set(L * .12, H + 60, W * .15); this.sun.target.position.set(0, 0, 0);
    const sc = this.sun.shadow.camera; sc.left = -L / 2 - 4; sc.right = L / 2 + 4; sc.top = W / 2 + 4; sc.bottom = -W / 2 - 4; sc.near = 10; sc.far = H + 90; sc.updateProjectionMatrix();
    this.moon.position.set(-L * .2, H + 60, 0);
    // sis
    this.scene.fog = new THREE.Fog(0x5a9aa0, 50, 400);
    // kamera
    if (!this._camSet || this._camSize !== S.tank.size) this.frontView(true);
    this._camSize = S.tank.size;
    this.sync(S, true);
  }
  frontView(instant) {
    const { L, H } = this.g;
    const fovR = this.camera.fov * Math.PI / 180;
    const fitW = (L * .62) / Math.tan(fovR / 2) / this.camera.aspect, fitH = (H * .75) / Math.tan(fovR / 2);
    const dist = Math.max(fitW, fitH) * 1.08;
    this.controls.target.set(0, H * .46, 0);
    this.camera.position.set(0, H * .58, dist);
    this.controls.minDistance = L * .35; this.controls.maxDistance = dist * 2.2;
    this.controls.update(); this._camSet = true;
    void instant;
  }
  _dispose(o) { if (!o) return; o.parent?.remove(o); o.traverse(c => { if (c.geometry && !c.geometry.userData?.shared) c.geometry.dispose(); }); }

  // ---------------------------------------------------------------- simülasyonla eşitleme
  sync(S, force) {
    this.S = S;
    const sig = S.tank.size + S.substrate.type + S.substrate.depth + S.tank.bg;
    if (this.sig?.tank !== sig) { this.build(S); return; }
    const g = this.g;
    const live = { decor: new Set(), plant: new Set(), equip: new Set(), animal: new Set(), colony: new Set(), leaf: new Set() };
    // dekor
    for (const d of S.decor) {
      live.decor.add(d.id);
      let e = this.ents.decor.get(d.id);
      const ver = d.sp + d.size + d.seed;
      if (!e || e.ver !== ver) {
        if (e) this._dispose(e.obj);
        const obj = buildDecor(d, S);
        obj.userData.ent = { kind: 'decor', id: d.id };
        this.tank.add(obj);
        e = { obj, ver }; this.ents.decor.set(d.id, e);
        e.tops = this._sampleTops(obj);
      }
      const y = this.ground(d.x, d.z) + (DECOR[d.sp].kind === 'rock' ? (e.obj.userData.minY || 0) * -.55 : -.3);
      if (!this.placing || this.placing.moveId !== d.id) { e.obj.position.set(d.x, y, d.z); e.obj.rotation.y = d.ry; }
      const box = new THREE.Box3().setFromObject(e.obj);
      e.foot = { x: d.x, z: d.z, rx: (box.max.x - box.min.x) / 2, rz: (box.max.z - box.min.z) / 2, top: box.max.y };
    }
    // bitkiler
    for (const p of S.plants) {
      live.plant.add(p.id);
      let e = this.ents.plant.get(p.id);
      const P = PLANTS[p.sp];
      const ver = [Math.round(Math.min(p.b, 8) * (P.form === 'carpet' || P.form === 'moss' || P.form === 'float' ? 4 : 10)), Math.round((p.hgt || 0) / 2.5), p.stems || 1, Math.round(p.health * 4), p.melt > .3 ? 1 : 0, Math.round((p._par || 0) / 25)].join('|');
      const pos = this._plantPos(p);
      if (!e || (e.ver !== ver && (!e.t || this.clock - e.t > 1.5))) {
        if (e) this._dispose(e.obj);
        const obj = buildPlant(p, S, { waterY: this.waterY ?? g.waterTop, baseY: pos.y, groundAt: P.form === 'carpet' || P.form === 'grass' ? (x, z) => this.ground(pos.x + x, pos.z + z) - pos.y : null, floatLim: this.bounds, center: { x: 0, z: 0 } });
        obj.userData.ent = { kind: 'plant', id: p.id };
        this.tank.add(obj);
        e = { obj, ver, t: this.clock }; this.ents.plant.set(p.id, e);
      }
      if (!this.placing || this.placing.moveId !== p.id) { e.obj.position.copy(pos); e.obj.rotation.y = P.form === 'float' ? 0 : p.ry; }
    }
    // ekipman
    for (const q of S.equip) {
      live.equip.add(q.id);
      let e = this.ents.equip.get(q.id);
      if (!e) { const obj = buildEquip(q, { L: g.L, W: g.W, H: g.H, waterY: g.waterTop, groundY: this.ground(0, -g.W / 2 + 3) }); obj.userData.ent = { kind: 'equip', id: q.id }; this.tank.add(obj); e = { obj }; this.ents.equip.set(q.id, e); }
    }
    // tek tek canlılar
    for (const a of S.animals) {
      live.animal.add(a.id);
      let e = this.ents.animal.get(a.id);
      const d = SPECIES[a.sp];
      const sizeKey = Math.round(a.size * (a.size < 2 ? 8 : 4));
      if (!e || e.sizeKey !== sizeKey) {
        let agent = e?.agent;
        if (e) this._dispose(e.obj);
        const obj = d.kind === 'fish' ? buildFish(a, S) : buildSnail(a.sp, a.v, a.size);
        obj.userData.ent = { kind: 'animal', id: a.id };
        obj.rotation.order = 'YZX';
        this.scene.add(obj);
        if (!agent) { agent = this._newAgent(d, a.size, a.id, a); this.agents.push(agent); }
        agent.obj = obj; agent.size = a.size;
        e = { obj, sizeKey, agent }; this.ents.animal.set(a.id, e);
      }
      e.agent.ref = a;
    }
    // koloniler
    for (const c of S.colonies) {
      live.colony.add(c.id);
      const d = SPECIES[c.sp];
      const nAd = Math.min(c.adults, d.pest ? 25 : 40);
      const nJ = Math.min(c.juv.reduce((s, j) => s + j.n, 0), d.pest ? 15 : 25);
      let e = this.ents.colony.get(c.id);
      if (!e) { e = { obj: new THREE.Group(), list: [] }; this.ents.colony.set(c.id, e); }
      const want = nAd + nJ;
      while (e.list.length > want) { const ag = e.list.pop(); this.scene.remove(ag.obj); this.agents = this.agents.filter(x => x !== ag); }
      while (e.list.length < want) {
        const juv = e.list.length >= nAd;
        const size = d.cm * (juv ? rnd(.3, .6) : rnd(.85, 1.05));
        const obj = d.kind === 'shrimp' ? buildShrimp(c.sp, c.v, size, Math.random()) : buildSnail(c.sp, c.v, size);
        obj.userData.ent = { kind: 'colony', id: c.id };
        obj.rotation.order = 'YZX';
        this.scene.add(obj);
        const ag = this._newAgent(d, size, c.id + ':' + e.list.length, c); ag.obj = obj; ag.colony = c;
        e.list.push(ag); this.agents.push(ag);
      }
    }
    // badem yaprakları
    for (const lf of S.leaves) {
      live.leaf.add(lf.t);
      if (!this.ents.leaf.has(lf.t)) {
        const geo = new THREE.PlaneGeometry(6, 12, 3, 6); geo.rotateX(-Math.PI / 2);
        const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: leafTex('oval', '#6a3a1a', '#8a5a2a'), alphaTest: .4, side: THREE.DoubleSide, roughness: .8 }));
        const x = lf.x * g.L, z = lf.z * g.W;
        m.position.set(x, this.ground(x, z) + .15, z); m.rotation.y = lf.seed * 6; m.receiveShadow = true;
        this.tank.add(m); this.ents.leaf.set(lf.t, { obj: m });
      }
    }
    // silinenler
    for (const k of Object.keys(live)) for (const [id, e] of this.ents[k]) if (!live[k].has(id)) {
      if (k === 'animal') { this.agents = this.agents.filter(a => a !== e.agent); }
      if (k === 'colony') { for (const ag of e.list) { this.scene.remove(ag.obj); } this.agents = this.agents.filter(a => !e.list.includes(a)); }
      this._dispose(e.obj); this.ents[k].delete(id);
      if (this.selected && this.selected.kind === k && this.selected.id === id) this.select(null);
    }
    this._syncFood(S);
    void force;
  }
  _plantPos(p) {
    const P = PLANTS[p.sp];
    if (P.place === 'yuzen') return new V3(p.x, (this.waterY ?? this.g.waterTop) - .15, p.z);
    if (p.parent) {
      const e = this.ents.decor.get(p.parent);
      if (e) return new V3(e.obj.position.x + (p.lx || 0), e.obj.position.y + (p.ly || 0), e.obj.position.z + (p.lz || 0));
    }
    return new V3(p.x, this.ground(p.x, p.z) - .2, p.z);
  }
  _sampleTops(obj) {
    // püskül ve karides için üst yüzey noktaları
    const pts = [];
    obj.updateMatrixWorld(true);
    obj.traverse(m => {
      if (!m.isMesh) return;
      const p = m.geometry.attributes.position, n = m.geometry.attributes.normal;
      if (!n) return;
      for (let i = 0; i < p.count; i += Math.max(1, Math.floor(p.count / 400))) if (n.getY(i) > .55) pts.push(new V3(p.getX(i), p.getY(i), p.getZ(i)));
    });
    return pts;
  }

  // ---------------------------------------------------------------- canlı davranışı
  _newAgent(d, size, key, ref) {
    const g = this.g;
    const z = this._zone(d, size);
    const pos = new V3(rnd(-g.L / 2 + 5, g.L / 2 - 5), rnd(z[0], z[1]), rnd(-g.W / 2 + 4, g.W / 2 - 4));
    if (d.kind !== 'fish') pos.y = this.ground(pos.x, pos.z);
    return { d, size, key, ref, pos, vel: new V3(), heading: rnd(0, 6.28), pitch: 0, target: pos.clone(), pause: rnd(0, 3), timer: 0, phase: rnd(0, 6), mode: d.kind === 'fish' ? 'swim' : 'walk', surf: null, up: new V3(0, 1, 0) };
  }
  _zone(d, size) {
    const wy = (this.waterY ?? this.g.waterTop), gy = this.g.d * 1.1;
    if (d.kind !== 'fish') return [gy, gy];
    switch (d.zone) {
      case 'top': return [wy - Math.min(12, (wy - gy) * .35), wy - Math.max(1.5, size * .4)];
      case 'bottom': return [gy + size * .25, gy + Math.max(4, size)];
      case 'all': return [gy + size, wy - size * .6];
      default: return [gy + 5 + size * .4, wy - 4 - size * .3];
    }
  }
  _pickTarget(ag) {
    const d = ag.d, g = this.g, b = this.bounds;
    const [y0, y1] = this._zone(d, ag.size);
    for (let k = 0; k < 8; k++) {
      let t;
      if (d.school > 2 && Math.random() < .7) {
        // sürü arkadaşlarına yakın bir hedef
        const mates = this.agents.filter(o => o !== ag && o.d === d);
        if (mates.length) { const m = mates[Math.floor(Math.random() * mates.length)]; t = m.pos.clone().add(new V3(rnd(-8, 8), rnd(-3, 3), rnd(-5, 5))); }
      }
      if (!t) {
        const span = Math.min(g.L * .45, ag.size * 10 + 12);
        t = ag.pos.clone().add(new V3(rnd(-span, span), rnd(-6, 6), rnd(-span * .5, span * .5)));
      }
      t.x = clamp(t.x, -b.x + ag.size * .6, b.x - ag.size * .6); t.z = clamp(t.z, -b.z + ag.size * .5, b.z - ag.size * .5); t.y = clamp(t.y, y0, y1);
      const gy = this.ground(t.x, t.z) + ag.size * .3;
      if (t.y < gy) t.y = gy;
      if (!this._insideDecor(t)) return t;
    }
    return ag.pos.clone();
  }
  _insideDecor(p) {
    for (const e of this.ents.decor.values()) { const f = e.foot; if (!f) continue; const dx = (p.x - f.x) / (f.rx * .9), dz = (p.z - f.z) / (f.rz * .9); if (dx * dx + dz * dz < 1 && p.y < f.top * .95) return true; }
    return false;
  }
  _surfacePoint(ag) {
    // vantuzlar ve salyangozlar için: cam, taş üstü ya da zemin
    const g = this.g, b = this.bounds, wy = this.waterY ?? g.waterTop;
    const r = Math.random(), d = ag.d;
    const glassBias = d.gsaEater || d.sucker ? .55 : d.kind === 'snail' ? .3 : 0;
    if (r < glassBias) {
      const face = Math.floor(Math.random() * 4);
      const y = rnd(this.g.d * 1.6 + 2, wy - 2);
      if (face === 0) return { p: new V3(rnd(-b.x + 2, b.x - 2), y, b.z - .05), n: new V3(0, 0, -1) };
      if (face === 1) return { p: new V3(rnd(-b.x + 2, b.x - 2), y, -b.z + .05), n: new V3(0, 0, 1) };
      if (face === 2) return { p: new V3(b.x - .05, y, rnd(-b.z + 2, b.z - 2)), n: new V3(-1, 0, 0) };
      return { p: new V3(-b.x + .05, y, rnd(-b.z + 2, b.z - 2)), n: new V3(1, 0, 0) };
    }
    const decs = [...this.ents.decor.values()].filter(e => e.tops?.length);
    if (decs.length && Math.random() < (d.kind === 'shrimp' ? .45 : .35)) {
      const e = decs[Math.floor(Math.random() * decs.length)];
      const lp = e.tops[Math.floor(Math.random() * e.tops.length)].clone();
      e.obj.localToWorld(lp);
      return { p: lp, n: new V3(0, 1, 0) };
    }
    const x = clamp(ag.pos.x + rnd(-15, 15), -b.x + 1, b.x - 1), z = clamp(ag.pos.z + rnd(-8, 8), -b.z + 1, b.z - 1);
    return { p: new V3(x, this.ground(x, z), z), n: new V3(0, 1, 0) };
  }

  _updateAgents(dt, ls) {
    const night = ls.frac < .05;
    const wy = this.waterY ?? this.g.waterTop, b = this.bounds;
    const food = this.foodList;
    const tmpQ = new THREE.Quaternion(), M = new THREE.Matrix4();
    for (const ag of this.agents) {
      const d = ag.d, ref = ag.ref, obj = ag.obj;
      if (!obj) continue;
      const dead = ref && ref.dead;
      if (dead) { this._deadPose(ag, dt); continue; }
      const L = ag.size;
      const appetite = ref ? 1 - (ref.stomach ?? .5) : .5;
      if (d.kind === 'fish') {
        const active = !night || d.nocturnal;
        let bl = (d.slow ? .3 : d.jumper ? .7 : .45) * (active ? 1 : .2) * (d.nocturnal && !night ? .3 : 1);
        if (d.sucker && !night) bl *= .5;
        // yem ara
        let target = null;
        if (food.length && appetite > .15 && (active || d.nocturnal)) {
          let best = 1e9;
          for (const f of food) {
            const pref = d.eats[f.food] || (d.scavenger && f.y < this.g.d * 1.6 + 1.5 ? .4 : 0);
            if (pref <= 0 || f.gone) continue;
            if (d.zone === 'bottom' && f.y > this.g.d * 1.6 + 6) continue;
            if (d.zone === 'top' && f.y < wy - 18 && Math.random() < .5) continue;
            const dd = ag.pos.distanceToSquared(f.p);
            if (dd < best && dd < 1600) { best = dd; target = f; }
          }
        }
        if (ag.mode === 'attached' && !target) {
          ag.timer -= dt;
          if (ag.timer <= 0) { ag.mode = 'swim'; ag.pause = 0; ag.target = this._pickTarget(ag); }
          else { obj.position.copy(ag.pos); this._orientOnSurface(ag, M, tmpQ); ag.obj.userData.U.uAmp.value = .02; ag.phase += dt * 2; ag.obj.userData.U.uPhase.value = ag.phase; continue; }
        }
        if (target) { ag.target.copy(target.p); bl *= 2.2; ag.pause = 0; ag.feeding = target; }
        else {
          ag.feeding = null;
          if (ag.pause > 0) { ag.pause -= dt; bl *= .05; }
          else if (ag.pos.distanceTo(ag.target) < L * .8 || (ag.timer -= dt) <= 0) {
            ag.timer = rnd(6, 20);
            if (d.sucker && Math.random() < .6) { const s = this._surfacePoint(ag); ag.target.copy(s.p).addScaledVector(s.n, L * .12); ag.surf = s; ag.mode = 'toSurf'; }
            else { ag.target = this._pickTarget(ag); if (Math.random() < (d.zone === 'bottom' ? .55 : .3)) ag.pause = rnd(2, d.slow ? 12 : 7); }
            if (d.gulps && Math.random() < .03) ag.target.set(ag.pos.x, wy - .5, ag.pos.z);
            if (night && !d.nocturnal) { ag.target.y = lerp(ag.target.y, this.g.d * 1.6 + 4, .6); ag.pause = rnd(10, 40); }
          }
        }
        // yönlendirme
        const spd = Math.max(.05, L * bl);
        const want = ag.target.clone().sub(ag.pos);
        const dist = want.length();
        if (dist > .01) want.multiplyScalar(Math.min(spd, dist * 1.5) / dist);
        if (d.school > 2) this._school(ag, want, spd);
        ag.vel.lerp(want, clamp(dt * (d.slow ? .8 : 1.4), 0, 1));
        ag.pos.addScaledVector(ag.vel, dt);
        const gy = this.ground(ag.pos.x, ag.pos.z) + L * .18;
        ag.pos.x = clamp(ag.pos.x, -b.x + L * .4, b.x - L * .4); ag.pos.z = clamp(ag.pos.z, -b.z + L * .3, b.z - L * .3); ag.pos.y = clamp(ag.pos.y, gy, wy - L * .15);
        if (this._insideDecor(ag.pos)) { ag.pos.addScaledVector(ag.vel, -dt * 1.5); ag.target = this._pickTarget(ag); }
        if (ag.mode === 'toSurf' && ag.surf && ag.pos.distanceTo(ag.target) < L * .3) { ag.mode = 'attached'; ag.timer = rnd(25, 140); ag.pos.copy(ag.target); continue; }
        // yem yeme
        if (ag.feeding && ag.pos.distanceTo(ag.feeding.p) < Math.max(.6, L * .35)) { this._bite(ag.feeding); ag.pause = rnd(.3, 1.2); }
        // yönelim
        const sp = ag.vel.length();
        if (sp > .03) {
          const th = Math.atan2(-ag.vel.z, ag.vel.x);
          let dh = th - ag.heading; while (dh > Math.PI) dh -= Math.PI * 2; while (dh < -Math.PI) dh += Math.PI * 2;
          ag.heading += dh * clamp(dt * 2.2, 0, 1);
          ag.pitch = lerp(ag.pitch, clamp(Math.asin(clamp(ag.vel.y / sp, -1, 1)) * .7, -.5, .5), clamp(dt * 2, 0, 1));
        } else ag.pitch = lerp(ag.pitch, 0, clamp(dt, 0, 1));
        obj.position.copy(ag.pos);
        obj.rotation.set(0, ag.heading, ag.pitch);
        const U = obj.userData.U;
        const beat = sp / L;
        ag.phase += dt * (2.5 + beat * 9) * (d.body?.eel ? .6 : 1);
        U.uPhase.value = ag.phase;
        U.uAmp.value = lerp(U.uAmp.value, d.body?.eel ? .5 + beat : clamp(.035 + beat * .14, .035, .2), clamp(dt * 3, 0, 1));
        U.uFlut.value = sp < L * .15 ? 1 : .3;
        // gece gizlenen kuhli
        if (d.nocturnal && d.shy) obj.visible = night || Math.random() < .999 && ag.vis !== false;
        this._fishLook(ag, night);
      } else {
        // karides ve salyangoz
        const snail = d.kind === 'snail';
        const speed = snail ? .12 : (night ? .5 : .35);
        if (d.burrow && !night) { obj.visible = false; continue; } else obj.visible = true;
        if (ag.pause > 0) { ag.pause -= dt; if (!snail && ag.obj.userData.legs) ag.obj.userData.legs.rotation.x = Math.sin(this.clock * 9 + ag.phase) * .08; }
        else {
          if (!ag.surf || ag.pos.distanceTo(ag.surf.p) < .3) {
            ag.surf = this._surfacePoint(ag);
            if (!snail && Math.random() < .15) ag.surf = { p: ag.pos.clone().add(new V3(rnd(-5, 5), 0, rnd(-3, 3))), n: new V3(0, 1, 0) };
            ag.pause = snail ? rnd(5, 40) : rnd(2, 12);
            // farklı yüzeye geçerken düz bir çizgide gider (yaklaşık)
          }
          const to = ag.surf.p.clone().sub(ag.pos), dist = to.length();
          ag.pos.addScaledVector(to, Math.min(1, speed * dt / Math.max(dist, .001)));
          ag.up.lerp(ag.surf.n, clamp(dt * .8, 0, 1)).normalize();
          if (dist > .05) ag.heading = Math.atan2(-to.z, to.x);
          if (!snail && ag.obj.userData.legs) ag.obj.userData.legs.rotation.x = Math.sin(this.clock * 14 + ag.phase) * .3;
        }
        // yeme: yakındaki dip yemine yönel
        if (food.length && appetite > .2 && !ag.pause) {
          for (const f of food) { if (f.gone || f.y > this.g.d * 1.6 + 2.5) continue; if (ag.pos.distanceToSquared(f.p) < 64) { ag.surf = { p: f.p.clone(), n: new V3(0, 1, 0) }; if (ag.pos.distanceTo(f.p) < .8) { this._bite(f); ag.pause = rnd(3, 8); } break; } }
        }
        obj.position.copy(ag.pos);
        this._orientWalker(ag, M, tmpQ);
      }
    }
  }
  _school(ag, want, spd) {
    let n = 0; const coh = new V3(), sep = new V3(), ali = new V3();
    for (const o of this.agents) {
      if (o === ag || o.d !== ag.d || !o.obj) continue;
      const dd = o.pos.distanceTo(ag.pos);
      if (dd < 14) { coh.add(o.pos); ali.add(o.vel); n++; if (dd < ag.size * 1.3) sep.add(ag.pos.clone().sub(o.pos).multiplyScalar(1 / Math.max(dd, .1))); }
    }
    if (!n) return;
    coh.multiplyScalar(1 / n).sub(ag.pos).multiplyScalar(.08);
    ali.multiplyScalar(1 / n).multiplyScalar(.25);
    want.add(coh).add(ali).add(sep.multiplyScalar(spd * .8));
    if (want.length() > spd * 1.2) want.setLength(spd * 1.2);
  }
  _orientOnSurface(ag, M, Q) {
    const n = ag.surf?.n || new V3(0, 1, 0);
    const f = new V3(Math.cos(ag.heading), 0, -Math.sin(ag.heading));
    if (Math.abs(n.y) < .5) f.set(0, 1, 0).applyAxisAngle(n, ag.phase * .02 % 6.28 * 0);
    const fx = f.clone().sub(n.clone().multiplyScalar(f.dot(n))).normalize();
    const z = new V3().crossVectors(fx, n);
    M.makeBasis(fx, n, z); Q.setFromRotationMatrix(M);
    ag.obj.quaternion.copy(Q);
  }
  _orientWalker(ag, M, Q) {
    const n = ag.up;
    const f = new V3(Math.cos(ag.heading), 0, -Math.sin(ag.heading));
    if (Math.abs(n.y) < .5) f.set(0, 1, 0);
    const fx = f.clone().sub(n.clone().multiplyScalar(f.dot(n)));
    if (fx.lengthSq() < 1e-4) fx.set(1, 0, 0);
    fx.normalize();
    const z = new V3().crossVectors(fx, n);
    M.makeBasis(fx, n, z); Q.setFromRotationMatrix(M);
    ag.obj.quaternion.copy(Q);
  }
  _fishLook(ag, night) {
    const a = ag.ref; if (!a || ag.obj.userData.look === undefined && !ag.obj.userData.bodyMat) return;
    const u = ag.obj.userData;
    const pale = clamp((a.stress || 0) * .5 + (night ? .35 : 0) + (1 - a.health) * .3, 0, .7);
    const key = Math.round(pale * 20) + ':' + Math.round((a.ich || 0) * 10) + ':' + Math.round((a.finrot || 0) * 10);
    if (u.look === key) return;
    u.look = key;
    u.bodyMat.color.setScalar(1).lerp(new THREE.Color(.75, .75, .72), pale);
    u.bodyMat.emissiveIntensity = (a.ich || 0) > .08 ? Math.min(.9, a.ich * 1.6) : 0;
    const fr = 1 - (a.finrot || 0) * .55;
    u.finMesh.scale.setScalar(1); u.tailMesh.scale.set(fr, fr, 1);
  }
  _deadPose(ag, dt) {
    const o = ag.obj;
    if (!ag.deadSet) {
      ag.deadSet = true;
      const floats = Math.random() < .35;
      ag.deadY = floats ? (this.waterY ?? this.g.waterTop) - ag.size * .1 : this.ground(ag.pos.x, ag.pos.z) + ag.size * .12;
      if (o.userData.bodyMat) { o.userData.bodyMat.color.set(.75, .72, .68); o.userData.U.uAmp.value = 0; }
    }
    ag.pos.y = lerp(ag.pos.y, ag.deadY, clamp(dt * .3, 0, 1));
    o.position.copy(ag.pos);
    if (ag.d.kind === 'fish') o.rotation.set(Math.PI / 2 * .95, ag.heading, 0);
  }

  // ---------------------------------------------------------------- yem parçacıkları
  _syncFood(S) {
    const seen = new Set();
    const wy = this.waterY ?? this.g.waterTop;
    for (const f of S.food) {
      if (!f.id) f.id = Math.random().toString(36).slice(2);
      seen.add(f.id);
      const F = FOODS[f.f], pm = FOOD_PART_MG[F.shape] || .3;
      const amount = f.slow ? (f.left + (f.avail || 0)) : f.mg;
      const want = F.chunk || f.slow ? (amount > .5 ? 1 : 0) : Math.min(F.shape === 'dust' || F.shape === 'mist' || F.shape === 'live' ? 160 : 90, Math.ceil(amount / pm));
      let e = this.particles.get(f.id);
      if (!e) {
        e = { food: f.f, shape: F.shape, list: [], spot: new V3(rnd(-this.g.L * .2, this.g.L * .2), 0, rnd(-this.g.W * .1, this.g.W * .2)) };
        this.particles.set(f.id, e);
        for (let i = 0; i < want; i++) {
          const sink = f.loc !== 'top';
          const p = new V3(e.spot.x + rnd(-3, 3) * (F.part > 5 ? .3 : 1), sink ? wy - rnd(.2, 2) : wy - .08, e.spot.z + rnd(-2.5, 2.5) * (F.part > 5 ? .3 : 1));
          e.list.push({ p, food: f.f, item: f, y: p.y, delay: rnd(0, F.float > 0 ? 40 : 2), rot: rnd(0, 6.28), vx: rnd(-.15, .15), vz: rnd(-.1, .1), gone: false });
        }
      }
      e.item = f; e.want = want;
      // simülasyon tüketti: fazlaları kaldır (önce dibe yakın / balıkların ağzındakiler)
      let vis = e.list.filter(x => !x.gone).length;
      if (vis > want) { const extra = e.list.filter(x => !x.gone).sort((a, b) => (b.bitten || 0) - (a.bitten || 0)); for (let i = 0; i < vis - want && i < extra.length; i++) extra[i].gone = true; }
      if (f.slow || F.chunk) e.scale = Math.cbrt(Math.max(.05, amount / f.mg || 1));
    }
    for (const [id, e] of this.particles) if (!seen.has(id)) this.particles.delete(id);
    this.foodList = [];
    for (const e of this.particles.values()) for (const x of e.list) if (!x.gone) this.foodList.push(x);
  }
  _bite(f) { f.bitten = (f.bitten || 0) + 1; const e = [...this.particles.values()].find(e => e.list.includes(f)); if (e) { const vis = e.list.filter(x => !x.gone).length; if (vis > (e.want || 0)) f.gone = true; } }
  _updateFood(dt) {
    const wy = this.waterY ?? this.g.waterTop;
    const counts = {};
    for (const sh in this.foodMeshes) counts[sh] = 0;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), s3 = new V3(), col = new THREE.Color();
    for (const e of this.particles.values()) {
      const F = FOODS[e.food], item = e.item;
      const mesh = this.foodMeshes[e.shape];
      for (const x of e.list) {
        if (x.gone) continue;
        const gy = this.ground(x.p.x, x.p.z) + .08;
        if (item.loc === 'top' && !item.slow) { x.p.x += x.vx * dt; x.p.z += x.vz * dt; x.p.y = wy - .08; }
        else if (x.p.y > gy) {
          if (x.delay > 0 && item.loc === 'col') x.delay -= dt;
          else {
            const vs = { flake: .7, grain: 1.4, tablet: 5, wafer: 4.5, stick: 2, dust: .25, mist: .05, live: .2, worm: 2.5, shrimp: 1.2, slice: 5, block: 6 }[e.shape] || 1;
            x.p.y -= vs * dt * (item.loc === 'bot' ? 3 : 1);
            if (e.shape === 'flake') { x.p.x += Math.sin(this.clock * 1.3 + x.rot) * .15 * dt; x.rot += dt * .6; }
            if (e.shape === 'live' || e.shape === 'mist') { x.p.x += Math.sin(this.clock * 2 + x.rot * 9) * .3 * dt; x.p.z += Math.cos(this.clock * 1.7 + x.rot * 5) * .3 * dt; if (e.shape === 'mist' && x.p.y < gy + 6) x.p.y = gy + 6; }
          }
        } else x.p.y = gy;
        x.p.x = clamp(x.p.x, -this.bounds.x, this.bounds.x); x.p.z = clamp(x.p.z, -this.bounds.z, this.bounds.z);
        x.y = x.p.y;
        const i = counts[e.shape]++;
        if (i >= mesh.instanceMatrix.count) continue;
        const sc = (e.scale || 1);
        e3.set(e.shape === 'flake' ? 1.2 + Math.sin(x.rot) * .3 : 0, x.rot, e.shape === 'flake' && x.p.y <= gy + .01 ? Math.PI / 2 : 0);
        q.setFromEuler(e3); s3.setScalar(sc);
        m4.compose(x.p, q, s3); mesh.setMatrixAt(i, m4);
        col.set(F.color); if (x.p.y <= gy + .01 && !F.live) col.multiplyScalar(.8);
        mesh.setColorAt(i, col);
      }
    }
    for (const sh in this.foodMeshes) { const m = this.foodMeshes[sh]; m.count = Math.min(counts[sh], m.instanceMatrix.count); m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  // ---------------------------------------------------------------- kabarcıklar
  _emit(p, n, rad, speed, spread = .3) { for (let i = 0; i < n; i++) if (this.bubbles.length < 590) this.bubbles.push({ p: p.clone().add(new V3(rnd(-spread, spread), 0, rnd(-spread, spread))), r: rad * rnd(.6, 1.3), v: speed * rnd(.8, 1.2), ph: rnd(0, 6) }); }
  _updateBubbles(dt, S, ls) {
    const wy = this.waterY ?? this.g.waterTop;
    this._acc = this._acc || {};
    const acc = (k, rate) => { this._acc[k] = (this._acc[k] || 0) + rate * dt; const n = Math.floor(this._acc[k]); this._acc[k] -= n; return n; };
    for (const q of S.equip) {
      const D = EQUIP[q.type], e = this.ents.equip.get(q.id);
      if (!e || q.on === false) continue;
      if (D.cat === 'air' && e.obj.userData.bubbleAt) this._emit(e.obj.userData.bubbleAt, acc('air', 22), .16, 22, .8);
      if (D.cat === 'co2' && (S.d.co2inj || 0) > 0 && e.obj.userData.bubbleAt) this._emit(e.obj.userData.bubbleAt, acc('co2', 12 + (q.bps || 1) * 6), .035, 5, .6);
      if (q.type === 'sungerfiltre') this._emit(new V3(this.g.L / 2 - 6, this.g.d + 9, -this.g.W / 2 + 4.5), acc('sf', 10), .14, 20, .2);
    }
    // fotosentez kabarcıkları (pearling): oksijen doymuşsa yapraklardan
    if (ls.frac > .6 && S.water.o2 > 9.2) {
      const plants = [...this.ents.plant.values()];
      const n = acc('pearl', Math.min(8, (S.water.o2 - 9.2) * 3) );
      for (let i = 0; i < n && plants.length; i++) { const e = plants[Math.floor(Math.random() * plants.length)]; const p = e.obj.position.clone().add(new V3(rnd(-2, 2), rnd(1, 12), rnd(-2, 2))); this._emit(p, 1, .04, 3, .1); }
    }
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new V3();
    let k = 0;
    this.bubbles = this.bubbles.filter(bb => { bb.p.y += bb.v * dt; bb.p.x += Math.sin(this.clock * 6 + bb.ph) * .03; return bb.p.y < wy - .1; });
    for (const bb of this.bubbles) { s.setScalar(bb.r); m4.compose(bb.p, q, s); this.bubbleMesh.setMatrixAt(k++, m4); }
    this.bubbleMesh.count = k; this.bubbleMesh.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- yosun görünümü
  _updateAlgae(S) {
    const A = S.algae;
    this.glassAlgae.gsa.opacity = Math.min(.95, A.gsa * 1.1);
    this.glassAlgae.diatom.opacity = Math.min(.9, A.diatom * 1.1);
    this.glassAlgae.green.opacity = Math.min(.85, A.cyano * 1.2);
    this.glassAlgae.green.color.set(0x2a6a5a);
    const key = Math.round(A.hair * 40) + ':' + Math.round(A.bba * 40) + ':' + this.ents.decor.size;
    if (this._algaeKey === key) return;
    this._algaeKey = key;
    const tops = [];
    for (const e of this.ents.decor.values()) for (const lp of e.tops || []) tops.push(e.obj.localToWorld(lp.clone()));
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), s = new V3();
    const place = (mesh, n, len, onDecorBias) => {
      let k = 0; const r = (i => () => { i = (i * 16807) % 2147483647; return i / 2147483647; })(12345 + n);
      for (let i = 0; i < n && k < mesh.instanceMatrix.count; i++) {
        let p;
        if (tops.length && r() < onDecorBias) p = tops[Math.floor(r() * tops.length)].clone();
        else { const x = (r() - .5) * this.g.L * .95, z = (r() - .5) * this.g.W * .9; p = new V3(x, this.ground(x, z), z); }
        e3.set((r() - .5) * .8, r() * 6.28, (r() - .5) * .8); q.setFromEuler(e3); s.set(1, len * (.5 + r()), 1);
        m4.compose(p, q, s); mesh.setMatrixAt(k++, m4);
      }
      mesh.count = k; mesh.instanceMatrix.needsUpdate = true;
    };
    place(this.tufts.hair, Math.floor(A.hair * 900), 3, .5);
    place(this.tufts.bba, Math.floor(A.bba * 700), .9, .9);
  }

  // ---------------------------------------------------------------- her kare
  frame(dt, S) {
    this.clock += dt;
    GU.uTime.value = this.clock;
    const g = this.g;
    const ls = S.d.light || sim.lightState(S);
    const w = S.water;
    // su seviyesi
    const lvl = clamp(w.vol / g.Vn, .5, 1);
    const wy = this.waterY = g.d + (g.waterTop - g.d) * lvl;
    this.water.position.y = wy;
    GU.uWaterY.value = wy;
    this.waterMat.normalMap.offset.x = this.clock * .004; this.waterMat.normalMap.offset.y = this.clock * .0025;
    // ışık
    const Leq = sim.equipOf(S, 'light')[0];
    const col = Leq ? new THREE.Color(EQUIP[Leq.type].color) : new THREE.Color(1, 1, 1);
    const k = ls.frac * Math.sqrt((ls.par30 || 0) / 40);
    this.sun.color.copy(col); this.sun.intensity = 2.8 * k;
    this.fill.intensity = .25 + .9 * k;
    this.moon.intensity = ls.moon ? .25 : 0;
    GU.uCaus.value = k * .55 * (1 - w.turb * .7) * (1 - S.d.cover * .8);
    const hr = new Date(S.t).getHours() + new Date(S.t).getMinutes() / 60;
    const dayK = clamp(Math.sin((hr - 6.5) / 13 * Math.PI), 0, 1);
    this.roomLight.intensity = .05 + dayK * .38;
    this.lamp.intensity = (hr > 18 && hr < 23.5) ? 2500 : 0;
    this.renderer.toneMappingExposure = .75 + .35 * Math.max(k, dayK * .6);
    if (Leq) { const e = this.ents.equip.get(Leq.id); if (e?.obj.userData.led) e.obj.userData.led.material.color.copy(col).multiplyScalar(.15 + 1.6 * ls.frac); }
    if (this.bgMat && this.bgGlow) this.bgMat.emissiveIntensity = .15 + .7 * ls.frac;
    // ısıtıcı ışığı ve drop checker
    for (const q of S.equip) {
      const e = this.ents.equip.get(q.id); if (!e) continue;
      if (e.obj.userData.core) e.obj.userData.core.material.emissiveIntensity = (S.d.heatOn ? .22 : 0);
      if (e.obj.userData.liq) { const c = S.d.dc ?? w.co2; const t = clamp((c - 10) / 25, 0, 1); e.obj.userData.liq.material.color.set(t < .5 ? new THREE.Color(0x2a5aff).lerp(new THREE.Color(0x2ad050), t * 2) : new THREE.Color(0x2ad050).lerp(new THREE.Color(0xf0e020), (t - .5) * 2)); }
    }
    // su rengi ve görüş mesafesi
    const tan = w.m.tannin / w.vol;
    const wc = new THREE.Color(0x6aa8b0).lerp(new THREE.Color(0x8a6a30), clamp(tan * 1.4, 0, .8)).lerp(new THREE.Color(0x4a8a3a), clamp(w.green * 1.3, 0, .9)).lerp(new THREE.Color(0xc8d0c8), clamp(w.turb, 0, .8));
    wc.multiplyScalar(.25 + .75 * Math.max(k, .15));
    const vis = 170 * (1 - .9 * w.green) * (1 - .75 * w.turb) * (1 - .35 * clamp(tan, 0, 1));
    const camD = this.camera.position.distanceTo(new V3(0, g.H / 2, 0));
    this.scene.fog.color.copy(wc);
    this.scene.fog.near = Math.max(1, camD - g.W / 2 - 2);
    this.scene.fog.far = this.scene.fog.near + Math.max(25, vis);
    this.waterMat.color.copy(wc).lerp(new THREE.Color(1, 1, 1), .4);
    // akış (bitki salınımı)
    GU.uFlow.value = .35 + Math.min(1.2, (S.d.turnover || 0) / 8) + (sim.equipOf(S, 'air').length ? .3 : 0);
    this._updateAgents(Math.min(dt, .1), ls);
    this._updateFood(Math.min(dt, .1));
    this._updateBubbles(Math.min(dt, .1), S, ls);
    this._updateAlgae(S);
    this._updateMarker();
    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }

  // ---------------------------------------------------------------- seçme
  _bindPointer() {
    let down = null;
    this.canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
    this.canvas.addEventListener('pointermove', e => { this._setPointer(e); if (this.placing) this._movePlacing(); });
    this.canvas.addEventListener('pointerup', e => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved > 6) return;
      this._setPointer(e);
      if (this.placing) { if (e.button === 2) this.cancelPlacing(); else this._confirmPlacing(); return; }
      const hit = this.pickAt();
      this.select(hit);
      this.onSelect && this.onSelect(hit);
    });
    this.canvas.addEventListener('contextmenu', e => { if (this.placing) { e.preventDefault(); this.cancelPlacing(); } });
    this.canvas.addEventListener('wheel', e => { if (this.placing && e.shiftKey) { e.preventDefault(); this.placing.ry += e.deltaY > 0 ? .25 : -.25; this._movePlacing(); } }, { passive: false });
    addEventListener('keydown', e => { if (!this.placing) return; if (e.key === 'Escape') this.cancelPlacing(); if (e.key === 'r' || e.key === 'R') { this.placing.ry += .4; this._movePlacing(); } });
  }
  _setPointer(e) { const r = this.canvas.getBoundingClientRect(); this.pointer.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); }
  pickAt() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const objs = [];
    for (const k of ['decor', 'plant', 'equip', 'animal']) for (const e of this.ents[k].values()) objs.push(e.obj);
    for (const e of this.ents.colony.values()) for (const ag of e.list) objs.push(ag.obj);
    const hits = this.raycaster.intersectObjects(objs, true);
    for (const h of hits) {
      let o = h.object;
      while (o && !o.userData.ent) o = o.parent;
      if (o) return { ...o.userData.ent, point: h.point };
    }
    return null;
  }
  select(sel) { this.selected = sel; }
  _updateMarker() {
    const s = this.selected;
    if (!s) { this.marker.visible = false; return; }
    let obj = null, r = 3;
    if (s.kind === 'colony') { const e = this.ents.colony.get(s.id); obj = e?.list[0]?.obj; r = 2; }
    else { const e = this.ents[s.kind]?.get(s.id); obj = e?.obj; }
    if (!obj) { this.marker.visible = false; return; }
    const box = new THREE.Box3().setFromObject(obj), c = box.getCenter(new V3()), sz = box.getSize(new V3());
    r = Math.max(1.5, Math.max(sz.x, sz.z) * .6);
    this.marker.visible = true;
    const animal = s.kind === 'animal' || s.kind === 'colony';
    this.marker.position.set(c.x, animal ? box.min.y - .5 : Math.max(box.min.y, this.ground(c.x, c.z)) + .3, c.z);
    this.marker.scale.setScalar(r * (1 + Math.sin(this.clock * 3) * .05));
  }

  // ---------------------------------------------------------------- yerleştirme
  startPlacing(kind, spec, onDone, moveId) {
    this.cancelPlacing();
    let ghost;
    const S = this.S;
    if (kind === 'decor') ghost = buildDecor({ sp: spec.sp, size: spec.size || 'm', seed: spec.seed ?? Math.floor(Math.random() * 1e6) }, S);
    else {
      const P = PLANTS[spec.sp];
      ghost = buildPlant({ sp: spec.sp, b: P.place === 'yuzen' ? .5 : .4, health: 1, hgt: P.h * .35, stems: 3, seed: Math.random(), melt: 0 }, S, { waterY: this.waterY, baseY: 0, groundAt: null, floatLim: this.bounds });
    }
    ghost.traverse(m => { if (m.isMesh) { m.material = m.material.clone(); m.material.transparent = true; m.material.opacity = .6; m.material.depthWrite = false; m.castShadow = false; } });
    this.scene.add(ghost);
    this.placing = { kind, spec, ghost, onDone, ry: spec.ry ?? rnd(0, 6.28), moveId };
    if (moveId) { const e = this.ents[kind].get(moveId); if (e) e.obj.visible = false; }
    this._movePlacing();
  }
  cancelPlacing() {
    if (!this.placing) return;
    const pl = this.placing;
    this.scene.remove(pl.ghost);
    if (pl.moveId) { const e = this.ents[pl.kind].get(pl.moveId); if (e) e.obj.visible = true; }
    this.placing = null;
    this.onPlaceEnd && this.onPlaceEnd(false);
  }
  _placeHit() {
    const pl = this.placing;
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const P = pl.kind === 'plant' ? PLANTS[pl.spec.sp] : null;
    if (P && P.place === 'yuzen') {
      const plane = new THREE.Plane(new V3(0, 1, 0), -this.waterY);
      const pt = new V3(); if (!this.raycaster.ray.intersectPlane(plane, pt)) return null;
      return { point: pt, ground: false };
    }
    const objs = [this.subMesh];
    if (P && (P.place === 'epifit' || P.place === 'serbest')) for (const [id, e] of this.ents.decor) if (id !== pl.moveId) objs.push(e.obj);
    const hits = this.raycaster.intersectObjects(objs, true);
    if (!hits.length) return null;
    const h = hits[0];
    let o = h.object; while (o && !o.userData.ent) o = o.parent;
    return { point: h.point, ground: !o, decorId: o?.userData.ent?.id };
  }
  _movePlacing() {
    const pl = this.placing; if (!pl) return;
    const hit = this._placeHit();
    if (!hit) { pl.ghost.visible = false; pl.hit = null; return; }
    const b = this.bounds;
    hit.point.x = clamp(hit.point.x, -b.x + 1, b.x - 1); hit.point.z = clamp(hit.point.z, -b.z + 1, b.z - 1);
    pl.hit = hit; pl.ghost.visible = true;
    if (pl.kind === 'decor') { const minY = pl.ghost.userData.minY || 0; pl.ghost.position.set(hit.point.x, this.ground(hit.point.x, hit.point.z) - minY * .55, hit.point.z); }
    else pl.ghost.position.copy(hit.point);
    pl.ghost.rotation.y = pl.ry;
  }
  _confirmPlacing() {
    const pl = this.placing; if (!pl || !pl.hit) return;
    const h = pl.hit, pos = { x: h.point.x, z: h.point.z, ry: pl.ry };
    if (h.decorId) { const e = this.ents.decor.get(h.decorId); pos.parent = h.decorId; pos.lx = h.point.x - e.obj.position.x; pos.ly = h.point.y - e.obj.position.y; pos.lz = h.point.z - e.obj.position.z; }
    this.scene.remove(pl.ghost);
    if (pl.moveId) { const e = this.ents[pl.kind].get(pl.moveId); if (e) e.obj.visible = true; }
    this.placing = null;
    pl.onDone && pl.onDone(pos);
    this.onPlaceEnd && this.onPlaceEnd(true);
  }
  focusOn(sel) {
    let obj;
    if (sel.kind === 'colony') obj = this.ents.colony.get(sel.id)?.list[0]?.obj; else obj = this.ents[sel.kind]?.get(sel.id)?.obj;
    if (!obj) return;
    const c = new THREE.Box3().setFromObject(obj).getCenter(new V3());
    this._focus = { from: this.controls.target.clone(), to: c, t: 0 };
    this.controls.target.lerp(c, .6);
  }
}
void hex; void lerp;
