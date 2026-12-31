// Framing of the start screen: where the title stands on each course and where the camera looks from.
// stage(graphics, hole, {width,height,t}) sets the title, sun and camera; call it each frame on the menu (t = seconds, slow drift).
// menuHole(theme) says which hole to build; stage() returns {golfer:{x,y,z}, yaw} for the figure and ball; leaveStage() hides the title.
export const SPOT = { links: { i: 7, along: .78, side: 0, turn: 0 }, pines: { i: 2, along: .76, side: 0, turn: 0 }, mesa: { i: 0, along: .82, side: 0, turn: 0 } };
export const menuHole = id => (SPOT[id] || SPOT.links).i;
const at = (line, f) => { let L = 0; const d = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1])); d.forEach(x => L += x); let r = f * L; for (let i = 0; i < d.length; i++) { if (r <= d[i] || i === d.length - 1) { const k = r / d[i], a = line[i], b = line[i + 1]; return { x: a[0] + (b[0] - a[0]) * k, z: a[1] + (b[1] - a[1]) * k, yaw: Math.atan2(b[0] - a[0], -(b[1] - a[1])) }; } r -= d[i]; } };
const memo = new WeakMap();
export function stage(g, hole, { width, height, t = 0 } = {}) {
  const s = SPOT[hole.theme] || SPOT.links; let m = memo.get(hole);
  if (!m) { const p = at(hole.line, s.along), yaw = p.yaw + s.turn, rx = Math.cos(yaw), rz = Math.sin(yaw); m = { x: p.x + rx * s.side, z: p.z + rz * s.side, yaw }; m.y = Math.min(...[-5, 0, 5].map(k => hole.heightAt(m.x + rx * k, m.z + rz * k))) - .02; memo.set(hole, m); }
  const fx = Math.sin(m.yaw), fz = -Math.cos(m.yaw), rx = Math.cos(m.yaw), rz = Math.sin(m.yaw);
  const cam = g.camera, asp = width / height, fov = 36, th = Math.tan(fov * Math.PI / 360) * asp, D = 10.7 / 2 / th / .95 + 1, sway = Math.sin(t * .22) * .9;
  if (!m.set) {
    m.set = 1; const logo = g.setMenuLogo(true, { x: m.x, y: m.y, z: m.z }, -m.yaw), golf = logo && logo.getObjectByName('Golf');
    // Golf stands nearer the viewer, on its own patch of ground
    if (golf) { const z = 7.5, x = 5.15 * (D - z) / D - 3.45; golf.position.set(x, 0, z); golf.position.y = Math.max(...[.4, 1.8, 3.2].map(k => hole.heightAt(m.x + rx * (x + k) - fx * z, m.z + rz * (x + k) - fz * z))) - m.y - .03; }
    g.setTimeOfDay({ az: m.yaw + .62, el: .27 }); }
  // title baseline sits a third of the way down whatever the screen shape
  const h = 5.4 * D / 36, cx = m.x - fx * D + rx * sway, cz = m.z - fz * D + rz * sway, cy = Math.max(m.y + h, hole.heightAt(cx, cz) + 2.2);
  cam.position.set(cx, cy, cz); if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix(); }
  const down = Math.atan2(cy - m.y, D), v = Math.tan(fov * Math.PI / 360) * .29; // baseline .29 of half-height above centre
  const pitch = down + Math.atan(v); cam.lookAt(cx + fx * Math.cos(pitch) - rx * sway / D, cy - Math.sin(pitch), cz + fz * Math.cos(pitch) - rz * sway / D);
  // golfer and ball: nearer than the title, right of middle, so nothing covers the words
  m.golfer = { x: m.x - fx * D * .36 + rx * 1.1, z: m.z - fz * D * .36 + rz * 1.1, yaw: m.yaw }; m.golfer.y = hole.heightAt(m.golfer.x, m.golfer.z); return m;
}
export function leaveStage(g, hole) { const m = hole && memo.get(hole); if (m) m.set = 0; g.setMenuLogo(false); }
