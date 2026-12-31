// One event a week, chosen by the calendar, so it needs no internet. Append only.
// pick: which holes (pars wanted, or 'any'). windX: wind times this. cup: hole size times this. bag: the only clubs allowed. tee: 0 is the back tee.
export const EVENTS = [
  { id: 'rush', name: 'Birdie rush', text: 'Six holes. Birdies pay double.', rules: ['Six short holes', 'A birdie is worth 6 points'], pick: [4, 3, 4, 3, 4, 5], points: { birdie: 6 } },
  { id: 'gale', name: 'The big blow', text: 'Three holes in a wind that means it.', rules: ['Wind is doubled', 'Three holes'], pick: [4, 3, 5], windX: 2.1 },
  { id: 'bucket', name: 'Bucket week', text: 'The holes are three times as wide. Go on.', rules: ['Giant cups', 'Four holes'], pick: [3, 4, 3, 5], cup: 3, points: { ace: 8 } },
  { id: 'threes', name: 'Six short ones', text: 'Nothing but par threes.', rules: ['Six par threes', 'A new pin every time'], pick: [3, 3, 3, 3, 3, 3] },
  { id: 'halfset', name: 'Half a bag', text: 'Six clubs. Work it out.', rules: ['Driver, 5 wood, 6 iron, 9 iron, sand wedge, putter', 'Four holes'], pick: [4, 3, 4, 5], bag: ['driver', '5w', '6i', '9i', 'sw', 'putter'] },
  { id: 'long', name: 'The long way home', text: 'Par fives from the back tees.', rules: ['Three par fives', 'Back tees'], pick: [5, 5, 5], tee: 0, points: { eagle: 12 } },
  { id: 'irons', name: 'No woods', text: 'Leave the big clubs in the car.', rules: ['Irons, wedges and putter', 'Four holes'], pick: [4, 3, 4, 4], bag: ['5i', '6i', '7i', '8i', '9i', 'pw', 'gw', 'sw', 'lw', 'putter'] },
];
export const POINTS = { ace: 12, albatross: 12, eagle: 8, birdie: 4, par: 2, bogey: 1 };
export const TIERS = [{ need: 6, xp: 80 }, { need: 16, xp: 140 }, { need: 32, xp: 220 }, { need: 55, xp: 400, item: true }];
// The top prize of each week, in turn. Somebody who has it gets XP instead.
export const PRIZES = ['outfit-firefly', 'trail-neon', 'clubs-cherry', 'ball-plasma', 'outfit-comet', 'trail-lanterns', 'ball-dice', 'outfit-gala'];

const DAY = 864e5;
export const weekOf = (now = new Date()) => { const d = new Date(now.getFullYear(), now.getMonth(), now.getDate()), mon = new Date(d); mon.setDate(d.getDate() - (d.getDay() + 6) % 7); const n = Math.round((Date.UTC(mon.getFullYear(), mon.getMonth(), mon.getDate()) - Date.UTC(2026, 11, 28)) / DAY / 7), end = new Date(mon); end.setDate(mon.getDate() + 7); return { key: 'w' + n, n, endsAt: end.getTime() }; };
const mod = (a, b) => ((a % b) + b) % b;
export function eventOf(now) { const w = weekOf(now), e = EVENTS[mod(w.n, EVENTS.length)], prize = PRIZES[mod(w.n, PRIZES.length)]; return { ...e, ...w, points: { ...POINTS, ...(e.points || {}) }, tiers: TIERS.map(t => ({ need: t.need, xp: t.xp, item: t.item ? prize : null })) }; }
