// Temporary: three existing holes per day. Replaced by generated layouts.
import links from './links.js'; import pines from './pines.js'; import mesa from './mesa.js';
import { rng, hash } from './terrain.js';
export function dailySpecs(date) { const r = rng(hash('lsg' + date)), c = [links, pines, mesa][(r() * 3) | 0], o = (r() * 3) | 0;
  return { theme: c.id, name: 'Daily challenge', specs: [0, 3, 6].map(i => c.holes[i + o]), setup: [0, 1, 2].map(() => ({ pin: (r() * 4) | 0, wind: (r() * 3) | 0, tee: 0 })) }; }
