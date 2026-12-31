import { CARRY } from './clubtable.js';
import { M2YD } from './constants.js';
const D = Math.PI / 180;
// carry: full swing in calm air, metres. la: launch degrees. spin: rpm at full speed.
export const CLUBS = [
  { id: 'driver', name: 'Driver', short: '1W', kind: 'driver', carry: 224, la: 12.5, spin: 2600, disp: 1.25 },
  { id: '3w', name: '3 Wood', short: '3W', kind: 'wood', carry: 205, la: 13.5, spin: 3400, disp: 1.15 },
  { id: '5w', name: '5 Wood', short: '5W', kind: 'wood', carry: 190, la: 15, spin: 4000, disp: 1.08 },
  { id: '4h', name: '4 Hybrid', short: '4H', kind: 'hybrid', carry: 178, la: 16, spin: 4400, disp: 1.0 },
  { id: '5i', name: '5 Iron', short: '5i', kind: 'iron', carry: 165, la: 17, spin: 5100, disp: 0.95 },
  { id: '6i', name: '6 Iron', short: '6i', kind: 'iron', carry: 155, la: 18.5, spin: 5800, disp: 0.92 },
  { id: '7i', name: '7 Iron', short: '7i', kind: 'iron', carry: 145, la: 20.5, spin: 6500, disp: 0.88 },
  { id: '8i', name: '8 Iron', short: '8i', kind: 'iron', carry: 133, la: 23, spin: 7300, disp: 0.84 },
  { id: '9i', name: '9 Iron', short: '9i', kind: 'iron', carry: 121, la: 26, spin: 8000, disp: 0.8 },
  { id: 'pw', name: 'Pitching wedge', short: 'PW', kind: 'wedge', carry: 109, la: 29, spin: 8700, disp: 0.78 },
  { id: 'gw', name: 'Gap wedge', short: 'GW', kind: 'wedge', carry: 97, la: 32, spin: 9000, disp: 0.75 },
  { id: 'sw', name: 'Sand wedge', short: 'SW', kind: 'wedge', carry: 84, la: 36, spin: 9300, disp: 0.75 },
  { id: 'lw', name: 'Lob wedge', short: 'LW', kind: 'wedge', carry: 68, la: 42, spin: 9400, disp: 0.8 },
  { id: 'putter', name: 'Putter', short: 'P', kind: 'putter', carry: 30, la: 0, spin: 0, disp: 1 },
];
export const clubById = id => CLUBS.find(c => c.id === id);
// What the equipped clubs and golfer do (progress.js gearOf), and which clubs an event allows.
export const gear = { dist: 1, err: 1, spin: 1, touch: 1, speed: 1 }; const BASE = new Map(CLUBS.map(c => [c.id, c.carry])); let bag = null;
export function setGear(g = {}) { Object.assign(gear, { dist: 1, err: 1, spin: 1, touch: 1 }, g); gear.speed = Math.pow(gear.dist, 0.7); for (const c of CLUBS) c.carry = c.kind === 'putter' || c.kind === 'wedge' ? BASE.get(c.id) : BASE.get(c.id) * gear.dist; }
export const setBag = ids => { bag = ids ? new Set(ids) : null; };
export const inBag = c => !bag || bag.has(c.id);
export const SHOTS = {
  full:  { id: 'full', name: 'Full' }, punch: { id: 'punch', name: 'Punch' }, pitch: { id: 'pitch', name: 'Pitch' },
  chip:  { id: 'chip', name: 'Chip' }, flop: { id: 'flop', name: 'Flop' }, putt: { id: 'putt', name: 'Putt' },
};
// Launch recipe of a club and shot type. max: carry at 100 %.
export function recipe(club, shot) {
  if (shot === 'punch') return { la: club.la * 0.52, spin: club.spin * 0.62, max: Math.round(club.carry * 0.8) };
  if (shot === 'pitch') return { la: club.la + 5, spin: 8200, max: Math.round(club.carry * 0.52) };
  if (shot === 'chip') return { la: 22 + (club.la - 26) * 0.9, spin: 4200, max: 18 };
  if (shot === 'flop') return { la: 58, spin: 8800, max: 34 };
  return { la: club.la, spin: club.spin, max: club.carry };
}
export function shotsFor(club, dist, lie) {
  if (club.kind === 'putter') return ['putt'];
  const i = CLUBS.indexOf(club), l = ['full']; if (i >= 3 && i <= 8) l.push('punch'); if (club.kind === 'wedge') l.push('pitch'); if (i >= 8 && lie !== 'bunker') l.push('chip'); if (i >= 11) l.push('flop'); return l;
}
// Ball speed for a wanted carry, from the calibrated table (tools/calibrate.mjs)
export function speedFor(club, shot, power) {
  const k = club.kind === 'wedge' ? 1 : gear.speed, t = CARRY[club.id + ':' + shot], x = Math.max(0, Math.min(power, 1.1)) * 10, i = Math.min(10, Math.floor(x)); return (t[i] + (t[i + 1] - t[i]) * (x - i)) * k;
}
export const rad = d => d * D;
export const fmtDist = (m, units) => units === 'm' ? Math.round(m) + ' m' : Math.round(m * M2YD) + ' yd';
