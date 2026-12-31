// Lays the cart path of a hole: from beside the back tee to beside the green, off the line of play,
// round water, sand and steep ground. A small A* over a 6 m grid, then smoothed.
import { clamp, smooth } from './terrain.js';
export function layPath(q) { // q: {near, ground, routeDist, bounds, corridor, tees, green, solids, waters}
  const { near, ground, bounds: B, tees, green: G } = q, S = 6, nx = Math.ceil((B.maxX - B.minX) / S), nz = Math.ceil((B.maxZ - B.minZ) / S), N = nx * nz, H = new Float32Array(N), C = new Float32Array(N).fill(-1);
  const X = i => B.minX + (i % nx + 0.5) * S, Z = i => B.minZ + (Math.floor(i / nx) + 0.5) * S, at = (x, z) => clamp(Math.floor((z - B.minZ) / S), 0, nz - 1) * nx + clamp(Math.floor((x - B.minX) / S), 0, nx - 1);
  const WALL = 900, cost = i => {
    if (C[i] >= 0) return C[i]; const x = X(i), z = Z(i), f = near('fairways', x, z), g = near('greens', x, z), w = near('waters', x, z); H[i] = ground(x, z);
    let c = 1 + (f < 4 ? 40 : f < 9 ? 5 * (9 - f) / 5 : f > 30 ? Math.min(4, (f - 30) * 0.08) : 0) + (g < 9 ? 200 : g < 14 ? 4 : 0) + (near('bunkers', x, z) < 4.5 ? 120 : 0) + (near('tees', x, z) < 4 ? 120 : 0) + (near('chasms', x, z) < 5 ? WALL : 0);
    if (w < 4.5) c += q.flowing(x, z) ? 14 : WALL;
    const over = q.routeDist(x, z) - q.corridor + 6; if (over > 0) c += over * 2;
    for (const t of tees) { const dx = x - t.x, dz = z - t.z, fw = dx * Math.sin(t.yaw) - dz * Math.cos(t.yaw), sd = Math.abs(dx * Math.cos(t.yaw) + dz * Math.sin(t.yaw)); if (fw > 0 && fw < 80 && sd < 9 + fw * 0.08) c += 12; }
    for (const s of q.solids) if (Math.hypot(s[0] - x, s[1] - z) < s[2] + 4) c += 200;
    return C[i] = c;
  };
  const beside = (o, yaw, d, b) => { let best = null; for (const s of [-1, 1]) for (const k of [0, 6, 12]) { const x = o.x + Math.cos(yaw) * s * (d + k) - Math.sin(yaw) * b, z = o.z + Math.sin(yaw) * s * (d + k) + Math.cos(yaw) * b, i = at(x, z), c = cost(i) + k * 0.3; if (!best || c < best[1]) best = [i, c]; } return best[0]; };
  const L = q.line, e = L[L.length - 1], p = L[Math.max(0, L.length - 5)], a = beside(tees[0], tees[0].yaw, 10, 3), z1 = beside(G, Math.atan2(e[0] - p[0], -(e[1] - p[1])), G.r + 15, -2);
  const D = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), done = new Uint8Array(N), heap = [[0, a]]; D[a] = 0; cost(a);
  const push = v => { let i = heap.push(v) - 1; while (i) { const j = (i - 1) >> 1; if (heap[j][0] <= v[0]) break; heap[i] = heap[j]; i = j; } heap[i] = v; };
  const pop = () => { const t = heap[0], v = heap.pop(); if (heap.length) { let i = 0; for (;;) { let j = i * 2 + 1; if (j >= heap.length) break; if (j + 1 < heap.length && heap[j + 1][0] < heap[j][0]) j++; if (heap[j][0] >= v[0]) break; heap[i] = heap[j]; i = j; } heap[i] = v; } return t; };
  while (heap.length) {
    const [, i] = pop(); if (done[i]) continue; done[i] = 1; if (i === z1) break; const ix = i % nx, iz = (i - ix) / nx;
    for (let dz = -1; dz < 2; dz++) for (let dx = -1; dx < 2; dx++) {
      if (!dx && !dz || ix + dx < 0 || ix + dx >= nx || iz + dz < 0 || iz + dz >= nz) continue; const j = i + dz * nx + dx; if (done[j]) continue;
      const l = dx && dz ? 1.414 : 1, c = cost(j), gr = (H[j] - H[i]) / (S * l), v = D[i] + l * (c + gr * gr * 160); if (v < D[j]) { D[j] = v; from[j] = i; push([v + Math.hypot(X(j) - X(z1), Z(j) - Z(z1)) / S, j]); }
    }
  }
  let cells = []; for (let i = z1; i >= 0; i = from[i]) cells.push(i); cells.reverse();
  const wall = cells.findIndex(i => C[i] >= 100); if (wall >= 0) cells = cells.slice(0, wall); // the cart waits on this side
  if (cells.length < 5) return null;
  let P = cells.map(i => [X(i), Z(i)]); // relax the stair steps of the grid
  for (let k = 0; k < 10; k++) P = P.map((c, i) => i && i < P.length - 1 ? [(P[i - 1][0] + 2 * c[0] + P[i + 1][0]) / 4, (P[i - 1][1] + 2 * c[1] + P[i + 1][1]) / 4] : c);
  return P.filter((_, i) => i % 3 === 0 || i === P.length - 1);
}
