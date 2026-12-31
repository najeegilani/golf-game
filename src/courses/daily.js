// Daily challenge: three layouts generated from the date (a par 3, a par 4 and a par 5).
// Every layout is compiled and checked before it is used, so a bad roll is replaced, never played.
import { rng, hash, compileHole } from './terrain.js';

const WORDS = {
  links: [['Salt', 'Heron', 'Driftwood', 'Tern', 'Marram', 'Oyster', 'Harbour', 'Samphire', 'Curlew', 'Shingle', 'Breaker', 'Sandpiper'], ['Reach', 'Hollow', 'Point', 'Steps', 'Turn', 'Bank', 'Gap', 'Ledge']],
  pines: [['Rowan', 'Fox', 'Russet', 'Lantern', 'Hazel', 'Otter', 'Bramble', 'Copper', 'Owl', 'Juniper', 'Badger', 'Amber'], ['Run', 'Hollow', 'Bend', 'Crossing', 'Glade', 'Landing', 'Rise', 'Water']],
  mesa: [['Coyote', 'Ochre', 'Raven', 'Lizard', 'Sandstone', 'Agave', 'Thunder', 'Dusty', 'Kestrel', 'Clay', 'Jackrabbit', 'Copper'], ['Shelf', 'Gulch', 'Drop', 'Notch', 'Wash', 'Ledge', 'Pass', 'Bend']],
  tropic: [['Palm', 'Parrot', 'Ember', 'Coral', 'Hibiscus', 'Turtle', 'Mango', 'Basalt', 'Monsoon', 'Conch', 'Pumice', 'Orchid'], ['Cove', 'Landing', 'Shore', 'Rise', 'Bend', 'Shallows', 'Steps', 'Point']],
  alpine: [['Larch', 'Marmot', 'Gentian', 'Cowbell', 'Snowmelt', 'Eagle', 'Glacier', 'Clover', 'Summit', 'Thistle', 'Granite', 'Chamois'], ['Meadow', 'Ridge', 'Pass', 'Steps', 'Drop', 'Hollow', 'Crossing', 'View']],
  garden: [['Willow', 'Blossom', 'Heron', 'Maple', 'Paper', 'Moss', 'Crane', 'Iris', 'Bamboo', 'Azalea', 'Moonlit', 'Plum'], ['Gate', 'Pond', 'Path', 'Bridge', 'Terrace', 'Grove', 'Steps', 'Turn']],
};
const LAND = { links: 9, pines: 6, mesa: 12, tropic: 7, alpine: 12, garden: 6 };
const SIX_FROM = '2027-01-02'; // dates before this keep their old three-course rotation

export function makeSpec(theme, kind, seed) {
  const r = rng(seed), R = (a, b) => a + (b - a) * r(), P = a => a[(r() * a.length) | 0], m = r() < 0.5 ? -1 : 1, L = LAND[theme];
  const X = pts => pts.map(p => [p[0] * m, ...p.slice(1)]);
  const s = { id: 'daily-' + seed.toString(36), seed, par: kind[0], waters: [], chasms: [], bunkers: [], hills: [], plats: [], fairways: [], props: [] };
  const bunk = (x, d, a, b, rot = 0) => s.bunkers.push(theme === 'links' ? { blob: [x * m, d, Math.min(a, b) * 0.75 + 0.6, Math.min(a, b) * 0.75 + 0.6], wob: 0.06, depth: 1.35, pot: true } : { blob: [x * m, d, a, b, rot * m], wob: 0.2, depth: 1 });
  const wet = (o, drop = theme === 'links' ? 8 : 2.6) => s.waters.push({ bank: theme === 'links' ? 9 : 9, cliff: theme === 'links', depth: 2.6, ...o, level: L - drop });
  // a gap to carry: gorge in the wood and desert, cove or burn by the sea
  const gap = (pts, w) => { if (theme === 'mesa') s.chasms.push({ path: X(pts.map(p => [p[0], p[1], w])), floor: L - 20, wall: Math.min(11, w * 0.7) }); else wet({ path: X(pts.map(p => [p[0], p[1], w])) }, theme === 'links' ? 6 : 2.6); };
  const green = (x, d, o = {}) => {
    const rx = o.rx || R(13, 16), rd = o.rd || R(13, 17);
    s.green = { blob: [x * m, d, rx, rd, R(-25, 25)], tilt: [R(150, 215), R(1.2, 1.9)], lift: R(0.4, 0.9), ...o.g };
    const f = r(); if (!o.flat) { if (f < 0.4) s.green.tiers = [[0, R(-1, 3), P([0, 0, 40, 80, -40]), R(0.25, 0.36), 6]]; else if (f < 0.75) s.green.bumps = [[R(-5, 5), R(-4, 4), R(0.2, 0.32), 6]]; else s.green.bumps = [[-6, 3, 0.22, 6], [6, -3, 0.2, 6]]; }
    s.pins = [[-rx * 0.4, -rd * 0.35], [rx * 0.4, -rd * 0.25], [-rx * 0.35, rd * 0.4], [rx * 0.4, rd * 0.4]];
    return [rx, rd];
  };
  const kindName = kind[1]; let tip = '';

  if (kindName === 'carry3') { const l = R(135, 178); s.line = [[0, 0], [R(-6, 6), l]]; const g = s.line[1]; s.elev = [[0, L + R(1, 8)], [l * 0.35, L], [l, L]];
    s.tees = [[0, 0], [-12, 2], [12, 6]]; const w = R(24, 34); gap([[-120, l * 0.5 - R(-14, 14)], [-50, l * 0.5 + 5], [0, l * 0.5 - 2], [50, l * 0.5 + 4], [120, l * 0.5 + R(-14, 14)]], w); s.fairways = [{ blob: [g[0], l, 23, 21], wob: 0.1 }];
    green(g[0] * m, l, { rx: 15, rd: 13 }); bunk(g[0] * m + 21, l + 2, 4, 7); bunk(g[0] * m - 6, l + 20, 7, 4); tip = 'All carry. Take the club that reaches the middle, not the flag.'; }
  else if (kindName === 'island3') { const l = R(110, 130); s.line = [[0, 0], [0, l]]; s.elev = [[0, L + 3], [35, L], [l + 60, L]]; s.tees = [[0, 0], [-12, 2], [12, 6]]; s.corridor = 74;
    wet({ poly: X([[-62, l - 72], [-20, l - 84], [26, l - 80], [66, l - 62], [74, l - 8], [58, l + 38], [8, l + 50], [-44, l + 42], [-72, l]]), cliff: false }, 2.4); s.fairways = [{ blob: [0, l, 23, 20.5], wob: 0.04 }];
    s.green = { blob: [0, l, 16, 14, R(-20, 20)], wob: 0.08, h: L - 0.9, apron: 20, tilt: [180, 1.3], bumps: [[R(-7, 7), R(-3, 3), 0.24, 6]] }; s.pins = [[0, -5], [-7, 3], [7, 3], [0, 7]]; tip = 'Water on every side. The middle of the green wins.'; }
  else if (kindName === 'drop3') { const l = R(125, 170), h = R(15, 0.2 * l - 2); s.line = [[0, 0], [R(-8, 8), l]]; const g = s.line[1]; s.elev = [[0, L + h], [5, L + h - 0.3], [46 + h * 0.3, L + 2], [l, L]]; s.tees = [[0, 0, null, 0.8, 5], [-13, 0, null, -0.2, 5], [13, 0, null, -1, 5]];
    s.fairways = [{ blob: [g[0], l - 14, 17, 25], wob: 0.12 }]; green(g[0] * m, l); bunk(g[0] * m - 20, l - 3, 4, 8); bunk(g[0] * m + 19, l + 5, 4, 7); bunk(g[0] * m + 6, l - 21, 7, 4); tip = 'A long way down. Take less club and let it fall.'; }
  else if (kindName === 'bowl3') { const l = R(160, 195); s.line = [[0, 0], [R(-6, 6), l]]; const g = s.line[1]; s.elev = [[0, L + 9], [70, L], [l, L]]; s.tees = [[0, 0], [2, 18], [-2, 38]];
    s.fairways = [{ path: [[g[0], l - 66, 11], [g[0], l - 34, 17], [g[0], l + 4, 24]] }]; green(g[0] * m, l, { flat: true, rx: 17, rd: 18, g: { bowl: 0.2, tilt: [180, 0.6], apron: 22, lift: -1 } });
    s.hills = [[g[0] - 40, l + 4, 9, 13, 34], [g[0] + 40, l + 4, 9, 13, 34], [g[0], l + 44, 10, 40, 13]]; bunk(g[0] * m - 21, l - 25, 6, 5); bunk(g[0] * m + 21, l - 23, 6, 5); tip = 'Long, but the slopes gather. Anything on the banks comes back.'; }
  else if (kindName === 'dogleg4') { const a = R(38, 80), k = R(200, 225), e = R(330, 365); s.line = X([[0, 0], [-6, 120], [0, k], [a * 0.55, k + (e - k) * 0.6], [a, e]]); s.elev = [[0, L + R(2, 10)], [130, L + R(-1, 1)], [e, L + R(-1, 6)]]; s.tees = [[0, 0], [0, 18], [1, 38]];
    s.fairways = [{ path: X([[-3, 95, 13], [-6, 150, 18], [0, k, 21], [a * 0.36, k + (e - k) * 0.4, 17], [a * 0.72, k + (e - k) * 0.76, 13], [a * 0.84, e - 22, 11]]) }]; const [w] = green(a, e);
    bunk(23, k - 8, 4.5, 8, 10); bunk(-24, k + 14, 4.5, 9); bunk(a - w - 6, e - 4, 4, 8); if (theme === 'links' || r() < 0.5) bunk(a + w + 6, e + 3, 4, 7); if (r() < 0.45) wet({ blob: [(a * 0.4 + 46) * m, k + 24, 17, 30, 20 * m], cliff: false, bank: 8 }, 2.4);
    tip = 'Cut the corner for a short iron, or take the long way for the better angle.'; }
  else if (kindName === 'drive4') { const l = R(272, 300), a = R(10, 30); s.line = X([[0, 0], [-12, 120], [-14, 195], [a, l]]); s.elev = [[0, L + R(4, 12)], [150, L], [l, L]]; s.tees = [[0, 0], [0, 16], [-1, 32]];
    s.fairways = [{ path: X([[-7, 86, 13], [-13, 140, 18], [-14, 195, 19], [-2, 236, 13], [a * 0.75, l - 24, 11]]) }]; const [w] = green(a, l, { rx: 14, rd: 15 });
    if (r() < 0.6) wet({ blob: [(a + 30) * m, l - 46, 17, 24, -14 * m], cliff: false, bank: 8 }, 2.4); else { bunk(a + 8, l - 38, 6, 5); bunk(a + 17, l - 25, 6, 5); } bunk(a - w - 6, l + 2, 4, 8); bunk(-33, 190, 4.5, 9); bunk(-6, 244, 6, 4.5); tip = 'Reachable from the tee, with trouble on the direct line.'; }
  else if (kindName === 'gorge4') { const l = R(355, 385), k = R(288, 300), x = R(-16, 16); s.line = X([[0, 0], [-10, 130], [-12, 220], [x, l]]); s.elev = [[0, L + R(4, 10)], [70, L + 2], [l, L + 1]]; s.tees = [[0, 0], [1, 18], [2, 38]]; s.corridor = 70;
    s.fairways = [{ path: X([[-7, 94, 13], [-11, 150, 18], [-12, 205, 20], [-10, 246, 14]]) }, { blob: [x * m, l - 25, 16, 10], wob: 0.1 }]; const w0 = 15; gap([[-130, k + 6], [-40, k - 3], [30, k + 2], [130, k - 5]], w0); const [w] = green(x, l);
    bunk(-34, 205, 4.5, 9); bunk(11, 216, 4.5, 9); bunk(x - w - 6, l + 2, 4, 8); bunk(x + 3, l + 20, 8, 4); tip = 'Leave the tee shot short of the gap, then trust one good strike.'; }
  else if (kindName === 'split4') { const l = R(375, 405); s.line = X([[0, 0], [16, 130], [30, 230], [4, l]]); s.elev = [[0, L + 6], [120, L], [l, L + 3]]; s.tees = [[0, 0], [1, 20], [2, 42]]; s.corridor = 74;
    s.fairways = [{ path: X([[20, 108, 15], [30, 180, 21], [30, 250, 20], [18, 312, 17], [8, l - 38, 13]]) }, { path: X([[-24, 146, 9], [-28, 205, 12], [-24, 262, 10]]) }]; s.plats = [{ path: X([[-24, 150, 14], [-28, 205, 16], [-24, 258, 14]]), h: L + 7, wall: 15 }];
    const [w] = green(4, l); bunk(-42, 214, 4, 7); bunk(38, 214, 5, 9); bunk(4 + w + 6, l - 6, 4, 8); bunk(4 - w * 0.2, l - 26, 7, 4); tip = 'The narrow upper shelf shortens the hole and opens the view of the flag.'; }
  else if (kindName === 'bend5') { const a = R(30, 55), l = R(480, 515); s.line = X([[0, 0], [-16, 130], [-22, 235], [a * 0.7, 345], [a, 430], [a * 0.5, l]]); s.elev = [[0, L + R(3, 10)], [130, L], [300, L + R(-2, 2)], [l, L + R(0, 5)]]; s.tees = [[0, 0], [0, 22], [-2, 46]]; s.corridor = 68;
    s.fairways = [{ path: X([[-9, 96, 14], [-18, 165, 19], [-22, 235, 21], [6, 298, 17], [a * 0.72, 348, 18], [a, 412, 18], [a * 0.8, l - 32, 12]]) }]; const [w] = green(a * 0.5, l);
    wet({ blob: [(-34) * m, 372, 24, 42, -8 * m], cliff: false, bank: 8 }, 2.4); bunk(10, 232, 5, 9); bunk(-48, 226, 4.5, 9); bunk(a + 23, 400, 4.5, 9); bunk(a * 0.5 - w - 6, l + 4, 4, 8); bunk(a * 0.5 + w + 6, l - 2, 4, 8); tip = 'Two bends and one pond. Play it in three, or cut across the water in two.'; }
  else if (kindName === 'cross5') { const l = R(485, 520), x = R(-14, 14); s.line = X([[0, 0], [8, 140], [-4, 250], [-20, 350], [x, l]]); s.elev = [[0, L + R(3, 9)], [140, L], [l, L + 2]]; s.tees = [[0, 0], [0, 22], [2, 46]]; s.corridor = 68;
    s.fairways = [{ path: X([[5, 100, 14], [8, 165, 20], [0, 225, 20], [-5, 254, 15]]) }, { path: X([[-14, 316, 15], [-20, 352, 19], [-14, 400, 18], [-6, l - 92, 14]]) }]; const st = theme === 'mesa' ? 11 : 3.4;
    const stream = d => theme === 'mesa' ? s.chasms.push({ path: X([[-120, d + 9, st], [-50, d - 3, st * 0.9], [0, d + 2, st], [55, d - 4, st * 0.85], [120, d + 5, st]]), floor: L - 14, wall: 8 }) : s.waters.push({ path: X([[-110, d + 8, st], [-40, d - 2, st], [20, d + 3, st], [110, d - 6, st]]), level: L - 1.9, bank: 7, depth: 0.9, flow: 1, kind: 'stream' });
    stream(286); stream(l - 52); const [w] = green(x, l); bunk(28, 214, 4.5, 9); bunk(-42, 356, 4.5, 9); bunk(x + w + 6, l, 4, 8); bunk(x, l + 21, 8, 4); tip = 'Two crossings. Choose which one to lay back from before you swing.'; }

  s.tip = tip;
  if (theme === 'mesa' && !['bowl3', 'split4'].includes(kindName)) { const D = s.line[s.line.length - 1][1]; s.plats.push({ blob: [100 + (s.corridor || 62) - 62, D * R(0.4, 0.8), 26, R(36, 60)], h: L + R(14, 22), wall: 14, keep: 1 }); if (r() < 0.6) s.plats.push({ blob: [-104 - (s.corridor || 62) + 62, D * R(0.3, 0.8), 24, R(36, 60)], h: L + R(6, 10), wall: 14, keep: 1 }); }
  if (theme !== 'mesa') { const D = s.line[s.line.length - 1][1], g = s.line[s.line.length - 1][0]; if (kindName !== 'island3' && kindName !== 'bowl3') s.hills.push([g, D + 44, R(6, 10), 38, 15]); for (let d = 90; d < D - 60; d += R(90, 140)) s.hills.push([(r() < 0.5 ? -1 : 1) * R(58, 74), d, R(6, 10), 18, R(35, 60)]); }
  const top = (theme === 'links' ? 7 : { mesa: 5.5, tropic: 5.5, alpine: 4.5, garden: 3.5 }[theme] || 4) * (kindName === 'island3' ? 0.65 : 1);
  s.winds = [0.35, 0.65, 1].map(k => [Math.round(top * k * R(0.8, 1.1) * 10) / 10, Math.round(R(0, 360))]);
  return s;
}

export function valid(h) {
  if (h.pins.length < 3) return 'pins';
  for (const t of h.tees) { if (h.surfaceAt(t.x, t.z) !== 'tee') return 'tee'; if (h.waters.length && h.edge(t.x, t.z, 'water') < 9 || h.edge(t.x, t.z, 'chasm') < 9) return 'tee edge'; }
  for (const p of h.greens[0]) if (h.surfaceAt(p[0], p[1]) === 'water' || h.edge(p[0], p[1], 'chasm') < 3) return 'green wet';
  for (const b of h.bunkers) for (const p of b) if (h.surfaceAt(p[0], p[1]) === 'water' || h.edge(p[0], p[1], 'chasm') < 1) return 'bunker wet';
  let bad = 0, n = 0; for (const f of h.fairways) for (const p of f) { n++; const s = h.surfaceAt(p[0], p[1]); if (s === 'water' || s === 'hazard' || s === 'ob') bad++; }
  if (bad > n * 0.06) return 'fairway wet';
  return '';
}

const KINDS = { 3: ['carry3', 'island3', 'drop3', 'bowl3'], 4: ['dogleg4', 'drive4', 'gorge4', 'split4'], 5: ['bend5', 'cross5'] };
export function dailySpecs(date) {
  const day = Math.floor(Date.parse(date + 'T00:00:00Z') / 864e5), base = hash('lsg-daily-' + date), r = rng(base);
  const six = date >= SIX_FROM, theme = six ? ['links', 'tropic', 'pines', 'garden', 'mesa', 'alpine'][day % 6] : ['links', 'pines', 'mesa'][((day % 3) + 3) % 3], order = [[3, 4, 5], [4, 3, 5], [4, 5, 3], [5, 3, 4]][(r() * 4) | 0], used = new Set();
  // step through the kinds day by day so that neighbouring days never repeat a shape
  const specs = order.map((par, i) => {
    const list = KINDS[par]; let k = list[(six ? day + Math.floor(day / 6) + par : Math.floor(day / 3) + (day % 3) + par) % list.length]; if ((theme === 'mesa' || theme === 'garden') && k === 'island3') k = 'carry3';
    let s; for (let t = 0; t < 24; t++) { s = makeSpec(theme, [par, k], (base + i * 7919 + t * 104729) >>> 0); if (!valid(compileHole(s, theme))) break; }
    let name; do name = WORDS[theme][0][(r() * 12) | 0] + ' ' + WORDS[theme][1][(r() * 8) | 0]; while (used.has(name)); used.add(name);
    if (six && i === (day >> 1) % 3) s.props.push(['balloon', (r() < 0.5 ? -1 : 1) * (26 + 12 * r()), 225 + 40 * r(), 0, 1, { up: 38 + 10 * r() }]);
    return Object.assign(s, { name, si: i + 1 });
  });
  return { theme, name: 'Daily challenge', specs, setup: specs.map(() => ({ pin: (r() * 4) | 0, wind: (r() * 3) | 0, tee: 0 })) };
}
