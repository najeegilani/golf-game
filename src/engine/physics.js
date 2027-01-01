// Ball flight, bounce, roll, trees, water, cup. No three.js, no DOM: the same code runs in the game,
// in the shot preview and in tools/sim.mjs.
import { BALL_R, CUP_R, FLAG_H, TREE_KINDS } from './constants.js';
import { rng } from './rng.js';
const G = 9.81, R = BALL_R, MASS = 0.0459, AREA = Math.PI * R * R, K = 0.5 * 1.2 * AREA / MASS;

// e: bounce, mu: grip at impact, roll: rolling resistance (share of g), drag: extra slowing with speed, soft: how much a steep landing digs in
export const GROUND = {
  tee:     { e: 0.32, mu: 0.55, roll: 0.15, drag: 0.10, soft: 0.55 },
  fairway: { e: 0.32, mu: 0.55, roll: 0.15, drag: 0.10, soft: 0.55 },
  semi:    { e: 0.34, mu: 0.40, roll: 0.20,  drag: 0.20, soft: 0.22 },
  rough:   { e: 0.26, mu: 0.48, roll: 0.36,  drag: 0.60, soft: 0.38 },
  deep:    { e: 0.18, mu: 0.60, roll: 0.62,  drag: 1.40, soft: 0.55 },
  fringe:  { e: 0.34, mu: 0.38, roll: 0.085, drag: 0.03, soft: 0.14 },
  green:   { e: 0.30, mu: 0.60, roll: 0.059, drag: 0.0,  soft: 0.62 },
  bunker:  { e: 0.08, mu: 0.75, roll: 0.95,  drag: 2.50, soft: 0.80 },
  waste:   { e: 0.30, mu: 0.45, roll: 0.24,  drag: 0.35, soft: 0.30 },
  path:    { e: 0.68, mu: 0.20, roll: 0.045, drag: 0.0,  soft: 0.0 },
  rock:    { e: 0.62, mu: 0.25, roll: 0.10,  drag: 0.0,  soft: 0.0 },
  water:   { e: 0,    mu: 1,    roll: 1,     drag: 3,    soft: 1 },
  hazard:  { e: 0.3,  mu: 0.5,  roll: 0.6,   drag: 1,    soft: 0.4 },
  ob:      { e: 0.26, mu: 0.48, roll: 0.36,  drag: 0.60, soft: 0.38 },
};
export const STIMP_DECEL = GROUND.green.roll * G;

// Trees and solid props in 12 m buckets.
export function buildObstacles(hole) {
  const C = 12, map = new Map(), put = o => { const r = Math.max(o.r, o.trunk) + 0.3; for (let i = Math.floor((o.x - r) / C); i <= Math.floor((o.x + r) / C); i++) for (let j = Math.floor((o.z - r) / C); j <= Math.floor((o.z + r) / C); j++) { const k = i * 4096 + j; let l = map.get(k); if (!l) map.set(k, l = []); l.push(o); } };
  for (const t of hole.trees || []) { const k = TREE_KINDS[t.kind] || TREE_KINDS.oak; put({ x: t.x, z: t.z, y: hole.heightAt(t.x, t.z), h: t.h, r: t.r, trunk: t.trunk ?? t.h * k.trunk, base: t.h * k.base, shape: k.shape, dense: k.dense, kind: t.kind, solid: k.shape === 'none' }); }
  for (const p of hole.props || []) if (p.solid && !p.box) put({ x: p.x, z: p.z, y: hole.heightAt(p.x, p.z), h: p.h ?? 2, r: p.solid, trunk: p.solid, base: 0, shape: 'none', dense: 1, kind: p.kind, solid: true });
  for (const p of hole.props || []) if (p.box) { const { w, d, h } = p.box; put({ x: p.x, z: p.z, y: hole.heightAt(p.x, p.z), h, r: Math.hypot(w, d) / 2, trunk: 0, base: 0, shape: 'none', dense: 1, kind: p.kind, solid: true, box: { hw: w / 2, hd: d / 2, c: Math.cos(p.rot || 0), s: Math.sin(p.rot || 0) } }); }
  return { near: (x, z) => map.get(Math.floor(x / C) * 4096 + Math.floor(z / C)) };
}
// Is (dy above tree foot, dr from the axis) inside the foliage?
function inFoliage(o, dy, dr) {
  if (o.shape === 'none' || dy < o.base || dy > o.h) return false; const t = (dy - o.base) / (o.h - o.base || 1);
  let r; if (o.shape === 'cone') r = o.r * (1 - t * 0.95); else if (o.shape === 'column') r = o.r * Math.sqrt(Math.max(0, 1 - Math.abs(t * 2 - 0.8) ** 3 * 0.6)); else r = o.r * Math.sqrt(Math.max(0, 1 - (t * 2 - 1) ** 2));
  return dr < r;
}

export class Ball {
  constructor(hole, { pin = null, wind = { speed: 0, dir: 0 }, obstacles = null, seed = 1, flagIn = true, preview = false, cup = 1 } = {}) {
    Object.assign(this, { hole, pin, wind, obstacles, flagIn, preview, cupR: CUP_R * cup }); this.rand = rng(seed);
    this.p = { x: 0, y: 0, z: 0 }; this.v = { x: 0, y: 0, z: 0 }; this.w = { x: 0, y: 0, z: 0 };
    this.mode = 'rest'; this.events = []; this.t = 0; this.n = { x: 0, y: 1, z: 0 }; this.lastDry = null; this.cupT = 0; this.surface = 'tee'; this.hitTree = null; this.apex = 0; this.carryPos = null; this.holed = false; this.result = null; this.rollT = 0; this.gust = 1; this.gp = null; this.poleT = -9;
    this.windX = Math.sin(wind.dir) * wind.speed; this.windZ = -Math.cos(wind.dir) * wind.speed;
  }
  place(x, z) { this.p.x = x; this.p.z = z; this.p.y = this.hole.heightAt(x, z) + R; this.mode = 'rest'; return this; }
  // yaw: heading, la: launch angle, spin rpm, tilt: spin axis tilt (+ curves right)
  launch({ yaw, speed, la, spin, tilt = 0 }) {
    const c = Math.cos(la), fx = Math.sin(yaw), fz = -Math.cos(yaw), w = spin * Math.PI / 30, ct = Math.cos(tilt), st = Math.sin(tilt);
    this.v.x = fx * c * speed; this.v.y = Math.sin(la) * speed; this.v.z = fz * c * speed;
    this.w.x = -fz * ct * w; this.w.y = -st * w; this.w.z = fx * ct * w;
    this.start = { ...this.p }; this.lastDry = { ...this.p }; this.t = 0; this.rollT = 0; this.result = null; this.holed = false; this.carryPos = null; this.apex = this.p.y; this.events.length = 0; this.hitTree = null; this.inTree = null; this.gust = 1; this.poleT = -9;
    if (this.wind.speed) { const r = this.rand; this.gp = [r() * 6.283, r() * 6.283, r() * 6.283]; } // gusts: same shot, same wind
    this.mode = la > 0.02 ? 'air' : 'roll'; if (this.mode === 'roll') { this.w.x = this.w.y = this.w.z = 0; } return this;
  }
  get speed() { return Math.hypot(this.v.x, this.v.y, this.v.z); }
  get moving() { return this.mode === 'air' || this.mode === 'roll'; }
  emit(type, d) { this.events.push({ type, x: this.p.x, y: this.p.y, z: this.p.z, ...d }); }
  end(result) { this.mode = 'rest'; this.result = result; this.v.x = this.v.y = this.v.z = 0; this.gust = 1; }
  // Runs to rest. Returns the result: 'rest' | 'holed' | 'water' | 'ob'
  run(max = 40) { while (this.moving && this.t < max) this.step(this.mode === 'air' ? 1 / 120 : 1 / 150); if (this.moving) this.end('rest'); return this.result; }
  step(dt) { this.t += dt; if (this.mode === 'air') this.air(dt); else if (this.mode === 'roll') this.roll(dt); }

  air(dt) {
    const { p, v, w, hole } = this, gh = hole.heightAt(p.x, p.z), above = Math.max(0, p.y - gh);
    // the wind breathes: a smooth zero-mean gust factor and a small meander of its direction (calm air is left exactly as it was)
    let wgx = this.windX, wgz = this.windZ;
    if (this.wind.speed) { const p = this.gp || (this.gp = [0, 0, 0]), t = this.t, gf = 1 + .25 * (.6 * Math.sin(t * 1.9 + p[0]) + .4 * Math.sin(t * 4.3 + p[1])), a = .12 * Math.sin(t * 1.1 + p[2]), c = Math.cos(a), sn = Math.sin(a); this.gust = gf; wgx = (this.windX * c - this.windZ * sn) * gf; wgz = (this.windX * sn + this.windZ * c) * gf; } else this.gust = 1;
    const wf = this.wind.speed ? Math.min(1.25, 0.45 + 0.8 * Math.pow(above / 30, 0.4)) : 0, rx = v.x - wgx * wf, ry = v.y, rz = v.z - wgz * wf, s = Math.hypot(rx, ry, rz) || 1e-6;
    const om = Math.hypot(w.x, w.y, w.z), S = om * R / s, cd = 0.215 + 0.16 * Math.min(S, 0.8), cl = om > 1 ? Math.min(0.34, 0.5 * Math.pow(S, 0.45)) : 0;
    const k = K * s, L = om > 1 ? K * s * cl / om : 0;
    const lx = (w.y * rz - w.z * ry) * L, ly = (w.z * rx - w.x * rz) * L, lz = (w.x * ry - w.y * rx) * L;
    v.x += (-k * cd * rx + lx) * dt; v.y += (-k * cd * ry + ly - G) * dt; v.z += (-k * cd * rz + lz) * dt;
    const f = 1 - dt * 0.045; w.x *= f; w.y *= f; w.z *= f;
    p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; if (p.y > this.apex) this.apex = p.y;
    if (this.obstacles) this.trees(dt);
    const b = hole.bounds; if (p.x < b.minX || p.x > b.maxX || p.z < b.minZ || p.z > b.maxZ) { if (!this.carryPos) this.carryPos = { ...p }; this.emit('ob'); return this.end('ob'); }
    if (this.flagIn && this.pin) this.pole();
    const wl = hole.waterLevelAt(p.x, p.z), h = hole.heightAt(p.x, p.z);
    if (wl != null && h < wl) { if (p.y <= wl + R) return this.water(wl); } else if (hole.surfaceAt(p.x, p.z) !== 'hazard') { this.lastDry.x = p.x; this.lastDry.y = h; this.lastDry.z = p.z; }
    if (p.y <= h + R) { p.y = h + R; if (hole.surfaceAt(p.x, p.z) === 'hazard') { if (!this.carryPos) this.carryPos = { ...p }; this.emit('chasm', { speed: this.speed }); return this.end('chasm'); } this.bounce(); }
  }
  water(wl) {
    const { p, v } = this, hs = Math.hypot(v.x, v.z), sp = this.speed; if (!this.carryPos) this.carryPos = { ...p };
    if (-v.y < hs * 0.2 && hs > 17 && !this.skipped) { this.skipped = true; p.y = wl + R + 0.01; v.y = -v.y * 0.5 + 0.6; v.x *= 0.62; v.z *= 0.62; this.emit('skip', { speed: sp }); return; }
    p.y = wl; this.emit('water', { speed: sp }); this.end('water');
  }
  pole() {
    const { p, v, pin } = this, dx = p.x - pin.x, dz = p.z - pin.z, d = Math.hypot(dx, dz); if (d > 0.034 + Math.hypot(v.x, v.z) / 240 || p.y > pin.y + FLAG_H || this.poleHit > this.t - 0.2) return;
    const s = Math.hypot(v.x, v.z); if (s < 0.3) return; this.poleHit = this.t; this.emit('flag', { speed: s });
    const a = Math.atan2(v.z, v.x) + Math.PI + (this.rand() - 0.5) * 1.6, k = 0.18 + 0.12 * this.rand(); v.x = Math.cos(a) * s * k; v.z = Math.sin(a) * s * k; v.y *= 0.5; this.w.x *= 0.3; this.w.y *= 0.3; this.w.z *= 0.3;
  }
  trees(dt) {
    const { p, v } = this, L = this.obstacles.near(p.x, p.z); if (!L) return; const sp = this.speed; let inside = null;
    for (const o of L) { const dx = p.x - o.x, dz = p.z - o.z, dy = p.y - o.y; if (dy > o.h || dy < -1) continue; const d = Math.hypot(dx, dz);
      if (o.box) { if (this.wall(o, dx, dz, dy, sp)) return; continue; }
      if (o.trunk > 0 && d < o.trunk + R + sp * dt * 0.4 && dy < (o.solid ? o.h : Math.max(o.base, o.h * 0.75))) { const nx = dx / (d || 1), nz = dz / (d || 1), vn = v.x * nx + v.z * nz;
        if (vn < 0) { const j = -(1.35 + 0.15 * this.rand()) * vn; v.x += nx * j; v.z += nz * j; const a = (this.rand() - 0.5) * 0.7, c = Math.cos(a), s = Math.sin(a), x = v.x; v.x = (x * c - v.z * s) * 0.55; v.z = (x * s + v.z * c) * 0.55; v.y *= 0.6; this.w.x *= 0.2; this.w.y *= 0.2; this.w.z *= 0.2; this.hitTree = o.kind; this.emit('tree', { kind: 'trunk', tree: o.kind, speed: sp }); return; } }
      if (inFoliage(o, dy, d)) { inside = o; } }
    if (inside) { if (this.inTree !== inside) { this.inTree = inside; if (!this.preview) this.emit('tree', { kind: 'leaves', tree: inside.kind, speed: sp }); }
      if (this.preview) { this.hitTree = inside.kind; return; }
      const k = Math.exp(-inside.dense * 0.10 * sp * dt); v.x *= k; v.y *= k; v.z *= k;
      if (this.rand() < inside.dense * 0.20 * sp * dt) { this.hitTree = inside.kind; const q = 0.35 + 0.4 * this.rand(), a = (this.rand() - 0.5) * 1.3, c = Math.cos(a), s = Math.sin(a), x = v.x; v.x = (x * c - v.z * s) * q; v.z = (x * s + v.z * c) * q; v.y = v.y * q - 1.5 * this.rand(); this.w.x *= 0.4; this.w.y *= 0.4; this.w.z *= 0.4; } }
    else this.inTree = null;
  }
  // Buildings: a turned box. Walls send the ball back, a roof lets it hop off towards the nearest edge.
  wall(o, dx, dz, dy, sp) {
    const { v } = this, b = o.box, m = R + 0.02, lx = dx * b.c - dz * b.s, lz = dx * b.s + dz * b.c, ox = b.hw + m - Math.abs(lx), oz = b.hd + m - Math.abs(lz); if (ox < 0 || oz < 0) return false;
    let nx = 0, nz = 0; if (ox < oz) nx = Math.sign(lx) || 1; else nz = Math.sign(lz) || 1; const wx = nx * b.c + nz * b.s, wz = -nx * b.s + nz * b.c, top = o.h - dy, vn = v.x * wx + v.z * wz;
    if (top < 0.5 && v.y < 0 && top < Math.min(ox, oz) + 0.3) { v.y = Math.max(1.2, -v.y * 0.45); v.x = v.x * 0.7 + wx * 1.2; v.z = v.z * 0.7 + wz * 1.2; this.p.y += Math.max(0, top); } else { this.p.x += wx * Math.min(ox, oz); this.p.z += wz * Math.min(ox, oz); if (vn >= 0) return false; const j = -1.4 * vn; v.x = (v.x + wx * j) * 0.7; v.z = (v.z + wz * j) * 0.7; v.y *= 0.8; }
    this.w.x *= 0.3; this.w.y *= 0.3; this.w.z *= 0.3; this.hitTree = o.kind; this.emit('tree', { kind: 'wall', tree: o.kind, speed: sp }); return true;
  }
  bounce() {
    const { p, v, w, hole } = this, n = hole.normalAt(p.x, p.z, this.n), sf = this.surface = hole.surfaceAt(p.x, p.z), g = GROUND[sf] || GROUND.rough;
    if (!this.carryPos) this.carryPos = { ...p };
    let vn = v.x * n.x + v.y * n.y + v.z * n.z; if (vn >= 0) return;
    if (this.pin && Math.hypot(p.x - this.pin.x, p.z - this.pin.z) < this.cupR * 0.95 && Math.hypot(v.x, v.z) < 7) { if (vn > -9 || this.rand() < 0.5) return this.hole_(); }
    const imp = -vn, sp = this.speed, tx = v.x - n.x * vn, ty = v.y - n.y * vn, tz = v.z - n.z * vn;
    const e = Math.max(0.04, g.e * (1 - Math.min(0.55, imp * 0.017))), dig = 1 - g.soft * Math.min(1, imp / 16);
    // contact slip: tangential speed plus the spin at the bottom of the ball
    const ux = tx - R * (w.y * n.z - w.z * n.y), uy = ty - R * (w.z * n.x - w.x * n.z), uz = tz - R * (w.x * n.y - w.y * n.x), us = Math.hypot(ux, uy, uz) || 1e-6;
    const j = Math.min(us * 2 / 7, g.mu * (1 + e) * imp) / us, jx = -ux * j, jy = -uy * j, jz = -uz * j;
    v.x = (tx + jx) * dig + n.x * imp * e; v.y = (ty + jy) * dig + n.y * imp * e; v.z = (tz + jz) * dig + n.z * imp * e;
    const q = -5 / (2 * R); w.x += q * (n.y * jz - n.z * jy); w.y += q * (n.z * jx - n.x * jz); w.z += q * (n.x * jy - n.y * jx); w.x *= 0.92; w.y *= 0.6; w.z *= 0.92;
    this.emit('bounce', { speed: sp, impact: imp, surface: sf });
    if (imp * e < 0.55 || sf === 'bunker' && imp * e < 1.6) { // settle into a roll, keeping what the spin still gives
      const sx = R * (w.y * n.z - w.z * n.y), sy = R * (w.z * n.x - w.x * n.z), sz = R * (w.x * n.y - w.y * n.x), vd = v.x * n.x + v.y * n.y + v.z * n.z;
      const m = sf === 'bunker' ? 0.35 : 1; v.x = ((v.x - n.x * vd) * 5 + sx * 2) / 7 * m; v.y = ((v.y - n.y * vd) * 5 + sy * 2) / 7 * m; v.z = ((v.z - n.z * vd) * 5 + sz * 2) / 7 * m; this.mode = 'roll'; this.rollT = 0; }
  }
  hole_() { this.holed = true; this.p.x += (this.pin.x - this.p.x) * 0.5; this.p.z += (this.pin.z - this.p.z) * 0.5; this.emit('holed', { speed: this.speed }); this.end('holed'); }
  roll(dt) {
    const { p, v, hole, pin } = this; this.rollT += dt; const n = hole.normalAt(p.x, p.z, this.n), sf = this.surface = hole.surfaceAt(p.x, p.z), g = GROUND[sf] || GROUND.rough;
    if (sf === 'hazard') { this.emit('chasm', { speed: this.speed }); return this.end('chasm'); }
    if (sf === 'water') { const wl = hole.waterLevelAt(p.x, p.z); this.emit('water', { speed: this.speed }); if (wl != null) p.y = wl; return this.end('water'); }
    let s = Math.hypot(v.x, v.y, v.z); const gt = 5 / 7 * G, ax = gt * n.y * n.x, az = gt * n.y * n.z, slope = Math.hypot(ax, az), fr = g.roll * G * n.y;
    const hv = Math.hypot(v.x, v.z);
    if (s < 0.05 && slope <= fr * 1.02 || this.rollT > 25) return this.end(sf === 'ob' ? 'ob' : 'rest');
    // slow ball: friction rises a little, so it dies rather than creeps
    const dec = (fr * (hv < 0.35 ? 1.12 : 1) + g.drag * s * s * 0.12 + g.drag * s * 0.5 + (s > 3 ? (s - 3) * 1.1 : 0)) * dt, k = s > dec ? (s - dec) / s : 0;
    v.x = v.x * k + ax * dt; v.z = v.z * k + az * dt; const vyOld = v.y; v.y = -(v.x * n.x + v.z * n.z) / n.y;
    p.x += v.x * dt; p.z += v.z * dt; const h = hole.heightAt(p.x, p.z) + R, fly = p.y + vyOld * dt - G * dt * dt;
    if (fly > h + 0.012 && hv > 2.5) { p.y = fly; v.y = vyOld - G * dt; this.mode = 'air'; this.w.x = v.z / R; this.w.y = 0; this.w.z = -v.x / R; return; }
    p.y = h;
    if (sf !== 'water') { this.lastDry.x = p.x; this.lastDry.y = h; this.lastDry.z = p.z; }
    const b = hole.bounds; if (p.x < b.minX || p.x > b.maxX || p.z < b.minZ || p.z > b.maxZ) return this.end('ob');
    if (this.obstacles && s > 0.4) { const L = this.obstacles.near(p.x, p.z); if (L) for (const o of L) { const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), rr = o.trunk > 0 ? o.trunk : o.r * 0.75; if (d < rr + R) { const nx = dx / (d || 1), nz = dz / (d || 1), vn = v.x * nx + v.z * nz; if (vn < 0) { if (o.trunk > 0) { v.x -= nx * vn * 1.4; v.z -= nz * vn * 1.4; } else { v.x *= 0.9; v.z *= 0.9; } if (!this.preview && s > 1 && this.inTree !== o) { this.inTree = o; this.emit('tree', { kind: o.trunk > 0 ? 'trunk' : 'leaves', tree: o.kind, speed: s }); } } } } }
    // a firm ball on the ground meets the flagstick and is thrown back (slow ones are left to the cup)
    if (this.flagIn && pin && !(this.poleHit > this.t - 0.15)) { const dx = p.x - pin.x, dz = p.z - pin.z, d = Math.hypot(dx, dz), pr = .012 + R, hv0 = Math.hypot(v.x, v.z);
      if (d < pr && hv0 > 3.2) { const nx = dx / (d || 1), nz = dz / (d || 1), vn = v.x * nx + v.z * nz;
        if (vn < 0) { this.poleHit = this.poleT = this.t; this.cupT = 0; const j = -(1.35 + 0.15 * this.rand()) * vn, a = (this.rand() - .5) * .5, c = Math.cos(a), sn = Math.sin(a), x = v.x + nx * j, z = v.z + nz * j; v.x = (x * c - z * sn) * .6; v.z = (x * sn + z * c) * .6; p.x = pin.x + nx * (pr + .002); p.z = pin.z + nz * (pr + .002); this.w.x *= .3; this.w.y *= .3; this.w.z *= .3; this.emit('flag', { speed: hv0 }); } } }
    if (pin && !(this.poleT > this.t - 0.4)) { const dx = p.x - pin.x, dz = p.z - pin.z, d = Math.hypot(dx, dz);
      if (d < this.cupR) { if (!this.cupT) this.cupIn = Math.hypot(v.x, v.z); this.cupT += dt; const fall = 0.5 * G * this.cupT * this.cupT; if (fall > R * 1.02 || this.cupIn < 0.35 || this.flagIn && d < 0.05 && this.cupIn < 3.2) return this.hole_(); }
      else if (this.cupT) { const fall = 0.5 * G * this.cupT * this.cupT, sp = Math.hypot(v.x, v.z); this.cupT = 0;
        if (fall > R * 0.10) { // caught the edge: bends round the hole and loses pace
          const side = Math.sign(dx * v.z - dz * v.x) || 1, a = -side * Math.min(1.5, 0.35 + fall / R * 1.3), c = Math.cos(a), q = Math.sin(a), x = v.x, l = 1 - Math.min(0.55, 0.2 + fall / R * 0.4); v.x = (x * c - v.z * q) * l; v.z = (x * q + v.z * c) * l; this.emit('lip', { speed: sp }); } } }
  }
}
