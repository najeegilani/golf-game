// Course ground truth. Pure JS (no three.js, no DOM). Physics AND graphics must both read the ground
// from here so the ball always sits on the grass that is drawn.
// World: metres, y up, main tee at (0,0), play goes toward -z, +x is right.
// edge() is a signed distance: NEGATIVE inside, positive outside, 1e6 when nothing is near.
// Hole specs are authored as (x, d) with d = metres forward from the tee, so z = -d.

import { layPath } from './router.js';
import { makeScene } from './scene.js';

export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const smoother = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };

export function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function hash(str) { let h = 2166136261; for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

// Gradient noise, about -1..1, smooth second derivatives so slopes never crease.
export function makeNoise(seed) {
  const r = rng(seed), gx = new Float32Array(256), gy = new Float32Array(256), p = new Uint8Array(512);
  for (let i = 0; i < 256; i++) { const a = r() * TAU; gx[i] = Math.cos(a); gy[i] = Math.sin(a); p[i] = i; }
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0, t = p[i]; p[i] = p[j]; p[j] = t; }
  for (let i = 0; i < 256; i++) p[256 + i] = p[i];
  return (x, y) => {
    const xf = Math.floor(x), yf = Math.floor(y), X = xf & 255, Y = yf & 255, u = x - xf, v = y - yf;
    const fu = u * u * u * (u * (u * 6 - 15) + 10), fv = v * v * v * (v * (v * 6 - 15) + 10);
    const a = p[p[X] + Y], b = p[p[X + 1] + Y], c = p[p[X] + Y + 1], d = p[p[X + 1] + Y + 1];
    const n0 = gx[a] * u + gy[a] * v, n1 = gx[b] * (u - 1) + gy[b] * v;
    const n2 = gx[c] * u + gy[c] * (v - 1), n3 = gx[d] * (u - 1) + gy[d] * (v - 1);
    const i0 = n0 + (n1 - n0) * fu, i1 = n2 + (n3 - n2) * fu;
    return (i0 + (i1 - i0) * fv) * 1.5;
  };
}

// ---------- shapes ----------
// {blob:[x,d,rx,rd,rotDeg], wob, seed} | {path:[[x,d,halfWidth]...]} | {poly:[[x,d]...]}
function catmull(pts, closed, step) {
  const n = pts.length, k = pts[0].length, out = [];
  const at = i => closed ? pts[(i + n) % n] : pts[clamp(i, 0, n - 1)];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), e = at(i + 2);
    const m = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step));
    for (let j = 0; j < m; j++) {
      const t = j / m, t2 = t * t, t3 = t2 * t, q = [];
      for (let w = 0; w < k; w++) q.push(0.5 * (2 * b[w] + (c[w] - a[w]) * t + (2 * a[w] - 5 * b[w] + 4 * c[w] - e[w]) * t2 + (3 * b[w] - a[w] - 3 * c[w] + e[w]) * t3));
      out.push(q);
    }
  }
  if (!closed) out.push(pts[n - 1].slice());
  return out;
}

function buildShape(s, seed) {
  if (s.path) {
    let ctl = s.path.map(p => [p[0], -p[1], p[2]]);
    if (s.runs) { // streams and gorges carry on past the hole instead of stopping in view
      const tail = (a, b, sg) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l; return [1, 2, 3].map(i => { const w = sg * [14, -10, 18][i - 1]; return [b[0] + ux * 90 * i - uz * w, b[1] + uz * 90 * i + ux * w, b[2]]; }); };
      const n = ctl.length; ctl = tail(ctl[1], ctl[0], 1).reverse().concat(ctl, tail(ctl[n - 2], ctl[n - 1], -1));
    }
    const c = catmull(ctl, false, s.step || 9);
    const n = c.length, f = new Float64Array(n * 3);
    c.forEach((p, i) => { f[i * 3] = p[0]; f[i * 3 + 1] = p[1]; f[i * 3 + 2] = Math.max(0.6, p[2]); });
    const L = [], R = [];
    for (let i = 0; i < n; i++) {
      const a = c[Math.max(0, i - 1)], b = c[Math.min(n - 1, i + 1)], w = f[i * 3 + 2];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
      L.push([c[i][0] + dz * w, c[i][1] - dx * w]); R.push([c[i][0] - dz * w, c[i][1] + dx * w]);
      if (i === n - 1) for (let k = 1; k < 6; k++) { const g = Math.PI * k / 6; L.push([c[i][0] + dz * w * Math.cos(g) + dx * w * Math.sin(g), c[i][1] - dx * w * Math.cos(g) + dz * w * Math.sin(g)]); }
      if (i === 0) for (let k = 5; k > 0; k--) { const g = Math.PI * k / 6; R.unshift([c[i][0] - dz * w * Math.cos(g) - dx * w * Math.sin(g), c[i][1] + dx * w * Math.cos(g) - dz * w * Math.sin(g)]); }
    }
    const poly = L.concat(R.reverse());
    return finish({ poly, sd: (x, z) => sdPath(f, n, x, z) });
  }
  let pts;
  if (s.blob) {
    const [x, d, rx, rd, rot = 0] = s.blob, wob = s.wob ?? 0.12, r = rng(s.seed ?? seed);
    const p2 = r() * TAU, p3 = r() * TAU, p4 = r() * TAU, a = rot * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a);
    const m = Math.max(rx, rd) > 25 ? 40 : Math.max(rx, rd) > 9 ? 30 : 20; pts = [];
    for (let i = 0; i < m; i++) {
      const t = i / m * TAU, k = 1 + wob * (0.6 * Math.sin(2 * t + p2) + 0.7 * Math.sin(3 * t + p3) + 0.25 * Math.sin(5 * t + p4));
      const u = Math.cos(t) * rx * k, v = Math.sin(t) * rd * k;
      pts.push([x + u * ca + v * sa, -(d - u * sa + v * ca)]); // positive rot turns clockwise seen from above
    }
  } else pts = catmull(s.poly.map(p => [p[0], -p[1]]), true, s.step || 10);
  const n = pts.length, f = new Float64Array(n * 2);
  pts.forEach((p, i) => { f[i * 2] = p[0]; f[i * 2 + 1] = p[1]; });
  return finish({ poly: pts, sd: (x, z) => sdPoly(f, n, x, z) });
}
function finish(o) {
  let a = 1e9, b = -1e9, c = 1e9, d = -1e9, cx = 0, cz = 0;
  for (const [x, z] of o.poly) { a = Math.min(a, x); b = Math.max(b, x); c = Math.min(c, z); d = Math.max(d, z); cx += x; cz += z; }
  o.box = [a, b, c, d]; o.cx = cx / o.poly.length; o.cz = cz / o.poly.length; return o;
}
function sdPoly(f, n, x, z) {
  let best = 1e18, inside = false;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const ax = f[j * 2], az = f[j * 2 + 1], bx = f[i * 2], bz = f[i * 2 + 1], ex = bx - ax, ez = bz - az, px = x - ax, pz = z - az;
    let t = (px * ex + pz * ez) / (ex * ex + ez * ez || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = px - ex * t, qz = pz - ez * t, q = qx * qx + qz * qz; if (q < best) best = q;
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) inside = !inside;
  }
  const r = Math.sqrt(best); return inside ? -r : r;
}
function sdPath(f, n, x, z) {
  let best = 1e18;
  for (let i = 0; i < n - 1; i++) {
    const k = i * 3, ax = f[k], az = f[k + 1], ex = f[k + 3] - ax, ez = f[k + 4] - az, px = x - ax, pz = z - az;
    let t = (px * ex + pz * ez) / (ex * ex + ez * ez || 1); t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = px - ex * t, qz = pz - ez * t, q = Math.sqrt(qx * qx + qz * qz) - (f[k + 2] + (f[k + 5] - f[k + 2]) * t); if (q < best) best = q;
  }
  return best;
}

// Smooth height profile through [d,h] pairs (monotone cubic: no overshoot).
function profile(pts) {
  if (!pts || !pts.length) return () => 0;
  const n = pts.length, m = new Array(n).fill(0), s = [];
  for (let i = 0; i < n - 1; i++) s.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 1; i < n - 1; i++) m[i] = s[i - 1] * s[i] <= 0 ? 0 : 2 / (1 / s[i - 1] + 1 / s[i]);
  return d => {
    if (d <= pts[0][0]) return pts[0][1]; if (d >= pts[n - 1][0]) return pts[n - 1][1];
    let i = 0; while (d > pts[i + 1][0]) i++;
    const h = pts[i + 1][0] - pts[i][0], t = (d - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return pts[i][1] * (2 * t3 - 3 * t2 + 1) + m[i] * h * (t3 - 2 * t2 + t) + pts[i + 1][1] * (3 * t2 - 2 * t3) + m[i + 1] * h * (t3 - t2);
  };
}

const THEMES = {
  links:  { noise: [2.6, 46, 0.8, 15], fwNoise: 0.38, deep: 15, waterKind: 'sea' },
  pines:  { noise: [2.2, 62, 0.35, 19], fwNoise: 0.45, deep: 13, waterKind: 'lake' },
  mesa:   { noise: [2.4, 58, 0.5, 17], fwNoise: 0.4, deep: 9, waterKind: 'oasis' },
  tropic: { noise: [2.2, 52, 0.45, 16], fwNoise: 0.4, deep: 12, waterKind: 'sea' },
  alpine: { noise: [3, 60, 0.5, 18], fwNoise: 0.5, deep: 6, wide: 0.86, waterKind: 'lake' },
  garden: { noise: [1.7, 48, 0.35, 16], fwNoise: 0.4, deep: 6, wide: 0.82, small: 0.9, waterKind: 'pond' },
};

// Simple cylinders the ball can hit: [radius, height]. Bridges, walls and arches stay visual only.
const PROPS = {
  chapel: [5, 7], lighthouse: [3.2, 20], hoodoo: [2, 9], boulder: [2, 2.6], boathouse: [4, 5],
  clubhouse: [10, 8], starterhut: [2.4, 3.6], scoreboard: [2.4, 5], grandstand: [6, 6], tvtower: [1.6, 9], outcrop: [3, 2.4],
  cottage: [4.6, 5], windmill: [3.4, 11], castle: [9, 13], cabin: [4.4, 5], mill: [5.2, 7], ranch: [6.5, 5], watertower: [2.6, 11], windpump: [1.2, 11],
  hut: [3.6, 4.5], chalet: [5.4, 7], belltower: [2.6, 17], haystack: [1.5, 2.6], teahouse: [4.6, 5], pagoda: [4.4, 18],
  standingstones: [7.5, 4.6], wreck: [8.5, 8], firetower: [2.6, 16], headframe: [4, 13], lookout: [2.6, 13], redgate: [5, 7.6],
};
// Buildings collide as boxes [width, depth, height], turned by rot; `solid` stays as the circle that keeps trees and paths away.
const VIEW = { wreck: 1, mill: 1, castle: 1, watertower: 1, windmill: 1, pagoda: 1, belltower: 1, chalet: 1, cabin: 1 };
const SITE = { standingstones: 1, firetower: 1, headframe: 1, lookout: 1, redgate: 1 }; // open structures that still need level ground
const BOX = { clubhouse: [24, 12, 7.5], starterhut: [3.2, 3.2, 3.4], grandstand: [13, 6, 4.5], cottage: [9, 5.6, 5.2], cabin: [8, 6.4, 5.2], mill: [9, 7, 7.5], ranch: [13, 8, 4.8], hut: [6, 5, 4], chalet: [10, 8, 6.8], belltower: [4.4, 4.4, 17], teahouse: [8, 6, 4.6], pagoda: [7.5, 7.5, 18], castle: [15, 15, 12], scoreboard: [4.6, 0.7, 4.2], boathouse: [6.6, 8.6, 4.8] };

const FAR = 1e6, TILE = 12;

export function compileHole(spec, themeId) {
  const T = THEMES[themeId], seed = spec.seed ?? hash(spec.id), n1 = makeNoise(seed), n2 = makeNoise(seed + 77);
  const line = catmull(spec.line.map(p => [p[0], -p[1]]), false, 10);
  const lf = new Float64Array(line.length * 3); line.forEach((p, i) => { lf[i * 3] = p[0]; lf[i * 3 + 1] = p[1]; });
  const corridor = spec.corridor || 62;
  const routeDist = (x, z) => sdPath(lf, line.length, x, z);
  let k = seed;
  const mk = (list, reach) => (list || []).map(s => { const o = buildShape(s.path && (s.flow || s.floor != null) ? { runs: true, ...s } : s, ++k); o.spec = s; o.reach = reach(s); return o; });

  const fairways = mk(T.wide ? (spec.fairways || []).map(f => f.path ? { ...f, path: f.path.map(p => [p[0], p[1], p[2] * T.wide]) } : f) : spec.fairways, () => 60);
  const plats = mk(spec.plats, s => (s.wall ?? 14) + 1);
  const waters = mk(spec.waters, s => Math.max(s.bank ?? 9, 2) + 1);
  const chasms = mk(spec.chasms, s => (s.wall ?? 9) + 1);
  const wastes = mk(spec.wastes, () => 6); // lava rivers and sand washes
  const greens = mk((spec.greens || [spec.green]).map(g => T.small && g.blob ? { ...g, blob: [g.blob[0], g.blob[1], g.blob[2] * T.small, g.blob[3] * T.small, g.blob[4]] } : g), s => 40);
  const bunkers = mk(spec.bunkers, () => 5);
  // Forward tees step aside so that nothing but the hole sits in front of the back tee.
  const T0 = (spec.tees || [])[0], A0 = line[Math.min(6, line.length - 1)];
  const teeSpots = (spec.tees || []).map((t, i) => {
    if (!i) return t;
    const yw = Math.atan2(A0[0] - T0[0], -(A0[1] + T0[1])), c = Math.cos(yw), s = Math.sin(yw), dx = t[0] - T0[0], dd = t[1] - T0[1], side = dx * c - dd * s, fwd = dx * s + dd * c;
    if (Math.abs(side) >= 12) return t;
    for (const want of i % 2 ? [14, -14] : [-15, 15]) { const x = T0[0] + fwd * s + want * c, d = T0[1] + fwd * c - want * s; if (waters.every(w => w.sd(x, -d) > 13) && chasms.every(w => w.sd(x, -d) > 13)) return [x, d, ...t.slice(2)]; }
    return t;
  });
  // Tee boxes square up to the shot: the green on a par 3, otherwise the route 200 m on.
  let aim = line[line.length - 1];
  if (spec.par > 3) for (let i = 1, run = 0; i < line.length; i++) { run += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]); if (run >= 200) { aim = line[i]; break; } }
  const tees = teeSpots.map((t, i) => {
    const x = t[0], z = -t[1], yaw = t[2] != null ? t[2] * Math.PI / 180 : Math.atan2(aim[0] - x, -(aim[1] - z));
    const hw = 3.6, hl = 5.2, c = Math.cos(yaw), s = Math.sin(yaw);
    const cor = [[-hw, -hl], [hw, -hl], [hw, hl], [-hw, hl]].map(([u, v]) => [x + u * c + v * s, z + u * s - v * c]);
    const o = finish({ poly: cor }); o.x = x; o.z = z; o.yaw = yaw; o.fall = t[4] || 11; o.reach = 14; o.spec = { lift: t[3] ?? [2.2, 1.2, 0.4][i] ?? 0.4 };
    o.sd = (px, pz) => { const dx = px - x, dz = pz - z, u = Math.abs(dx * c + dz * s) - hw + 0.8, v = Math.abs(dx * s - dz * c) - hl + 0.8; return Math.hypot(Math.max(u, 0), Math.max(v, 0)) + Math.min(Math.max(u, v), 0) - 0.8; };
    return o;
  });

  // bounds: everything the player can see up close
  const bounds = { minX: 1e9, maxX: -1e9, minZ: 1e9, maxZ: -1e9 };
  const grow = (x, z, m) => { bounds.minX = Math.min(bounds.minX, x - m); bounds.maxX = Math.max(bounds.maxX, x + m); bounds.minZ = Math.min(bounds.minZ, z - m); bounds.maxZ = Math.max(bounds.maxZ, z + m); };
  line.forEach(p => grow(p[0], p[1], corridor + 18)); tees.forEach(t => grow(t.x, t.z, 34));
  for (const q in bounds) bounds[q] = Math.round(bounds[q]);

  // tile index: which shapes matter near a point
  const x0 = bounds.minX - 60, z0 = bounds.minZ - 60, nx = Math.ceil((bounds.maxX + 60 - x0) / TILE), nz = Math.ceil((bounds.maxZ + 60 - z0) / TILE);
  // buildings stand on level ground
  const pads = (spec.props || []).filter(p => BOX[p[0]] || p[0] === 'windmill' || p[0] === 'watertower' || SITE[p[0]]).filter(p => !(p[5] && p[5].afloat) && p[0] !== 'boathouse').map(([kind, x, d, , sc = 1]) => { const r = PROPS[kind][0] * sc + 1, z = -d; return { x, z, reach: 9, box: [x - r, x + r, z - r, z + r], sd: (a, b) => Math.hypot(a - x, b - z) - r }; });
  const groups = { wastes, pads, fairways, plats, waters, chasms, greens, bunkers, tees }, idx = {}, EMPTY = [];
  const index = g => {
    const cells = idx[g] = new Array(nx * nz).fill(EMPTY);
    for (const s of groups[g]) for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const cx = x0 + (i + 0.5) * TILE, cz = z0 + (j + 0.5) * TILE, m = s.reach + TILE * 0.72, b = s.box;
      if (cx < b[0] - m || cx > b[1] + m || cz < b[2] - m || cz > b[3] + m) continue;
      if (s.sd(cx, cz) < m) { const q = j * nx + i; if (cells[q] === EMPTY) cells[q] = []; cells[q].push(s); }
    }
  };
  idx.paths = new Array(nx * nz).fill(EMPTY); Object.keys(groups).forEach(index);
  const cellOf = (x, z) => clamp(Math.floor((z - z0) / TILE), 0, nz - 1) * nx + clamp(Math.floor((x - x0) / TILE), 0, nx - 1);
  const near = (g, x, z, q) => { let m = FAR; const l = idx[g][q]; for (let i = 0; i < l.length; i++) { const v = l[i].sd(x, z); if (v < m) m = v; } return m; };

  const prof = profile(spec.elev), N = spec.noise || T.noise, amp = spec.noiseAmp ?? 1;
  const hills = (spec.hills || []).map(([x, d, h, rx, rd = rx, rot = 0]) => { const a = rot * Math.PI / 180; return { x, z: -d, h, rx, rd, c: Math.cos(a), s: Math.sin(a), m: 9 * Math.max(rx, rd) ** 2 }; });
  const baseAt = (x, z, fw) => {
    let h = prof(-z);
    for (let i = 0; i < hills.length; i++) {
      const b = hills[i], dx = x - b.x, dz = z - b.z; if (dx * dx + dz * dz > b.m) continue;
      const u = (dx * b.c + dz * b.s) / b.rx, v = (-dx * b.s + dz * b.c) / b.rd, e = u * u + v * v; if (e < 9) h += b.h * (Math.exp(-e) - 0.000123);
    }
    const damp = lerp(T.fwNoise, 1, smooth(-4, 22, fw));
    return h + amp * damp * (N[0] * n1(x / N[1] + 9.3, z / N[1] - 4.1) + N[2] * damp * n2(x / N[3], z / N[3]));
  };

  function ground(x, z, q) { // land before greens, tees and bunkers
    let h = baseAt(x, z, near('fairways', x, z, q));
    let l = idx.plats[q];
    for (let i = 0; i < l.length; i++) { const s = l[i], w = s.spec.wall ?? 14, v = s.sd(x, z); if (v < w) { const t = 1 - smooth(0, w, v); h = lerp(h, s.spec.h + (h - prof(-z)) * (s.spec.keep ?? 0.35), t); } }
    l = idx.pads[q];
    for (let i = 0; i < l.length; i++) { const s = l[i], v = s.sd(x, z); if (v < 9 && s.h != null) h = lerp(h, s.h, 1 - smooth(0, 9, v)); }
    l = idx.chasms[q];
    for (let i = 0; i < l.length; i++) { const s = l[i], w = s.spec.wall ?? 9, v = s.sd(x, z); if (v < 0) h = lerp(h, s.spec.floor + n1(x / 14, z / 14) * 1.6, smoother(0, w, -v)); }
    l = idx.waters[q];
    for (let i = 0; i < l.length; i++) {
      const s = l[i], b = s.spec.bank ?? 9, v = s.sd(x, z); if (v > b) continue;
      const lv = s.spec.level;
      if (v > 0) { const t = 1 - v / b; h = lerp(h, lv + 0.06, s.spec.cliff ? t * t * t * t * t : t * t * (3 - 2 * t)); }
      else h = lv + 0.06 - Math.min(s.spec.depth ?? 2.4, -v * (s.spec.cliff ? 1.6 : 0.42));
    }
    return h;
  }

  for (const p of pads) p.h = ground(p.x, p.z, cellOf(p.x, p.z));

  // Greens: a designed putting surface that melts into the land around it.
  greens.forEach((g, gi) => {
    const s = g.spec; g.gx = s.blob ? s.blob[0] : g.cx; g.gz = s.blob ? -s.blob[1] : g.cz;
    g.h = s.h ?? ground(g.gx, g.gz, cellOf(g.gx, g.gz)) + (s.lift || 0);
    const ta = (s.tilt ? s.tilt[0] : 180) * Math.PI / 180, tp = (s.tilt ? s.tilt[1] : 1.5) / 100;
    // tilt [deg,pct]: the direction water runs. 0 = away from the tee, 90 = right, 180 = back to the tee.
    g.tx = -Math.sin(ta) * tp; g.tz = Math.cos(ta) * tp;
    g.feat = (s.tiers || []).map(([ox, od, deg, h, w0 = 5, w = w0 * 1.25]) => { const a = deg * Math.PI / 180; return { tier: 1, x: g.gx + ox, z: g.gz - od, ax: Math.sin(a), az: -Math.cos(a), h, w }; })
      .concat((s.bumps || []).map(([ox, od, h, r]) => ({ x: g.gx + ox, z: g.gz - od, h, r })));
    g.bowl = s.bowl || 0; g.apron = s.apron ?? 16; g.reach = Math.max(g.apron + 3, 12);
    g.surf = (x, z) => {
      const dx = x - g.gx, dz = z - g.gz; let h = g.h + dx * g.tx + dz * g.tz + 0.03 * n2(x / 8, z / 8) + g.bowl * (dx * dx + dz * dz) / 200;
      for (const f of g.feat) if (f.tier) h += f.h * smoother(-f.w / 2, f.w / 2, (x - f.x) * f.ax + (z - f.z) * f.az); else h += f.h * Math.exp(-((x - f.x) ** 2 + (z - f.z) ** 2) / (f.r * f.r));
      return h;
    };
  });
  tees.forEach(t => { t.h = ground(t.x, t.z, cellOf(t.x, t.z)) + 0.35 + t.spec.lift; });

  function heightAt(x, z) {
    const q = cellOf(x, z); let h = ground(x, z, q), gsd = FAR;
    let l = idx.greens[q];
    for (let i = 0; i < l.length; i++) { const g = l[i], v = g.sd(x, z); if (v < gsd) gsd = v; if (v < g.apron) h = lerp(g.surf(x, z), h, smoother(1.2, g.apron, v)); }
    l = idx.tees[q];
    if (l.length) { // neighbouring pads share the ground between them, and each pad itself stays dead flat
      let sw = 0, sh = 0, k = 0;
      for (let i = 0; i < l.length; i++) { const t = l[i], v = t.sd(x, z); if (v >= t.fall) continue; const a = 1 - smooth(0.4, t.fall, v), u = Math.max(v - 0.3, 1e-4), w = a / (u * u); sw += w; sh += w * t.h; if (a > k) k = a; }
      if (k > 0) h = lerp(h, sh / sw, k);
    }
    l = idx.bunkers[q];
    for (let i = 0; i < l.length; i++) {
      const s = l[i], v = s.sd(x, z), D = s.spec.depth ?? 1.1, lip = s.spec.pot ? 1.5 : 3; if (v > 3.5) continue;
      const keep = smooth(0, 2.5, gsd); // a bunker never eats the putting surface
      if (v < 0) h -= keep * D * smooth(0, lip, -v); 
      h += keep * 0.16 * (s.spec.pot ? 1.8 : 1) * Math.exp(-((v - 0.7) * (v - 0.7)) / 0.9);
    }
    return h;
  }
  function normalAt(x, z, out) {
    const e = 0.2, dx = (heightAt(x + e, z) - heightAt(x - e, z)) / (2 * e), dz = (heightAt(x, z + e) - heightAt(x, z - e)) / (2 * e), l = 1 / Math.sqrt(dx * dx + dz * dz + 1);
    out = out || { x: 0, y: 0, z: 0 }; out.x = -dx * l; out.y = l; out.z = -dz * l; return out;
  }
  function waterLevelAt(x, z) {
    const l = idx.waters[cellOf(x, z)]; let r = null;
    for (let i = 0; i < l.length; i++) if (l[i].sd(x, z) < 1.5 && (r === null || l[i].spec.level > r)) r = l[i].spec.level;
    return r;
  }
  const kindMap = { fairway: 'fairways', green: 'greens',  bunker: 'bunkers', water: 'waters', tee: 'tees', chasm: 'chasms', path: 'paths' };
  // Signed distance in metres: negative inside. Accurate near the edge, 1e6 when nothing is near.
  function edge(x, z, kind) {
    if (kind === 'ob') return corridor - routeDist(x, z);
    if (kind === 'fringe') return near('greens', x, z, cellOf(x, z)) - 1.4;
    if (kind === 'waste' && wastes.length) return near('wastes', x, z, cellOf(x, z));
    if (kind === 'waste') return themeId === 'mesa' ? (spec.skirt ?? 6) - Math.min(near('fairways', x, z, cellOf(x, z)), near('greens', x, z, cellOf(x, z)) - 6) : FAR;
    return kindMap[kind] ? near(kindMap[kind], x, z, cellOf(x, z)) : FAR;
  }
  function surfaceAt(x, z) {
    const q = cellOf(x, z), g = near('greens', x, z, q);
    if (g < 0) return 'green';
    if (near('tees', x, z, q) < 0) return 'tee';
    if (idx.waters[q].length) { const w = waterLevelAt(x, z); if (w !== null && heightAt(x, z) < w) return 'water'; }
    if (idx.chasms[q].length && near('chasms', x, z, q) < -1.5) return 'hazard';
    if (near('bunkers', x, z, q) < 0) return 'bunker';
    if (g < 1.4) return 'fringe';
    const f = near('fairways', x, z, q);
    if (f < 0) return 'fairway';
    if (near('wastes', x, z, q) < 0) return 'waste';
    if (near('paths', x, z, q) < 0) return 'path';
    if (routeDist(x, z) > corridor) return 'ob';
    const s = Math.min(f, g - 6), dd = spec.deep ?? T.deep;
    if (themeId === 'mesa' && s > (spec.skirt ?? 6)) return 'waste';
    return s > dd ? 'deep' : s < 1.8 ? 'semi' : 'rough';
  }

  const hole = {
    id: spec.id, name: spec.name, par: spec.par, si: spec.si || 0, tip: spec.tip || '', theme: themeId, seed,
    line, bounds, corridor,
    tees: tees.map((t, i) => ({ id: ['back', 'middle', 'front'][i] || 'tee' + i, x: t.x, z: t.z, y: t.h, yaw: t.yaw })), teePads: tees.map(t => t.poly),
    fairways: fairways.map(s => s.poly), bunkers: bunkers.map(s => s.poly), greens: greens.map(s => s.poly),
    waters: waters.map(s => ({ poly: s.poly, level: s.spec.level, kind: s.spec.kind || T.waterKind, flow: s.spec.flow || 0 })),
    chasms: chasms.map(s => ({ poly: s.poly, floor: s.spec.floor })),
    heightAt, normalAt, surfaceAt, waterLevelAt, edge, routeDist,
  };
  const g0 = greens[0];
  hole.green = { x: g0.gx, z: g0.gz, y: g0.h, r: g0.poly.reduce((a, p) => a + Math.hypot(p[0] - g0.gx, p[1] - g0.gz), 0) / g0.poly.length };
  // Pins: authored spots, then moved to the nearest fair ground (3 m from the edge, gentle slope, and
  // no steeper face within a putt's tap-in distance). They are listed from easy to hard.
  hole.pins = []; const nn = { x: 0, y: 0, z: 0 };
  const slope = (x, z) => { normalAt(x, z, nn); return Math.hypot(nn.x, nn.z) / nn.y; };
  const fair = (x, z) => g0.sd(x, z) < -3 && slope(x, z) < 0.028 && slope(x + 0.9, z) < 0.034 && slope(x - 0.9, z) < 0.034 && slope(x, z + 0.9) < 0.034 && slope(x, z - 0.9) < 0.034 && hole.pins.every(p => Math.hypot(p.x - x, p.z - z) > 3.5);
  for (const [ox, od] of spec.pins || [[0, 0]]) {
    const x = g0.gx + ox, z = g0.gz - od; let hit = null;
    for (let r = 0; r < 14 && !hit; r += 0.6) for (let a = 0; a < 16; a++) { const px = x + r * Math.cos(a / 16 * TAU), pz = z + r * Math.sin(a / 16 * TAU); if (fair(px, pz)) { hit = [px, pz]; break; } }
    if (hit) hole.pins.push({ x: hit[0], z: hit[1], level: Math.min(3, hole.pins.length + 1) });
  }
  hole.winds = (spec.winds || [[0, 0]]).map(([speed, deg]) => ({ speed, dir: deg * Math.PI / 180 }));
  hole.length = Math.round(line.reduce((a, p, i) => i ? a + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0, 0));
  // rot may be a number (degrees) or a spot [x, d] that the front of the building looks at
  const look = (x, d, rot) => Array.isArray(rot) ? Math.atan2(rot[0] - x, rot[1] - d) : rot * Math.PI / 180;
  const prop = (kind, x, d, rot = 0, s = 1, o) => ({ kind, x, z: -d, rot: look(x, d, rot), s, ...(PROPS[kind] ? { solid: PROPS[kind][0] * s, h: PROPS[kind][1] * s } : {}), ...(BOX[kind] ? { box: { w: BOX[kind][0] * s, d: BOX[kind][1] * s, h: BOX[kind][2] * s } } : {}), ...(o || {}), ...(o && o.run ? { pts: o.run.map(p => [p[0], o.y, -p[1]]) } : {}) });
  hole.props = (spec.props || []).map(p => prop(...p)); for (const p of hole.props) if (p.up) p.y = heightAt(p.x, p.z) + p.up;

  // Cart path: laid by the router unless the hole says otherwise. Streams are crossed on small bridges.
  const streams = waters.filter(w => w.spec.flow), wet = (x, z) => streams.some(w => w.sd(x, z) < 1.2);
  const way = spec.path === false ? null : spec.path ? spec.path.map(p => [p[0], -p[1]]) : layPath({ near: (g, x, z) => near(g, x, z, cellOf(x, z)), ground: heightAt, routeDist, line, bounds, corridor, tees, green: hole.green,
    solids: hole.props.filter(p => p.solid).map(p => [p.x, p.z, p.solid]), flowing: (x, z) => streams.some(w => w.sd(x, z) < 4.5) });
  hole.paths = [];
  if (way) {
    let run = [], gap = null; const all = catmull(way, false, 2.5), W = 1.25;
    const flush = () => { if (run.length > 3) { const o = buildShape({ path: run.filter((_, i) => i % 2 === 0 || i === run.length - 1).map(p => [p[0], -p[1], W]), step: 5 }, seed); o.reach = 20; groups.paths = (groups.paths || []).concat(o); hole.paths.push({ pts: run, w: W }); } run = []; };
    for (const p of all) {
      if (wet(p[0], p[1])) { if (!gap) gap = run[run.length - 1] || p; flush(); continue; }
      if (gap) { const L = Math.hypot(p[0] - gap[0], p[1] - gap[1]); if (L < 30) hole.props.push({ kind: themeId === 'garden' ? 'redbridge' : 'footbridge', x: (p[0] + gap[0]) / 2, z: (p[1] + gap[1]) / 2, rot: Math.atan2(p[0] - gap[0], gap[1] - p[1]), s: 1, span: L + 1.5, keep: 4 }); gap = null; }
      run.push([p[0], p[1]]);
    }
    flush(); if (groups.paths) index('paths');
  }
  furnish(hole, spec, prop, themeId, rng(seed ^ 0x77e1));
  hole.trees = plant(hole, spec, themeId, seed, near, cellOf);
  let scene = null; Object.defineProperty(hole, 'scene', { get: () => scene || (scene = makeScene(hole, spec)), enumerable: false });
  return hole;
}

// The small things every looked-after course has. None of them can be hit.
function furnish(hole, spec, prop, theme, r) {
  const t = hole.tees[0], c = Math.cos(t.yaw), s = Math.sin(t.yaw), at = (side, fwd) => [t.x + side * c + fwd * s, -(t.z + side * s - fwd * c)], ok = (x, d, m) => hole.edge(x, -d, 'water') > m && hole.edge(x, -d, 'chasm') > m && hole.edge(x, -d, 'path') > 0.8 && hole.edge(x, -d, 'tee') > 1 && hole.props.every(p => !p.solid || Math.hypot(p.x - x, p.z + d) > p.solid + 2);
  const deg = t.yaw * 180 / Math.PI, put = (kind, side, fwd, turn = 0) => { for (const k of [1, -1]) { const [x, d] = at(side * k, fwd); if (ok(x, d, 1)) { hole.props.push(prop(kind, x, d, deg + turn * k)); return; } } };
  put('teesign', 5.6, -3.6, -25); put('bench', -6.6, -4.6, 70); put('bin', -6.4, -6.8);
  if (hole.par > 3) { // a striped post on both sides of the fairway, 150 m from the middle of the green
    let run = 0; const L = hole.line; let i = L.length - 1; for (; i > 1 && run < 150; i--) run += Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1]);
    const dx = L[i + 1][0] - L[i - 1][0], dz = L[i + 1][1] - L[i - 1][1], l = Math.hypot(dx, dz);
    for (const k of [-1, 1]) for (let q = 8; q < 40; q += 1) { const x = L[i][0] - dz / l * q * k, z = L[i][1] + dx / l * q * k, f = hole.edge(x, z, 'fairway'); if (f > 2 && f < 6) { if (ok(x, -z, 2) && hole.edge(x, z, 'bunker') > 1.5) hole.props.push(prop('marker150', x, -z, 0)); break; } }
  }
  const LAMP = { tropic: 'torch', garden: 'lantern' }[theme]; // small lights along the walk
  if (LAMP) for (const p of hole.paths) for (let i = 6, k = 1; i < p.pts.length - 2; i += 9, k = -k) { const a = p.pts[i - 1], b = p.pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = p.pts[i][0] - (b[1] - a[1]) / l * 2.1 * k, z = p.pts[i][1] + (b[0] - a[0]) / l * 2.1 * k; if (hole.edge(x, z, 'path') > 0.5 && hole.edge(x, z, 'water') > 1 && hole.edge(x, z, 'fairway') > 3) hole.props.push(prop(LAMP, x, -z, 0, 0.8)); }
  const pts = []; // red stakes along the water's edge where the ball can roll in
  for (const w of hole.waters) { let last = null; for (const [x, z] of w.poly) { const cx = x, cz = z; if (hole.routeDist(cx, cz) > hole.corridor - 14 || hole.edge(cx, cz, 'green') < 9 || (last && Math.hypot(last[0] - cx, last[1] - cz) < 22)) continue; for (let a = 0; a < 8; a++) { const sx = cx + Math.cos(a * 0.785) * 3.4, sz = cz + Math.sin(a * 0.785) * 3.4; if (hole.edge(sx, sz, 'water') > 2.4 && hole.edge(sx, sz, 'fairway') > 0.5 && hole.edge(sx, sz, 'bunker') > 1) { pts.push([sx, hole.heightAt(sx, sz), sz]); last = [cx, cz]; break; } } } }
  if (pts.length) hole.props.push({ kind: 'stakes', x: pts[0][0], z: pts[0][2], rot: 0, s: 1, pts });
  const way = hole.paths[0] && hole.paths[0].pts; // the players' cart waits by the tee
  if (way && way.length > 12) { // parked beside the tee, never where the camera stands behind the ball
    const out = p => hole.tees.every(q => { const c = Math.cos(q.yaw), s = Math.sin(q.yaw), dx = p[0] - q.x, dz = p[1] - q.z, fwd = dx * s - dz * c, side = Math.abs(dx * c + dz * s); return side > (fwd < 0 ? 5.5 : 5 + fwd * 0.3) || fwd < -26; }) && Math.hypot(p[0] - t.x, p[1] - t.z) > 5;
    let i = 4; while (i < way.length - 4 && !out(way[i])) i++; const a = way[i], b = way[i + 3]; hole.props.push({ kind: 'cart', x: a[0], z: a[1], rot: Math.atan2(b[0] - a[0], a[1] - b[1]), s: 1 }); }
  const G = hole.green, L = hole.line, e = L[Math.max(0, L.length - 9)], back = Math.atan2(G.x - e[0], -(G.z - e[1]));
  if ((spec.crowd || 0) >= 5) { // gallery rope behind the green
    let run = []; const end = () => { if (run.length > 3) hole.props.push({ kind: 'rope', x: run[0][0], z: run[0][2], rot: 0, s: 1, pts: run }); run = []; };
    for (let a = -1.9; a <= 1.9; a += 0.09) { let d = G.r + 4, x, z; do { d += 0.5; x = G.x + Math.sin(back + a) * d; z = G.z - Math.cos(back + a) * d; } while (hole.edge(x, z, 'green') < 9 && d < 60); if (hole.edge(x, z, 'path') < 0.6 || hole.edge(x, z, 'water') < 2 || hole.edge(x, z, 'bunker') < 1.5 || hole.edge(x, z, 'fairway') < 3 || hole.edge(x, z, 'chasm') < 3 || hole.props.some(p => p.solid && Math.hypot(p.x - x, p.z - z) < p.solid + 1)) end(); else run.push([x, hole.heightAt(x, z), z]); }
    end();
  }
  const nn = {}; let left = spec.rocks ?? (theme === 'pines' ? 3 : 5); // bare rock breaking through the turf, well off the line of play
  for (let i = 0; i < 400 && left > 0; i++) {
    const p = L[(r() * L.length) | 0], a = r() * TAU, d = 24 + 50 * r(), x = p[0] + Math.cos(a) * d, z = p[1] + Math.sin(a) * d, sc = 0.55 + 0.9 * r();
    if (hole.edge(x, z, 'fairway') < 13 || hole.edge(x, z, 'green') < 24 || hole.edge(x, z, 'tee') < 16 || !ok(x, -z, 7) || hole.edge(x, z, 'bunker') < 6 || hole.edge(x, z, 'path') < 5) continue;
    const t0 = hole.tees.some(t => { const dx = x - t.x, dz = z - t.z, f = dx * Math.sin(t.yaw) - dz * Math.cos(t.yaw), q = Math.abs(dx * Math.cos(t.yaw) + dz * Math.sin(t.yaw)); return f > 0 && f < (hole.par === 3 ? 220 : 110) && q < 11 + f * 0.1; });
    hole.normalAt(x, z, nn); if (t0 || nn.y < 0.8) continue; hole.props.push(prop('outcrop', x, -z, r() * 360, sc)); left--;
  }
}

// ---------- trees ----------
// [min height, max height, crown radius / height, trunk radius / height]. Collision shapes live in engine/constants.js.
export const TREE = {
  pine: [13, 21, 0.17, 0.016], maple: [9, 14, 0.36, 0.022], birch: [10, 15, 0.21, 0.012], scots: [11, 17, 0.27, 0.016],
  gorse: [0.9, 1.7, 0.95, 0], shrub: [0.6, 1.4, 0.95, 0], cactus: [4, 7.5, 0.13, 0.05], joshua: [3.5, 6, 0.36, 0.04],
  palm: [8, 14, 0.26, 0.014], frond: [1.4, 2.8, 0.8, 0], larch: [10, 17, 0.2, 0.016], cherry: [5, 8.5, 0.5, 0.03], willow: [7, 11, 0.5, 0.035], bamboo: [6, 10, 0.18, 0],
};
const MIX = {
  pines: [['pine', 0.44], ['maple', 0.27], ['birch', 0.22], ['scots', 0.07]],
  links: [['gorse', 1]],
  mesa: [['cactus', 0.34], ['joshua', 0.24], ['shrub', 0.42]],
  tropic: [['palm', 0.62], ['frond', 0.38]], alpine: [['pine', 0.6], ['larch', 0.3], ['shrub', 0.1]], garden: [['cherry', 0.42], ['maple', 0.2], ['bamboo', 0.18], ['scots', 0.12], ['shrub', 0.08]],
};
function plant(hole, spec, theme, seed, near, cellOf) {
  const r = rng(seed ^ 0x51ed), out = [], cell = new Map(), grove = makeNoise(seed + 5);
  const conf = { count: { pines: 335, links: 170, mesa: 130, tropic: 270, alpine: 260, garden: 270 }[theme], gap: theme === 'pines' ? 5 : 6, in: theme === 'pines' ? 7 : 9, out: 60, mix: MIX[theme], ...(spec.woods || {}) };
  const make = (x, z, kind, h, hero) => {
    const t = TREE[kind], H = h || lerp(t[0], t[1], r()), y = hole.heightAt(x, z);
    return { x, z, y, kind, h: H, r: H * t[2] * lerp(0.88, 1.12, r()), trunk: H * t[3], seed: Math.floor(r() * 1e6), hero: !!hero };
  };
  const add = t => { out.push(t); const key = Math.floor(t.x / 8) + ',' + Math.floor(t.z / 8); (cell.get(key) || cell.set(key, []).get(key)).push(t); };
  const clash = (x, z, gap) => { const i = Math.floor(x / 8), j = Math.floor(z / 8); for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (const t of cell.get((i + a) + ',' + (j + b)) || []) if (Math.hypot(t.x - x, t.z - z) < gap) return true; return false; };
  for (const [kind, x, d, h] of spec.trees || []) add(make(x, -d, kind, h, true));
  const heroes = out.length, B = hole.bounds, clear = (spec.clear || []).map(([x, d, rad]) => [x, -d, rad]);
  for (const p of hole.props) if (p.kind === 'grandstand') for (const k of [0.25, 0.45, 0.65]) clear.push([lerp(p.x, hole.green.x, k), lerp(p.z, hole.green.z, k), 12]); // spectators can see the green
  // nothing grows in front of a landmark that the tee shot looks at
  const aim = Math.atan2(hole.tees[0].yaw ? Math.sin(hole.tees[0].yaw) : 0, Math.cos(hole.tees[0].yaw)), vista = hole.props.filter(p => (SITE[p.kind] || VIEW[p.kind]) && p.solid).map(p => [p.x, p.z, Math.hypot(p.x, p.z), p.solid * 0.7 + 2.5]).filter(v => v[2] > 60 && v[2] < 420 && Math.abs(Math.atan2(Math.sin(Math.atan2(v[0], -v[1]) - aim), Math.cos(Math.atan2(v[0], -v[1]) - aim))) < 0.26);
  for (let tries = 0; out.length - heroes < conf.count && tries < conf.count * 60; tries++) {
    const x = lerp(B.minX, B.maxX, r()), z = lerp(B.minZ, B.maxZ, r()), q = cellOf(x, z), f = near('fairways', x, z, q), rd = hole.routeDist(x, z);
    if (f < conf.in || rd > hole.corridor + (theme === 'links' || theme === 'mesa' ? 14 : 32)) continue;
    const g = near('greens', x, z, q); if (g < conf.in + 5) continue;
    if (near('tees', x, z, q) < 8 || near('bunkers', x, z, q) < 5 || near('wastes', x, z, q) < 1 || near('waters', x, z, q) < 4 || near('chasms', x, z, q) < 4 || near('paths', x, z, q) < 2.4) continue;
    if (hole.props.some(p => (p.solid || p.keep) && Math.hypot(p.x - x, p.z - z) < (p.keep || p.solid) + 4)) continue;
    // keep the tee shot's window open: no trees in a widening cone at the start of the hole
    let bad = false;
    for (const t of hole.tees) { const dx = x - t.x, dz = z - t.z, c = Math.cos(t.yaw), s = Math.sin(t.yaw), fwd = dx * s - dz * c, side = Math.abs(dx * c + dz * s); if (fwd > -14 && fwd < (spec.par === 3 ? Math.hypot(hole.green.x - t.x, hole.green.z - t.z) : 230) && side < (fwd < 90 ? Math.max(12, 9 + fwd * 0.1) : 13)) bad = true; }
    for (const c of clear) if (Math.hypot(x - c[0], z - c[1]) < c[2]) bad = true;
    for (const v of vista) { const k = (x * v[0] + z * v[1]) / v[2]; if (k > v[2] * 0.5 && k < v[2] + 2 && Math.abs(x * v[1] - z * v[0]) / v[2] < v[3]) bad = true; }
    if (bad) continue;
    const dens = 0.5 + 0.9 * grove(x / 34, z / 34); // clumps and gaps, never an even orchard
    if (r() > dens * (theme === 'pines' ? 1.15 : 1)) continue;
    let u = r() * conf.mix.reduce((a, m) => a + m[1], 0), kind = conf.mix[0][0];
    for (const [kk, w] of conf.mix) { if (u < w) { kind = kk; break; } u -= w; }
    if (clash(x, z, kind === 'gorse' || kind === 'shrub' || kind === 'frond' || kind === 'bamboo' ? 2.6 : conf.gap)) continue;
    const n = {}; hole.normalAt(x, z, n); if (n.y < 0.8) continue;
    add(make(x, z, kind));
  }
  return out;
}
