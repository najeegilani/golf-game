// node tools/sim.mjs [rounds=20] [skill=mid] [courseId] : plays every hole with a simulated thumb and prints scores.
const [rounds = 20, skill = 'mid', only] = process.argv.slice(2);
const { COURSES, getHole } = await import('../src/courses/index.js'); const { Ball, buildObstacles } = await import('../src/engine/physics.js');
const S = await import('../src/engine/shot.js'); const { rng } = await import('../src/engine/rng.js');
const SK = { pure: [0, 0, 0, 'normal'], pro: [0.10, 0.012, 0.08, 'normal'], mid: [0.28, 0.035, 0.25, 'normal'], new: [0.5, 0.08, 0.5, 'easy'] }[skill];
const drain = g => { let r; do r = g.next(); while (!r.done); return r.value; };
export function playHole(hole, R, log) { const gauss = () => { let s = 0; for (let i = 0; i < 6; i++) s += R(); return (s - 3) / 0.707; };
  if (SK[3] === 'easy') hole = Object.assign(Object.create(null), hole, { pins: hole.pins.slice(0, 2), winds: hole.winds.slice(0, 1) }); const pin = { ...hole.pins[Math.floor(R() * hole.pins.length)] }; pin.y = hole.heightAt(pin.x, pin.z); const wind = hole.winds[Math.floor(R() * hole.winds.length)], obstacles = buildObstacles(hole); const T = hole.tees[{ easy: 2, normal: 1, pro: 0 }[SK[3]]] || hole.tees[0]; hole.activeTee = T; let pos = { x: T.x, z: T.z }, n = 0, pen = 0, putts = 0, first = true; const st = { water: 0, ob: 0, chasm: 0, tree: 0, stuck: 0 };
  while (n < 14) { let lie = S.lieAt(hole, pos.x, pos.z); if (first) lie = { ...lie, kind: 'tee', ...S.LIES.tee }; first = false; const c = drain(S.caddie({ hole, pos, pin, wind, obstacles, lie, assist: SK[3] })); n++; if (c.shot === 'putt') putts++;
    const putt = c.shot === 'putt', readE = putt ? (c.yaw - c.aimYaw) * gauss() * SK[0] * 1.6 + gauss() * SK[0] * 0.02 : gauss() * SK[0] * 0.05;
    const from = pos, l = S.makeLaunch(hole, pos, { club: c.club, shot: c.shot, yaw: c.yaw + readE, power: Math.min(1.1, c.need * (1 + gauss() * SK[1] * (putt ? 2.2 : 1.4))), path: gauss() * SK[0], tempo: gauss() * SK[2], lie, range: c.range, assist: SK[3], rand: R });
    const b = new Ball(hole, { pin, wind, obstacles, seed: (R() * 1e9) | 0, flagIn: c.shot !== 'putt' }).place(pos.x, pos.z).launch(l); const r = b.run(); if (b.hitTree) st.tree++;
    if (log) console.log(`  ${n} ${c.club.short}/${c.shot} ${lie.kind} need ${c.need.toFixed(2)} d ${Math.hypot(pin.x - from.x, pin.z - from.z).toFixed(1)} -> ${r} ${hole.surfaceAt(b.p.x, b.p.z)} left ${Math.hypot(pin.x - b.p.x, pin.z - b.p.z).toFixed(2)} q ${l.quality.toFixed(2)} ${b.hitTree || ''}`);
    if (r === 'holed') return { n: n + pen, putts, ...st, done: true }; if (r === 'water' || r === 'chasm') { pen++; st[r]++; pos = S.findDrop(hole, b.lastDry, pin); } else if (r === 'ob' || hole.surfaceAt(b.p.x, b.p.z) === 'ob') { pen++; st.ob++; } else pos = { x: b.p.x, z: b.p.z }; }
  return { n: n + pen, putts, ...st, done: false }; }
if (process.argv[1].endsWith('sim.mjs')) for (const c of COURSES) { if (only && c.id !== only) continue; let tot = 0, par = 0; console.log('\n' + c.name, c.theme, skill);
  for (let i = 0; i < c.holes.length; i++) { const h = getHole(c.id, i), a = [], R = rng(c.id + i); for (let k = 0; k < +rounds; k++) a.push(playHole(h, R, process.env.LOG && k === 0)); const m = f => a.reduce((s, q) => s + f(q), 0) / a.length; tot += m(q => q.n); par += h.par;
    console.log(`${i + 1} ${h.name.padEnd(18)} par ${h.par} ${Math.round(h.length)}m avg ${m(q => q.n).toFixed(2)} best ${Math.min(...a.map(q => q.n))} worst ${Math.max(...a.map(q => q.n))} putts ${m(q => q.putts).toFixed(2)} water ${m(q => q.water).toFixed(2)} chasm ${m(q => q.chasm).toFixed(2)} ob ${m(q => q.ob).toFixed(2)} tree ${m(q => q.tree).toFixed(2)} unfinished ${a.filter(q => !q.done).length}`); }
  console.log(`total ${tot.toFixed(1)} par ${par}`); }
