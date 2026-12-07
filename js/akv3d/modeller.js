/* Akvaryum 3D: prosedürel modeller ve gölgelendirici eklentileri. Birim: cm. */
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/BufferGeometryUtils.js';
import { rng, noise3, fbm, ridged, hex, substrateTex, barkTex, grainNormal, leafTex, fishSkin, finTex, ichTex, shellTex } from './doku.js';
import { PLANTS, DECOR, SIZES, SPECIES, EQUIP, FOODS } from './katalog.js';

// ortak uniformlar
export const GU = { uTime: { value: 0 }, uCaus: { value: 0 }, uWaterY: { value: 30 }, uFlow: { value: 1 } };

// ------------------------------------------------------------------ gölgelendirici eklentileri
const CAUSTIC_GLSL = `
uniform float uTime; uniform float uCaus; uniform float uWaterY;
varying vec3 vCW; varying float vCNy;
float causticF(vec2 uv, float t){
  vec2 p = mod(uv * 6.28318, 6.28318) - 250.0;
  vec2 i = p; float c = 1.0; float inten = .005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0; c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.5);
}`;
export function addCaustics(mat, strength = 1) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uTime = GU.uTime; sh.uniforms.uCaus = GU.uCaus; sh.uniforms.uWaterY = GU.uWaterY;
    sh.vertexShader = 'varying vec3 vCW; varying float vCNy;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vec4 cwp = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        cwp = instanceMatrix * cwp;
      #endif
      vCW = (modelMatrix * cwp).xyz;
      vCNy = normalize(mat3(modelMatrix) * objectNormal).y;`);
    sh.fragmentShader = CAUSTIC_GLSL + '\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      if (uCaus > 0.001) {
        float cz = causticF(vCW.xz * 0.045, uTime * 0.22) * 0.65 + causticF(vCW.xz * 0.07 + 3.1, uTime * 0.17) * 0.35;
        float depthK = clamp(1.0 - (uWaterY - vCW.y) / 90.0, 0.35, 1.0);
        totalEmissiveRadiance += diffuseColor.rgb * cz * uCaus * ${strength.toFixed(2)} * depthK * clamp(vCNy * 0.8 + 0.25, 0.0, 1.0);
      }`);
  };
  mat.customProgramCacheKey = () => 'caus' + strength + (prev ? 'p' : '');
  return mat;
}
// bitki salınımı: yüksekliğin karesiyle artan yavaş sallanma
export function addSway(mat, k) {
  const uK = { value: k };
  mat.userData.swayK = uK;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = GU.uTime; sh.uniforms.uFlow = GU.uFlow; sh.uniforms.uSwayK = uK;
    sh.vertexShader = 'uniform float uTime; uniform float uFlow; uniform float uSwayK;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float sh_h = max(transformed.y, 0.0);
      float sh_k = sh_h * sh_h * uSwayK * uFlow;
      vec3 sh_w = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      float sh_p = sh_w.x * 0.21 + sh_w.z * 0.13;
      transformed.x += sin(uTime * 0.42 + sh_p + sh_h * 0.07) * sh_k;
      transformed.z += cos(uTime * 0.33 + sh_p * 1.3 + sh_h * 0.05) * sh_k * 0.6;`);
  };
  mat.customProgramCacheKey = () => 'sway';
  return mat;
}
// balık bükülmesi
function addBend(mat, U, fin) {
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = `uniform float uPhase; uniform float uAmp; uniform float uLen; uniform float uEel; uniform float uFlut; uniform float uT;
      ${fin ? 'attribute float aFlut;' : ''}\n` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float fb_s = clamp((uLen * 0.5 - transformed.x) / uLen, 0.0, 1.6);
      float fb_w = uEel > 0.5 ? sin(uPhase - fb_s * 11.0) * uAmp * uLen * 0.12 * (0.3 + fb_s)
                              : sin(uPhase - fb_s * 5.0) * uAmp * pow(fb_s, 1.7) * uLen * 0.55;
      transformed.z += fb_w;
      ${fin ? 'transformed.z += sin(uT * 7.0 + transformed.y * 0.9 + transformed.x) * aFlut * uFlut * 0.25 * uLen * 0.08;' : ''}`);
  };
  mat.customProgramCacheKey = () => fin ? 'bendF' : 'bendB';
}

// ------------------------------------------------------------------ yardımcı geometri
function strip(len, wid, o = {}) {
  // yaprak şeridi: +Y yönünde uzar, droop ile +Z'ye eğilir
  const nL = o.segL ?? 6, nW = o.segW ?? 2;
  const pos = [], uv = [], idx = [];
  let cy = 0, cz = 0, ang = o.tilt0 || 0;
  const pts = [];
  for (let i = 0; i <= nL; i++) {
    const t = i / nL;
    pts.push([cy, cz, ang]);
    let a = (o.droop || 0) * Math.pow(t, 1.3) + (o.tilt0 || 0);
    if (o.ceil && cy > o.ceil - len / nL * 1.5) a = Math.max(a, Math.min(Math.PI / 2 - .03, a + (cy - (o.ceil - len / nL * 1.5)) / (len / nL) * .9));
    ang = a;
    cy += Math.cos(a) * len / nL; cz += Math.sin(a) * len / nL;
  }
  for (let i = 0; i <= nL; i++) {
    const t = i / nL, [y, z] = pts[i];
    const tw = (o.twist || 0) * t;
    for (let j = 0; j <= nW; j++) {
      const s = j / nW - .5;
      let x = s * wid, zz = z + (o.cup || 0) * wid * s * s * 2;
      const xr = x * Math.cos(tw) - (zz - z) * Math.sin(tw), zr = z + x * Math.sin(tw) + (zz - z) * Math.cos(tw);
      pos.push(xr, y, zr); uv.push(s + .5, t);
    }
  }
  for (let i = 0; i < nL; i++) for (let j = 0; j < nW; j++) {
    const a = i * (nW + 1) + j, b = a + 1, c = a + nW + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  return g;
}
function paint(g, col) {
  const n = g.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function paintGrad(g, c0, c1, axis = 1, min, max) {
  const p = g.attributes.position, n = p.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const v = p.getComponent(i, axis); const t = Math.min(1, Math.max(0, (v - min) / (max - min || 1))); const c = c0.clone().lerp(c1, t); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return g;
}
function tube(points, r0, r1, radial = 8, o = {}) {
  const curve = new THREE.CatmullRomCurve3(points);
  const segs = o.segs || Math.max(4, Math.round(curve.getLength() / 1.2));
  const fr = curve.computeFrenetFrames(segs, false);
  const pos = [], uv = [], idx = [];
  const len = curve.getLength();
  const r = o.rand || (() => .5);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, P = curve.getPointAt(t), N = fr.normals[i], B = fr.binormals[i];
    const rad = (r0 + (r1 - r0) * Math.pow(t, o.taperPow || 1)) * (1 + (o.knob ? .25 * Math.max(0, noise3(t * 6 + o.knob, 0, 0)) : 0));
    for (let j = 0; j <= radial; j++) {
      const a = j / radial * Math.PI * 2;
      const n2 = o.rough ? 1 + o.rough * noise3(Math.cos(a) * 1.5 + t * len * .3, Math.sin(a) * 1.5, o.knob || 0) : 1;
      const x = P.x + (Math.cos(a) * N.x + Math.sin(a) * B.x) * rad * n2, y = P.y + (Math.cos(a) * N.y + Math.sin(a) * B.y) * rad * n2, z = P.z + (Math.cos(a) * N.z + Math.sin(a) * B.z) * rad * n2;
      pos.push(x, y, z); uv.push(j / radial, t * len / (Math.PI * 2 * Math.max(r0, .3)) * .35);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) { const a = i * (radial + 1) + j, b = a + 1, c = a + radial + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  void r;
  return g;
}
function merge(list) {
  const ok = list.filter(Boolean).map(g => { const x = g.index ? g : g; if (!x.attributes.normal) x.computeVertexNormals(); return x; });
  if (!ok.length) return new THREE.BufferGeometry();
  // tüm geometrilerin aynı nitelikleri olmalı
  const names = ['position', 'normal', 'uv', 'color'];
  for (const g of ok) {
    for (const nm of names) if (!g.attributes[nm]) {
      if (nm === 'color') paint(g, new THREE.Color(1, 1, 1));
      else if (nm === 'uv') g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    }
    for (const nm of Object.keys(g.attributes)) if (!names.includes(nm)) g.deleteAttribute(nm);
  }
  const allIndexed = ok.every(g => g.index);
  const fixed = allIndexed ? ok : ok.map(g => g.index ? g.toNonIndexed() : g);
  return mergeGeometries(fixed, false);
}

// ------------------------------------------------------------------ taşlar
export function buildRock(dec, S) {
  const D = DECOR[dec.sp], k = SIZES[dec.size].k, r = rng(dec.seed);
  const base = 10 * k;
  let geo;
  if (D.style === 'slate') {
    const parts = [];
    const n = 3 + Math.floor(r() * 3);
    let y = 0;
    for (let i = 0; i < n; i++) {
      const w = base * (1.4 - i * .18) * (.8 + r() * .4), d = base * (.9 - i * .1) * (.8 + r() * .4), h = base * (.14 + r() * .1);
      const b = new THREE.BoxGeometry(w, h, d, 10, 2, 8);
      const p = b.attributes.position;
      for (let j = 0; j < p.count; j++) { const x = p.getX(j), yy = p.getY(j), z = p.getZ(j); const n2 = fbm(x * .2 + i, yy * .2, z * .2, 3); p.setXYZ(j, x * (1 + n2 * .15), yy + n2 * h * .3, z * (1 + n2 * .15)); }
      b.rotateY((r() - .5) * .6); b.translate((r() - .5) * base * .3, y + h / 2, (r() - .5) * base * .2);
      y += h * .9;
      parts.push(b.toNonIndexed());
    }
    geo = mergeGeometries(parts.map(g => { g.deleteAttribute('uv'); return g; }), false);
    geo.computeVertexNormals();
    const p = geo.attributes.position, col = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const v = Math.pow(.3 + .1 * fbm(p.getX(i) * .3, p.getY(i) * 2, p.getZ(i) * .3, 3) + (Math.sin(p.getY(i) * 6) > .8 ? .05 : 0), 2.2); col[i * 3] = v; col[i * 3 + 1] = v * 1.02; col[i * 3 + 2] = v * 1.08; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  } else {
    geo = new THREE.IcosahedronGeometry(1, 18); geo.deleteAttribute('normal'); geo.deleteAttribute('uv'); geo = mergeVertices(geo, 1e-4);
    const p = geo.attributes.position, col = new Float32Array(p.count * 3);
    const sx = .9 + r() * .7, sy = .55 + r() * .5, sz = .75 + r() * .5;
    const o = r() * 100;
    const tmp = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      tmp.fromBufferAttribute(p, i);
      const x = tmp.x, y = tmp.y, z = tmp.z;
      let n = 0, cav = 0;
      if (D.style === 'seiryu') { const rr = ridged(x * .75 + o, y * .75, z * .75, 3); n = (rr - .5) * .5 + fbm(x * 2.5 + o, y * 2.5, z * 2.5, 2) * .05; const st = Math.round(n * 5) / 5; n = st * .55 + n * .45; }
      else if (D.style === 'dragon') { const h = Math.max(0, noise3(x * 2.6 + o, y * 2.6, z * 2.6)); cav = h * h; n = fbm(x * 1.6 + o, y * 1.6, z * 1.6, 4) * .3 - cav * .7; }
      else if (D.style === 'lava') { const pr = noise3(x * 9 + o, y * 9, z * 9); cav = pr > .35 ? 1 : 0; n = fbm(x * 1.8 + o, y * 1.8, z * 1.8, 4) * .28 - cav * .05; }
      else { n = fbm(x * .9 + o, y * .9, z * .9, 3) * .1; }
      const s = 1 + n;
      let X = x * s * sx, Y = y * s * sy, Z = z * s * sz;
      if (Y < -.25 * sy) Y = -.25 * sy + (Y + .25 * sy) * .25;
      p.setXYZ(i, X * base * .5, Y * base * .5, Z * base * .5);
      // renk
      let c;
      if (D.style === 'seiryu') {
        const vn = Math.abs(noise3(x * 2.2 + o, y * 2.2 + 7, z * 2.2)); const vein = vn < .01 ? .6 : vn < .02 ? .25 : 0;
        const v = .33 + n * .3 + fbm(x * 6, y * 6, z * 6, 2) * .07 - Math.max(0, -y) * .08;
        c = [v * .9, v * .96, v * 1.04].map(q => q + (.72 - q) * vein);
      } else if (D.style === 'dragon') { const v = .55 + n * .4 - cav * .4; c = [v * .62, v * .4, v * .24]; }
      else if (D.style === 'lava') { const v = .2 + fbm(x * 4 + o, y * 4, z * 4, 2) * .12 - cav * .1; c = [v * 1.35, v * .62, v * .5]; }
      else { const v = .42 + fbm(x * 1.5 + o, y * 1.5, z * 1.5, 3) * .12; c = [v * 1.02, v * .97, v * .9]; }
      col[i * 3] = Math.pow(Math.max(0, c[0]), 2.2); col[i * 3 + 1] = Math.pow(Math.max(0, c[1]), 2.2); col[i * 3 + 2] = Math.pow(Math.max(0, c[2]), 2.2);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    geo.computeVertexNormals();
  }
  const mat = addCaustics(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: D.style === 'river' ? .55 : .92, normalMap: D.style === 'slate' ? null : grainNormal(), normalScale: new THREE.Vector2(.5, .5), flatShading: false }));
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  geo.computeBoundingBox();
  const g = new THREE.Group(); g.add(m);
  g.userData.height = geo.boundingBox.max.y;
  g.userData.minY = geo.boundingBox.min.y;
  return g;
}

// ------------------------------------------------------------------ kökler
export function buildWood(dec) {
  const D = DECOR[dec.sp], k = SIZES[dec.size].k, r = rng(dec.seed);
  const parts = [];
  const len = 26 * k;
  const thick = D.style === 'mopani' ? 2.4 * k : D.style === 'spider' ? .7 * k : 1.3 * k;
  const branch = (p0, dir, length, rad, depth) => {
    const pts = [p0.clone()];
    const d = dir.clone().normalize();
    let p = p0.clone();
    const n = 5;
    for (let i = 1; i <= n; i++) {
      d.x += (r() - .5) * .5; d.y += (r() - .5) * .35 + (D.style === 'manzanita' ? .08 : .02); d.z += (r() - .5) * .4; d.normalize();
      p = p.clone().addScaledVector(d, length / n); pts.push(p);
    }
    parts.push(tube(pts, rad, rad * (depth > 0 ? .45 : .25), D.style === 'spider' ? 6 : 9, { knob: D.style === 'mopani' ? r() * 9 : 0, rough: D.style === 'mopani' ? .18 : .06, taperPow: .8 }));
    if (depth > 0) {
      const nb = D.style === 'spider' ? 3 + Math.floor(r() * 3) : 1 + Math.floor(r() * 3);
      for (let i = 0; i < nb; i++) {
        const t = .3 + r() * .6, idx = Math.min(pts.length - 1, Math.floor(t * (pts.length - 1)));
        const nd = new THREE.Vector3((r() - .5) * 1.2, .5 + r() * .9, (r() - .5) * .8);
        branch(pts[idx], nd, length * (.4 + r() * .35), rad * (.45 + r() * .2), depth - 1);
      }
    }
  };
  // ana gövde: yatık, bir ucu yükselen
  const start = new THREE.Vector3(-len * .45, thick * .4, (r() - .5) * 4);
  branch(start, new THREE.Vector3(1, .25 + r() * .3, (r() - .5) * .4), len, thick, D.style === 'spider' ? 3 : 2);
  if (D.style === 'spider') for (let i = 0; i < 3; i++) branch(new THREE.Vector3((r() - .5) * len * .5, thick, (r() - .5) * 5), new THREE.Vector3((r() - .5), 1, (r() - .5) * .6), len * (.5 + r() * .4), thick * .8, 2);
  const geo = merge(parts);
  const bark = barkTex(D.style);
  const mat = addCaustics(new THREE.MeshStandardMaterial({ map: bark.map, normalMap: bark.nmap, roughness: D.style === 'manzanita' ? .6 : .88, vertexColors: true }));
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = m.receiveShadow = true;
  geo.computeBoundingBox();
  const g = new THREE.Group(); g.add(m);
  g.userData.height = geo.boundingBox.max.y; g.userData.minY = 0; g.userData.mat = mat;
  return g;
}

// ------------------------------------------------------------------ mağaralar
function carve(geo, keep) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  const p = g.attributes.position, uv = g.attributes.uv, nrm = g.attributes.normal;
  const P = [], U = [], N = [];
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let i = 0; i < p.count; i += 3) {
    a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1); c.fromBufferAttribute(p, i + 2);
    const m = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    if (!keep(m)) continue;
    for (let j = 0; j < 3; j++) { P.push(p.getX(i + j), p.getY(i + j), p.getZ(i + j)); if (uv) U.push(uv.getX(i + j), uv.getY(i + j)); if (nrm) N.push(nrm.getX(i + j), nrm.getY(i + j), nrm.getZ(i + j)); }
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  if (U.length) out.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  out.computeVertexNormals();
  return out;
}
export function buildCave(dec) {
  const D = DECOR[dec.sp], k = SIZES[dec.size].k, r = rng(dec.seed);
  let geo, col;
  const s = 7 * k;
  if (D.style === 'coconut') {
    geo = carve(new THREE.SphereGeometry(s * .75, 40, 24, 0, Math.PI * 2, 0, Math.PI * .58), m => !(m.z > s * .2 && Math.abs(m.x) < s * .32 && m.y < s * .45));
    geo.translate(0, -s * .2, 0);
    const p = geo.attributes.position, c = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) { const v = .22 + .12 * fbm(p.getX(i) * .8, p.getY(i) * 2.5, p.getZ(i) * .8, 4); c[i * 3] = v * 1.35; c[i * 3 + 1] = v * .9; c[i * 3 + 2] = v * .55; }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    col = 0xffffff;
  } else if (D.style === 'pot') {
    const prof = [];
    for (let i = 0; i <= 14; i++) { const t = i / 14; prof.push(new THREE.Vector2(s * (.42 + .22 * t + (t > .92 ? .06 : 0)), t * s * 1.3)); }
    for (let i = 14; i >= 1; i--) { const t = i / 14; prof.push(new THREE.Vector2(s * (.38 + .22 * t), t * s * 1.3 - .001)); }
    geo = new THREE.LatheGeometry(prof, 36);
    geo.rotateX(Math.PI / 2 * 1.02); geo.translate(0, s * .5, -s * .5);
    col = 0xa8542a;
  } else {
    // seramik mağara: yarım tünel, arkası kapalı
    const half = new THREE.CylinderGeometry(s * .7, s * .8, s * 1.6, 32, 4, true, -Math.PI / 2, Math.PI);
    half.rotateX(Math.PI / 2); half.rotateZ(0);
    const back = new THREE.CircleGeometry(s * .8, 32, 0, Math.PI); back.translate(0, 0, -s * .8);
    geo = merge([half.toNonIndexed(), back.toNonIndexed()]);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const n = fbm(p.getX(i) * .3, p.getY(i) * .3, p.getZ(i) * .3, 3); p.setXYZ(i, p.getX(i) * (1 + n * .1), p.getY(i) * (1 + n * .1), p.getZ(i)); }
    geo.computeVertexNormals();
    col = 0x5a4636;
  }
  const mat = addCaustics(new THREE.MeshStandardMaterial({ color: col, vertexColors: !!geo.attributes.color, roughness: .85, side: THREE.DoubleSide, normalMap: grainNormal(), normalScale: new THREE.Vector2(.4, .4) }));
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true;
  geo.computeBoundingBox();
  const g = new THREE.Group(); g.add(m);
  g.userData.height = geo.boundingBox.max.y; g.userData.minY = geo.boundingBox.min.y;
  void r;
  return g;
}
export function buildDecor(dec, S) {
  const D = DECOR[dec.sp];
  return D.kind === 'rock' ? buildRock(dec, S) : D.kind === 'wood' ? buildWood(dec) : buildCave(dec);
}

// ------------------------------------------------------------------ bitkiler
const plantMats = new Map();
function plantMat(sp, P, leafType, opts = {}) {
  const k = sp + leafType + (opts.k || '');
  if (!plantMats.has(k)) {
    const tex = leafTex(leafType, P.col, P.col2, { mottle: sp === 'nilufer' ? '#3a0a0a' : null });
    const m = new THREE.MeshStandardMaterial({ map: tex, alphaTest: .45, side: THREE.DoubleSide, roughness: sp === 'anubias' || sp === 'bucephalandra' ? .35 : .62, vertexColors: true, metalness: 0 });
    if (opts.sway != null) addSway(m, opts.sway);
    plantMats.set(k, m);
  }
  return plantMats.get(k);
}
const stemMat = new THREE.MeshStandardMaterial({ color: 0x4a6a2a, roughness: .7 });
addSway(stemMat, 1 / 1400);

// bitkinin geometrisini ve malzemesini üretir; group.position = kök noktası
export function buildPlant(p, S, ctx) {
  const P = PLANTS[p.sp], r = rng(Math.floor(p.seed * 1e6) + 7);
  const g = new THREE.Group();
  const leaves = [];
  const hAvail = ctx.waterY - ctx.baseY;
  const c1 = hex(P.col), c2 = hex(P.col2);
  const healthTint = (c, t = 0) => { const x = c.clone(); if (p.health < .7) x.lerp(new THREE.Color(.55, .45, .2), (.7 - p.health) * 1.2); if (p.melt > .2) x.lerp(new THREE.Color(.35, .3, .15), .4); return x.offsetHSL(0, 0, (r() - .5) * .08 + t); };
  const L = (geo, col, tr) => { paint(geo, col); geo.applyMatrix4(tr); leaves.push(geo); };
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  const T = (x, y, z, rx, ry, rz, s = 1) => { E.set(rx, ry, rz, 'YXZ'); Q.setFromEuler(E); return new THREE.Matrix4().compose(V.set(x, y, z), Q, ONE.clone().multiplyScalar(s)); };
  const b = Math.min(p.b, 1.3);
  let swayK = 1 / 2400, leafType = P.leaf;
  const redK = P.redTips ? Math.min(1, (p._par || 30) / 70) : 0;

  if (P.form === 'rosette') {
    const n = Math.round((P.leaf === 'ribbon' ? 6 : P.leaf === 'strap' ? 7 : P.leaf === 'sword' ? 6 : 7) + b * (P.leaf === 'ribbon' ? 10 : 8));
    for (let i = 0; i < n; i++) {
      const t = i / n;
      let a = i * 2.39996 + r() * .3;
      const outer = 1 - t;
      let len = P.h * (.3 + .7 * Math.min(b, 1)) * (.6 + r() * .5) * (P.leaf === 'ribbon' ? 1 : (.55 + .45 * (1 - outer * .5)));
      let wid = P.leaf === 'ribbon' ? .9 : P.leaf === 'strap' ? .45 : P.leaf === 'crypt' ? len * .3 : P.leaf === 'sword' ? len * .2 : len * .25;
      let tilt = P.leaf === 'ribbon' ? .05 + outer * .2 : P.leaf === 'strap' ? .2 + outer * .5 : P.leaf === 'crypt' ? .4 + outer * .6 : .35 + outer * .55;
      let droop = P.leaf === 'ribbon' ? .1 : P.leaf === 'crypt' ? .7 : .5;
      if (P.leaf === 'ribbon') {
        droop = .05 + r() * .1;
        len = Math.min(len, hAvail + 14 + r() * 8);
        if (len > hAvail - 2 && ctx.center) a = Math.atan2(ctx.center.x - p.x, ctx.center.z - p.z) - p.ry + (r() - .5) * 1.6;
      }
      if (p.melt > .3 && r() < p.melt * .7) continue;
      const geo = strip(len, wid, { segL: P.leaf === 'ribbon' ? Math.max(10, Math.round(len / 2)) : 6, segW: 2, droop, cup: P.leaf === 'ribbon' ? 0 : .25, twist: P.leaf === 'ribbon' ? (r() - .5) * 2 : (r() - .5) * .4, ceil: (hAvail - .6) / Math.cos(tilt) });
      L(geo, healthTint(c1.clone().lerp(c2, r() * .4)), T(0, 0, 0, tilt, a, 0));
    }
    if (P.leaf === 'ribbon') swayK = 1 / 900; else if (P.leaf === 'sword') swayK = 1 / 3500; else swayK = 1 / 2200;
  } else if (P.form === 'stem') {
    const stems = p.stems || 3;
    const node = { small: .7, oval: 1.5, lance: 1.8, lacy: 2.2, fan: 1.3, needlewhorl: 1 }[P.leaf] || 1.4;
    const lsz = { small: [1.7, .7], oval: [2.6, 1.6], lance: [3.6, 1.2], lacy: [5.5, 3.6], fan: [3.2, 3.2], needlewhorl: [2.4, .6] }[P.leaf] || [2, 1];
    const per = P.leaf === 'needlewhorl' ? 7 : P.leaf === 'small' ? 3 : 2;
    if (P.leaf === 'needlewhorl') leafType = 'needle';
    const stemGeos = [];
    for (let s = 0; s < stems; s++) {
      const ox = (r() - .5) * 3, oz = (r() - .5) * 2.2;
      const H = Math.max(3, p.hgt * (.8 + r() * .25));
      const bend = (r() - .5) * .25;
      const surfH = hAvail - 1;
      const pts = [];
      const nodes = Math.max(2, Math.floor(H / node));
      for (let i = 0; i <= nodes; i++) {
        const t = i / nodes; let y = t * H, x = ox + bend * y * .3 * t, z = oz;
        if (y > surfH) { const over = y - surfH; y = surfH + Math.min(over, .5); x += over * Math.sign(ox || 1); }
        pts.push(new THREE.Vector3(x, y, z));
      }
      stemGeos.push(tube(pts.length > 1 ? pts : [pts[0], pts[0].clone().setY(1)], .09, .06, 4, { segs: Math.max(3, nodes) }));
      for (let i = 1; i < pts.length; i++) {
        const t = i / pts.length;
        const scale = (1 - Math.pow(t, 3) * .5) * (.75 + r() * .3) * (t > .92 ? .6 : 1);
        for (let k = 0; k < per; k++) {
          const a = k / per * Math.PI * 2 + i * (Math.PI / per) + r() * .2;
          const geo = strip(lsz[0] * scale, lsz[1] * scale, { segL: 3, segW: 1, droop: P.leaf === 'fan' ? -.2 : .45, cup: .25 });
          const col = c1.clone().lerp(c2, P.redTips ? Math.pow(t, 2) * redK : r() * .25);
          const up = t > .85 ? .35 : .75;
          L(geo, healthTint(col), T(pts[i].x, pts[i].y, pts[i].z, up + r() * .25, a, 0));
        }
      }
    }
    swayK = 1 / 1600;
    const sg = merge(stemGeos.map(g => paint(g, new THREE.Color(1, 1, 1))));
    const sm = new THREE.Mesh(sg, stemMat); sm.castShadow = true; g.add(sm);
  } else if (P.form === 'carpet' || P.form === 'grass') {
    const rad = P.w / 2 * Math.sqrt(Math.max(.15, p.b));
    const area = Math.PI * rad * rad;
    const count = Math.min(P.form === 'grass' ? 900 : 2600, Math.floor(area * (P.form === 'grass' ? 3.2 : 11)));
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * rad * (1 + .25 * noise3(Math.cos(a) * 2, Math.sin(a) * 2, p.seed * 9));
      const x = Math.cos(a) * d, z = Math.sin(a) * d;
      const y = ctx.groundAt ? ctx.groundAt(x, z) : 0;
      if (P.form === 'grass') {
        const len = P.h * (.5 + r() * .7) * (.6 + .4 * Math.min(1, p.b));
        L(strip(len, .16, { segL: 3, segW: 1, droop: .4 + r() * .5 }), healthTint(c1.clone().lerp(c2, r())), T(x, y, z, .1 + r() * .45, r() * 6.28, 0));
      } else {
        const sz = .3 + r() * .16, hh = Math.pow(r(), .7) * P.h * (.4 + .6 * Math.min(1, p.b)) * Math.max(0, 1 - d / rad * .5);
        L(strip(sz, sz, { segL: 1, segW: 1, cup: .3 }), healthTint(c1.clone().lerp(c2, r() * .45).multiplyScalar(.45 + .45 * hh / P.h)), T(x, y + hh, z, 1.1 + r() * .5, r() * 6.28, 0));
      }
    }
    swayK = P.form === 'grass' ? 1 / 60 : 0;
  } else if (P.form === 'moss' || P.form === 'ball') {
    const ball = P.form === 'ball';
    const rad = ball ? 1.4 + Math.cbrt(p.b) * 1.2 : P.w / 2 * Math.sqrt(Math.max(.2, p.b)) * .8;
    const count = ball ? 260 : Math.min(500, Math.floor(80 + p.b * 70));
    for (let i = 0; i < count; i++) {
      const u = r() * 2 - 1, a = r() * Math.PI * 2, sq = Math.sqrt(1 - u * u);
      let x = Math.cos(a) * sq * rad, y = (ball ? u * rad + rad : Math.abs(u) * rad * .45), z = Math.sin(a) * sq * rad * (ball ? 1 : .8);
      const sz = ball ? .9 : 1.1 + r() * .9;
      L(strip(sz, sz * .8, { segL: 1, segW: 1 }), healthTint(c1.clone().lerp(c2, r() * .5)), T(x, y, z, r() * 3, r() * 6.28, r() * 3));
    }
    if (ball) { const sp = new THREE.SphereGeometry(rad * .85, 16, 12); sp.translate(0, rad, 0); paint(sp, c1.clone().multiplyScalar(.7)); leaves.push(sp.toNonIndexed()); }
    swayK = ball ? 0 : 1 / 200;
  } else if (P.form === 'rhizome') {
    const len = 2 + p.b * (P.leaf === 'buce' ? 3 : 6);
    const rz = tube([new THREE.Vector3(-len / 2, .4, 0), new THREE.Vector3(0, .6, (r() - .5)), new THREE.Vector3(len / 2, .4, 0)], .35, .3, 6);
    paint(rz, new THREE.Color(.25, .3, .15)); leaves.push(rz);
    const n = Math.round((P.leaf === 'buce' ? 8 : P.leaf === 'fern' ? 6 : 5) + p.b * 8);
    for (let i = 0; i < n; i++) {
      const t = i / n, x = -len / 2 + t * len;
      const ll = P.h * (.45 + .55 * Math.min(1, p.b)) * (.6 + r() * .5) * (P.leaf === 'fern' ? 1 : .6);
      const ww = P.leaf === 'oval' ? ll * .6 : P.leaf === 'fern' ? ll * .2 : ll * .4;
      const pet = P.leaf === 'oval' ? ll * .45 : P.leaf === 'fern' ? ll * .1 : ll * .2;
      const geo = strip(ll, ww, { segL: 5, segW: 2, droop: P.leaf === 'fern' ? .9 : .35, cup: .3 });
      geo.translate(0, pet, 0);
      if (pet > .3) { const pg = strip(pet, .2, { segL: 2, segW: 1 }); geo.dispose; leaves.push(paint(pg, c1.clone().multiplyScalar(.8)).applyMatrix4(T(x, .5, 0, .5 + r() * .6, r() * 6.28, 0))); }
      L(geo, healthTint(c1.clone().lerp(c2, r() * .5)), T(x, .5, 0, .45 + r() * .7, r() * 6.28, 0));
    }
    swayK = 1 / 6000;
  } else if (P.form === 'lotus') {
    const bulb = new THREE.SphereGeometry(1.2, 12, 8); bulb.scale(1, .8, 1); paint(bulb, new THREE.Color(.35, .25, .15)); leaves.push(bulb.toNonIndexed());
    const n = Math.round(4 + p.b * 7);
    for (let i = 0; i < n; i++) {
      const h = Math.min(hAvail - .5, (3 + r() * 10) * (.4 + p.b * .6) + (p.b > .8 && i < 2 ? hAvail : 0));
      const a = r() * 6.28, rr = 2 + r() * 4;
      const top = new THREE.Vector3(Math.cos(a) * rr, h, Math.sin(a) * rr);
      const pet = tube([new THREE.Vector3(0, .8, 0), new THREE.Vector3(top.x * .4, h * .6, top.z * .4), top], .12, .1, 4);
      paint(pet, new THREE.Color(.45, .2, .15)); leaves.push(pet);
      const sz = 4 + r() * 4 * p.b;
      L(strip(sz, sz, { segL: 2, segW: 2, cup: -.1 }), healthTint(c1.clone().lerp(c2, r())), T(top.x, top.y, top.z, Math.PI / 2 - .15, a, 0));
    }
    swayK = 1 / 4000;
  } else if (P.form === 'float') {
    const area = Math.max(2, p.b * P.w * P.w * 6);
    const count = Math.min(P.leaf === 'duckweed' ? 900 : 260, Math.floor(area / (P.leaf === 'duckweed' ? .2 : P.leaf === 'salvinia' ? .9 : 6)));
    let cx = 0, cz = 0;
    const lim = ctx.floatLim || { x: 30, z: 15 };
    const sz = P.leaf === 'duckweed' ? .42 : P.leaf === 'salvinia' ? 1 : 2.6;
    for (let i = 0; i < count; i++) {
      if (i % 25 === 0) { cx = (r() - .5) * Math.sqrt(area) * 1.6; cz = (r() - .5) * Math.sqrt(area) * 1.1; }
      let x = cx + (r() - .5) * Math.sqrt(area) * .5, z = cz + (r() - .5) * Math.sqrt(area) * .4;
      x = Math.max(-lim.x - p.x, Math.min(lim.x - p.x, x)); z = Math.max(-lim.z - p.z, Math.min(lim.z - p.z, z));
      L(strip(sz * (.8 + r() * .4), sz * (.8 + r() * .3), { segL: 1, segW: 1, cup: .15 }), healthTint(c1.clone().lerp(c2, r())), T(x, 0, z, Math.PI / 2, r() * 6.28, 0));
      if (P.roots && i % 2 === 0) { const rl = 4 + r() * 8; const rg = strip(rl, .08, { segL: 3, segW: 1 }); paint(rg, new THREE.Color(.75, .72, .6)); rg.applyMatrix4(T(x, -rl, z, 0, r() * 6.28, 0)); leaves.push(rg); }
    }
    swayK = 0;
  }
  if (!leaves.length) { const dummy = strip(.5, .5, { segL: 1, segW: 1 }); paint(dummy, c1); leaves.push(dummy); }
  const geo = merge(leaves);
  const mat = plantMat(p.sp, P, leafType, { sway: swayK, k: swayK });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = P.form !== 'carpet' && P.form !== 'float'; mesh.receiveShadow = true;
  g.add(mesh);
  g.userData.kind = 'plant';
  return g;
}

// ------------------------------------------------------------------ balıklar
function profH(u, b) {
  if (b.disc) return u > .92 ? .18 : Math.max(.18, Math.sqrt(Math.max(0, 1 - Math.pow((u - .45) / .5, 2))));
  if (u < .33) return Math.sqrt(Math.max(0, 1 - Math.pow((.33 - u) / .33, 2))) * .97 + .03;
  return .26 + .74 * Math.pow(Math.cos((u - .33) / .67 * Math.PI / 2), 1.25);
}
function profW(u) {
  if (u < .28) return Math.sqrt(Math.max(0, 1 - Math.pow((.28 - u) / .28, 2))) * .95 + .05;
  return .16 + .84 * Math.cos((u - .28) / .72 * Math.PI / 2);
}
function bodyGeo(L, b) {
  const nu = b.eel ? 60 : 30, nv = 20;
  const H = L * b.h, W = L * b.w;
  const pos = [], uv = [], idx = [];
  for (let i = 0; i <= nu; i++) {
    const u = i / nu, x = L / 2 - u * L;
    let hp, wp;
    if (b.eel) { const e = Math.min(1, u / .06, (1 - u) / .1); hp = H / 2 * (.4 + .6 * e); wp = W / 2 * (.4 + .6 * e); }
    else { hp = H / 2 * profH(u, b); wp = W / 2 * profW(u); }
    const cy = b.eel ? 0 : H * .04 * Math.sin(Math.PI * u);
    for (let j = 0; j <= nv; j++) {
      const v = j / nv, th = v * Math.PI * 2;
      let y = -Math.cos(th) * hp, z = Math.sin(th) * wp;
      if (b.flatBelly && y < 0) { y *= .55; z *= 1.12; }
      pos.push(x, y + cy, z); uv.push(u, v);
    }
  }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, bb = a + 1, c = a + nv + 1, d = c + 1; idx.push(a, c, bb, bb, c, d); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return { g, H, W, top: u => (b.eel ? H / 2 : H / 2 * profH(u, b)) + (b.eel ? 0 : H * .04 * Math.sin(Math.PI * u)), bot: u => -(b.eel ? H / 2 : H / 2 * profH(u, b)) * (b.flatBelly ? .55 : 1) + (b.eel ? 0 : H * .04 * Math.sin(Math.PI * u)) };
}
function finShape(pts, flut = 0, smooth = true) {
  let P2 = pts.map(p => new THREE.Vector2(p[0], p[1]));
  if (smooth && pts.length >= 4) {
    const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], 0)), true, 'centripetal');
    P2 = cv.getPoints(pts.length * 8).map(v => new THREE.Vector2(v.x, v.y));
  }
  const shape = new THREE.Shape(P2);
  const g = new THREE.ShapeGeometry(shape, 6);
  const p = g.attributes.position;
  let minx = 1e9, maxx = -1e9, miny = 1e9, maxy = -1e9;
  for (let i = 0; i < p.count; i++) { minx = Math.min(minx, p.getX(i)); maxx = Math.max(maxx, p.getX(i)); miny = Math.min(miny, p.getY(i)); maxy = Math.max(maxy, p.getY(i)); }
  const uv = g.attributes.uv, fl = new Float32Array(p.count);
  for (let i = 0; i < p.count; i++) { uv.setXY(i, (maxx - p.getX(i)) / (maxx - minx || 1), (p.getY(i) - miny) / (maxy - miny || 1)); fl[i] = flut * ((maxx - p.getX(i)) / (maxx - minx || 1)); }
  g.setAttribute('aFlut', new THREE.BufferAttribute(fl, 1));
  return g;
}
function tailFin(type, L, H, tl, x0) {
  const len = L * tl, h = H;
  const pts = { // x geriye (negatif) doğru
    fork: [[0, h * .12], [-len * .55, h * .55], [-len, h * .62], [-len * .55, 0], [-len, -h * .62], [-len * .55, -h * .55], [0, -h * .12]],
    round: [[0, h * .12], [-len * .5, h * .45], [-len * .9, h * .38], [-len, 0], [-len * .9, -h * .38], [-len * .5, -h * .45], [0, -h * .12]],
    fan: [[0, h * .1], [-len * .4, h * .6], [-len, h * .95], [-len * 1.05, 0], [-len, -h * .95], [-len * .4, -h * .6], [0, -h * .1]],
    veil: [[0, h * .12], [-len * .3, h * .7], [-len * .8, h * .95], [-len * 1.1, h * .3], [-len, -h * .6], [-len * .6, -h * 1.1], [-len * .2, -h * .5], [0, -h * .12]],
    lyre: [[0, h * .12], [-len * .5, h * .4], [-len * 1.2, h * .9], [-len * .6, h * .1], [-len * .6, -h * .1], [-len * 1.2, -h * .9], [-len * .5, -h * .4], [0, -h * .12]],
    sword: [[0, h * .12], [-len * .5, h * .45], [-len * .9, h * .38], [-len, 0], [-len * 2.4, -h * .45], [-len * 2.2, -h * .62], [-len * .5, -h * .5], [0, -h * .12]],
    double: [[0, h * .1], [-len * .5, h * .6], [-len, h * .8], [-len * .7, 0], [-len, -h * .8], [-len * .5, -h * .6], [0, -h * .1]]
  }[type] || [];
  return finShape(pts.map(([x, y]) => [x0 + x, y]), .3);
}
export function buildFish(a, S) {
  const d = SPECIES[a.sp], v = d.variants[a.v % d.variants.length];
  const sd = d.sexDim?.[a.sex] || {};
  const b = { ...d.body };
  const L = Math.max(.4, a.size);
  const { g: bg, H, W, top, bot } = bodyGeo(L, b);
  const U = { uPhase: { value: 0 }, uAmp: { value: .1 }, uLen: { value: L }, uEel: { value: b.eel ? 1 : 0 }, uFlut: { value: 1 }, uT: GU.uTime };
  const skin = fishSkin(a.sp, d, v, a.sex);
  const bodyMat = new THREE.MeshPhysicalMaterial({ map: skin, roughness: .38, metalness: 0, clearcoat: .7, clearcoatRoughness: .25, iridescence: d.irid || (v.pat === 'sheen' ? .5 : .15), iridescenceIOR: 1.6, emissive: 0xffffff, emissiveMap: ichTex(), emissiveIntensity: 0 });
  addBend(bodyMat, U, false);
  const grp = new THREE.Group();
  const body = new THREE.Mesh(bg, bodyMat); body.castShadow = true; grp.add(body);
  const fins = [];
  const tailType = sd.tail || b.tail || 'fork', tailL = sd.tailL ?? b.tailL ?? .35;
  fins.push(tailFin(tailType, L, Math.max(H * .9, L * .25), tailL, -L / 2 + L * .02));
  const dK = sd.dorsalK || 1, aK = sd.analK || 1;
  if (b.dorsal) { const [pp, hh, ll] = b.dorsal; const x0 = L / 2 - pp * L, x1 = x0 - ll * L; const y0 = top(pp) * .92, y1 = top(Math.min(1, pp + ll)) * .9; const fh = hh * L * dK; fins.push(finShape([[x0, y0], [x0 - ll * L * .25, y0 + fh], [x1 - ll * L * (dK > 1.3 ? .4 : .1), y1 + fh * .5], [x1, y1]], .1)); }
  if (b.anal) { const [pp, hh, ll] = b.anal; const x0 = L / 2 - pp * L, x1 = x0 - ll * L; const y0 = bot(pp) * .9, y1 = bot(Math.min(1, pp + ll)) * .9; const fh = hh * L * aK; fins.push(finShape([[x0, y0], [x1, y1], [x1 - ll * L * .2, y1 - fh * .6], [x0 - ll * L * .3, y0 - fh]], .1)); }
  if (b.adipose) { const x0 = -L * .3; fins.push(finShape([[x0, top(.8) * .9], [x0 - L * .04, top(.8) + L * .04], [x0 - L * .1, top(.86) * .9]], 0)); }
  // göğüs yüzgeçleri (iki yanda, çırpınır)
  const pecL = L * (b.sucker ? .16 : .12), pecH = L * .07;
  for (const s of [1, -1]) {
    const pg = finShape([[0, 0], [-pecL * .4, pecH], [-pecL, pecH * .3], [-pecL * .8, -pecH * .5]], 1);
    pg.rotateX(s * 1.1); pg.rotateY(s * .5);
    pg.translate(L / 2 - L * .27, bot(.27) * .4, s * W * .42);
    fins.push(pg);
    if (b.ventral === 'thread' || d.threads) { const tg = finShape([[0, 0], [-L * .02, -L * .02], [-L * (d.threads ? .6 : .45), -L * (d.threads ? .25 : .5)], [-L * .01, -L * .005]], .6); tg.rotateX(s * .2); tg.translate(L / 2 - L * .33, bot(.33) * .9, s * W * .2); fins.push(tg); }
    else if (!b.eel) { const vg = finShape([[0, 0], [-L * .1, -L * .04], [-L * .13, -L * .015]], .3); vg.rotateX(s * .5); vg.translate(L / 2 - L * .4, bot(.4) * .9, s * W * .2); fins.push(vg); }
  }
  const fv = { ...v, pat: v.pat };
  const finMat = new THREE.MeshStandardMaterial({ map: finTex(fv, 'fin'), transparent: true, opacity: d.finsLong ? .8 : .5, side: THREE.DoubleSide, depthWrite: false, roughness: .45 });
  addBend(finMat, U, true);
  const tailMat = new THREE.MeshStandardMaterial({ map: finTex(fv, 'tail'), transparent: true, opacity: d.finsLong ? .82 : .55, side: THREE.DoubleSide, depthWrite: false, roughness: .45 });
  addBend(tailMat, U, true);
  const tailMesh = new THREE.Mesh(fins[0], tailMat);
  if (tailType === 'double') { const t2 = tailMesh.clone(); tailMesh.rotation.x = .35; t2.rotation.x = -.35; grp.add(t2); }
  grp.add(tailMesh);
  const finMesh = new THREE.Mesh(merge(fins.slice(1).map(g => { g.deleteAttribute('aFlut'); return g; })), finMat);
  // aFlut'u birleşik geometride yeniden oluştur
  {
    const flutVals = [];
    for (const g of fins.slice(1)) { const n = g.attributes.position.count; const nn = g.index ? g.index.count : n; void nn; }
    void flutVals;
    const gm = finMesh.geometry, n = gm.attributes.position.count, fl = new Float32Array(n);
    gm.computeBoundingBox();
    for (let i = 0; i < n; i++) { const z = Math.abs(gm.attributes.position.getZ(i)); fl[i] = z > W * .2 ? 1 : .15; }
    gm.setAttribute('aFlut', new THREE.BufferAttribute(fl, 1));
  }
  grp.add(finMesh);
  // gözler
  const eyeR = Math.max(.05, Math.min(H, L * .3) * .105) * (d.sp === 'japon' && v.n.includes('teleskop') ? 1.8 : 1);
  const irisC = new THREE.Color(v.pat === 'neon' || v.pat === 'kardinal' ? 0x3a90b0 : 0x8a7650), pupC = new THREE.Color(0x030303);
  const eyeParts = [];
  for (const s of [1, -1]) {
    const ex = L / 2 - L * (b.eel ? .05 : .13), ey = top(.13) * .3, ez = s * (W / 2 * profW(.13) * .7);
    const ig = new THREE.SphereGeometry(eyeR, 12, 8).toNonIndexed(); ig.translate(ex, ey, ez); paint(ig, irisC); ig.deleteAttribute('uv'); eyeParts.push(ig);
    const pg = new THREE.SphereGeometry(eyeR * .74, 10, 8).toNonIndexed(); pg.translate(ex + eyeR * .04, ey, ez + s * eyeR * .3); paint(pg, pupC); pg.deleteAttribute('uv'); eyeParts.push(pg);
  }
  grp.add(new THREE.Mesh(mergeGeometries(eyeParts, false), new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .08, clearcoat: 1, metalness: .3 })));
  if (b.barbels) { const bm = new THREE.MeshStandardMaterial({ color: hex(v.belly), roughness: .6 }); for (const s of [1, -1]) for (let i = 0; i < 2; i++) { const c = new THREE.Mesh(new THREE.ConeGeometry(L * .012, L * .1, 4), bm); c.position.set(L / 2 - L * .02, bot(.02) * .6, s * L * .02 * (i + 1)); c.rotation.z = Math.PI * .75; c.rotation.x = s * .4; grp.add(c); } }
  if (b.wen) { const wg = new THREE.SphereGeometry(H * .3, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2); const p = wg.attributes.position; for (let i = 0; i < p.count; i++) { const n = 1 + .18 * noise3(p.getX(i) * 4, p.getY(i) * 4, p.getZ(i) * 4); p.setXYZ(i, p.getX(i) * n, p.getY(i) * n, p.getZ(i) * n); } wg.computeVertexNormals(); const wm = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: hex(v.mark || '#ff6a2a'), roughness: .5 })); wm.position.set(L / 2 - L * .16, top(.16) * .55, 0); wm.scale.set(1.1, .8, .9); grp.add(wm); }
  grp.userData = { U, bodyMat, finMat, tailMat, L, H, finMesh, tailMesh };
  return grp;
}

// ------------------------------------------------------------------ karides
export function buildShrimp(sp, vi, size, seed) {
  const d = SPECIES[sp], v = d.variants[vi % d.variants.length], r = rng(Math.floor(seed * 1e6) + 3);
  const L = size;
  const g = new THREE.Group();
  const clear = v.c.startsWith('rgba');
  const col = clear ? new THREE.Color(.75, .74, .66) : hex(v.c), col2 = hex(v.c2.startsWith('rgba') ? '#ffffff' : v.c2);
  const parts = [], legParts = [];
  const put = (geo, c, m, list = parts) => { geo = geo.index ? geo.toNonIndexed() : geo; geo.deleteAttribute('uv'); geo.applyMatrix4(m); paint(geo, c); list.push(geo); };
  const M = (x, y, z, rx, ry, rz, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(sx, sy, sz));
  const segs = [[.28, .2, .17, .2], [.12, .16, .14, .1], [.02, .15, .13, .07], [-.08, .14, .12, .04], [-.18, .12, .1, .0], [-.27, .1, .085, -.04], [-.35, .08, .07, -.07]];
  segs.forEach(([x, rx, ry, y], i) => put(new THREE.SphereGeometry(1, 12, 8), v.bands && i % 2 ? col2 : (i === 0 ? col.clone().lerp(col2, .25) : col), M(x * L, y * L + ry * L * .3, 0, 0, 0, 0, rx * L * (i === 0 ? 1.4 : .9), ry * L, ry * L * .9)));
  const tail = new THREE.ConeGeometry(L * .09, L * .14, 5); put(tail, col, M(-.45 * L, -.05 * L, 0, 0, 0, Math.PI / 2, 1, 1, .35));
  const legC = col.clone().multiplyScalar(.85);
  for (const s of [1, -1]) {
    put(new THREE.CylinderGeometry(L * .005, L * .003, L * 1.1, 3), legC, M(L * .7, L * .18, s * L * .05, s * .25, 0, -1.25));
    put(new THREE.SphereGeometry(L * .03, 6, 5), new THREE.Color(0x050505), M(L * .44, L * .18, s * L * .06, 0, 0, 0));
    for (let i = 0; i < 5; i++) put(new THREE.CylinderGeometry(L * .008, L * .006, L * .22, 3), legC, M(L * (.22 - i * .07), -L * .08, s * L * .06, s * .5, 0, 0), legParts);
  }
  if (v.dots) for (let i = 0; i < 10; i++) put(new THREE.SphereGeometry(L * .015, 4, 3), new THREE.Color(0x5a4020), M((r() - .5) * L * .6, L * .1 + L * .09, (r() - .5) * L * .12, 0, 0, 0));
  const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: .35, clearcoat: .8, transparent: clear, opacity: clear ? .55 : 1 });
  const body = new THREE.Mesh(mergeGeometries(parts, false), mat); body.castShadow = true; g.add(body);
  const legs = new THREE.Mesh(mergeGeometries(legParts, false), mat); g.add(legs);
  g.userData.legs = legs;
  return g;
}

// ------------------------------------------------------------------ salyangoz
export function buildSnail(sp, vi, size) {
  const d = SPECIES[sp], v = d.variants[vi % d.variants.length];
  const sh = d.shell;
  const par = { globe: { turns: 3.2, k: .32, c: .25, b: .55 }, nerite: { turns: 1.6, k: .75, c: .08, b: .7 }, ramshorn: { turns: 4.2, k: .19, c: 0, b: .42 }, cone: { turns: 7, k: .14, c: .9, b: .38 } }[sh] || { turns: 3, k: .3, c: .3, b: .5 };
  const tmax = par.turns * Math.PI * 2;
  const fn = (u, vv, target) => {
    const t = u * tmax - tmax, s = vv * Math.PI * 2;
    const gr = Math.exp(par.k * t);
    const R = gr, rr = gr * par.b;
    const x = (R + rr * Math.cos(s)) * Math.cos(t + tmax), z = (R + rr * Math.cos(s)) * Math.sin(t + tmax), y = -gr * par.c * 3 + rr * Math.sin(s) + (sh === 'cone' ? 3 : 0) * (1 - gr);
    target.set(x, y, z);
  };
  const pg = paramGeo(fn, 90, 14);
  pg.computeBoundingBox();
  const bb = pg.boundingBox, sz = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z);
  const sc = size / sz;
  pg.scale(sc, sc, sc);
  if (sh === 'ramshorn') pg.rotateX(Math.PI / 2);
  pg.computeBoundingBox();
  pg.translate(0, -pg.boundingBox.min.y + size * .12, 0);
  const shell = new THREE.Mesh(pg, new THREE.MeshPhysicalMaterial({ map: shellTex(v, v.pat || 'plain'), color: 0xffffff, roughness: .3, clearcoat: .6, side: THREE.DoubleSide }));
  shell.castShadow = true;
  const g = new THREE.Group(); g.add(shell);
  const foot = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 8), new THREE.MeshStandardMaterial({ color: hex(v.body || '#7a6a5a'), roughness: .5 }));
  foot.scale.set(size * .55, size * .14, size * .3); foot.position.set(size * .1, size * .1, 0); g.add(foot);
  for (const s of [1, -1]) { const tn = new THREE.Mesh(new THREE.ConeGeometry(size * .03, size * (sh === 'globe' ? .7 : .35), 4), foot.material); tn.position.set(size * .55, size * .18, s * size * .1); tn.rotation.z = -1.1; tn.rotation.x = s * .4; g.add(tn); }
  return g;
}
function paramGeo(fn, nu, nv) {
  const pos = [], uv = [], idx = [], t = new THREE.Vector3();
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { fn(i / nu, j / nv, t); pos.push(t.x, t.y, t.z); uv.push(i / nu * 6, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

// ------------------------------------------------------------------ ekipman
const glassMat = () => new THREE.MeshPhysicalMaterial({ color: 0xdfeee8, roughness: .05, transparent: true, opacity: .25, metalness: 0, clearcoat: 1 });
const blackMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: .5 });
const greyMat = new THREE.MeshStandardMaterial({ color: 0x3a3d40, roughness: .45, metalness: .2 });
const pipeMat = new THREE.MeshPhysicalMaterial({ color: 0x9ab0a0, roughness: .2, transparent: true, opacity: .55, clearcoat: 1 });
export function buildEquip(e, geo) {
  const D = EQUIP[e.type], g = new THREE.Group();
  const { L, W, waterY, H } = geo;
  const add = (m, x, y, z) => { m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  switch (D.cat) {
    case 'filter': {
      if (e.type === 'kanister' || e.type === 'askifiltre') {
        // emiş borusu (sağ arka) ve çıkış (sol arka)
        const inx = L / 2 - 5, outx = -L / 2 + 6;
        add(new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, waterY - 3, 12), pipeMat), inx, (waterY - 3) / 2 + 5, -W / 2 + 2.5);
        add(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 5, 12), greyMat), inx, 5, -W / 2 + 2.5);
        if (e.type === 'kanister') { const lily = new THREE.Mesh(new THREE.TorusGeometry(2, .7, 8, 16, Math.PI), pipeMat); lily.rotation.z = Math.PI; add(lily, outx, waterY - 2.5, -W / 2 + 2.5); add(new THREE.Mesh(new THREE.CylinderGeometry(.8, .8, 8, 12), pipeMat), outx - 2, waterY + 1.5, -W / 2 + 2.5); }
        else { add(new THREE.Mesh(new THREE.BoxGeometry(12, 14, 7), blackMat), inx - 4, H - 5, -W / 2 - 3.5); add(new THREE.Mesh(new THREE.BoxGeometry(9, .6, 3), blackMat), inx - 4, waterY + 1.2, -W / 2 + 1.2); }
      } else if (e.type === 'icfiltre') {
        add(new THREE.Mesh(new THREE.BoxGeometry(6, 13, 4.5), blackMat), L / 2 - 4.5, waterY - 8, -W / 2 + 2.6);
        add(new THREE.Mesh(new THREE.CylinderGeometry(.7, .7, 3, 10), greyMat), L / 2 - 6, waterY - 2, -W / 2 + 3.5).rotation.z = Math.PI / 2;
      } else {
        const sp = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 9, 20), new THREE.MeshStandardMaterial({ color: 0x1c1c1c, roughness: 1, normalMap: grainNormal() }));
        add(sp, L / 2 - 6, geo.groundY + 4.5, -W / 2 + 4.5);
        add(new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, waterY - 10, 8), pipeMat), L / 2 - 6, (waterY - 10) / 2 + 9, -W / 2 + 4.5);
      }
      break;
    }
    case 'heater': {
      const len = Math.min(30, 12 + EQUIP[e.type].watt / 8);
      const h = add(new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, len, 14), glassMat()), -L / 2 + 3, waterY - len / 2 - 2, -W / 2 + 6);
      h.rotation.z = .28;
      const core = new THREE.Mesh(new THREE.CylinderGeometry(.55, .55, len * .8, 8), new THREE.MeshStandardMaterial({ color: 0x2a2420, emissive: 0xff5a10, emissiveIntensity: 0 }));
      h.add(core);
      add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 3, 14), blackMat), -L / 2 + 3 - Math.sin(.28) * (len / 2 + 1.5), waterY - 2 + 1, -W / 2 + 6).rotation.z = .28;
      g.userData.core = core;
      break;
    }
    case 'light': {
      const bar = add(new THREE.Mesh(new THREE.BoxGeometry(L * .92, 1.2, 9), new THREE.MeshStandardMaterial({ color: 0x1a1c1e, roughness: .3, metalness: .6 })), 0, H + 4.5, 0);
      const led = new THREE.Mesh(new THREE.PlaneGeometry(L * .88, 7), new THREE.MeshBasicMaterial({ color: D.color }));
      led.rotation.x = Math.PI / 2; led.position.y = -.62; bar.add(led);
      for (const s of [1, -1]) add(new THREE.Mesh(new THREE.BoxGeometry(.8, 4, 9.5), greyMat), s * L * .44, H + 2, 0);
      g.userData.led = led;
      break;
    }
    case 'air': {
      add(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.6, 1.4, 14), new THREE.MeshStandardMaterial({ color: 0x8a8070, roughness: 1 })), -L / 2 + 10, geo.groundY + .8, -W / 2 + 4);
      add(new THREE.Mesh(new THREE.CylinderGeometry(.25, .25, waterY, 6), new THREE.MeshStandardMaterial({ color: 0x9ac0c8, transparent: true, opacity: .6 })), -L / 2 + 10.5, waterY / 2 + 2, -W / 2 + 1.8);
      g.userData.bubbleAt = new THREE.Vector3(-L / 2 + 10, geo.groundY + 1.6, -W / 2 + 4);
      break;
    }
    case 'co2': {
      const dif = add(new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.4, 1.2, 18), glassMat()), L / 2 - 12, geo.groundY + 8, -W / 2 + 1.6); dif.rotation.x = Math.PI / 2;
      add(new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, .3, 18), new THREE.MeshStandardMaterial({ color: 0xe8e4dc, roughness: 1 })), L / 2 - 12, geo.groundY + 8, -W / 2 + 1.9).rotation.x = Math.PI / 2;
      g.userData.bubbleAt = new THREE.Vector3(L / 2 - 12, geo.groundY + 8, -W / 2 + 2.3);
      break;
    }
    case 'dropchecker': {
      const glass = add(new THREE.Mesh(new THREE.SphereGeometry(1.6, 16, 12, 0, Math.PI * 2, 0, Math.PI * .6), glassMat()), -L / 2 + 4, waterY - 9, W / 2 - 1.8); glass.rotation.x = Math.PI;
      const liq = add(new THREE.Mesh(new THREE.SphereGeometry(1.3, 14, 10), new THREE.MeshStandardMaterial({ color: 0x2a6aff, roughness: .2, transparent: true, opacity: .85 })), -L / 2 + 4, waterY - 8.7, W / 2 - 1.8);
      liq.scale.y = .5;
      g.userData.liq = liq;
      break;
    }
    case 'thermo': {
      const t = add(new THREE.Mesh(new THREE.CylinderGeometry(.35, .35, 11, 8), glassMat()), L / 2 - 2.5, waterY - 9, W / 2 - 1);
      add(new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, 8, 6), new THREE.MeshBasicMaterial({ color: 0xc0201a })), L / 2 - 2.5, waterY - 10, W / 2 - 1);
      add(new THREE.Mesh(new THREE.SphereGeometry(.45, 8, 6), new THREE.MeshBasicMaterial({ color: 0xc0201a })), L / 2 - 2.5, waterY - 14.5, W / 2 - 1);
      void t;
      break;
    }
    case 'lid': {
      const lid = add(new THREE.Mesh(new THREE.BoxGeometry(L - .6, .4, W - .6), new THREE.MeshPhysicalMaterial({ color: 0xe8f4f0, roughness: .08, transparent: true, opacity: .14, clearcoat: 1 })), 0, H - .8, 0);
      lid.castShadow = false;
      break;
    }
    case 'feeder': add(new THREE.Mesh(new THREE.BoxGeometry(6, 4, 6), new THREE.MeshStandardMaterial({ color: 0xd8d8d8, roughness: .4 })), L / 2 - 8, H + 2, W / 2 - 6); break;
    case 'skimmer': add(new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 3, 16), blackMat), L / 2 - 10, waterY - 1, -W / 2 + 3); break;
    case 'fan': add(new THREE.Mesh(new THREE.BoxGeometry(8, 8, 2.5), blackMat), -L / 2 + 8, H + 4, W / 2 - 2); break;
    case 'prefilter': add(new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 6, 14), new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 1 })), L / 2 - 5, 7, -W / 2 + 2.5); break;
    case 'uv': add(new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 18, 14), new THREE.MeshStandardMaterial({ color: 0x2a3a4a, roughness: .4 })), L / 2 + 6, H * .3, -W / 2 + 6); break;
  }
  g.userData.kind = 'equip';
  return g;
}

// ------------------------------------------------------------------ yem parçacıkları
export function foodGeo(shape) {
  switch (shape) {
    case 'flake': { const g = new THREE.CircleGeometry(.22, 5); g.scale(1, .7, 1); return g; }
    case 'grain': return new THREE.SphereGeometry(.07, 5, 4);
    case 'tablet': return new THREE.CylinderGeometry(.6, .6, .25, 14);
    case 'wafer': return new THREE.CylinderGeometry(.9, .9, .3, 16);
    case 'stick': { const g = new THREE.CylinderGeometry(.06, .06, .5, 5); g.rotateZ(Math.PI / 2); return g; }
    case 'dust': case 'mist': return new THREE.SphereGeometry(.03, 3, 2);
    case 'live': return new THREE.SphereGeometry(.04, 4, 3);
    case 'worm': { const g = new THREE.CylinderGeometry(.05, .05, 1.2, 5); g.rotateZ(Math.PI / 2); return g; }
    case 'shrimp': { const g = new THREE.CapsuleGeometry(.06, .35, 2, 5); g.rotateZ(Math.PI / 2); return g; }
    case 'slice': return new THREE.CylinderGeometry(1.8, 1.8, .45, 20);
    case 'block': return new THREE.BoxGeometry(2.4, 1.2, 1.6);
  }
  return new THREE.SphereGeometry(.1, 4, 3);
}
export const FOOD_PART_MG = { flake: .5, grain: .2, tablet: 10, wafer: 18, stick: .6, dust: .08, mist: .05, live: .05, worm: 1.6, shrimp: 1, slice: 40, block: 90 };
void FOODS;
void substrateTex;
