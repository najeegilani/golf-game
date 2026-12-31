// Living scenery: outer woods, undergrowth, animals and spectators. Visual only: physics never reads it, so it
// is built the first time somebody looks at hole.scene. Everything comes from the hole's seed: same hole, same plants.
//   far, flora: [{kind, n, data}] data = Float32Array, 6 numbers per plant: x, y, z, size, rot, seed 0..1
//               size is the height in metres for far trees and a multiplier around 1 for flora
//   life:  [{kind, x, y, z, rot, n, r, move}]   crowd: [{x, y, z, rot, n, seed}]
import { rng, makeNoise, TAU, lerp } from './terrain.js';

const FAR = {
  links: { n: 1250, reach: 300, scale: 70, bias: -0.12, mix: [['gorse', 0.72, 1.2, 2.6], ['shrub', 0.18, 0.8, 1.8], ['scots', 0.10, 4, 8]], copse: 'scots' },
  pines: { n: 1500, reach: 260, scale: 90, bias: 0.55, mix: [['pine', 0.52, 13, 24], ['maple', 0.2, 9, 15], ['birch', 0.2, 10, 16], ['scots', 0.08, 12, 18]] },
  tropic: { n: 1400, reach: 240, scale: 70, bias: 0.3, mix: [['palm', 0.6, 8, 15], ['frond', 0.4, 1.5, 3.2]] },
  alpine: { n: 1500, reach: 280, scale: 80, bias: 0.25, mix: [['pine', 0.66, 11, 22], ['larch', 0.26, 10, 18], ['shrub', 0.08, 0.7, 1.6]] },
  garden: { n: 1400, reach: 240, scale: 60, bias: 0.4, mix: [['cherry', 0.34, 5, 9], ['maple', 0.18, 6, 11], ['bamboo', 0.24, 7, 12], ['scots', 0.14, 9, 15], ['pine', 0.1, 11, 18]] },
  mesa: { n: 1000, reach: 300, scale: 60, bias: 0.1, mix: [['shrub', 0.5, 0.7, 1.8], ['cactus', 0.22, 3.5, 7.5], ['joshua', 0.28, 3.2, 6.5]] },
};
const COUNT = { links: 6500, pines: 6500, mesa: 5000, tropic: 6500, alpine: 6500, garden: 6500 };
const pick = (r, list) => { let s = 0; for (const m of list) s += m[1]; let u = r() * s; for (const m of list) { if (u < m[1]) return m; u -= m[1]; } return list[0]; };

export function makeScene(hole, spec) {
  const r = rng(hole.seed ^ 0x3c17), T = hole.theme, patch = makeNoise(hole.seed + 21), fine = makeNoise(hole.seed + 22);
  const { edge, heightAt, routeDist, bounds: B, line, green: G } = hole, tee = hole.tees[0], nn = { x: 0, y: 1, z: 0 };
  const solids = hole.props.filter(p => p.solid || p.keep).map(p => [p.x, p.z, (p.keep || p.solid) + 1]);
  const bags = new Map(), put = (bag, kind, x, z, size) => { const k = bag + kind; let b = bags.get(k); if (!b) bags.set(k, b = { bag, kind, a: [] }); b.a.push(x, heightAt(x, z), z, size, r() * TAU, r()); };
  const inProp = (x, z) => solids.some(s => Math.hypot(s[0] - x, s[1] - z) < s[2]);
  const buckets = new Map(), key = (x, z) => Math.floor(x / 10) * 4096 + Math.floor(z / 10);
  for (const t of hole.trees) { const k = key(t.x, t.z); (buckets.get(k) || buckets.set(k, []).get(k)).push(t); }
  const treeNear = (x, z, d) => { for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const t of buckets.get(key(x + i * 10, z + j * 10)) || []) if (Math.hypot(t.x - x, t.z - z) < d) return t; return null; };

  // ---- outer land: copses and thickets with clearings, thinning with distance ----
  const F = FAR[T], c = [];
  for (let i = 0; i < F.n * 14 && c.length < F.n; i++) {
    const m = F.reach * Math.pow(r(), 1.5), x = lerp(B.minX - m, B.maxX + m, r()), z = lerp(B.minZ - m, B.maxZ + m, r());
    const rd = routeDist(x, z), inside = x > B.minX && x < B.maxX && z > B.minZ && z < B.maxZ;
    if (rd < hole.corridor + (T === 'pines' ? 14 : 4)) continue;
    const wood = patch(x / F.scale, z / F.scale) + F.bias; if (r() > wood * 2.4 + 0.08) continue;
    if (edge(x, z, 'water') < 4 || edge(x, z, 'chasm') < 3 || inProp(x, z)) continue;
    if (inside) { if (treeNear(x, z, 4)) continue; hole.normalAt(x, z, nn); if (nn.y < 0.78) continue; }
    const deep = wood > 0.42 && F.copse, k = deep && r() < 0.5 ? F.mix.find(q => q[0] === F.copse) : pick(r, F.mix);
    // bright trees only near the course: far up a hillside a lone one reads as a floating dot
    const plain = (T === 'alpine' && k[0] === 'larch' || T === 'garden' && (k[0] === 'cherry' || k[0] === 'maple')) && rd > hole.corridor + 95 ? F.mix.find(q => q[0] === 'pine') : k;
    c.push(1); put('far', plain[0], x, z, lerp(plain[2], plain[3], r()));
  }

  // ---- undergrowth, in clumps, thickest where the player stands and looks ----
  const want = Math.round(COUNT[T] * (spec.flora ?? 1)); let n = 0;
  const len = line.length;
  const crest = (x, z, h) => h - (heightAt(x + 13, z) + heightAt(x - 13, z) + heightAt(x, z + 13) + heightAt(x, z - 13)) / 4;
  for (let i = 0; i < want * 5 && n < want; i++) {
    let x, z; const u = r();
    if (u < 0.62) { const p = line[(r() * len) | 0], a = r() * TAU, d = 12 + 46 * Math.pow(r(), 0.8); x = p[0] + Math.cos(a) * d; z = p[1] + Math.sin(a) * d; }
    else if (u < 0.70) { const a = r() * TAU, d = 8 + 30 * r(); x = tee.x + Math.cos(a) * d; z = tee.z + Math.sin(a) * d; }
    else if (u < 0.86) { const a = r() * TAU, d = G.r + 4 + 30 * r(); x = G.x + Math.cos(a) * d; z = G.z + Math.sin(a) * d; }
    else { x = lerp(B.minX, B.maxX, r()); z = lerp(B.minZ, B.maxZ, r()); }
    const fw = edge(x, z, 'fairway'), wat = edge(x, z, 'water');
    let kind, clump = 1, spread = 1, s0 = 0.75, s1 = 1.25, gap = 2.5;
    const w = patch(x / 26, z / 26), v = fine(x / 15, z / 15), h = heightAt(x, z);
    if (wat < 0) { // floating leaves on still water only
      if ((T !== 'pines' && T !== 'garden' && T !== 'tropic') || wat > -1.2 || wat < -11 || v < 0.22 || !hole.waters.some(q => !q.flow && q.kind !== 'sea')) continue;
      const lv = hole.waterLevelAt(x, z); if (lv === null || lv <= 0 || hole.waters.some(q => q.flow && Math.abs(q.level - lv) < 0.01)) continue;
      const m = 2 + (r() * 3 | 0); if ((bags.get('floralily')?.a.length || 0) > 170 * 6) continue; for (let k = 0; k < m; k++) { const px = x + (r() - 0.5) * 4, pz = z + (r() - 0.5) * 4; if (edge(px, pz, 'water') < -0.8) { put('flora', 'lily', px, pz, lerp(0.7, 1.4, r())); const b = bags.get('floralily').a; b[b.length - 5] = lv; n++; } } continue;
    }
    hole.normalAt(x, z, nn); const steep = nn.y < 0.8;
    if (T === 'links') {
      const up = crest(x, z, h);
      if (wat < 13) { const q = r(); if (q < 0.36) { kind = 'seapink'; clump = 7; spread = 1.6; } else if (q < 0.62 || steep) { kind = 'rock'; clump = 2; spread = 2.4; s0 = 0.4; s1 = 1.7; } else { kind = 'marram'; clump = 5; spread = 2; } }
      else if (up > 0.55 || edge(x, z, 'bunker') < 4) { kind = r() < 0.78 ? 'marram' : 'fescue'; clump = 7; spread = 2.6; s1 = 1.35; }
      else if (w > 0.16 && fw > 9) { kind = 'heather'; clump = 9; spread = 2.8; s1 = 1.4; }
      else if (r() < 0.025) { kind = 'rock'; clump = 3; spread = 1.8; s0 = 0.3; s1 = 1.1; }
      else if (v < 0.02 && r() < 0.93) continue; // tall grass grows in drifts, with short turf between them
      else { kind = 'fescue'; clump = 13; spread = 2.6 + 2 * r(); s0 = 0.55; s1 = 0.95 + Math.min(0.5, Math.max(0, v)); gap = 2; }
    } else if (T === 'pines') {
      const t = treeNear(x, z, 9), q = r();
      if (wat < 3.2) { kind = q < 0.75 ? 'reed' : 'rock'; clump = kind === 'reed' ? 9 : 2; spread = kind === 'reed' ? 1.5 : 1.4; s0 = kind === 'reed' ? 0.7 : 0.35; gap = 0.2; }
      else if (t && fw > 6) {
        if (q < 0.50) { kind = 'fern'; clump = 6; spread = 2.4; } else if (q < 0.72) { kind = 'leafpile'; clump = 2; spread = 3; }
        else if (q < 0.82) { kind = 'toadstool'; clump = 5; spread = 0.8; } else if (q < 0.88) { kind = 'log'; s0 = 0.8; } else if (q < 0.93) { kind = 'stump'; } else { kind = 'rock'; clump = 3; spread = 1.5; s0 = 0.3; s1 = 1.3; }
      } else if (v > 0.16) { kind = 'wildflower'; clump = 15; spread = 2.8; s0 = 0.6; gap = 3; } else if (fw > 10 && q < 0.5) { kind = 'fern'; clump = 5; spread = 2.4; } else continue;
    } else if (T === 'tropic') {
      const q = r(), lava = edge(x, z, 'waste');
      if (lava < 1.5) { kind = 'lavarock'; clump = 4; spread = 2.4; s0 = 0.3; s1 = 1.5; }
      else if (wat < 7) { kind = q < 0.5 ? 'beachgrass' : q < 0.7 ? 'lavarock' : 'shell'; clump = kind === 'beachgrass' ? 7 : 3; spread = 2.2; s0 = 0.5; }
      else if (v > 0.22) { kind = 'hibiscus'; clump = 6; spread = 2; gap = 4; }
      else if (q < 0.4) { kind = 'fern'; clump = 6; spread = 2.2; gap = 4; } else if (q < 0.7) { kind = 'bigleaf'; clump = 3; spread = 1.6; gap = 5; } else if (q < 0.95) { kind = 'beachgrass'; clump = 7; spread = 2.6; } else { kind = 'coconut'; clump = 3; spread = 1.4; }
    } else if (T === 'alpine') {
      const q = r();
      if (wat < 3.2) { kind = q < 0.6 ? 'rock' : 'reed'; clump = kind === 'reed' ? 7 : 4; spread = 1.8; s0 = 0.3; s1 = 1.4; gap = 0.2; }
      else if (steep || edge(x, z, 'chasm') < 5) { kind = 'rock'; clump = 3; spread = 2.4; s0 = 0.4; s1 = 1.9; }
      else if (v > 0.02) { kind = v > 0.3 ? 'gentian' : 'alpineflower'; clump = 12; spread = 3; gap = 3; }
      else if (treeNear(x, z, 9)) { kind = q < 0.6 ? 'fern' : q < 0.75 ? 'log' : q < 0.85 ? 'stump' : 'rock'; clump = kind === 'fern' ? 6 : 1; spread = 2.2; }
      else if (w > 0.15) { kind = 'heather'; clump = 8; spread = 2.6; } else { kind = q < 0.85 ? 'meadowgrass' : 'rock'; clump = kind === 'rock' ? 3 : 9; spread = 2.8; s0 = kind === 'rock' ? 0.3 : 0.75; }
    } else if (T === 'garden') {
      const q = r(), t = treeNear(x, z, 8);
      if (wat < 4) { kind = q < 0.4 ? 'iris' : q < 0.7 ? 'reed' : 'rock'; clump = kind === 'rock' ? 3 : 8; spread = 1.5; s0 = kind === 'rock' ? 0.4 : 0.75; gap = 0.2; }
      else if (t && t.kind === 'cherry') { if (r() < 0.55) continue; kind = 'petals'; clump = 3; spread = 4; }
      else if (v > 0.12) { kind = 'azalea'; clump = 6; spread = 2.2; gap = 5; }
      else if (w > 0.1) { kind = 'mossrock'; clump = 3; spread = 1.6; s0 = 0.4; s1 = 1.4; }
      else { kind = q < 0.55 ? 'fern' : q < 0.96 ? 'hydrangea' : 'petals'; clump = kind === 'petals' ? 2 : 5; spread = 2.4; gap = 4; }
    } else {
      const q = r();
      if (wat < 5) { kind = q < 0.55 ? 'reed' : q < 0.8 ? 'agave' : 'rock'; clump = kind === 'reed' ? 8 : 2; spread = 1.6; gap = 0.2; }
      else if (steep || edge(x, z, 'chasm') < 5) { kind = 'rock'; clump = 3; spread = 2.6; s0 = 0.4; s1 = 2; }
      else if (v > 0.3) { kind = 'desertflower'; clump = 12; spread = 3; }
      else if (q < 0.62) { kind = 'sage'; clump = 5; spread = 3; } else if (q < 0.67) { kind = 'barrelcactus'; clump = 3; spread = 1.2; } else if (q < 0.72) { kind = 'pricklypear'; clump = 2; spread = 1.6; }
      else if (q < 0.86) { kind = 'agave'; clump = 2; spread = 1.8; } else if (q < 0.94) { kind = 'pebble'; clump = 5; spread = 2; s0 = 0.4; s1 = 1.5; } else { kind = 'rock'; clump = 2; spread = 1.8; s0 = 0.4; s1 = 1.5; }
    }
    const m = clump === 1 ? 1 : Math.ceil(clump * lerp(0.5, 1.2, r())), solid = kind === 'rock' || kind === 'mossrock' || kind === 'lavarock' || kind === 'log' || kind === 'stump';
    for (let k = 0; k < m; k++) {
      const a = r() * TAU, d = spread * Math.sqrt(r()) * (k ? 1 : 0), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (edge(px, pz, 'fairway') < (solid ? 9 : gap) || edge(px, pz, 'green') < (solid ? 12 : 6.5) || edge(px, pz, 'bunker') < 0.7 || edge(px, pz, 'tee') < 2.2 || edge(px, pz, 'path') < 0.5 || edge(px, pz, 'water') < 0.25 || edge(px, pz, 'chasm') < 0.6) continue;
      if (inProp(px, pz)) continue;
      put('flora', kind, px, pz, lerp(s0, s1, r())); n++;
    }
  }

  // ---- animals ----
  const life = [], on = (x, z) => heightAt(x, z);
  const spot = (ok, tries = 260) => { for (let i = 0; i < tries; i++) { const x = lerp(B.minX, B.maxX, r()), z = lerp(B.minZ, B.maxZ, r()); if (ok(x, z)) return [x, z]; } return null; };
  const flat = (x, z) => { hole.normalAt(x, z, nn); return nn.y > 0.955 && edge(x, z, 'water') > 6 && edge(x, z, 'chasm') > 8 && !inProp(x, z); };
  const seen = (x, z) => { const dx = x - tee.x, dz = z - tee.z, f = dx * Math.sin(tee.yaw) - dz * Math.cos(tee.yaw), s = Math.abs(dx * Math.cos(tee.yaw) + dz * Math.sin(tee.yaw)); return f > 50 && s < 18 + f * 0.4; };
  const add = (kind, p, n, rad, move, y) => p && life.push({ kind, x: p[0], y: y ?? on(p[0], p[1]), z: p[1], rot: r() * TAU, n, r: rad, move });
  const open = (x, z, R) => [0, 1, 2, 3, 4, 5].every(k => hole.surfaceAt(x + Math.cos(k * 1.05) * R, z + Math.sin(k * 1.05) * R) === 'water');
  const mid = line[(len * 0.6) | 0];
  if (T === 'links') {
    const sea = spot((x, z) => edge(x, z, 'water') < -8 && seen(x, z)) || [mid[0] + 40, mid[1]];
    add('gull', sea, 5 + (r() * 4 | 0), 26, 'circle', 22); add('gull', [G.x + 20, G.z - 30], 3, 18, 'circle', on(G.x, G.z) + 17);
    const s = spot((x, z) => flat(x, z) && seen(x, z) && edge(x, z, 'fairway') > 26 && edge(x, z, 'green') > 34 && routeDist(x, z) > 34); add('sheep', s, 5 + (r() * 6 | 0), 9, 'graze');
  } else if (T === 'pines') {
    if (hole.waters.some(q => !q.flow)) { const a = spot((x, z) => open(x, z, 7) && !hole.waters.some(q => q.flow && Math.abs(q.level - hole.waterLevelAt(x, z)) < 0.01)); if (a) add('duck', a, 4 + (r() * 4 | 0), 6, 'swim', hole.waterLevelAt(...a)); const b = spot((x, z) => open(x, z, 8) && (!a || Math.hypot(x - a[0], z - a[1]) > 18)); if (b) add('swan', b, 2, 7, 'swim', hole.waterLevelAt(...b)); }
    add('deer', spot((x, z) => flat(x, z) && seen(x, z) && edge(x, z, 'fairway') > 9 && edge(x, z, 'fairway') < 30 && edge(x, z, 'green') > 30 && !treeNear(x, z, 3)), 2 + (r() * 3 | 0), 5, 'graze');
    add('hawk', mid, 1, 34, 'circle', on(mid[0], mid[1]) + 38);
  } else if (T === 'tropic') {
    add('gull', [G.x + 30, G.z - 20], 4, 24, 'circle', G.y + 20); add('parrot', mid, 3, 20, 'circle', on(mid[0], mid[1]) + 14);
    const t = spot((x, z) => open(x, z, 8)); if (t) add('turtle', t, 2, 6, 'swim', hole.waterLevelAt(...t));
  } else if (T === 'alpine') {
    add('cow', spot((x, z) => flat(x, z) && seen(x, z) && edge(x, z, 'fairway') > 18 && edge(x, z, 'green') > 30 && !treeNear(x, z, 4)), 3 + (r() * 4 | 0), 10, 'graze');
    add('eagle', mid, 1, 40, 'circle', on(mid[0], mid[1]) + 42);
  } else if (T === 'garden') {
    const a = spot((x, z) => open(x, z, 6)); if (a) { add('koi', a, 7, 5, 'swim', hole.waterLevelAt(...a) - 0.25); add('duck', a, 3, 5, 'swim', hole.waterLevelAt(...a)); }
    add('crane', spot((x, z) => edge(x, z, 'water') > 0.5 && edge(x, z, 'water') < 7 && edge(x, z, 'fairway') > 8 && edge(x, z, 'green') > 12), 2, 3, 'graze');
  } else { add('vulture', [mid[0] + 50, mid[1]], 3, 30, 'circle', on(mid[0], mid[1]) + 46); add('hawk', [G.x - 30, G.z], 1, 24, 'circle', G.y + 30); }

  // ---- spectators: small knots of people round the green and tee, never on the line ----
  const crowd = [], size = spec.crowd || 0;
  if (size) {
    const back = Math.atan2(G.x - line[Math.max(0, len - 9)][0], -(G.z - line[Math.max(0, len - 9)][1]));
    const free = (x, z) => edge(x, z, 'green') > 11 && edge(x, z, 'fairway') > 9 && edge(x, z, 'bunker') > 3 && edge(x, z, 'water') > 4 && edge(x, z, 'chasm') > 5 && edge(x, z, 'tee') > 6 && edge(x, z, 'path') > 1 && !inProp(x, z) && !treeNear(x, z, 3) && crowd.every(q => Math.hypot(q.x - x, q.z - z) > 5.5);
    const stand = (x, z, tx, tz) => { hole.normalAt(x, z, nn); if (nn.y > 0.9 && free(x, z)) { crowd.push({ x, y: on(x, z), z, rot: Math.atan2(tx - x, -(tz - z)), n: 3 + (r() * 6 | 0), seed: (r() * 1e6) | 0 }); return true; } return false; };
    for (let i = 0; i < 400 && crowd.length < size; i++) { const a = back + (r() - 0.5) * 4.2, d = G.r + 12 + 12 * r(); stand(G.x + Math.sin(a) * d, G.z - Math.cos(a) * d, G.x, G.z); }
    for (let i = 0, k = 0; i < 60 && k < Math.ceil(size / 5); i++) { const s = r() < 0.5 ? -1 : 1, d = 11 + 5 * r(), b = -6 + 8 * r(), cx = Math.cos(tee.yaw), sx = Math.sin(tee.yaw); if (stand(tee.x + cx * s * d - sx * -b, tee.z + sx * s * d + cx * -b, tee.x, tee.z)) k++; }
  }
  const out = b => [...bags.values()].filter(q => q.bag === b).map(q => ({ kind: q.kind, n: q.a.length / 6, data: new Float32Array(q.a) }));
  return { far: out('far'), flora: out('flora'), life, crowd };
}
