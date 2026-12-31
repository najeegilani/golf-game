// Framing of the start screen: where the title stands on each course and where the camera looks from.
// stage(graphics, hole, {width,height,t}) sets the title, sun and camera; call it each frame on the menu (t = seconds, slow drift).
// menuHole(theme) says which hole to build; stage() returns {golfer:{x,y,z}, yaw} for the figure and ball; leaveStage() hides the title.
// low moves the title down a little for tall mountains; sun is the side the light comes from, measured from the view (default: ahead and left).
export const SPOT = { links: { i: 7, along: .78, side: 0, turn: 0 }, pines: { i: 2, along: .76, side: 0, turn: 0 }, mesa: { i: 0, along: .82, side: 0, turn: 0 }, tropic: { i: 0, along: .75, side: 0, turn: -.05 }, alpine: { i: 6, along: .4, side: 0, turn: 2.8, sun: -1.35, low: .065 }, garden: { i: 2, along: .8, side: 0, turn: 0 } };
export const menuHole = id => (SPOT[id] || SPOT.links).i;
const at = (line, f) => { let L = 0; const d = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1])); d.forEach(x => L += x); let r = f * L; for (let i = 0; i < d.length; i++) { if (r <= d[i] || i === d.length - 1) { const k = r / d[i], a = line[i], b = line[i + 1]; return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(b[0] - a[0], -(b[1] - a[1])) }; } r -= d[i]; } };
const memo = new WeakMap(), TURN = 1.35, TURN_ADDRESS = 1;
export function stage(g, hole, { width, height, t = 0 } = {}) {
  const s = SPOT[hole.theme] || SPOT.links; let m = memo.get(hole);
  if (!m) { const p = at(hole.line, s.along), yaw = p.yaw + s.turn, rx = Math.cos(yaw), rz = Math.sin(yaw); m = { x: p.x + rx * s.side, z: p.z + rz * s.side, yaw }; m.y = Math.min(...[-5, 0, 5].map(k => hole.heightAt(m.x + rx * k, m.z + rz * k))) - .02; memo.set(hole, m); }
  const fx = Math.sin(m.yaw), fz = -Math.cos(m.yaw), rx = Math.cos(m.yaw), rz = Math.sin(m.yaw);
  const cam = g.camera, asp = width / height, fov = 36, tv = Math.tan(fov * Math.PI / 360), D = 10.7 / 2 / (tv * asp) / .95 + 1, sway = Math.sin(t * .22) * .16;
  // Where things sit on the picture, from the top (0) to the bottom (1): the title's ground line, the word Golf, the golfer's feet.
  const low = (s.low || 0) * Math.max(0, Math.min(1, (height - 720) / 120)), wide = asp / .45, base = .115 + .175 * wide + low, golfAt = base + .083 * wide, feet = Math.max(.585, Math.min(.66, 1 - 322 / height)), tall = Math.min(.37, feet - base + .07 - low), near = 1.8 / (tall * 2 * tv);
  const up = Math.atan((1 - 2 * base) * tv); let lo = .8, hi = 3.4, h = 1.7; const ang = y => Math.atan(h / D) + up + Math.atan((2 * y - 1) * tv); // angle below the horizon of a point at height y
  for (let i = 0; i < 14; i++) { h = (lo + hi) / 2; if (Math.atan(h / near) > ang(feet)) hi = h; else lo = h; }
  if (!m.set) {
    m.set = 1; const logo = g.setMenuLogo(true, { x: m.x, y: m.y, z: m.z }, -m.yaw), golf = logo && logo.getObjectByName('Golf');
    // Golf stands nearer the viewer, on its own patch of ground, made smaller so it keeps its size on the picture
    if (golf) { const d = Math.min(D - 7.5, h / Math.tan(ang(golfAt))), z = D - d, q = d / (D - 7.5), x = 5.15 * d / D - 3.45 * q; golf.userData.k = golf.userData.k || golf.scale.x; golf.scale.setScalar(golf.userData.k * q); golf.position.set(x, 0, z); golf.position.y = Math.max(...[.4, 1.8, 3.2].map(k => hole.heightAt(m.x + rx * (x + k * q) - fx * z, m.z + rz * (x + k * q) - fz * z))) - m.y - .02; }
    g.setTimeOfDay({ az: m.yaw + (s.sun ?? -.5), el: .36 }); }
  const cx = m.x - fx * D + rx * sway, cz = m.z - fz * D + rz * sway, gd = D - near, gl = -.29 * tv * asp * near, G = { x: m.x - fx * gd + rx * gl, z: m.z - fz * gd + rz * gl };
  const cy = Math.max(hole.heightAt(G.x, G.z) + h, hole.heightAt(cx, cz) + .9);
  cam.position.set(cx, cy, cz); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  const pitch = Math.atan2(cy - m.y, D) + up; cam.lookAt(cx + fx * Math.cos(pitch) - rx * sway / D, cy - Math.sin(pitch), cz + fz * Math.cos(pitch) - rz * sway / D);
  // The golfer stands close, turned towards the viewer and at ease. The spot returned is the ball's, one club length in front of the feet.
  const yaw = m.yaw + (g.golfer && g.golfer.present ? TURN : TURN_ADDRESS), r = .93; m.golfer = { x: G.x + Math.cos(yaw) * r, z: G.z + Math.sin(yaw) * r, yaw }; m.golfer.y = hole.heightAt(m.golfer.x, m.golfer.z);
  // graphics' own relaxed pose when it has one; until then the golfer stands over the ball
  if (g.golfer && g.golfer.present && g.golfer.state.mode === 'address') g.golfer.present(); return m;
}
export function leaveStage(g, hole) { const m = hole && memo.get(hole); if (m) m.set = 0; g.setMenuLogo(false); }
