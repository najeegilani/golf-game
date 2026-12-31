// All saved data, in localStorage under lsg-*. Falls back to memory when storage is blocked.
import { ITEMS, DEFAULT_LOOK, COURSE_NEED } from './progress.js';
const mem = {}; const store = { get(k) { try { const v = localStorage.getItem('lsg-' + k); return v == null ? mem[k] ?? null : JSON.parse(v); } catch { return mem[k] ?? null; } }, set(k, v) { mem[k] = v; try { localStorage.setItem('lsg-' + k, JSON.stringify(v)); } catch {} }, del(k) { delete mem[k]; try { localStorage.removeItem('lsg-' + k); } catch {} } };
const DEF = { units: 'yd', sound: 0.9, ambience: 0.7, music: 0.5, vibration: true, quality: 'auto', assist: 'easy', flyover: true, fastPlay: false };
export function createSave() {
  const settings = { ...DEF, ...(store.get('settings') || {}) };
  const data = Object.assign({ holes: {}, courses: {}, look: { ...DEFAULT_LOOK }, seen: [], daily: { last: null, streak: 0, best: 0, days: {}, stars: 0 }, ctp: { best: null, bestTotal: null }, lessonDone: false,
    stats: { rounds: 0, holes: 0, strokes: 0, putts: 0, aces: 0, eagles: 0, birdies: 0, pars: 0, longestDrive: 0, longestPutt: 0, closest: null, fairways: 0, fairwayTries: 0, greens: 0 } }, store.get('save') || {});
  const flush = () => store.set('save', data);
  const stars = () => Object.values(data.holes).reduce((s, h) => s + (h.stars || 0), 0) + (data.daily.stars || 0);
  return { settings, data, flush, stars,
    setSettings(o) { Object.assign(settings, o); store.set('settings', settings); },
    round: { get: () => store.get('round'), set: v => store.set('round', v), clear: () => store.del('round') },
    courseOpen: i => stars() >= (COURSE_NEED[i] ?? 0), courseNeed: i => COURSE_NEED[i] ?? 0,
    items: () => { const s = stars(); return ITEMS.map(i => ({ ...i, unlocked: s >= i.need, equipped: data.look[i.type] === i.id })); },
    look: () => Object.fromEntries(Object.entries(data.look).map(([t, id]) => [t, ITEMS.find(i => i.id === id) || ITEMS.find(i => i.type === t)])),
  };
}
