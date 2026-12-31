// Trees: every kind is one instanced draw per level of detail. Crowns are leaf-cluster cards that turn to the viewer
// and are lit as if they were one soft lump, so they read as foliage and not as flat cards.
import * as THREE from 'three';
import { U, patch, rng, makeLeafAtlas, SUN_FOLIAGE } from './materials.js';

class Build {
  constructor() { this.p = []; this.n = []; this.uv = []; this.d = []; this.o = []; this.i = []; }
  v(p, n, u, v, leaf, sway, ao, rnd, ox = 0, oy = 0) { this.p.push(...p); this.n.push(...n); this.uv.push(u, v); this.d.push(leaf, sway, ao, rnd); this.o.push(ox, oy); return this.p.length / 3 - 1; }
  card(c, n, size, cell, ao, r, sway) { // viewer-facing cluster
    const [cu, cv] = CELL[cell], roll = r() * 6.283, cs = Math.cos(roll) * size, sn = Math.sin(roll) * size, k = r(); const id = [];
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const ox = a * cs - b * sn, oy = a * sn + b * cs; id.push(this.v(c, n, cu + (a * .49 + .5) * .5, cv + (b * .49 + .5) * .5, 1, sway, ao, k, ox, oy)); }
    this.i.push(id[0], id[1], id[2], id[0], id[2], id[3]);
  }
  frond(base, dir, len, wid, droop, cell, ao, r, nUp = .75, seg = 2, tipSway = .5) { // fixed blade that arches down, root at the card's bottom edge
    const [cu, cv] = CELL[cell], d = new THREE.Vector3(...dir).normalize(), s = new THREE.Vector3(-d.z, 0, d.x).normalize(); const k = r(); let last = null; const tw = (r() - .5) * .5;
    for (let j = 0; j <= seg; j++) { const t = j / seg, x = t * len; const c = [base[0] + d.x * x, base[1] + d.y * x - droop * t * t * len, base[2] + d.z * x]; const n = [d.x * (1 - nUp) , nUp, d.z * (1 - nUp)]; const w = wid;
      const a = this.v([c[0] - s.x * w, c[1] - tw * w, c[2] - s.z * w], n, cu + .01, cv + .5 - .01 - t * .48, 1, tipSway * t, ao * (.7 + .3 * t), k), b = this.v([c[0] + s.x * w, c[1] + tw * w, c[2] + s.z * w], n, cu + .49, cv + .5 - .01 - t * .48, 1, tipSway * t, ao * (.7 + .3 * t), k);
      if (last) this.i.push(last[0], last[1], b, last[0], b, a); last = [a, b]; }
  }
  tube(pts, rad, sides, leaf = 0, rib = 0) { // bark
    const rings = []; const up = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3();
    pts.forEach((p, k) => { const p0 = pts[Math.max(0, k - 1)], p1 = pts[Math.min(pts.length - 1, k + 1)]; up.set(p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]).normalize(); a.set(Math.abs(up.y) > .9 ? 1 : 0, Math.abs(up.y) > .9 ? 0 : 1, 0).cross(up).normalize(); b.copy(up).cross(a); const ring = [];
      for (let s = 0; s <= sides; s++) { const t = s / sides * 6.28318; const rr = rad[k] * (1 + (rib ? rib * (Math.abs(((s * .5) % 1) - 0) > .25 ? -1 : 1) : 0)); q.copy(a).multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)); ring.push(this.v([p[0] + q.x * rr, p[1] + q.y * rr, p[2] + q.z * rr], [q.x, q.y + (k === pts.length - 1 && rad[k] < .001 ? 1 : 0), q.z], s / sides * 2, p[1] * 4, leaf, p[1] * .25, rib && s % 2 ? .62 : 1, .5)); } rings.push(ring); });
    for (let k = 0; k < rings.length - 1; k++) for (let s = 0; s < sides; s++) { const A = rings[k][s], B = rings[k][s + 1], C = rings[k + 1][s], D = rings[k + 1][s + 1]; this.i.push(A, B, C, B, D, C); }
  }
  geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2)); g.setAttribute('aD', new THREE.Float32BufferAttribute(this.d, 4)); g.setAttribute('aO', new THREE.Float32BufferAttribute(this.o, 2)); g.setIndex(this.i); return g; }
}
const CELL = { leaf: [0, 0], needle: [.5, 0], fine: [0, .5], tuft: [.5, .5] };
const N3 = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

// Crown made of lumps. Coordinates: x,z in crown radii, y in tree heights. asp = h / r of a typical tree.
function lumps(b, r, list, asp, cell, dens, size, sway = .5) {
  const cy = list.reduce((s, l) => s + l[1], 0) / list.length;
  for (const [x, y, z, R] of list) {
    const n = Math.max(3, Math.round(dens * R * R * 9));
    for (let i = 0; i < n; i++) { const u = (i + .5) / n, ph = i * 2.39996 + r(); const ny = 1 - 2 * u * .86, s = Math.sqrt(Math.max(0, 1 - ny * ny)); const dx = Math.cos(ph) * s, dz = Math.sin(ph) * s; const k = R * (.62 + r() * .22);
      const px = x + dx * k, py = y + ny * k * .86 / asp, pz = z + dz * k; const nn = N3(dx * .75 + px * .55, ny * .8 + (py - cy) * asp * .5 + .18, dz * .75 + pz * .55);
      const ao = Math.min(1, .52 + .30 * (ny * .5 + .5) + .28 * Math.min(1, Math.hypot(px, (py - cy) * asp, pz)));
      b.card([px, py, pz], nn, size * (.8 + r() * .4), cell, ao, r, sway); }
  }
}
function ringLumps(r, n, y0, y1, rad, R, top) { const L = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + r() * .7, k = rad * (.8 + r() * .35); L.push([Math.cos(a) * k, y0 + (y1 - y0) * r(), Math.sin(a) * k, R * (.85 + r() * .3)]); } if (top) L.push(...top); return L; }

const KINDS = {
  oak: (b, r, q) => { const L = ringLumps(r, 6, .46, .60, .56, .44, [[.05, .80, .02, .46], [-.22, .72, .2, .42], [.24, .70, -.2, .42], [0, .56, 0, .5]]); trunk(b, r, .03, 2.6, .55, L, 4, q); lumps(b, r, L, 2.6, 'leaf', q, .30); },
  maple: (b, r, q) => { const L = ringLumps(r, 6, .40, .52, .56, .42, [[.3, .68, .1, .42], [-.28, .66, -.12, .42], [.0, .70, .32, .38], [.02, .86, 0, .36], [0, .55, 0, .5]]); trunk(b, r, .022, 2.7, .5, L, 4, q); lumps(b, r, L, 2.7, 'leaf', q, .29); },
  birch: (b, r, q) => { const L = ringLumps(r, 5, .42, .56, .5, .34, [[.26, .68, .1, .34], [-.24, .70, .1, .34], [0, .74, -.26, .32], [.02, .90, 0, .26], [0, .60, 0, .36]]); trunk(b, r, .012, 2.9, .82, L, 5, q); lumps(b, r, L, 2.9, 'fine', q * 1.05, .27, .9); },
  scots: (b, r, q) => { const L = [[0, .90, 0, .5], [.5, .80, .12, .42], [-.48, .82, .2, .42], [.1, .78, -.52, .4], [-.18, .74, .52, .36], [.3, .66, -.2, .26]]; trunk(b, r, .016, 2.9, .82, L, 5, q); lumps(b, r, L, 3.4, 'needle', q * 1.15, .27, .4); },
  cypress: (b, r, q) => { const L = []; for (let i = 0; i < 8; i++) { const t = i / 7; L.push([(r() - .5) * .16, .12 + t * .78, (r() - .5) * .16, .78 * Math.sin(Math.PI * (.22 + t * .70)) + .12]); } trunk(b, r, .014, 7, .4, [], 0, q); lumps(b, r, L, 7.6, 'fine', q * .62, .42, .5); },
  thorn: (b, r, q) => { const L = [[.55, .84, 0, .42], [.1, .80, .2, .42], [.95, .80, -.1, .34], [-.25, .66, -.1, .34], [.5, .72, .35, .3], [.45, .70, -.35, .3]]; trunk(b, r, .03, 1.6, .7, L, 5, q, .35); lumps(b, r, L, 1.9, 'fine', q, .24); },
  palo: (b, r, q) => { const L = ringLumps(r, 6, .52, .68, .6, .36, [[.1, .84, .1, .4], [-.2, .78, -.2, .36], [0, .66, 0, .4]]); trunk(b, r, .022, 2, .35, L, 6, q); lumps(b, r, L, 2.1, 'fine', q * .8, .25, .9); },
  gorse: (b, r, q) => { const L = ringLumps(r, 5, .30, .42, .56, .44, [[0, .55, 0, .56]]); lumps(b, r, L, 1.4, 'fine', q * .62, .30, .15); },
  shrub: (b, r, q) => { const L = ringLumps(r, 4, .30, .40, .5, .44, [[0, .52, 0, .56]]); lumps(b, r, L, 1.4, 'fine', q * .55, .32, .25); },
  pine: (b, r, q) => {
    b.tube([[0, -.02, 0], [0, .5, 0], [0, .98, 0]], [.075, .05, .008], 6);
    b.tube([[0, .17, 0], [0, .5, 0], [0, .96, 0]], [.40, .27, .02], 7, 2); // dark core
    const lay = Math.round(8 + q * 4); for (let l = 0; l < lay; l++) { const t = l / (lay - 1), y = .20 + t * .72, R = (1 - t * .93) * (.92 + r() * .16); const m = Math.max(4, Math.round((9 - t * 4) * (.6 + q * .4))); for (let i = 0; i < m; i++) { const a = i / m * 6.283 + l * 1.1 + r() * .35, L = R * (.88 + r() * .2); b.frond([Math.cos(a) * .02, y + .05 * (1 - t * .5) + (r() - .5) * .02, Math.sin(a) * .02], [Math.cos(a), 0.0, Math.sin(a)], L, .25 * L + .10, .11 + .05 * (1 - t), 'needle', .62 + .38 * t + r() * .08, r, .55, q > .7 ? 2 : 1, .25); } }
    },
  palm: (b, r, q) => { const P = []; for (let i = 0; i <= 6; i++) { const t = i / 6; P.push([.35 * t * t, .9 * t, .1 * t * t]); } b.tube(P, [.085, .062, .055, .05, .048, .046, .05], 7); const n = Math.round(12 + q * 8); for (let i = 0; i < n; i++) { const a = i * 2.39996, up = .15 - .30 * (i / n) + .06; b.frond([.35, .9, .1], [Math.cos(a), up * .5, Math.sin(a)], .95, .20, .17 + r() * .08, 'needle', .75 + r() * .25, r, .7, 4, .8); } },
  cactus: (b, r, q) => { const s = q > .7 ? 18 : 10; const col = (pts, R) => { const n = pts.length; b.tube(pts, pts.map((_, i) => i === n - 1 ? .0005 : i === n - 2 ? R * .72 : i === 0 ? R * .85 : R), s, 3, .09); }; col([[0, -.02, 0], [0, .3, 0], [0, .7, 0], [0, .93, 0], [0, .975, 0], [0, 1, 0]], .42);
    const arm = (a, y, l, up) => { const c = Math.cos(a), z = Math.sin(a); col([[c * .3, y, z * .3], [c * l * .7, y + .015, z * l * .7], [c * l, y + .05, z * l], [c * l, y + .12, z * l], [c * l, y + up, z * l], [c * l, y + up + .035, z * l], [c * l, y + up + .055, z * l]], .27); }; arm(.4, .42, 1.15, .32); arm(3.5, .52, 1.05, .24); },
  joshua: (b, r, q) => { const T = [[.55, .80, .1], [-.5, .84, .15], [.1, .93, -.42], [-.15, .74, .56], [.78, .62, -.3], [-.72, .64, -.32]]; b.tube([[0, -.02, 0], [.02, .25, 0], [0, .48, 0]], [.13, .10, .09], 7); for (const t of T) { b.tube([[0, .42, 0], [t[0] * .55, .42 + (t[1] - .42) * .45, t[2] * .55], [t[0], t[1], t[2]]], [.085, .07, .06], 6); for (let i = 0; i < Math.round(16 * q + 4); i++) { const u = r() * 2 - .75, a = r() * 6.283, s = Math.sqrt(Math.max(0, 1 - Math.min(1, u * u))); b.frond([t[0], t[1] - .01, t[2]], [Math.cos(a) * s, u * .42, Math.sin(a) * s], .34, .075, .02, 'tuft', .6 + .4 * r(), r, .6, 1, .1); } } },
};
function trunk(b, r, tr, asp, top, L, br, q, lean = 0) { const w = tr * asp; const px = (t) => lean * t * t; b.tube([[0, -.03, 0], [px(.12), .06, 0], [px(.5) + .01, top * .5, .015], [px(1), top, 0]], [w * 1.55, w * 1.05, w * .8, w * .3], q > .7 ? 8 : 5); for (let i = 0; i < Math.min(br, L.length); i++) { const l = L[i], y = top * (.52 + .06 * i); const f = y / top; b.tube([[px(f), y, 0], [px(f) * .5 + l[0] * .45, y + (l[1] - y) * .55, l[2] * .45], [l[0] * .8, l[1], l[2] * .8]], [w * .5, w * .32, w * .1], 4); } }

const VPARS = `attribute vec4 aD; attribute vec2 aO; varying vec4 vD; varying vec2 vUv2; varying float vHue;`;
// sway + card expansion, shared by the lit pass and the shadow pass
const VWORLD = /* glsl */`
  vD = aD; vUv2 = uv;
  #ifdef USE_INSTANCING
    vec3 ip = instanceMatrix[3].xyz; float sc = length(instanceMatrix[0].xyz);
  #else
    vec3 ip = modelMatrix[3].xyz; float sc = length(modelMatrix[0].xyz);
  #endif
  vHue = fract(sin(dot(ip.xz, vec2(12.98, 78.23))) * 43758.5);
  float ph = dot(ip.xz, vec2(.13, .17)) - uTime * 1.1;
  float g = sin(ph) * .6 + sin(ph * 2.3 + wp4.x * .4) * .3 + .35;
  float fl = sin(uTime * (4. + aD.w * 3.) + aD.w * 40. + wp4.y) * .035;
  wp4.xyz += vec3(uWind.x, 0., uWind.y) * uWind.z * aD.y * (g * .16 + fl) * min(sc, 3.) * .5;
  if (aD.x > .5 && aD.x < 1.5 && (aO.x != 0. || aO.y != 0.)) {
    vec2 o = aO * sc; float rr = fl * uWind.z * .9; o += vec2(-o.y, o.x) * rr;
    vec3 rgt = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), upv = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
    wp4.xyz += rgt * o.x + upv * o.y; wn3 = normalize(wn3 + (rgt * o.x + upv * o.y) / (sc * .42) * .62);
  }
`;
let atlas = null; export const getAtlas = () => (atlas ||= makeLeafAtlas());

export function foliageMaterials(cols, flower) {
  const C = (h) => ({ value: new THREE.Color(h) }); const uniforms = { uAtlas: { value: getAtlas() }, cA: C(cols[0]), cB: C(cols[1]), cBark: C(cols[2]), cFl: C(flower || 0), uFl: { value: flower ? 1 : 0 } };
  const m = patch(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), {
    key: 'foliage', uniforms, vPars: VPARS, vWorld: VWORLD, vWorldN: true, vPost: 'vNormal = normalize((viewMatrix * vec4(wn3, 0.)).xyz);',
    fPars: `uniform sampler2D uAtlas; uniform vec3 cA, cB, cBark, cFl; uniform float uFl; varying vec4 vD; varying vec2 vUv2; varying float vHue; float uTrans;`,
    fColor: /* glsl */`
      if (vD.x > .5 && vD.x < 1.5) {
        vec4 t = texture2D(uAtlas, vUv2); if (t.a < .43) discard;
        vec3 c = mix(cA, cB, clamp(vD.w * .55 + vHue * .6 - .08, 0., 1.));
        float bl = step(.62, vD.w) * uFl; c = mix(c, cFl, bl * smoothstep(.55, .75, t.r));
        diffuseColor.rgb = c * (.35 + .95 * t.r) * vD.z * (.88 + .24 * vHue); uTrans = .75;
      } else if (vD.x > 2.5) { float n = texture2D(uNoise, vUv2 * .4).g; diffuseColor.rgb = mix(cA, cB, n) * vD.z * (.85 + .3 * vHue); uTrans = 0.;
      } else if (vD.x > 1.5) { diffuseColor.rgb = cA * .30; uTrans = 0.;
      } else { float n = texture2D(uNoise, vec2(vUv2.x * .5, vUv2.y * .13)).g; float d = texture2D(uNoise, vec2(vUv2.x * .11, vUv2.y * .9)).r; diffuseColor.rgb = cBark * (.55 + .7 * n); if (cBark.r > .6) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.06), smoothstep(.60, .66, d)); uTrans = 0.; }`,
    fNormal: 'normal = normalize(vNormal);', sun: SUN_FOLIAGE,
  });
  const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide });
  depth.onBeforeCompile = (s) => { Object.assign(s.uniforms, U, uniforms); s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime; uniform vec3 uWind; ${VPARS}`).replace('#include <project_vertex>', `vec4 wp4 = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwp4 = instanceMatrix * wp4;\n#endif\nwp4 = modelMatrix * wp4; vec3 wn3 = vec3(0.,1.,0.);\n${VWORLD}\nvec4 mvPosition = viewMatrix * wp4; gl_Position = projectionMatrix * mvPosition;`).replace('attribute vec2 aO;', 'attribute vec2 aO;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uAtlas; varying vec4 vD; varying vec2 vUv2;').replace('void main() {', 'void main() {\nif (vD.x > .5 && vD.x < 1.5 && texture2D(uAtlas, vUv2).a < .43) discard;'); };
  depth.customProgramCacheKey = () => 'foliageDepth'; return { m, depth };
}
const ALIAS = { saguaro: 'cactus' };
const geoCache = {}; export function treeGeo(kind, lod) { kind = ALIAS[kind] || kind; const f = KINDS[kind] || KINDS.oak; const k = kind + lod; if (!geoCache[k]) { const b = new Build(); f(b, rng(kind.length * 31 + 7), [1, .55, .28][lod]); geoCache[k] = b.geo(); } return geoCache[k]; }
export { Build, KINDS, N3 };

export class Forest {
  constructor(trees, theme, heightAt, tier) {
    this.group = new THREE.Group(); this.group.name = 'forest'; this.sets = []; this.tier = tier; const by = {};
    for (const t of trees) (by[t.kind] ||= []).push(t);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3(), p = new THREE.Vector3();
    for (const kind in by) { const list = by[kind], cols = theme.foliage[kind] || theme.foliage[ALIAS[kind]] || theme.foliage.default; const { m, depth } = foliageMaterials(cols, theme.flower[kind]);
      const n = list.length, mats = new Float32Array(n * 16), cen = new Float32Array(n * 4);
      list.forEach((t, i) => { const y = t.y ?? heightAt(t.x, t.z); const sd = typeof t.seed === 'number' ? t.seed * 997.13 : i * 3.7; const lean = kind === 'thorn' ? .0 : (Math.sin(sd) * .03); e.set(lean, kind === 'thorn' ? sd % .5 : sd % 6.283, -lean); q.setFromEuler(e); s.set(t.r, t.h, t.r); p.set(t.x, y - .05, t.z); m4.compose(p, q, s); m4.toArray(mats, i * 16); cen.set([t.x, y + t.h / 2, t.z, Math.max(t.h * .6, t.r * 1.5)], i * 4); });
      const lods = [0, 1, 2].map((l) => { const im = new THREE.InstancedMesh(treeGeo(kind, l), m, n); im.customDepthMaterial = depth; im.frustumCulled = false; im.receiveShadow = true; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.userData.staticCaster = true; this.group.add(im); return im; });
      this.sets.push({ n, mats, cen, lods, bush: (list[0].h || 5) < 3, m, depth }); }
  }
  /** For the one-time shadow render: every tree, middle detail. */
  all(l = 1) { for (const s of this.sets) s.lods.forEach((im, i) => { im.count = i === l ? s.n : 0; if (i === l) { im.instanceMatrix.array.set(s.mats); im.instanceMatrix.needsUpdate = true; } }); }
  update(cam, planes) {
    const near = { low: 0, medium: 26, high: 45 }[this.tier], mid = { low: 55, medium: 110, high: 170 }[this.tier]; const cx = cam.position.x, cy = cam.position.y, cz = cam.position.z, zoom = 50 / cam.fov;
    for (const s of this.sets) { const c = [0, 0, 0], f = s.bush ? .5 : 1;
      for (let i = 0; i < s.n; i++) { const x = s.cen[i * 4], y = s.cen[i * 4 + 1], z = s.cen[i * 4 + 2], r = s.cen[i * 4 + 3]; let vis = true; for (const pl of planes) if (pl.normal.x * x + pl.normal.y * y + pl.normal.z * z + pl.constant < -r) { vis = false; break; } if (!vis) continue;
        const d = Math.hypot(x - cx, y - cy, z - cz) / zoom - r; const l = d < near * f ? 0 : d < mid * f ? 1 : 2; if (s.bush && d > 420) continue; const a = s.lods[l].instanceMatrix.array; for (let k = 0, o = c[l] * 16, w = i * 16; k < 16; k++) a[o + k] = s.mats[w + k]; c[l]++; }
      s.lods.forEach((im, l) => { im.count = c[l]; im.visible = c[l] > 0; if (c[l]) { im.instanceMatrix.clearUpdateRanges?.(); im.instanceMatrix.needsUpdate = true; } }); }
  }
  dispose() { for (const s of this.sets) { s.lods.forEach((im) => im.dispose()); s.m.dispose(); s.depth.dispose(); } }
}
