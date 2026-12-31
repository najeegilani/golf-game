import { compileHole } from './terrain.js';
import links from './links.js';
import pines from './pines.js';
import mesa from './mesa.js';
import tropic from './tropic.js';
import alpine from './alpine.js';
import garden from './garden.js';
import { dailySpecs } from './daily.js';

export const RAW = [links, pines, mesa, tropic, alpine, garden];
// Courses that are playable but not dressed yet: getHole() builds them, COURSES does not list them.
// Take an id out as soon as graphics has its theme and engine/constants.js has its trees.
export const HIDDEN = ['tropic', 'alpine', 'garden'];
const specLength = s => { let l = 0; for (let i = 1; i < s.line.length; i++) l += Math.hypot(s.line[i][0] - s.line[i - 1][0], s.line[i][1] - s.line[i - 1][1]); return Math.round(l); };

// Light records for menus. No terrain is built until getHole().
const record = c => ({ id: c.id, name: c.name, tagline: c.tagline, theme: c.theme.id, light: c.theme.light, unlockStars: c.unlock.stars || 0, unlock: c.unlock, map: c.map, added: c.added, par: c.holes.reduce((a, h) => a + h.par, 0),
  length: c.holes.reduce((a, h) => a + specLength(h), 0),
  holes: c.holes.map(h => ({ id: h.id, name: h.name, par: h.par, si: h.si, length: specLength(h), tip: h.tip })) });
export const COURSES = RAW.filter(c => !HIDDEN.includes(c.id)).map(record), COMING = RAW.filter(c => HIDDEN.includes(c.id)).map(record);

const cache = new Map();
const keep = (key, make) => { if (cache.has(key)) return cache.get(key); const h = make(); cache.set(key, h); if (cache.size > 4) cache.delete(cache.keys().next().value); return h; };

export function getHole(courseId, i) {
  const c = RAW.find(c => c.id === courseId); if (!c || !c.holes[i]) throw new Error('No hole ' + courseId + ' ' + i);
  return keep(c.holes[i].id, () => Object.assign(compileHole(c.holes[i], c.theme.id), { courseId: c.id, light: c.theme.light }));
}

// Daily challenge: three fresh holes from the date, identical on every phone, fully offline.
// setup[i] = {pin, wind, tee}: indexes to use, so that everybody plays the same day.
export function getDaily(date) {
  const d = dailySpecs(date), c = RAW.find(c => c.id === d.theme);
  return { date, id: 'daily-' + date, theme: c.id, light: c.theme.light, name: d.name, setup: d.setup, holes: d.specs.map(h => keep(h.id, () => Object.assign(compileHole(h, c.id), { courseId: 'daily', light: c.theme.light }))) };
}
