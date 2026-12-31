// All saved data, in localStorage under lsg-*. Falls back to memory when storage is blocked.
import { ITEMS, DEFAULT_LOOK, COURSE_NEED, itemById, levelOf, prizeOf } from './progress.js';
import { DAILY, CAREER, eventOf } from '../packs/index.js';
import { rng, hashStr } from './rng.js';
const mem = {}; const store = { get(k) { try { const v = localStorage.getItem('lsg-' + k); return v == null ? mem[k] ?? null : JSON.parse(v); } catch { return mem[k] ?? null; } }, set(k, v) { mem[k] = v; try { localStorage.setItem('lsg-' + k, JSON.stringify(v)); } catch {} }, del(k) { delete mem[k]; try { localStorage.removeItem('lsg-' + k); } catch {} } };
const DEF = { units: 'yd', sound: 0.9, ambience: 0.7, music: 0.5, vibration: true, quality: 'auto', assist: 'easy', flyover: true, fastPlay: false };
const STATS = { rounds: 0, holes: 0, strokes: 0, putts: 0, aces: 0, eagles: 0, birdies: 0, pars: 0, longestDrive: 0, longestPutt: 0, closest: null, fairways: 0, fairwayTries: 0, greens: 0 };
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function createSave({ courses = [] } = {}) {
  const settings = { ...DEF, ...(store.get('settings') || {}) }, old = store.get('save') || {};
  const data = { holes: {}, courses: {}, seen: [], lessonDone: false, ...old,
    look: { ...DEFAULT_LOOK, ...(old.look || {}) }, daily: { last: null, streak: 0, best: 0, days: {}, stars: 0, ...(old.daily || {}) }, ctp: { best: null, bestTotal: null, ...(old.ctp || {}) }, stats: { ...STATS, ...(old.stats || {}) },
    xp: old.xp || 0, count: { ...(old.count || {}) }, owned: { ...(old.owned || {}) }, fresh: old.fresh || [], claimed: { ...(old.claimed || {}) }, day: old.day || null, week: old.week || null };
  const flush = () => store.set('save', data);
  const stars = () => Object.values(data.holes).reduce((s, h) => s + (h.stars || 0), 0) + (data.daily.stars || 0);

  if (old.v !== 2) { // a 1.0 save: work out XP and counts from its statistics, and keep a copy of it
    if (Object.keys(old).length) { store.set('save-v1', old); const s = data.stats, c = data.count, plays = Object.values(data.courses).reduce((a, q) => a + (q.plays || 0), 0);
      Object.assign(c, { holes: s.holes, birdies: s.birdies, eagles: s.eagles, aces: s.aces, parOrBetter: s.pars + s.birdies + s.eagles, fairways: s.fairways, greens: s.greens, longest: s.longestDrive, rounds: plays, courses: Object.keys(data.courses).length, daily: Object.keys(data.daily.days || {}).length, underPar: Object.values(data.courses).filter(q => q.best != null && q.best < 0).length });
      data.xp = Math.round(s.holes * 10 + s.pars * 15 + s.birdies * 35 + s.eagles * 80 + stars() * 5); }
    data.v = 2;
  }

  // ---- what is unlocked
  const level = () => levelOf(data.xp).level;
  const met = u => !u || u.start || (u.stars != null && stars() >= u.stars) || (u.level != null && level() >= u.level);
  const own = id => { if (data.owned[id]) return false; data.owned[id] = Date.now(); return true; };
  const courseRule = i => (courses[i] && courses[i].unlock) || { stars: COURSE_NEED[i] ?? COURSE_NEED[COURSE_NEED.length - 1] + 12 * (i - COURSE_NEED.length + 1) };
  // Marks everything whose rule is now met as owned, for good, and returns what is new.
  function sweep(silent) {
    const got = []; for (const i of ITEMS) if (met(i.unlock) && own(i.id)) got.push({ type: i.type, kind: i.type, id: i.id, name: i.name, item: i });
    courses.forEach((c, i) => { if (met(courseRule(i)) && own('course-' + c.id)) got.push({ type: 'course', kind: 'course', id: c.id, name: c.name }); });
    if (!silent) for (const g of got) data.fresh.push(g.type === 'course' ? 'course-' + g.id : g.id); return got;
  }
  const first = !Object.keys(data.owned).length, was = new Set(data.seen); // items a 1.0 player already saw are not new again
  const start = sweep(true); if (first) for (const g of start) { const it = g.item, id = g.type === 'course' ? 'course-' + g.id : g.id; if (Object.keys(old).length && !was.has(id) && !(it && it.unlock.start) && g.id !== (courses[0] || {}).id) data.fresh.push(id); } else for (const g of start) data.fresh.push(g.type === 'course' ? 'course-' + g.id : g.id);
  for (const t in data.look) { const i = itemById(data.look[t]); if (!i || i.type !== t || !data.owned[i.id]) data.look[t] = DEFAULT_LOOK[t]; }
  flush();

  const missionById = new Map([...DAILY, ...CAREER].flat().map(m => [m.id, m]));
  const how = u => { if (!u || u.start) return { text: 'Yours from the start', have: 1, need: 1 }; if (u.stars != null) return { text: `Collect ${u.stars} stars`, have: Math.min(stars(), u.stars), need: u.stars }; if (u.level != null) return { text: `Reach level ${u.level}`, have: Math.min(level(), u.level), need: u.level }; if (u.career) { const m = missionById.get(u.career); return { text: m ? m.text : 'Career mission', have: m ? Math.min(have(m), m.need) : 0, need: m ? m.need : 1 }; } return { text: 'Top prize of a weekly event', have: 0, need: 1 }; };
  const items = () => { const fresh = new Set(data.fresh); return ITEMS.map(i => ({ ...i, need: (i.unlock && i.unlock.stars) || 0, unlocked: !!data.owned[i.id], equipped: data.look[i.type] === i.id, isNew: fresh.has(i.id), how: how(i.unlock) })); };

  // ---- counting and XP
  const value = k => k === 'stars' ? stars() : data.count[k] || 0;
  const have = m => Math.floor(value(m.count));
  const bump = (k, n = 1) => { data.count[k] = (data.count[k] || 0) + n; };
  const best = (k, v) => { if (v > (data.count[k] || 0)) data.count[k] = v; };
  // Adds XP and returns what it brought: levels, prizes, and new courses or items from stars.
  function addXp(n) { const before = levelOf(data.xp); data.xp += Math.max(0, Math.round(n)); const after = levelOf(data.xp), unlocks = sweep(), levelUps = []; for (let l = before.level + 1; l <= after.level; l++) { const p = prizeOf(l); levelUps.push({ level: l, reward: p && { type: p.type, id: p.id, name: p.name } }); } return { before, after, levelUps, unlocks }; }

  // ---- missions
  function today() { const date = dayKey(); if (!data.day || data.day.date !== date) { const R = rng(hashStr('missions' + date)); data.day = { date, ids: DAILY.map(l => l[Math.floor(R() * l.length)].id), base: {}, claimed: {} }; for (const id of data.day.ids) { const m = missionById.get(id); if (m) data.day.base[id] = value(m.count); } flush(); } return data.day; }
  const openCareer = () => CAREER.map(chain => chain.find(m => !data.claimed[m.id])).filter(Boolean);
  const prize = id => { const i = id && itemById(id); return i ? { type: i.type, id: i.id, name: i.name } : undefined; };
  function missions() {
    const d = today(), end = new Date(); end.setHours(24, 0, 0, 0);
    return { daily: d.ids.map(id => missionById.get(id)).filter(Boolean).map(m => { const h = Math.max(0, Math.min(m.need, have(m) - (d.base[m.id] || 0))); return { id: m.id, text: m.text, have: h, need: m.need, xp: m.xp, done: h >= m.need, claimed: !!d.claimed[m.id], kind: 'daily' }; }),
      career: openCareer().map(m => ({ id: m.id, text: m.text, have: Math.min(have(m), m.need), need: m.need, xp: m.xp, reward: prize(m.item), done: have(m) >= m.need, claimed: false, kind: 'career' })), careerDone: Object.keys(data.claimed).filter(id => missionById.has(id)).length, careerTotal: CAREER.flat().length, resetsAt: end.getTime() };
  }
  function give(id, xp) { let reward; if (id) { if (own(id)) { reward = prize(id); data.fresh.push(id); } else xp += 250; } const r = addXp(xp); flush(); return { xp, reward, ...r }; }
  function claim(id) { const l = missions(), m = [...l.daily, ...l.career].find(q => q.id === id); if (!m || !m.done || m.claimed) return null; if (m.kind === 'daily') { data.day.claimed[id] = true; return give(null, m.xp); } data.claimed[id] = Date.now(); return give(missionById.get(id).item, m.xp); }

  // ---- the weekly event
  function week() { const e = eventOf(); if (!data.week || data.week.key !== e.key) { data.week = { key: e.key, have: 0, best: 0, plays: 0, claimed: [] }; flush(); } return e; }
  function event() { const e = week(), w = data.week; return { id: e.id, key: e.key, name: e.name, text: e.text, rules: e.rules, endsAt: e.endsAt, mode: 'event', have: w.have, best: w.best, plays: w.plays, tiers: e.tiers.map((t, i) => ({ need: t.need, xp: t.xp, reward: prize(t.item), reached: w.have >= t.need, claimed: w.claimed.includes(i) })), points: Object.entries({ 'Hole in one': e.points.ace, Eagle: e.points.eagle, Birdie: e.points.birdie, Par: e.points.par, Bogey: e.points.bogey }).map(([text, points]) => ({ text, points })) }; }
  function claimTier(i) { const e = week(), w = data.week, t = e.tiers[i]; if (!t || w.have < t.need || w.claimed.includes(i)) return null; w.claimed.push(i); return give(t.item, t.xp); }

  return { settings, data, flush, stars, bump, best, addXp, sweep, missions, claim, event, week, claimTier, level: () => levelOf(data.xp), items,
    waiting: () => { const m = missions(), e = event(); return [...m.daily, ...m.career].filter(q => q.done && !q.claimed).length + e.tiers.filter(t => t.reached && !t.claimed).length; },
    seen(ids) { const s = new Set([].concat(ids)); const n = data.fresh.length; data.fresh = data.fresh.filter(f => !s.has(f)); if (n !== data.fresh.length) flush(); }, isNew: id => data.fresh.includes(id),
    setSettings(o) { Object.assign(settings, o); store.set('settings', settings); },
    round: { get: () => store.get('round'), set: v => store.set('round', v), clear: () => store.del('round') },
    courseOpen: i => !!data.owned['course-' + (courses[i] || {}).id], courseNeed: i => courseRule(i).stars || 0, courseHow: i => how(courseRule(i)),
    look: () => Object.fromEntries(Object.entries(data.look).map(([t, id]) => [t, itemById(id) || itemById(DEFAULT_LOOK[t])])),
  };
}
