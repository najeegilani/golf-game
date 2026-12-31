// node tools/calibrate.mjs : solves ball speed for each club, shot and power so that carry is linear in power. Writes src/engine/clubtable.js
import fs from 'fs'; const f = new URL('../src/engine/clubtable.js', import.meta.url); if (!fs.existsSync(f)) fs.writeFileSync(f, 'export const CARRY = {};');
const { Ball } = await import('../src/engine/physics.js'); const { CLUBS, recipe, shotsFor, rad } = await import('../src/engine/clubs.js');
const flat = { heightAt: () => 0, normalAt: (x, z, o) => { o.x = 0; o.y = 1; o.z = 0; return o; }, surfaceAt: () => 'fairway', waterLevelAt: () => null, bounds: { minX: -999, maxX: 999, minZ: -999, maxZ: 999 } };
const shoot = (v, r, k) => { const b = new Ball(flat).place(0, 0).launch({ yaw: 0, speed: v, la: rad(r.la), spin: r.spin * k, tilt: 0 }); b.run(); return b; };
const out = {}, spinK = p => 0.45 + 0.55 * Math.min(p, 1);
for (const c of CLUBS) { if (c.kind === 'putter') continue; for (const s of shotsFor(c, 0, 'fairway')) { const r = recipe(c, s), a = [];
  for (let i = 0; i <= 12; i++) { const p = Math.max(0.02, i / 10), want = r.max * p; let lo = 1, hi = 95; for (let n = 0; n < 24; n++) { const m = (lo + hi) / 2, b = shoot(m, r, spinK(p)); if (-b.carryPos.z < want) lo = m; else hi = m; } a.push(+lo.toFixed(2)); }
  out[c.id + ':' + s] = a; const b = shoot(a[10], r, 1), d = Math.atan2(0, 1); console.log((c.id + ':' + s).padEnd(14), 'speed', a[10], 'carry', (-b.carryPos.z).toFixed(0), 'apex', b.apex.toFixed(0), 'total', (-b.p.z).toFixed(0), 'time', b.t.toFixed(1)); } }
fs.writeFileSync(f, '// Made by tools/calibrate.mjs. Ball speed in m/s at power 0, 10, ... 120 %.\nexport const CARRY = ' + JSON.stringify(out) + ';\n');
