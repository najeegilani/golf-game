// From a swing to a launch, plus everything that looks ahead: preview, power needed, caddie, drops.
import { Ball, GROUND } from './physics.js';
import { CLUBS, clubById, recipe, shotsFor, speedFor, rad, gear, inBag } from './clubs.js';
import { CUP_R } from './constants.js';
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// How the ball sits. power: share of distance kept, spin: share kept, err: how much mistakes grow
export const LIES = {
  tee: { label: 'Tee', power: 1, spin: 1, err: 0.9 }, fairway: { label: 'Fairway', power: 1, spin: 1, err: 1 }, semi: { label: 'First cut', power: 0.96, spin: 0.85, err: 1.1 },
  rough: { label: 'Rough', power: 0.87, spin: 0.55, err: 1.35 }, deep: { label: 'Deep rough', power: 0.68, spin: 0.4, err: 1.8 }, bunker: { label: 'Bunker', power: 0.85, spin: 0.8, err: 1.35 },
  waste: { label: 'Waste', power: 0.9, spin: 0.75, err: 1.25 }, fringe: { label: 'Fringe', power: 1, spin: 0.95, err: 1 }, green: { label: 'Green', power: 1, spin: 1, err: 1 },
  path: { label: 'Path', power: 0.97, spin: 0.9, err: 1.1 }, rock: { label: 'Rock', power: 0.9, spin: 0.6, err: 1.5 }, ob: { label: 'Out of bounds', power: 0.8, spin: 0.5, err: 1.5 }, water: { label: 'Water', power: 0.6, spin: 0.4, err: 2 },
};
export const ASSIST = { easy: { err: 0.6, vary: 0.8, wind: true, line: 1, putt: 1, read: false }, normal: { err: 0.85, vary: 1, wind: true, line: 1, putt: 0.65, read: false }, pro: { err: 1.1, vary: 1.2, wind: false, line: 0.75, putt: 0.25, read: false } };

export function lieAt(hole, x, z) { let s = hole.surfaceAt(x, z); const l = LIES[s] || LIES.rough; return s === 'waste' && hole.theme === 'tropic' ? { kind: s, ...l, label: 'Cooled lava' } : { kind: s, ...l }; }
export function lieFor(lie, club) { // long clubs suffer more from sand and deep grass
  let p = lie.power; if (lie.kind === 'bunker' && ['driver', 'wood', 'hybrid'].includes(club.kind)) p = 0.6; if (lie.kind === 'deep' && ['driver', 'wood'].includes(club.kind)) p = 0.55; if (lie.kind === 'rough' && club.kind === 'driver') p = 0.78; if (lie.kind === 'fairway' && club.kind === 'driver') p = 0.92; if (lie.kind === 'bunker' && club.kind === 'wedge') p = 0.95; return p;
}

// ---- putting ---------------------------------------------------------------
const A0 = GROUND.green.roll * 9.81; let puttTable = null;
function puttSpeed(d) { // speed that rolls d metres on a flat green
  if (!puttTable) { puttTable = []; for (let v = 0; v <= 12; v += 0.25) { let s = v, x = 0; while (s > 0.05) { s -= (A0 * (s < 0.35 ? 1.12 : 1) + (s > 3 ? (s - 3) * 1.1 : 0)) / 200; x += s / 200; } puttTable.push(x); } }
  let i = 1; while (i < puttTable.length - 1 && puttTable[i] < d) i++; const a = puttTable[i - 1], b = puttTable[i]; return Math.max(0.15, 0.25 * (i - 1 + (d - a) / (b - a || 1)));
}
export const puttRange = d => d < 2.2 ? 4 : d < 5 ? 8 : d < 10 ? 15 : d < 20 ? 28 : d < 35 ? 48 : 75;

// ---- launch ----------------------------------------------------------------
// path and tempo come from the thumb: 0 is pure, 1 is a full miss.
export function makeLaunch(hole, pos, c) {
  const { club, shot, yaw, power, path = 0, tempo = 0, lie, side = 0, spin = 0, assist = 'normal', range = 15, yawOff = 0, rand = null } = c, as = ASSIST[assist] || ASSIST.normal;
  const g = () => rand ? (rand() + rand() + rand() - 1.5) / 0.5 * as.vary : 0; // small honest variation, about one standard deviation
  const over = Math.max(0, power - 1), e = as.err * (shot === 'putt' ? gear.touch : lie.err * gear.err) * (1 + over * 7);
  if (shot === 'putt') { const pe = path * e, onG = lie.kind === 'green' || lie.kind === 'fringe'; const slow = tempo < 0 ? 1 + tempo * 0.12 * as.err : 1 + tempo * 0.06 * as.err; const q = clamp(1 - Math.abs(path) * 0.8 - Math.abs(tempo) * 0.15, 0, 1); return { yaw: yaw + pe * rad(2.1) + g() * rad(0.16), speed: puttSpeed(range * power * (1 + g() * 0.012)) * Math.sqrt(slow) * (onG ? 1 : 1.12), la: 0, spin: 0, tilt: 0, quality: q }; }
  const r = recipe(club, shot), fx = Math.sin(yaw), fz = -Math.cos(yaw), n = hole.normalAt(pos.x, pos.z, {}), up = -(n.x * fx + n.z * fz) / n.y, right = -(n.x * -fz + n.z * fx) / n.y; // rise per metre ahead, and to the right
  const flat = lie.kind === 'tee' ? 0 : 1, hill = as === ASSIST.easy ? 0.5 : 1;
  const pathE = path * e, slowLoss = tempo < 0 ? tempo * 0.14 * as.err : 0, quick = tempo > 0 ? tempo * as.err : 0;
  const miss = Math.min(1, Math.abs(path)), eff = power <= 1 ? power : 1 + over * 0.6;
  const k = lieFor(lie, club) * (1 - miss * miss * 0.10 * e + slowLoss);
  const speed = speedFor(club, shot, clamp(eff * k * (1 + g() * 0.011 * lie.err), 0, 1.1));
  let la = r.la + spin * -2.2 + clamp(up, -0.3, 0.3) * 57.3 * 0.55 * flat - quick * 2.5; if (lie.kind === 'bunker' && club.kind === 'wedge') la += 4;
  const sp = r.spin * (0.45 + 0.55 * Math.min(power, 1)) * lie.spin * gear.spin * (1 - 0.4 * spin);
  const tilt = side * rad(club.kind === 'wedge' ? 9 : 13) + pathE * rad(11) * club.disp - quick * rad(5) * club.disp - clamp(right, -0.25, 0.25) * 0.35 * flat * hill;
  const q = clamp(1 - Math.abs(path) * 0.85 - Math.abs(tempo) * 0.3 - over * 1.5, 0, 1);
  return { yaw: yaw + yawOff + pathE * rad(4.2) * club.disp - quick * rad(1.8) + g() * rad(0.55) * lie.err * club.disp, speed, la: rad(clamp(la, 4, 66)), spin: sp, tilt, quality: q };
}
export function strikeLabel(l, path, tempo, putt) {
  if (l.quality > 0.93) return putt ? 'Pure' : 'Perfect strike'; if (Math.abs(path) > 0.22) return putt ? (path > 0 ? 'Pushed right' : 'Pulled left') : Math.abs(path) > 0.7 ? (path > 0 ? 'Sliced' : 'Hooked') : (path > 0 ? 'Faded right' : 'Drifted left');
  if (tempo < -0.35) return putt ? 'A bit soft' : 'Too slow'; if (tempo > 0.35) return 'Too quick'; return l.quality > 0.8 ? (putt ? 'Good roll' : 'Great strike') : 'Solid';
}

// ---- looking ahead ----------------------------------------------------------
export function predict(hole, pos, launch, { pin, wind, obstacles, points = false, putt = false } = {}) {
  const b = new Ball(hole, { pin: null, wind, obstacles, preview: true, flagIn: false }).place(pos.x, pos.z); b.launch(launch); const pts = points ? [{ ...b.p }] : null; let next = 0.06, land = null, tree = null;
  while (b.moving && b.t < 25) { b.step(b.mode === 'air' ? 1 / 60 : 1 / 60); if (pts && b.t >= next) { pts.push({ x: b.p.x, y: b.p.y, z: b.p.z }); next = b.t + (b.mode === 'air' ? 0.09 : 0.12); } if (!land && b.carryPos) { land = { ...b.carryPos }; if (pts && !putt) pts.push({ ...land }); if (pts) land.i = pts.length; } if (!tree && b.hitTree) tree = { kind: b.hitTree, ...b.p }; }
  if (pts) pts.push({ ...b.p }); return { points: pts, land, end: { ...b.p }, result: b.result || 'rest', tree, apex: b.apex };
}
const along = (pos, yaw, p) => (p.x - pos.x) * Math.sin(yaw) - (p.z - pos.z) * Math.cos(yaw);
const across = (pos, yaw, p) => (p.x - pos.x) * Math.cos(yaw) + (p.z - pos.z) * Math.sin(yaw);

// Finds, a little per call, the power that brings the ball to rest `dist` metres down the aim line.
export class AimSolver {
  set(ctx) { this.c = ctx; const { club, shot, dist, range } = ctx; const max = shot === 'putt' ? range : recipe(club, shot).max; this.lo = 0.02; this.hi = shot === 'putt' ? 1.6 : 1.0; this.p = clamp(dist / max / (shot === 'putt' ? 1 : 1.05), 0.03, this.hi); this.n = 0; this.done = false; this.yawOff = 0; this.res = null; this.a = null; if (ctx.fix) this.p = ctx.fix; return this; }
  step() { if (this.done) return this; const c = this.c, putt = c.shot === 'putt'; const l = makeLaunch(c.hole, c.pos, { ...c, power: this.p, path: 0, tempo: 0, yawOff: this.yawOff }); const r = predict(c.hole, c.pos, l, { wind: c.wind, obstacles: c.obstacles, points: true, putt }); this.res = r; this.power = this.p; this.n++; if (c.fix) { this.done = true; return this; }
    if (c.side && this.n === 1 && r.land) { this.yawOff = -Math.atan2(across(c.pos, c.yaw, r.land), Math.max(5, along(c.pos, c.yaw, r.land))); return this; }
    let got = putt ? Math.hypot(r.end.x - c.pos.x, r.end.z - c.pos.z) : along(c.pos, c.yaw, r.end); if (r.result === 'water' || r.result === 'chasm') got = along(c.pos, c.yaw, r.land || r.end) * 1.02;
    const err = got - c.dist, tol = putt ? 0.05 + c.dist * 0.006 : Math.max(0.6, c.dist * 0.008);
    if (Math.abs(err) < tol || this.n > 9 || (err < 0 && this.p >= this.hi - 1e-4)) { this.done = true; return this; }
    if (err > 0) this.hi = this.p; else this.lo = this.p; let np = this.p * (putt ? c.dist / Math.max(0.1, got) : Math.pow(c.dist / Math.max(1, got), 0.95)); if (!(np > this.lo && np < this.hi)) np = err < 0 && this.hi >= 1 && this.n < 3 ? this.hi : (this.lo + this.hi) / 2; this.p = np; return this; }
  finish() { while (!this.done) this.step(); return this; }
}

// ---- caddie -------------------------------------------------------------------
const SCORE = { green: -14, fringe: -6, fairway: 0, tee: 3, semi: 6, path: 14, waste: 16, rough: 15, deep: 34, bunker: 24, rock: 40, ob: 130, water: 130, hazard: 130 };
const lineLen = (hole, x, z) => { // metres still to go, along the hole's route
  const L = hole.line, g = hole.green; let best = 1e9, at = 0, t0 = 0; for (let i = 0; i < L.length - 1; i++) { const a = L[i], b = L[i + 1], ex = b[0] - a[0], ez = b[1] - a[1], t = clamp(((x - a[0]) * ex + (z - a[1]) * ez) / (ex * ex + ez * ez || 1), 0, 1), d = Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t); if (d < best - 0.01) { best = d; at = i; t0 = t; } }
  let s = Math.hypot(L[at + 1][0] - L[at][0], L[at + 1][1] - L[at][1]) * (1 - t0); for (let i = at + 1; i < L.length - 1; i++) s += Math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]); return Math.max(s, Math.hypot(x - g.x, z - g.z)); };
// The point m metres further along the hole's route, or null past its end.
export function routePoint(hole, pos, m) {
  const L = hole.line, go = lineLen(hole, pos.x, pos.z), total = L.reduce((s, p, i) => i ? s + Math.hypot(p[0] - L[i - 1][0], p[1] - L[i - 1][1]) : 0, 0), s = clamp(total - go + m, 0, total); let acc = 0;
  for (let i = 0; i < L.length - 1; i++) { const q = Math.hypot(L[i + 1][0] - L[i][0], L[i + 1][1] - L[i][1]); if (acc + q >= s) { const t = (s - acc) / q; return { x: L[i][0] + (L[i + 1][0] - L[i][0]) * t, z: L[i][1] + (L[i + 1][1] - L[i][1]) * t }; } acc += q; } return null;
}
export const yawTo = (a, b) => Math.atan2(b.x - a.x, -(b.z - a.z));
// Generator: yields between simulations so the game can spread the work over frames.
export function* caddie({ hole, pos, pin, wind, obstacles, lie, assist = 'normal' }) {
  const d = Math.hypot(pin.x - pos.x, pin.z - pos.z), yaw = yawTo(pos, pin), putter = clubById('putter'), elev = hole.heightAt(pin.x, pin.z) - hole.heightAt(pos.x, pos.z);
  if (lie.kind === 'green' || (lie.kind === 'fringe' && d < 14)) return yield* readPutt({ hole, pos, pin, assist });
  const cand = [], lp = c => lieFor(lie, c) * 1.0; const add = (club, shot, y, dist) => cand.push({ club, shot, yaw: y, dist });
  const W = CLUBS.filter(c => inBag(c) && c.kind !== 'putter' && (c.kind !== 'driver' || lie.kind === 'tee') && !((lie.kind === 'deep' || lie.kind === 'bunker') && ['driver', 'wood'].includes(c.kind)));
  const reach = Math.max(...W.map(c => c.carry * lp(c))) * 1.07;
  if (d < 45) { const sand = lie.kind === 'bunker'; for (const id of ['sw', 'lw', 'gw', 'pw', '9i']) { const c = clubById(id); if (!inBag(c)) continue; for (const s of shotsFor(c, d, lie.kind)) { if (s === 'full' && c.carry * lp(c) > d * 1.6 || s === 'punch') continue; const m = recipe(c, s).max * lp(c); if (m * 1.7 < d || m < d * 0.62) continue; if (!sand && s === 'flop' && d > 25) continue; add(c, s, yaw, d); } } }
  else if (d <= reach + 12) { const need = d + elev * 0.9; const ok = W.filter(c => c.carry * lp(c) * 1.06 >= need * 0.97).slice(-3); for (const c of ok.length ? ok : [W[0]]) for (const o of [0, -0.035, 0.035]) add(c, 'full', yaw + o, d); }
  if (d > 150) { // place it along the route
    const target = m => routePoint(hole, pos, m) || { x: pin.x, z: pin.z };
    for (const c of W.filter((c, i) => c.carry > 100 && (c.kind !== 'iron' || i % 2 === 0))) { const m = c.carry * lp(c) * 1.07; if (m > d + 25) continue; const t = target(m), y = yawTo(pos, t); for (const o of c.carry > 170 ? [0, -0.06, 0.06, -0.13, 0.13] : [0]) add(c, 'full', y + o, 999); } }
  if (!cand.length) add(clubById('sw'), 'full', yaw, d);
  let best = null; const sol = new AimSolver();
  for (const c of cand) { sol.set({ hole, pos, wind, obstacles, lie, assist, club: c.club, shot: c.shot, yaw: c.yaw, dist: c.dist }); do { sol.step(); yield null; } while (!sol.done && c.dist !== 999 && sol.n < 6);
    if (c.dist === 999) { sol.p = 1; sol.done = false; sol.step(); yield null; }
    const r = sol.res, e = r.end; let s = lineLen(hole, e.x, e.z), sf = r.result === 'water' || r.result === 'chasm' ? 'water' : r.result === 'ob' ? 'ob' : hole.surfaceAt(e.x, e.z), pd = Math.hypot(e.x - pin.x, e.z - pin.z);
    s = pd < 40 ? pd * 1.2 : s; s += SCORE[sf] ?? 20; if (r.tree) s += 60; const spread = 3 + d * 0.03 * (c.club.carry > 150 ? 1.6 : 1);
    for (const q of [r.end, r.land || r.end]) { const w = Math.min(hole.edge(q.x, q.z, 'water'), hole.edge(q.x, q.z, 'ob') < 0 ? -hole.edge(q.x, q.z, 'ob') : 99); if (Math.abs(w) < spread * 1.6) s += (spread * 1.6 - Math.abs(w)) * 3; }
    for (const o of [-1, 1]) { const x = e.x + Math.cos(c.yaw) * spread * o * 1.5, z = e.z + Math.sin(c.yaw) * spread * o * 1.5, k = hole.surfaceAt(x, z); s += (SCORE[k] ?? 20) * 0.28; }
    if (c.shot === 'flop') s += 5; if (c.shot === 'full' && d < 45) s += 1.5;
    if (!best || s < best.s) best = { s, club: c.club, shot: c.shot, yaw: c.yaw, dist: c.dist === 999 ? along(pos, c.yaw, e) : c.dist, need: sol.power, end: e, sf }; }
  return best;
}
// Best aim for a putt, found by trying it.
export function* readPutt({ hole, pos, pin, assist }) {
  const d = Math.hypot(pin.x - pos.x, pin.z - pos.z), y0 = yawTo(pos, pin), range = puttRange(d), lie = lieAt(hole, pos.x, pos.z), club = clubById('putter'), roll = d + 0.25 + d * 0.02;
  let yaw = y0, power = roll / range, straight = 0, elev = hole.heightAt(pin.x, pin.z) - hole.heightAt(pos.x, pos.z); power = clamp((roll + elev * 12) / range, 0.03, 1.1);
  for (let i = 0; i < 9; i++) { const l = makeLaunch(hole, pos, { club, shot: 'putt', yaw, power, lie, range, assist }), b = new Ball(hole).place(pos.x, pos.z).launch(l); let off = null, last = 0, sp = 0;
    while (b.moving && b.t < 25) { b.step(1 / 100); const a = along(pos, y0, b.p); if (off === null && a >= d) { off = across(pos, y0, b.p); sp = Math.hypot(b.v.x, b.v.z); } last = Math.max(last, a); } yield null;
    if (off === null) { if (i === 0) straight = across(pos, y0, b.p); power = clamp(power * clamp(Math.sqrt((d + 0.4) / Math.max(0.2, last)) * 1.03, 1.02, 1.5), 0.03, 1.1); continue; }
    if (i === 0 || !straight) straight = off; const past = sp * sp / (2 * A0); if (past > 0.75 + d * 0.03 || past < 0.12) power = clamp(power * (1 + clamp((0.4 - past) / (d + 0.5), -0.3, 0.3) * 0.8), 0.03, 1.1); else if (Math.abs(off) < 0.012) break; yaw -= off / d * 0.95; }
  return { club, shot: 'putt', yaw, dist: d, need: power, range, breakM: straight, aimYaw: y0 };
}

// Where to drop after water or a chasm: near the crossing point, no nearer the hole, on a fair lie.
export function findDrop(hole, from, pin) {
  const d0 = Math.hypot(from.x - pin.x, from.z - pin.z); let best = null; const bad = new Set(['water', 'hazard', 'ob', 'rock', 'bunker', 'green']);
  for (let r = 1; r <= 60; r += r < 8 ? 1.5 : 4) { for (let i = 0; i < 20; i++) { const a = i / 20 * Math.PI * 2, x = from.x + Math.cos(a) * r, z = from.z + Math.sin(a) * r, s = hole.surfaceAt(x, z); if (bad.has(s)) continue; const d = Math.hypot(x - pin.x, z - pin.z); if (d < d0 - 0.5) continue; const n = hole.normalAt(x, z, {}); if (n.y < 0.94 || Math.abs(hole.edge(x, z, 'water')) < 1.2) continue;
      if ((hole.trees || []).some(t => Math.hypot(t.x - x, t.z - z) < Math.min(t.r + 0.6, 3.5))) continue; const sc = r * 1.2 + (SCORE[s] ?? 20) * 0.5 + (d - d0) * 0.1; if (!best || sc < best.sc) best = { x, z, sc }; } if (best && r > 10) break; }
  return best || { x: (hole.activeTee || hole.tees[0]).x, z: (hole.activeTee || hole.tees[0]).z };
}
export { CUP_R };
