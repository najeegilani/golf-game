// Levels, prizes and unlock rules. No DOM, no storage: save.js keeps the numbers.
import { ITEMS, LEVEL_PRIZES, itemById } from '../packs/index.js';
export { ITEMS, itemById };
export const COURSE_NEED = [0, 8, 22, 34, 52, 74]; // stars, when a course brings no rule of its own
export const DEFAULT_LOOK = { golfer: 'wren', outfit: 'outfit-dawn', clubs: 'clubs-steel', ball: 'ball-white', trail: 'trail-sun' };
export const starsFor = (strokes, par) => strokes === 1 || strokes <= par - 1 ? 3 : strokes === par ? 2 : strokes === par + 1 ? 1 : 0;

export const MAX_LEVEL = LEVEL_PRIZES.length + 1;
export const needFor = level => Math.min(900, 70 + (level - 1) * 26); // XP from this level to the next: about a level a round early on
export function levelOf(xp) { let level = 1; while (level < MAX_LEVEL && xp >= needFor(level)) { xp -= needFor(level); level++; } return { level, xpInto: level >= MAX_LEVEL ? needFor(level) : Math.floor(xp), xpNeed: needFor(level) }; }
export const prizeOf = level => itemById(LEVEL_PRIZES[level - 2]) || null;

// XP for a finished hole, as lines the menus can show
export const HOLE_XP = { ace: ['Hole in one', 250], albatross: ['Albatross', 200], eagle: ['Eagle', 80], birdie: ['Birdie', 35], par: ['Par', 15], bogey: ['Bogey', 6] };

// What clubs and golfers do to a shot. Small on purpose: it should feel different, not decide the round.
export function gearOf(look) {
  const c = (itemById(look.clubs) || {}).stats || { distance: 3, forgiveness: 3, spin: 3 }, g = (itemById(look.golfer) || {}).traits || { power: 3, control: 3, touch: 3 };
  return { dist: 1 + (c.distance - 3) * 0.012 + (g.power - 3) * 0.013, err: 1 - (c.forgiveness - 3) * 0.05 - (g.control - 3) * 0.05, spin: 1 + (c.spin - 3) * 0.05, touch: 1 - (g.touch - 3) * 0.07 };
}
