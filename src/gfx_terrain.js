// Ground: adaptive terrain chunks, mown-grass shader driven by signed distances, water, far ground.
import * as THREE from 'three';
import { U, patch, GLSL_ATMO, GLSL_HEIGHT, rng } from './materials.js';

const KINDS_A = ['fairway', 'green', 'bunker', 'tee'], KINDS_B = ['path', 'waste', 'water'];
const tick = () => new Promise((r) => setTimeout(r, 0));

/** Distance to the centreline, signed by side (left negative). */
export function crossTrack(line, x, z) {
  let best = 1e9, side = 1;
  for (let i = 0; i < line.length - 1; i++) {
    const a = line[i], b = line[i + 1], dx = b[0] - a[0], dz = b[1] - a[1], l2 = dx * dx + dz * dz || 1;
    let t = ((x - a[0]) * dx + (z - a[1]) * dz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const ex = x - a[0] - dx * t, ez = z - a[1] - dz * t, d = ex * ex + ez * ez;
    if (d < best) { best = d; side = dx * ez - dz * ex > 0 ? 1 : -1; }
  }
  return Math.sqrt(best) * side;
}

export class SurfaceMaps {
  constructor(hole, step) {
    const hb = hole.bounds, b = { x0: hb.minX, x1: hb.maxX, z0: hb.minZ, z1: hb.maxZ }; this.b = b; this.w = b.x1 - b.x0; this.d = b.z1 - b.z0;
    this.nx = Math.min(1024, Math.ceil(this.w / step)); this.nz = Math.min(2048, Math.ceil(this.d / step));
  }
  async bake(hole, budget) {
    const { nx, nz, b, w, d } = this, A = new Uint16Array(nx * nz * 4), B = new Uint16Array(nx * nz * 4);
    const half = THREE.DataUtils.toHalfFloat, C = 4, cx = Math.ceil(nx / C) + 1, cz = Math.ceil(nz / C) + 1;
    const px = (i) => b.x0 + (i + .5) / nx * w, pz = (j) => b.z0 + (j + .5) / nz * d;
    const cell = C * Math.max(w / nx, d / nz) * 1.5;
    const fill = async (kind, arr, ch) => {
      const f = kind === 'cross' ? (x, z) => crossTrack(hole.line, x, z) : (x, z) => -hole.edge(x, z, kind);
      const co = new Float32Array(cx * cz);
      for (let j = 0; j < cz; j++) for (let i = 0; i < cx; i++) { const v = f(px(i * C), pz(j * C)); co[j * cx + i] = !(v > -99) ? -99 : v > 99 ? 99 : v; }
      let n = 0;
      for (let j = 0; j < cz - 1; j++) {
        for (let i = 0; i < cx - 1; i++) {
          const a = co[j * cx + i], e = co[j * cx + i + 1], c = co[(j + 1) * cx + i], g = co[(j + 1) * cx + i + 1];
          const near = kind !== 'cross' && Math.min(Math.abs(a), Math.abs(e), Math.abs(c), Math.abs(g)) < cell;
          for (let v = 0; v < C; v++) { const J = j * C + v; if (J >= nz) break; for (let u = 0; u < C; u++) { const I = i * C + u; if (I >= nx) break;
            const fu = u / C, fv = v / C; const val = near ? f(px(I), pz(J)) : (a + (e - a) * fu) * (1 - fv) + (c + (g - c) * fu) * fv; arr[(J * nx + I) * 4 + ch] = half(val > 99 ? 99 : val < -99 ? -99 : val); if (near) n++; } }
        }
        if (n > 4000) { n = 0; await budget(); }
      }
    };
    for (let k = 0; k < 4; k++) await fill(KINDS_A[k], A, k);
    for (let k = 0; k < 3; k++) await fill(KINDS_B[k], B, k);
    await fill('cross', B, 3);
    const mk = (arr) => { const t = new THREE.DataTexture(arr, nx, nz, THREE.RGBAFormat, THREE.HalfFloatType); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    this.A = mk(A); this.B = mk(B); this.rawA = A; this.rawB = B;
  }
  /** signed distance lookup for scatter: kind index 0-3 = A, 4-6 = B */
  at(k, x, z) { const i = Math.max(0, Math.min(this.nx - 1, ((x - this.b.x0) / this.w * this.nx) | 0)), j = Math.max(0, Math.min(this.nz - 1, ((z - this.b.z0) / this.d * this.nz) | 0)); return THREE.DataUtils.fromHalfFloat((k < 4 ? this.rawA : this.rawB)[(j * this.nx + i) * 4 + (k & 3)]); }
  dispose() { this.A?.dispose(); this.B?.dispose(); }
}

const TERRAIN_PARS = /* glsl */`
uniform sampler2D uA, uB; uniform vec3 cFair, cFair2, cRough, cRough2, cGreen, cSand, cSand2, cTee, cPath, cWaste, cWaste2, cDry, cRock, cUnder;
uniform vec4 uMow; uniform float uGrid, uDry, uHalo; uniform vec3 uCup; uniform float uFarTint, uWood, uDesert; uniform vec3 cW1, cW2, cW3;
vec2 rot2(vec2 p, float a){ float c = cos(a), s = sin(a); return vec2(c*p.x - s*p.y, s*p.x + c*p.y); }
float gSandN; float gSand; float gGrassy; float gSheen;
`;
const TERRAIN_COLOR = /* glsl */`
{
  vec2 P = vWP.xz; vec2 uvS = (P - uBounds.xy) / uBounds.zw;
  float outside = max(max(uBounds.x - P.x, P.x - uBounds.x - uBounds.z), max(uBounds.y - P.y, P.y - uBounds.y - uBounds.w));
  vec4 A = texture2D(uA, uvS), B = texture2D(uB, uvS);
  if (outside > 0.) { A -= outside; B.xz -= outside; }
  float dist = length(vWP - uCam);
  float px = max(fwidth(P.x) + fwidth(P.y), .004);
  vec4 n1 = texture2D(uNoise, P * .0043), n2 = texture2D(uNoise, P * .031), n3 = texture2D(uNoise, P * .23), n4 = texture2D(uNoise, rot2(P, .7) * 1.35);
  n1 = mix(n1, texture2D(uNoise, rot2(P, 1.1) * .00113), .30 + .45 * smoothstep(150., 700., dist)); n2 = mix(n2, vec4(.5), smoothstep(90., 420., dist) * .85); n3 = mix(n3, vec4(.5,.5,.5,.42), smoothstep(60., 200., dist));
  float nearF = smoothstep(26., 4., dist), midF = smoothstep(130., 20., dist);
  float jag = (n3.b - .5) * .10 + (n4.a - .4) * .05 * nearF;
  float aa = px * .7 + .012;
  #define COV(d) smoothstep(-aa, aa, (d))

  // ---- rough
  float far0 = max(A.x, max(A.y, A.w));
  float deep = smoothstep(-7., -24., far0);
  vec3 rough = mix(cRough, cRough2, clamp(n1.r * 1.3 - .25 + (n2.g - .5) * .55, 0., 1.));
  rough = mix(rough, cDry, uDry * smoothstep(.42, .74, n1.g * .55 + n2.r * .55 + deep * .16));
  float blade = mix(.5, n4.a * .75 + n3.a * .35, .35 + .65 * midF);
  rough *= .74 + blade * .52; rough *= 1. - deep * .10;
  vec3 col = rough; float grassy = 1.; float sheen = .8;

  // ---- woodland floor / far country
  col = mix(col, cUnder * (.75 + .5 * n2.r + (n3.g - .5) * .3), smoothstep(-26., -46., far0) * uFarTint * smoothstep(.25, .6, n1.g + .25));

  // ---- distant woodland: crowns seen from above, lit from the sun side
  float wood = smoothstep(2., 26., outside) * uWood;
  if (wood > .001) {
    vec2 cp = P / 120.; vec4 c0 = texture2D(uNoise, cp), c1 = texture2D(uNoise, rot2(P, .9) / 330.); vec2 so = normalize(uSunDir.xz) * .012; float c2 = texture2D(uNoise, cp + so).g; vec4 c3 = texture2D(uNoise, P / 26.);
    float hue = c1.b * .55 + c1.g * .45 + (c3.r - .5) * .35; vec3 cc = mix(cW1, cW2, smoothstep(.52, .60, hue)); cc = mix(cc, cW3, smoothstep(.63, .69, hue)); cc = mix(cc, cW1 * .8, smoothstep(.64, .68, c1.r));
    float li = clamp(.66 + (c0.g - c2) * 2.6 + (c3.g - .5) * .5, .3, 1.1); float fr = smoothstep(180., 800., dist); li = mix(li, .70 + (n1.g - .5) * .35, fr); cc = mix(cc, mix(cW1, cW2, .22 + .25 * smoothstep(.4, .7, c1.r)), fr * .9); col = mix(col, cc * li, wood); grassy *= 1. - wood; sheen *= 1. - wood; }

  // ---- bare rock and cliffs on steep faces
  float steep = 1. - vWN.y;
  float band = texture2D(uNoise, vec2(vWP.y * mix(.11, .021, smoothstep(60., 300., outside)) + n2.r * .10, P.x * .0004 + P.y * .0003)).r; band = smoothstep(.25, .75, band);
  vec3 rock = cRock * (.62 + .62 * band) * (.85 + .3 * n3.g);
  float rk = smoothstep(.26, .40, steep + (n2.g - .5) * .14) * step(A.z, -.6);
  col = mix(col, rock, rk); grassy *= 1. - rk;

  // ---- waste (desert floor)
  float ws = COV(B.y + jag * 4. + (n2.g - .5) * .9); float dout = smoothstep(-4., 14., outside) * uDesert; ws = max(ws, dout);
  vec3 waste = mix(cWaste, cWaste2, smoothstep(.3, .75, n1.r * .6 + n2.r * .5)); waste *= .86 + .28 * n3.g * n4.g * 1.6;
  waste = mix(waste, rock, max(smoothstep(.10, .22, steep), dout * smoothstep(9., 34., vWP.y)));
  col = mix(col, waste, ws); grassy *= 1. - ws;

  // ---- path
  float pt = COV(B.x + jag); col = mix(col, cPath * (.85 + .3 * n3.g), pt); grassy *= 1. - pt;

  // ---- first cut, fairway with mowing lanes
  float lane, lane2; vec3 Vd = normalize(vWP - uCam); vec2 vf = normalize(Vd.xz + 1e-4);
  float w1 = uMow.x; float cr = B.w / w1; float fl = max(fwidth(cr), .02);
  lane = smoothstep(-fl, fl, abs(fract(cr * .5) - .5) - .25) * 2. - 1.;
  vec2 q = rot2(P, uMow.z); float cq = q.x / w1; float fq = max(fwidth(cq), .02);
  lane2 = smoothstep(-fq, fq, abs(fract(cq * .5) - .5) - .25) * 2. - 1.;
  float pat = mix(lane, (lane + lane2) * .5, uMow.y);
  float cut1 = COV(A.x + 1.6 + jag * 2.);
  vec3 semi = mix(rough, cFair, .5) * (.9 + .14 * blade); col = mix(col, semi, cut1);
  float fw = COV(A.x + jag * .8);
  vec3 fair = mix(cFair, cFair2, n1.r * .7 + n2.g * .3);
  fair *= 1. + pat * uMow.w * (1. - smoothstep(.25, .6, fl));
  fair = mix(fair, cDry, uDry * .26 * smoothstep(.50, .85, n1.g * .6 + n2.r * .5));
  float fb = n4.a * .7 + n3.a * .3; fair *= mix(1., .87 + .30 * fb, midF);
  col = mix(col, fair, fw); sheen = mix(sheen, .55, fw);

  // ---- tee
  float te = COV(A.w + jag * .4); float tl = vWP.x / 1.3 + .5; float tf = max(fwidth(tl), .02);
  vec3 teeC = cTee * (1. + (smoothstep(-tf, tf, abs(fract(tl * .5) - .5) - .25) * 2. - 1.) * .05) * mix(1., .90 + .22 * fb, midF);
  float teC = COV(A.w + 1.1 + jag); col = mix(col, semi, teC * (1. - fw)); col = mix(col, teeC, te);

  // ---- fringe and green
  float fr = COV(A.y + 1.15 + jag * .6); col = mix(col, cFair * (.92 + .18 * fb), fr);
  float gr = COV(A.y + jag * .25);
  vec2 g1 = rot2(P, uMow.z + .5) / 1.25; vec2 gw = max(fwidth(g1), vec2(.02));
  float ga = smoothstep(-gw.x, gw.x, abs(fract(g1.x * .5) - .5) - .25) * 2. - 1.;
  float gb = smoothstep(-gw.y, gw.y, abs(fract(g1.y * .5) - .5) - .25) * 2. - 1.;
  float gfade = 1. - smoothstep(.3, .8, max(gw.x, gw.y));
  vec3 green = cGreen * (1. + (ga * .034 + gb * .022) * gfade) * (.965 + .07 * n2.r) * mix(1., .955 + .09 * n4.b, nearF);
  col = mix(col, green, gr); sheen = mix(sheen, .35, max(gr, te));

  // ---- bunker: grass lip, soft shaded rim, rake lines that follow the edge
  float bd = A.z + jag * .8;
  float lip = smoothstep(-.55, -.02, bd) * (1. - COV(bd)); col *= 1. - lip * .34;
  float sd = COV(bd);
  float rk1 = bd / .17 + n2.r * 1.5; float rf = 1. - smoothstep(.25, .7, fwidth(rk1));
  gSandN = cos(rk1 * 6.283) * rf * smoothstep(.25, .7, bd);
  vec3 sand = mix(cSand, cSand2, n2.g * .6 + n1.r * .3) * (.95 + .10 * (n4.b - .5) + gSandN * .035);
  sand *= mix(.62, 1., smoothstep(0., .55, bd));
  col = mix(col, sand, sd); grassy *= 1. - sd; sheen *= 1. - sd; gSand = sd;

  // ---- wet ground at the water's edge
  float wet = smoothstep(-1.4, .3, B.z + jag * 2.); col = mix(col, col * vec3(.52, .50, .46), wet * .85); grassy *= 1. - wet;

  // slope reader on the green
  if (uGrid > .001 && A.y > -1.) {
    vec2 sl = vWN.xz / vWN.y; float m = length(sl);
    vec2 c1 = P - uCup.xz; vec2 gl = abs(fract(c1 + .5) - .5); vec2 gp = max(fwidth(c1), vec2(.004));
    vec2 ln = 1. - smoothstep(gp * .6, gp * 1.7 + .006, gl);
    vec3 heat = mix(vec3(.93,1.,.97), mix(vec3(1.,.82,.35), vec3(1.,.36,.12), smoothstep(.035,.065,m)), smoothstep(.008,.032,m));
    vec2 ph = fract(c1 - uTime * .55 * sign(sl) + .5) - .5;
    vec2 pl = smoothstep(.17, .05, abs(ph)) * smoothstep(.004, .02, abs(sl));
    float li = max(ln.x * (.22 + pl.y * .9), ln.y * (.22 + pl.x * .9));
    col = mix(col, heat, li * uGrid * COV(A.y) * smoothstep(60., 25., dist));
  }
  diffuseColor.rgb = col; gGrassy = grassy; gSheen = sheen;
}
`;
const TERRAIN_NORMAL = /* glsl */`
{ vec2 dd = vec2(dFdx(gSandN), dFdy(gSandN)) * gSand; normal = normalize(normal - vec3(dd * .22, 0.)); }
`;
const TERRAIN_SUN = /* glsl */`{
  vec3 up = (viewMatrix * vec4(0.,1.,0.,0.)).xyz;
  vec3 gl = normalize(directLight.direction + up * .42);
  float flat0 = dot(up, gl); float nl = saturate(dot(geometryNormal, gl));
  nl = flat0 * pow(nl / flat0, 1.7);
  vec3 V = -geometryViewDir; float graz = pow(1. - saturate(dot(geometryViewDir, geometryNormal)), 3.);
  float into = pow(saturate(dot(normalize(V - up * dot(V, up)), normalize(directLight.direction - up * dot(directLight.direction, up)))), 3.);
  reflectedLight.directDiffuse += directLight.color * min(nl, 1.05) * BRDF_Lambert(diffuseColor.rgb);
  reflectedLight.directDiffuse += directLight.color * diffuseColor.rgb * vec3(1.05, 1.0, .55) * graz * into * gGrassy * gSheen * .22;
}`;

export function makeTerrainMaterial(theme, maps, withCup) {
  const C = (h) => ({ value: new THREE.Color(h) }), p = theme.ground;
  const uniforms = withCup ? makeTerrainMaterial.shared : (makeTerrainMaterial.shared = {});
  if (!withCup) Object.assign(uniforms, {
    uA: { value: maps.A }, uB: { value: maps.B },
    cFair: C(p.fair), cFair2: C(p.fair2), cRough: C(p.rough), cRough2: C(p.rough2), cGreen: C(p.green), cSand: C(p.sand), cSand2: C(p.sand2), cTee: C(p.tee), cPath: C(p.path), cWaste: C(p.waste), cWaste2: C(p.waste2), cDry: C(p.dry), cRock: C(p.rock), cUnder: C(p.under),
    uMow: { value: new THREE.Vector4(p.mowWidth, p.mowCross, p.mowAngle, p.mowContrast) }, uGrid: { value: 0 }, uDry: { value: p.dryness }, uCup: { value: new THREE.Vector3() }, uFarTint: { value: p.farTint }, uHalo: { value: 0 }, uWood: { value: p.wood ? 1 : 0 }, uDesert: { value: p.desert ? 1 : 0 }, cW1: C(p.wood?.[0] || 0), cW2: C(p.wood?.[1] || 0), cW3: C(p.wood?.[2] || 0),
  });
  return patch(new THREE.MeshLambertMaterial({ color: 0xffffff }), {
    key: 'terrain' + (withCup ? 'cup' : ''), baked: true, uniforms, fPars: TERRAIN_PARS,
    fColor: (withCup ? 'if (distance(vWP.xz, uCup.xz) < uCup.y) discard;' : '') + TERRAIN_COLOR, fNormal: TERRAIN_NORMAL, sun: TERRAIN_SUN,
  });
}

const idxCache = {};
function gridIndex(n) { // n cells + skirt ring
  if (idxCache[n]) return idxCache[n];
  const m = n + 3, a = [];
  for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) { const p = j * m + i; if ((i + j) & 1) a.push(p, p + m, p + 1, p + 1, p + m, p + m + 1); else a.push(p, p + m, p + m + 1, p, p + m + 1, p + 1); }
  return (idxCache[n] = new THREE.BufferAttribute(new Uint16Array(a), 1));
}

/** Builds the playable ground. Returns {group, matCup, chunkAt} */
export async function buildTerrain(hole, maps, theme, tier, budget) {
  const b = maps.b, H = hole.heightAt, CH = 48, pad = 3;
  const group = new THREE.Group(); group.name = 'terrain';
  const mat = makeTerrainMaterial(theme, maps, false), matCup = makeTerrainMaterial(theme, maps, true), shared = makeTerrainMaterial.shared;
  const x0 = Math.floor(b.x0 / CH) - pad, x1 = Math.ceil(b.x1 / CH) + pad, z0 = Math.floor(b.z0 / CH) - pad, z1 = Math.ceil(b.z1 / CH) + pad;
  const chunks = new Map(); const fine = tier === 'low' ? 48 : 64, mid = tier === 'low' ? 24 : 32;
  for (let cz = z0; cz < z1; cz++) for (let cx = x0; cx < x1; cx++) {
    const ox = cx * CH, oz = cz * CH;
    const inside = ox + CH > b.x0 && ox < b.x1 && oz + CH > b.z0 && oz < b.z1;
    let n = inside ? mid : 12;
    if (inside) { // refine where shapes are tight
      let m = -99; for (let j = 0; j <= 8; j++) for (let i = 0; i <= 8; i++) { const x = ox + i * 6, z = oz + j * 6; m = Math.max(m, maps.at(1, x, z), maps.at(2, x, z), maps.at(3, x, z)); }
      if (m > -5) n = fine;
      else { let e = 0; for (let k = 0; k < 24; k++) { const x = ox + ((k * 17) % 47), z = oz + ((k * 29) % 47), s = CH / n; e = Math.max(e, Math.abs((H(x, z) + H(x + s, z)) / 2 - H(x + s / 2, z)), Math.abs((H(x, z) + H(x, z + s)) / 2 - H(x, z + s / 2))); } if (e > .05) n = fine; }
    }
    const m = n + 3, s = CH / n, g = new Float32Array((m + 2) * (m + 2)); // heights with a border for normals
    const hx = (i) => ox + (i - 1) * s;
    for (let j = -1; j <= m; j++) for (let i = -1; i <= m; i++) g[(j + 1) * (m + 2) + i + 1] = H(ox + (i - 1) * s, oz + (j - 1) * s);
    const pos = new Float32Array(m * m * 3), nor = new Int8Array(m * m * 4);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) {
      const k = j * m + i, ci = Math.min(Math.max(i, 1), m - 2), cj = Math.min(Math.max(j, 1), m - 2), q = (cj + 1) * (m + 2) + ci + 1;
      const skirt = i !== ci || j !== cj;
      pos[k * 3] = hx(ci); pos[k * 3 + 1] = g[q] - (skirt ? .25 + s * .35 : 0); pos[k * 3 + 2] = oz + (cj - 1) * s;
      let nx = (g[q - 1] - g[q + 1]) / (2 * s), nz = (g[q - m - 2] - g[q + m + 2]) / (2 * s); const l = 127 / Math.hypot(nx, 1, nz);
      nor[k * 4] = nx * l; nor[k * 4 + 1] = l; nor[k * 4 + 2] = nz * l;
    }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); geo.setIndex(gridIndex(n)); geo.computeBoundingSphere(); geo.boundingBox = null;
    const mesh = new THREE.Mesh(geo, mat); mesh.receiveShadow = true; mesh.matrixAutoUpdate = false; mesh.userData.staticCaster = inside; group.add(mesh); chunks.set(cx + ',' + cz, mesh);
    await budget();
  }
  group.userData.box = { x0: x0 * CH, x1: x1 * CH, z0: z0 * CH, z1: z1 * CH };
  return { group, mat, matCup, setCup(x, y, z, r) { shared.uCup.value.set(x, r, z); for (const c of chunks.values()) c.material = mat; for (const [dx, dz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const c = chunks.get(Math.floor((x + dx * .2) / CH) + ',' + Math.floor((z + dz * .2) / CH)); if (c) c.material = matCup; } },
    uniforms: shared, dispose() { chunks.forEach((c) => c.geometry.dispose()); mat.dispose(); matCup.dispose(); } };
}

/** Ring of far country that meets the playable box exactly and rolls into the theme's horizon. */
export function buildFar(hole, theme, box, mat) {
  const cx = (box.x0 + box.x1) / 2, cz = (box.z0 + box.z1) / 2, hw = (box.x1 - box.x0) / 2 - .5, hd = (box.z1 - box.z0) / 2 - .5;
  const N = 360, R = 24, pos = [], nor = [], idx = []; const far = theme.farHeight;
  const P = (i, r) => { const a = i / N * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); const k = 1 / Math.max(Math.abs(c) / hw, Math.abs(s) / hd); const e = Math.pow(r / R, 2.1) * 2600; const rad = k + e; const x = cx + c * rad, z = cz + s * rad; const t = Math.min(1, e / 170), u = t * t * (3 - 2 * t); let base = hole.heightAt(cx + c * k, cz + s * k); if (r === 0) base -= .6; return [x, base * (1 - u) + far(x - cx, z - cz, e, a, base) * u, z]; };
  for (let r = 0; r <= R; r++) for (let i = 0; i <= N; i++) pos.push(...P(i, r));
  for (let r = 0; r < R; r++) for (let i = 0; i < N; i++) { const p = r * (N + 1) + i; idx.push(p, p + 1, p + N + 1, p + 1, p + N + 2, p + N + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  if (g.attributes.normal.getY(0) < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i]; idx[i] = idx[i + 1]; idx[i + 1] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  const m = new THREE.Mesh(g, mat); m.name = 'far'; m.frustumCulled = false; return m;
}

// ---------- water ----------
export const waterU = { uRefl: { value: null }, uReflOn: { value: 0 }, uReflM: { value: new THREE.Matrix4() }, uReflY: { value: 0 } };
export function makeWaterMaterial(theme, sea) {
  const w = theme.water, C = (h) => ({ value: new THREE.Color(h) });
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: true,
    uniforms: Object.assign({ cDeep: C(sea ? w.seaDeep : w.deep), cShal: C(sea ? w.seaShallow : w.shallow), cFoam: C(0xffffff), uSea: { value: sea ? 1 : 0 }, uChop: { value: sea ? 1.0 : w.chop } }, waterU, U),
    vertexShader: /* glsl */`varying vec3 vW; varying vec4 vR; uniform mat4 uReflM; void main(){ vec4 w = modelMatrix * vec4(position,1.); vW = w.xyz; vR = uReflM * w; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`
      precision highp float; precision highp sampler2D;
      ${GLSL_ATMO} ${GLSL_HEIGHT}
      uniform sampler2D uNoise, uRefl, uBake; uniform float uReflOn, uSea, uChop, uBakeOn, uReflY; uniform vec3 cDeep, cShal, cFoam, uWind;
      varying vec3 vW; varying vec4 vR;
      vec2 wn(vec2 p, vec2 v, float s){ vec2 q = p * s + v * uTime; float e = 1./256.; float a = texture2D(uNoise, q).r; return vec2(texture2D(uNoise, q + vec2(e*2.,0.)).r - a, texture2D(uNoise, q + vec2(0.,e*2.)).r - a); }
      void main(){
        vec3 V = vW - uCam; float d = length(V); V /= d;
        vec2 uv = (vW.xz - uBounds.xy) / uBounds.zw; bool in0 = all(greaterThan(uv, vec2(0.))) && all(lessThan(uv, vec2(1.)));
        float gh = in0 ? groundH(vW.xz) : vW.y - 4.; float dep = max(vW.y - gh, 0.);
        float cal = uChop * (1. / (1. + d * mix(.022, .006, uSea)));
        vec2 n = wn(vW.xz, uWind.xy * .006, .021) * 3.2 + wn(vW.zx, vec2(-.011,.008), .067) * 1.7 + wn(vW.xz, vec2(.02,-.016), .21) * .8;
        n *= cal * 1.5;
        vec3 N = normalize(vec3(-n.x, 1., -n.y));
        float fr = .025 + .975 * pow(1. - max(dot(-V, N), 0.), 5.); fr = min(fr, .92);
        vec3 R = reflect(V, N); R.y = abs(R.y); vec3 sky = skyGrad(R);
        if (uReflOn > .5 && abs(vW.y - uReflY) < .05) { vec2 r = vR.xy / vR.w + n * vec2(.35, .55) * min(1., 18. / d + .25); vec4 rc = texture2D(uRefl, clamp(r, .002, .998)); sky = mix(sky, rc.rgb, rc.a); }
        float sh = 1.; if (uBakeOn > .5 && in0) sh = texture2D(uBake, uv).r;
        vec3 body = mix(cShal, cDeep, 1. - exp(-dep * mix(.95, .55, uSea))) * (.55 + .45 * sh);
        vec3 col = mix(body, sky, fr);
        vec3 H = normalize(uSunDir - V); float sp = pow(max(dot(N, H), 0.), mix(420., 160., uSea)); col += uSunCol * sp * 1.6 * sh;
        // shoreline: a thin moving lace of foam, broad only on the sea
        float fn = texture2D(uNoise, vW.xz * .11 + uWind.xy * uTime * .01).g; float fn2 = texture2D(uNoise, vW.xz * .45).g;
        float wav = uSea * (.5 + .5 * sin(uTime * .8 - dep * 5. + fn * 7.));
        float foam = smoothstep(.10 + .85 * wav * uSea, .0, dep) * smoothstep(.28, .62, fn2 + .28 * wav + .10) * (.35 + .65 * uSea);
        float caps = uSea * smoothstep(.70, .86, fn * .6 + texture2D(uNoise, vW.xz * vec2(.03,.05) + uTime * .012).g * .55) * exp(-d * .004) * .5;
        col = mix(col, cFoam * (.62 + .38 * sh) , clamp(max(foam, caps), 0., .9));
        col = atmosphere(col, vW);
        float a = clamp(smoothstep(0., .30, dep) * .72 + .28 * smoothstep(0.,.05,dep) + foam, 0., 1.);
        gl_FragColor = vec4(col, mix(a, 1., smoothstep(30., 140., d) * step(.02, dep)));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
