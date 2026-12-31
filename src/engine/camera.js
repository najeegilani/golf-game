// Camera director. Decides where the camera is; graphics only renders it.
import { inside } from './camutil.js';
const hyp = Math.hypot, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export class Director {
  constructor(camera) { this.cam = camera; this.p = { x: 0, y: 10, z: 10 }; this.l = { x: 0, y: 0, z: 0 }; this.fov = 52; this.gp = { ...this.p }; this.gl = { ...this.l }; this.gf = 52; this.k = 6; this.kl = 8; this.mode = 'none'; this.t = 0; this.shake = 0; this.roll = 0; }
  setHole(hole, obstacles) { this.hole = hole; this.obs = obstacles; const L = hole.line; this.route = [0]; for (let i = 1; i < L.length; i++) this.route.push(this.route[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); this.len = this.route[L.length - 1]; }
  at(s) { const L = this.hole.line, R = this.route; if (s <= 0) { const dx = L[1][0] - L[0][0], dz = L[1][1] - L[0][1], q = Math.hypot(dx, dz); return [L[0][0] + dx / q * s, L[0][1] + dz / q * s]; } for (let i = 0; i < L.length - 1; i++) if (s <= R[i + 1] || i === L.length - 2) { const t = (s - R[i]) / (R[i + 1] - R[i]); return [lerp(L[i][0], L[i + 1][0], t), lerp(L[i][1], L[i + 1][1], t)]; } }
  smoothAt(s) { let x = 0, z = 0; for (const o of [-24, -12, 0, 12, 24]) { const a = this.at(s + o); x += a[0]; z += a[1]; } return [x / 5, z / 5]; }
  go(mode, opts = {}) { this.mode = mode; this.o = opts; this.t = 0; if (opts.cut) this.cut = true; }
  goal(px, py, pz, lx, ly, lz, fov, k = 6, kl = 8) { const g = this.gp, m = this.gl; g.x = px; g.y = py; g.z = pz; m.x = lx; m.y = ly; m.z = lz; this.gf = fov; this.k = k; this.kl = kl; }
  blocked(at, yaw) { const H = this.hole; for (const r of [2.5, 4, 5.4]) { const x = at.x - Math.sin(yaw) * r, z = at.z + Math.cos(yaw) * r; if (inside(this.obs, H, x, at.y ?? H.heightAt(at.x, at.z) + 1.3, z, 0.6) || H.heightAt(x, z) > H.heightAt(at.x, at.z) + 0.9) return true; } return false; }
  // Behind the ball, looking down the aim. `frac` is how far down the screen the ball sits.
  behind(ball, yaw, back, h, fov, frac, k, kl, side = 0, turn = 0) {
    const fx = Math.sin(yaw), fz = -Math.cos(yaw), H = this.hole; let b = back; for (const q of [1, 0.8, 0.62, 0.45]) { b = back * q; if (!inside(this.obs, H, ball.x - fx * b, ball.y + h, ball.z - fz * b, 0.5)) break; }
    const px = ball.x - fx * b - fz * side, pz = ball.z - fz * b + fx * side, py = Math.max(ball.y + h * (0.6 + 0.4 * b / back), H.heightAt(px, pz) + 0.75), down = Math.atan2(py - ball.y, b), pitch = down - Math.atan((2 * frac - 1) * Math.tan(fov * Math.PI / 360));
    const lx = Math.sin(yaw - turn), lz = -Math.cos(yaw - turn); this.goal(px, py, pz, px + lx * 20, py - Math.tan(pitch) * 20, pz + lz * 20, fov, k, kl);
  }
  update(dt, g) {
    this.t += dt; const H = this.hole; if (!H) return; const o = this.o || {}, ball = g.ball, t = this.t;
    if (this.mode === 'fly') { const u = clamp(t / o.dur, 0, 1), e = u < 0.5 ? 2 * u * u * 0.9 + 0.1 * u : 1 - (2 * (1 - u) * (1 - u) * 0.9 + 0.1 * (1 - u)); const s = lerp(-20, this.len - 30, e), [x, z] = this.smoothAt(s - 6), [lx, lz] = this.smoothAt(Math.min(this.len + 12, s + 75)); const hi = clamp(this.len * 0.075, 14, 30), y = Math.max(H.heightAt(x, z), H.heightAt(lx, lz) - 4, H.heightAt(this.at(s + 25)[0], this.at(s + 25)[1])) + lerp(7, hi, ease(u * 3)) * lerp(1, 0.62, ease((u - 0.7) / 0.3)); this.goal(x, y, z, lx, H.heightAt(lx, lz) + 1, lz, 55, 5, 4); }
    else if (this.mode === 'address') { const w = g.swingPower || 0; this.behind(ball, g.yaw, 6.5 - w * 0.35, 2.15 - w * 0.08, 50 - w * 1.5, 0.665, o.k || 5, o.k ? o.k * 1.3 : 7, -0.22); const T = g.landing; if (T) { const d = Math.hypot(T.x - ball.x, T.z - ball.z), el = Math.atan2(T.y - ball.y, d); if (el < -0.05) this.gl.y += Math.tan(Math.max(el, -0.3) * 0.45) * 20; } }
    else if (this.mode === 'putt') { const d = g.pinDist, long = clamp((d - 4) / 16, 0, 1); this.behind(ball, g.yaw, lerp(4.3, 5.6, long), lerp(1.95, 2.75, long), 50, lerp(0.665, 0.69, long), o.k || 5, 7, 0.22, 0.09); }
    else if (this.mode === 'top') { const T = g.target, mx = (ball.x + T.x) / 2, mz = (ball.z + T.z) / 2, d = Math.hypot(T.x - ball.x, T.z - ball.z), h = clamp(d * 1.25, 30, 420), fx = Math.sin(o.yaw), fz = -Math.cos(o.yaw), gy = H.heightAt(mx, mz); this.goal(mx - fx * h * 0.10, gy + h, mz - fz * h * 0.10, mx + fx * h * 0.02, gy, mz + fz * h * 0.02, 50, 4.5, 4.5); }
    else if (this.mode === 'flight') this.flight(g, o, t, dt);
    else if (this.mode === 'puttRoll') { const pin = g.pin, d = Math.hypot(ball.x - pin.x, ball.z - pin.z), yaw = o.yaw; if (o.close && d < 1.25) this.closeUp = true;
      if (this.closeUp) { const a = yaw - 0.7, r = 1.6; this.goal(pin.x - Math.sin(a) * r, H.heightAt(pin.x, pin.z) + 0.62, pin.z + Math.cos(a) * r, lerp(ball.x, pin.x, 0.6), pin.y + 0.02, lerp(ball.z, pin.z, 0.6), 44, 3.2, 5); }
      else { const m = clamp(d * 0.35, 0.5, 5); this.behind({ x: ball.x, y: ball.y, z: ball.z }, yaw, 2.2 + m * 0.35, 1.05 + m * 0.2, 52, 0.60, 2.4, 3.5); } }
    else if (this.mode === 'cup') { const a = o.yaw + 0.10 + Math.sin(t * 0.22) * 0.10; this.behind(o.at, a, 6.9 - Math.min(t, 4) * 0.12, 1.5, 44, 0.465, 2.2, 3); }
    // smoothing
    const p = this.p, l = this.l; if (this.cut) { Object.assign(p, this.gp); Object.assign(l, this.gl); this.fov = this.gf; this.cut = false; }
    const a = 1 - Math.exp(-this.k * dt), b = 1 - Math.exp(-this.kl * dt); p.x += (this.gp.x - p.x) * a; p.y += (this.gp.y - p.y) * a; p.z += (this.gp.z - p.z) * a; l.x += (this.gl.x - l.x) * b; l.y += (this.gl.y - l.y) * b; l.z += (this.gl.z - l.z) * b; this.fov += (this.gf - this.fov) * a;
    const min = H.heightAt(p.x, p.z) + 0.35, wl = H.waterLevelAt(p.x, p.z), fl = wl != null ? Math.max(min, wl + 0.5) : min; if (p.y < fl) p.y = fl;
    this.shake *= Math.exp(-dt * 9); const sh = this.shake, c = this.cam; c.position.set(p.x + Math.sin(this.t * 71) * sh, p.y + Math.sin(this.t * 83) * sh, p.z); this.keep(ball, dt); const q = this.look || l; c.lookAt(q.x, q.y, q.z); if (Math.abs(c.fov - this.fov) > 0.01) { c.fov = this.fov; c.updateProjectionMatrix(); }
  }
  // Turn towards the ball just enough to hold it inside the frame during a shot
  keep(ball, dt) {
    if (this.mode !== 'flight' && this.mode !== 'puttRoll') { this.look = null; return; } const p = this.p, l = this.l, tv = Math.tan(this.fov * Math.PI / 360) * 0.72, th = Math.tan(this.fov * Math.PI / 360) * this.cam.aspect * 0.78;
    const dl = Math.hypot(l.x - p.x, l.y - p.y, l.z - p.z) || 1, bx = ball.x - p.x, by = ball.y - p.y, bz = ball.z - p.z, db = Math.hypot(bx, by, bz) || 1; const ok = k => { const x = (l.x - p.x) / dl * (1 - k) + bx / db * k, y = (l.y - p.y) / dl * (1 - k) + by / db * k, z = (l.z - p.z) / dl * (1 - k) + bz / db * k, n = Math.hypot(x, y, z) || 1, f = [x / n, y / n, z / n], h = Math.hypot(f[0], f[2]) || 1e-6, r = [-f[2] / h, 0, f[0] / h], u = [-f[1] * f[0] / h, h, -f[1] * f[2] / h], d = bx * f[0] + by * f[1] + bz * f[2]; this._f = f; return d > 0 && Math.abs(bx * r[0] + bz * r[2]) < d * th && Math.abs(bx * u[0] + by * u[1] + bz * u[2]) < d * tv; };
    let k = 0; if (!ok(0)) { let a = 0, b = 1; for (let i = 0; i < 9; i++) { const m = (a + b) / 2; if (ok(m)) b = m; else a = m; } k = b; ok(k); } const f = this._f; this.look = { x: p.x + f[0] * 20, y: p.y + f[1] * 20, z: p.z + f[2] * 20 }; if (k > 0) { l.x = this.look.x; l.y = this.look.y; l.z = this.look.z; }
  }
  // o: {yaw, from, land, end, airT, total}
  flight(g, o, t, dt) {
    const H = this.hole, b = g.ball, fx = Math.sin(o.yaw), fz = -Math.cos(o.yaw), dist = Math.hypot(o.land.x - o.from.x, o.land.z - o.from.z);
    if (dist < 32) { const back = 5.5 + dist * 0.12, e = o.end; const f = clamp(t / Math.max(0.6, o.total * 0.8), 0, 1), bx = lerp(o.from.x, e.x, f * 0.7), bz = lerp(o.from.z, e.z, f * 0.7), px = bx - fx * back, pz = bz - fz * back; this.goal(px, Math.max(H.heightAt(px, pz) + 1.4, lerp(o.from.y, e.y, f) + 2.2), pz, lerp(b.x, e.x, 0.35), lerp(b.y, e.y, 0.35), lerp(b.z, e.z, 0.35), 50, 2.2, 4); return; }
    const hold = Math.min(0.75, o.airT * 0.18), late = t > o.airT - Math.min(2.1, o.airT * 0.42);
    if (t < hold) { this.goal(o.from.x - fx * 5.4, o.from.y + 1.9, o.from.z - fz * 5.4, b.x, b.y - 0.6, b.z, 52, 5, 7); return; }
    if (!late) { const bk = lerp(9, 17, ease((t - hold) / 1.2)), px = b.x - fx * bk, pz = b.z - fz * bk; this.goal(px, Math.max(b.y + 2.2, H.heightAt(px, pz) + 3), pz, b.x + fx * 26, b.y - 4.5, b.z + fz * 26, 56, 2.6, 4.2); return; }
    const e = o.end, r = Math.hypot(e.x - o.land.x, e.z - o.land.z), toG = Math.hypot(e.x - g.pin.x, e.z - g.pin.z) < 28, bk0 = toG ? 13 : 17, w = ease((t - o.airT) / Math.max(0.8, (o.total - o.airT) * 0.7)), bk = bk0 + clamp((b.y - o.land.y) * 0.8, 0, 16) * (1 - w), sd = o.side || 3.5; // hold near the landing and let it run out
    // stay behind the ball until it is nearly down, so it never flies over the camera
    const la = (o.land.x - o.from.x) * fx + (o.land.z - o.from.z) * fz, ba = (b.x - o.from.x) * fx + (b.z - o.from.z) * fz, bl = (b.x - o.from.x) * -fz + (b.z - o.from.z) * fx, ll = (o.land.x - o.from.x) * -fz + (o.land.z - o.from.z) * fx, in_ = ease((t - (o.airT - 2.1)) / 1.6);
    const ca = Math.min(la - bk, ba - 13), cl = lerp(bl, ll, in_) + sd * in_, px = o.from.x + fx * ca - fz * cl, pz = o.from.z + fz * ca + fx * cl, sx = px + (e.x - o.land.x) * w * 0.75, sz = pz + (e.z - o.land.z) * w * 0.75, tx = toG && t > o.airT ? lerp(b.x, g.pin.x, 0.3) : b.x, tz = toG && t > o.airT ? lerp(b.z, g.pin.z, 0.3) : b.z;
    const cy = Math.max(H.heightAt(sx, sz) + lerp(6.5, 3.6, w), o.land.y + lerp(6, 3.2, w)) + Math.max(0, b.y - o.land.y) * 0.5 * (1 - w), far = hyp(tx - this.p.x, tz - this.p.z), ly = t < o.airT ? Math.min(lerp(o.land.y, b.y, 0.6), this.p.y + far * 0.17) : lerp(b.y, e.y, 0.5) + 0.3;
    this.goal(sx, cy, sz, tx, ly, tz, lerp(54, 42, w), 2.3, 5);
  }
}
