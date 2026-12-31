// Everything that opens up over time: map, missions and events, levels, locker, rewards, loading pictures.
// createMeta(ctx) gets the small helpers from ux.js. Every part checks that the engine offers its data, so older builds still run.
import { icon, clubIcon } from './ui_icons.js';
const TYPES = [['golfer', 'Golfers'], ['outfit', 'Outfits'], ['clubs', 'Clubs'], ['ball', 'Balls'], ['trail', 'Trails']];
const ONE = { golfer: 'New golfer', outfit: 'New outfit', clubs: 'New clubs', ball: 'New ball', trail: 'New ball trail', course: 'New course' };
const USE = { golfer: 'Play as', outfit: 'Wear it', clubs: 'Put in the bag', ball: 'Play this ball', trail: 'Use this trail' };
export function createMeta({ el, $, tap, press, tick, esc, api, over, root, preview, plural, toast, push, pop, view, later, start, records, asset }) {
  const has = f => typeof api[f] === 'function';
  const prog = () => (has('progress') && api.progress()) || {};
  const items = () => prog().items || [];
  const show3d = () => api.showcase || null, img0 = f => asset(`ui/${f}.webp`);
  const pct = (a, b) => Math.max(0, Math.min(100, b ? a / b * 100 : 0));
  const num = n => Math.round(n).toLocaleString('en');
  const find = r => r && (items().find(i => i.id === r.id) || r);
  const thumbs = new Map();
  const bust = i => { const b = i.body || {}, s = b.skin || '#c98f6b', h = b.hair || '#3a2a20', f = b.sex === 'f'; return `<svg class="pv" viewBox="0 0 64 64"><path d="M10 64c1-13 9-17 22-17s21 4 22 17z" fill="#ff7d40"/><path d="M26 38h12v10c-3 4-9 4-12 0z" fill="${s}"/>${f ? `<path d="M17 28c0-11 6-17 15-17s15 6 15 17v15c-3 2-6 2-8 0H25c-2 2-5 2-8 0z" fill="${h}"/>` : ''}<path d="M20 27c0-9 5-13 12-13s12 4 12 13-5 17-12 17-12-8-12-17z" fill="${s}"/><path d="M19 28c-1-11 5-17 13-17s14 6 13 17c-2-5-5-8-8-8-5 1-12 0-15 1-2 2-3 4-3 7z" fill="${h}"/></svg>`; };
  // a picture of the real 3D item when graphics can make one, the drawn stand-in otherwise
  function pic(i, cls = '') {
    if (!i) return ''; if (i.type === 'course') return `<span class="pv ${cls} course">${icon.flag}</span>`;
    const t = show3d() && show3d().thumb; let u = thumbs.get(i.id); if (u === undefined && t) { try { const v = t(i.id); if (v && v.then) { v.then(x => { thumbs.set(i.id, x); document.querySelectorAll(`[data-pic="${i.id}"]`).forEach(n => { n.innerHTML = `<img src="${x}" alt="">`; }); }).catch(() => {}); u = null; } else u = v; } catch (e) { u = null; } thumbs.set(i.id, u || null); }
    return `<span class="pv ${cls}" data-pic="${i.id}">${u ? `<img src="${u}" alt="">` : i.type === 'clubs' ? `<span class="cset" style="color:${(i.look && i.look.head) || '#ffa76d'}">${clubIcon('driver')}${clubIcon('iron')}</span>` : i.type === 'golfer' ? bust(i) : preview(i)}</span>`;
  }
  const page = (title, body, { head = '', cls = '', onClose } = {}) => {
    const n = el(`<section class="layer sheet deep ${cls}" role="dialog" aria-label="${esc(title)}"><header><button class="glass rnd" aria-label="Back">${icon.left}</button><h1 class="shr">${esc(title)}</h1>${head}</header>${body}</section>`, over);
    const me = { n, close() { n.remove(); pop(me); onClose && onClose(); } }; tap($(n, 'header button'), () => me.close(), 'back'); push(me); return [n, me];
  };
  const until = t => { const m = Math.max(0, (t - Date.now()) / 60000 | 0), h = m / 60 | 0, d = h / 24 | 0; return d > 1 ? `${d} days left` : h > 0 ? `${h} h left` : `${m} min left`; };

  /* ---------- level badge ---------- */
  const ring = (lv, k, size = 56) => `<svg class="lvl" viewBox="0 0 56 56" style="width:${size / 16}rem;height:${size / 16}rem"><circle cx="28" cy="28" r="24.500" fill="rgb(13 40 40 / .62)" stroke="rgb(255 244 225 / .2)" stroke-width="5"/><circle class="arc" cx="28" cy="28" r="24.500" fill="none" stroke="#ff7d40" stroke-width="5" stroke-linecap="round" pathLength="100" stroke-dasharray="${k} 100" transform="rotate(-90 28 28)"/><text x="28" y="35.500" text-anchor="middle">${lv}</text></svg>`;
  const badge = () => { const p = prog(); return p.level ? `<button class="badge0" data-a="level" aria-label="Level ${p.level}">${ring(p.level, pct(p.xpInto, p.xpNeed))}</button>` : ''; };

  /* ---------- missions and the weekly event ---------- */
  const waiting = () => { let n = 0; if (has('missions')) { const m = api.missions(); n += [...(m.daily || []), ...(m.career || [])].filter(x => x.done && !x.claimed).length; } if (has('event') && api.event()) { const e = api.event(); n += (e.tiers || []).filter(t => t.reached && !t.claimed).length; } return n; };
  function missions() {
    const [n] = page('Missions', '<div class="scroll"></div>'), box = $(n, '.scroll');
    const row = m => `<div class="mis${m.claimed ? ' over' : ''}"><div class="mt"><b>${esc(m.text)}</b><div class="bar" role="progressbar" aria-valuenow="${m.have}" aria-valuemax="${m.need}"><i style="width:${pct(m.have, m.need)}%"></i></div></div>${m.claimed ? `<span class="tickd" aria-label="Collected">${icon.check}</span>` : m.done ? `<button class="mini" data-c="${m.id}">Collect</button>` : `<div class="mr"><b>${num(m.have)}/${num(m.need)}</b><small>${m.reward ? esc(find(m.reward).name) : `${m.xp} xp`}</small></div>`}</div>`;
    const paint = () => {
      const m = has('missions') ? api.missions() : {}, e = has('event') && api.event(), y = box.scrollTop;
      box.innerHTML = `${e ? `<div class="evt"><img class="evp" src="${img0('load-tropic')}" alt=""><div class="evh"><h2 class="shr">${esc(e.name)}</h2><span>${until(e.endsAt)}</span></div><p>${esc(e.text)}</p><div class="tiers"><div class="bar"><i style="width:${along(e)}%"></i></div><div class="trs">${e.tiers.map((t, i) => `<button class="tier${t.reached ? ' ok' : ''}${t.claimed ? ' got' : ''}" data-t="${i}" aria-label="${esc(t.reward ? find(t.reward).name : t.xp + ' xp')} at ${num(t.need)} points">${t.reward ? pic(find(t.reward)) : `<span class="pv xp0"><b>${t.xp}</b>xp</span>`}${t.claimed ? `<i class="ck">${icon.check}</i>` : ''}<b>${num(t.need)}</b></button>`).join('')}</div></div><p class="sc0">${e.have ? `${num(e.have)} points so far` : 'No points yet'}</p>${e.points && e.points.length ? `<div class="pts">${e.points.map(q => `<span>${esc(q.text)} <b>${q.points > 0 ? '+' : ''}${q.points}</b></span>`).join('')}</div>` : ''}<button class="go" data-a="ev">Play the event</button></div>` : ''}
        ${m.daily ? `<div class="mh"><h2>Today</h2><span>${m.resetsAt ? until(m.resetsAt) : ''}</span></div>${m.daily.map(row).join('')}` : ''}${m.career ? `<div class="mh"><h2>Longer goals</h2><span>${m.careerTotal ? `${m.careerDone} of ${m.careerTotal} done` : ''}</span></div>${m.career.map(row).join('')}` : ''}`;
      box.scrollTop = y; const evb = $(box, '[data-a=ev]'); if (evb) tap(evb, () => start('event', e.courseId), 'confirm');
      box.querySelectorAll('[data-c]').forEach(b => tap(b, () => take(b.dataset.c, b))); box.querySelectorAll('.tier').forEach(b => { const t = e.tiers[+b.dataset.t]; tap(b, () => t.reached && !t.claimed ? take(null, b, +b.dataset.t) : toast(`${t.reward ? find(t.reward).name : num(t.xp) + ' xp'}, ${t.claimed ? 'collected' : `at ${num(t.need)} points`}`)); });
    };
    const take = (id, b, tier) => { const before = prog(), r = (id ? api.claim(id) : api.claimTier(tier)) || {}, after = prog(); b.disabled = true; fly(b, r.xp); const ups = r.levelUps || []; const gifts = [r.reward, ...ups.map(u => u.reward && { ...u.reward, level: u.level })].filter(Boolean); if (!gifts.length && after.level > before.level) toast(`Level ${after.level}`); later(() => { paint(); present(gifts, () => paint()); }, 450); };
    paint();
  }
  // tiers stand at even steps, so the bar runs from step to step
  const along = e => { let a = 0, k = 0; for (const t of e.tiers) { if (e.have >= t.need) { k++; a = t.need; } else return (k + (e.have - a) / (t.need - a)) / e.tiers.length * 100; } return 100; };
  const fly = (b, xp) => { if (!xp || !b) return; const r = b.getBoundingClientRect(), n = el(`<div class="xpfly" style="left:${r.x + r.width / 2}px;top:${r.y}px">+${xp} xp</div>`, over); setTimeout(() => n.remove(), 900); };

  /* ---------- the road of levels: one long fairway through every country, a green for each level ---------- */
  const ROAD = { step: .3, first: .62, lift: .0184, top: 18.96, x: i => .5 + .235 * Math.sin(i * .95 + .4) };
  function levels() {
    const p = prog(), ls = has('levels') ? api.levels() : [], cur = ls.findIndex(l => !l.reached), at = cur < 0 ? ls.length - 1 : cur, Y = i => (ROAD.top - ROAD.first - i * ROAD.step - ROAD.lift) / ROAD.top * 100;
    const [n] = page(`Level ${p.level}`, `<div class="xpl"><div class="bar"><i style="width:${pct(p.xpInto, p.xpNeed)}%"></i></div><span>${num(p.xpNeed - p.xpInto)} xp to level ${p.level + 1}</span></div><div class="scroll road"><div class="rd">${[6, 5, 4, 3, 2, 1, 0].map(k => `<img src="${asset(`ui/road${k}.webp`)}" alt="" draggable="false" loading="lazy" decoding="async" style="aspect-ratio:${k === 6 ? '1080/1037' : '1080/3240'}">`).join('')}${ls.map((l, i) => { const w = find(l.reward), right = ROAD.x(i) > .5; return `<div class="nd${l.reached ? ' got' : i === at ? ' next' : ''}" style="top:${Y(i)}%;left:${ROAD.x(i) * 100}%">${w ? pic(w) : ''}<i class="no0">${l.reached ? icon.check : l.level}</i>${w ? `<span class="lab ${right ? 'l' : 'r'}"><b>${esc(w.name)}</b><small>${ONE[w.type] ? ONE[w.type].slice(4).replace(/^./, c => c.toUpperCase()) : ''}</small></span>` : ''}</div>`; }).join('')}</div></div>`, { cls: 'fullb', head: `<button class="glass rnd end" data-a="rec" aria-label="Records">${icon.trophy}</button>` });
    tap($(n, '[data-a=rec]'), records); const sc = $(n, '.scroll'); sc.scrollTop = sc.scrollHeight * Y(at) / 100 - sc.clientHeight * .56;
  }

  // Tells the 3D view which part of the screen is free: from just under the top edge to the words below.
  const room = (s3, words, now, type) => { if (!s3 || !s3.area) return; const H = innerHeight, t = 34, b = words.offsetTop + (words.offsetParent && words.offsetParent !== document.body ? words.offsetParent.getBoundingClientRect().top : 0) - 10; const S = Math.max(.2, (b - t) / H * .94), c = (t + b) / 2 / H; type === 'outfit' ? s3.area(c - S * .106, S * .71, now) : s3.area(c, S, now); }; // outfits are framed closer and higher, so ask for less to keep the shoes in view
  /* ---------- locker: the item itself stands behind these controls ---------- */
  function locker(first = 'golfer') {
    const list = items(), types = TYPES.filter(([t]) => list.some(i => i.type === t)), s3 = show3d(); let type = types.some(t => t[0] === first) ? first : types[0][0], sel = null;
    const look = () => ({ ...(prog().look || {}) });
    const n = el(`<section class="layer lock${s3 ? '' : ' flat'}" role="dialog" aria-label="Locker"><div class="foot"></div><header><button class="glass rnd" aria-label="Back">${icon.left}</button><div class="space"></div></header><div class="turn"></div><div class="who"><h1 class="shr solid"></h1><p class="lit"></p><div class="traits lit"></div></div><div class="strip" role="listbox"></div><nav class="tabs" role="tablist">${types.map(([t, l]) => `<button role="tab" data-t="${t}">${l}<i></i></button>`).join('')}</nav><button class="go"></button></section>`, over);
    const me = { n, close() { n.remove(); pop(me); root.classList.remove('under'); s3 && s3.close(); } }; push(me); root.classList.add('under'); tap($(n, 'header button'), () => me.close(), 'back'); s3 && s3.open();
    const strip = $(n, '.strip'), go = $(n, '.go'); let act = () => {}, placed = 0;
    const pick = (i, quiet) => {
      sel = i; const on = look()[type] === i.id, h = i.how || {}; if (i.isNew && has('seen')) { api.seen(i.id); i.isNew = false; }
      strip.querySelectorAll('button').forEach(b => { const me = b.dataset.i === i.id; b.setAttribute('aria-selected', me); if (me) { const nw = $(b, '.new'); nw && nw.remove(); if (!quiet) b.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); else strip.scrollLeft = b.offsetLeft - strip.clientWidth / 2 + b.offsetWidth / 2; } });
      $(n, 'h1').textContent = i.name; $(n, '.who p').textContent = i.blurb || ''; const tr = i.traits || i.stats; $(n, '.traits').innerHTML = tr ? Object.entries(tr).map(([k, v]) => `<span aria-label="${k} ${v} of 5"><i>${[1, 2, 3, 4, 5].map(q => `<u class="${q <= v ? 'f' : ''}"></u>`).join('')}</i>${k[0].toUpperCase() + k.slice(1)}</span>`).join('') : '';
      go.classList.toggle('off', on || !i.unlocked); go.classList.toggle('prog', !i.unlocked && !!h.need);
      go.innerHTML = i.unlocked ? on ? `${icon.check}<span>In use</span>` : type === 'golfer' ? `${USE.golfer} ${esc(i.name.split(' ')[0])}` : USE[type] : `${icon.lock}<span>${esc(h.text || (i.need ? `Opens at ${i.need} stars` : 'Locked'))}${h.need > 1 ? ` <b>${num(h.have || 0)}/${num(h.need)}</b>` : ''}</span>`;
      go.style.setProperty('--p', `${pct(h.have || 0, h.need)}%`); act = () => { if (!i.unlocked) return tick('deny'); if (on) return; tick('equip'); api.equip(i.id); fill(); pick(i, true); };
      if (s3) { s3.show({ ...look(), [type]: i.id }); s3.focus(type); s3.locked(!i.unlocked); room(s3, $(n, 'h1'), !placed, type); placed = 1; } else $(n, '.turn').innerHTML = pic(i, 'big');
    };
    const fill = () => {
      const all = items().filter(i => i.type === type), eq = look()[type];
      strip.innerHTML = all.map(i => `<button role="option" data-i="${i.id}" class="${i.unlocked ? '' : 'lkd'}" aria-label="${esc(i.name)}${i.unlocked ? '' : ', locked'}">${pic(i)}${i.unlocked ? eq === i.id ? `<i class="ck">${icon.check}</i>` : '' : `<i class="lk0">${icon.lock}</i>`}${i.isNew ? '<i class="new"></i>' : ''}</button>`).join('');
      strip.querySelectorAll('button').forEach(b => tap(b, () => pick(items().find(i => i.id === b.dataset.i)), 'swipe'));
      n.querySelectorAll('.tabs button').forEach(b => { b.setAttribute('aria-selected', b.dataset.t === type); b.lastChild.className = items().some(i => i.type === b.dataset.t && i.isNew) ? 'new' : ''; }); return all;
    };
    const tab = t => { type = t; const all = fill(); pick(all.find(i => i.id === look()[t]) || all[0], true); };
    n.querySelectorAll('.tabs button').forEach(b => tap(b, () => tab(b.dataset.t), 'toggle')); press(go, () => act());
    const tz = $(n, '.turn'); let lx = null; tz.addEventListener('pointerdown', e => { lx = e.clientX; tz.setPointerCapture(e.pointerId); }); tz.addEventListener('pointermove', e => { if (lx == null) return; s3 && s3.turn((e.clientX - lx) * .012); lx = e.clientX; }); for (const k of ['pointerup', 'pointercancel']) tz.addEventListener(k, () => { lx = null; });
    tab(type);
  }

  /* ---------- a reward, one at a time, in 3D ---------- */
  // With a full bag the best one gets the stage and the rest arrive together, so nobody taps through eight pages.
  const RANK = ['golfer', 'course', 'clubs', 'outfit', 'trail', 'ball'], rank = g => RANK.indexOf(g.type);
  function several(gifts, done) {
    const n = el(`<section class="layer rev flat" role="dialog" aria-label="Rewards"><div class="scroll mids"><h1 class="shr solid">And ${gifts.length} more</h1><div class="lot">${gifts.map((g, i) => { const w = find(g); return `<div style="animation-delay:${i * .07}s">${pic(w)}<b>${esc(w.name)}</b><small>${ONE[g.type].slice(4).replace(/^./, c => c.toUpperCase())}</small></div>`; }).join('')}</div></div><p class="lit bl">They are all in your locker.</p><button class="go">Collect all</button></section>`, over);
    const me = { n, close() { n.remove(); pop(me); done && done(); } }; push(me); tick('unlock'); tap($(n, '.go'), () => me.close(), 'confirm');
  }
  const present = (gifts, done) => { const l = gifts.slice().sort((a, b) => rank(a) - rank(b)); if (l.length < 4) return reveal(l, done); const big = [l[0], ...l.slice(1).filter(g => g.type === 'course')], rest = l.filter(g => !big.includes(g)); reveal(big, () => several(rest, done)); };
  function reveal(gifts, done) {
    const g = gifts.shift(); if (!g) return done && done(); const course = g.type === 'course', i = course ? { ...(api.courses().find(c => c.id === g.id) || g), type: 'course' } : find(g), s3 = show3d();
    const n = el(`<section class="layer rev${s3 && !course ? '' : ' flat'}" role="dialog" aria-label="Reward">${course ? `<img class="vista" src="${img0('load-' + i.theme)}" alt="" onerror="this.remove()">` : ''}<div class="foot"></div>${course ? '<div class="space"></div>' : ''}${course ? '' : s3 ? '<div class="space"></div>' : `<div class="space mid0"><div class="rays"></div>${pic(i, 'big')}</div>`}<p class="line lit">${g.level ? `Level ${g.level}. ` : ''}${ONE[i.type || g.type] || 'Reward'}</p><h1 class="shr solid">${esc(i.name)}</h1><p class="lit bl">${esc(i.blurb || i.tagline || '')}</p><button class="go">${course ? 'Carry on' : i.type === 'golfer' ? `Play as ${esc(i.name.split(' ')[0])}` : USE[i.type]}</button>${course ? '' : '<button class="glass pill">Not now</button>'}</section>`, over);
    const me = { n, close() { n.remove(); pop(me); root.classList.toggle('under', false); root.classList.remove('bare'); if (s3 && !course && !gifts.length) s3.close(); reveal(gifts, done); } }; push(me); root.classList.add('under'); const ring1 = () => tick(['course', 'golfer', 'clubs'].includes(g.type) ? 'reveal' : 'unlock');
    // A golfer has to load first. Until then the page before stays up, so nobody else is seen under the new name.
    if (s3 && !course) {
      n.classList.add('hold'); s3.open(); room(s3, $(n, '.line'), true, i.type); s3.focus(i.type); s3.locked(false); let up = 0;
      const go = () => { if (up || !n.isConnected) return; up = 1; n.classList.remove('hold'); root.classList.add('bare'); s3.reveal(); ring1(); };
      Promise.resolve(s3.show({ ...(prog().look || {}), [i.type]: i.id })).then(go, go); setTimeout(go, 5000);
    } else ring1();
    press($(n, '.go'), () => { tick(course ? 'confirm' : 'equip'); if (!course) api.equip(i.id); if (has('seen')) api.seen(i.id); me.close(); }); tap($(n, '.pill'), () => me.close(), 'back');
  }

  /* ---------- what a round earned ---------- */
  function gains(g, buttons) {
    const total = g.xp.reduce((a, x) => a + x.xp, 0), b = g.before, ups = (g.levelUps || []).slice(), ms = (g.missions || []).filter(m => m.to > m.from), upIds = new Set(ups.map(u => u.reward && u.reward.id)), gifts = [...ups.filter(u => u.reward).map(u => ({ ...u.reward, level: u.level })), ...(g.unlocks || []).filter(u => !upIds.has(u.id))];
    const n = el(`<section class="layer sheet deep gain" role="dialog" aria-label="Round rewards"><div class="scroll"><div class="lv">${ring(b.level, pct(b.xpInto, b.xpNeed), 132)}</div><p class="shr solid tot0">+0 xp</p><div class="xpr">${g.xp.map(x => `<div><span>${esc(x.text)}</span><b>${x.xp}</b></div>`).join('')}</div>${g.event && g.event.to > g.event.from ? `<div class="gm"><div class="mis"><div class="mt"><b>Towards this week’s prizes</b></div><div class="mr"><b>+${num(g.event.points || g.event.to - g.event.from)}</b><small>points</small></div></div></div>` : ''}${ms.length ? `<div class="gm">${ms.slice(0, 3).map(m => `<div class="mis"><div class="mt"><b>${esc(m.text)}</b><div class="bar"><i style="width:${pct(m.from, m.need)}%" data-to="${pct(m.to, m.need)}"></i></div></div>${m.done ? `<span class="tickd">${icon.check}</span>` : `<div class="mr"><b>${num(m.to)}/${num(m.need)}</b></div>`}</div>`).join('')}</div>` : ''}</div><div class="btns"></div></section>`, over);
    const me = { n, close() { n.remove(); pop(me); } }; push(me); root.classList.add('under'); const arc = $(n, '.arc'), txt = $(n, '.lvl text'), tt = $(n, '.tot0'), rows = [...n.querySelectorAll('.xpr div')];
    let raf = 0, level = b.level, into = b.xpInto, need = b.xpNeed, shown = 0, skip = false, rung = 0; const fin = () => { root.classList.add('under'); const a = g.after; txt.textContent = a.level; arc.setAttribute('stroke-dasharray', `${pct(a.xpInto, a.xpNeed)} 100`); tt.textContent = `+${num(total)} xp`; rows.forEach(r => r.classList.add('in')); n.querySelectorAll('[data-to]').forEach(i => { i.style.width = i.dataset.to + '%'; }); later(() => present(gifts, () => { root.classList.add('under'); buttons($(n, '.btns'), me); }), gifts.length ? 900 : 0); };
    // count up; stop at each new level to hand over its reward, then go on
    const run = () => { let last = performance.now(); const speed = Math.max(60, total / 1.7); const f = t => { if (!n.isConnected) return; const dt = Math.min(.05, (t - last) / 1000); last = t; const step = Math.min(total - shown, skip ? 1e9 : speed * dt); let left = step; while (left > 0 && into + left >= need && level < g.after.level) { left -= need - into; shown += need - into; level++; into = 0; need = level === g.after.level ? g.after.xpNeed : need; txt.textContent = level; arc.setAttribute('stroke-dasharray', '0 100'); tt.textContent = `+${num(shown)} xp`; $(n, '.lv').classList.remove('hit'); void n.offsetWidth; $(n, '.lv').classList.add('hit'); tick('levelUp'); } into += left; shown += left; if (t - rung > 90 && !skip) { rung = t; tick('coin'); } let acc = 0; g.xp.forEach((x, i) => { if (shown > acc) rows[i].classList.add('in'); acc += x.xp; }); tt.textContent = `+${num(shown)} xp`; arc.setAttribute('stroke-dasharray', `${pct(into, need)} 100`); if (shown < total - .5) raf = requestAnimationFrame(f); else fin(); }; raf = requestAnimationFrame(f); };
    press(n, e => { if (!e.target.closest('button')) skip = true; }); setTimeout(run, 450);
  }

  /* ---------- the coast ---------- */
  const SPOTS = { links: [.56, .893], pines: [.62, .719], mesa: [.6, .559], tropic: [.27, .432], alpine: [.66, .283], garden: [.48, .159] }; // where each country was drawn
  function map(current, choose) {
    const cs = api.courses().map(c => ({ ...c, map: SPOTS[c.theme] ? { x: SPOTS[c.theme][0], y: SPOTS[c.theme][1] } : c.map })), W = 1080, MH = 4320; for (const [t, name] of [['tropic', 'Cinder Lagoon'], ['alpine', 'Highbell'], ['garden', 'Lantern Vale']]) if (!cs.some(c => c.theme === t)) cs.push({ soon: true, name, theme: t, map: { x: SPOTS[t][0], y: SPOTS[t][1] } });
    const [n, me] = page('The coast', `<div class="coast"><div class="land" style="aspect-ratio:${W}/${MH}"><img src="${img0('coast')}" alt="" draggable="false">${cs.map((c, i) => c.map ? `<button class="spot${c.unlocked ? '' : ' lkd'}${i === current ? ' cur' : ''}" data-i="${i}" style="left:${c.map.x * 100}%;top:${c.map.y * 100}%"><i>${c.unlocked ? icon.flag : icon.lock}</i><b class="shr">${esc(c.name)}</b><small>${c.unlocked ? `${icon.star}${c.stars}/${c.maxStars}` : c.soon ? 'Being built' : c.how && c.how.need > 1 ? `${icon.star}${num(c.how.have)} of ${num(c.how.need)}` : esc((c.how && c.how.text) || `Opens at ${c.need} stars`)}</small>${c.isNew ? '<em class="new"></em>' : ''}</button>` : '').join('')}</div></div>`, { cls: 'fullb' });
    const box = $(n, '.coast'), img = $(n, 'img'); const goTo = i => { const c = cs[i]; if (c && c.map) box.scrollTop = c.map.y * $(n, '.land').clientHeight - box.clientHeight * .5; }; goTo(current); img.onload = () => goTo(current);
    n.querySelectorAll('.spot b').forEach(b => { const r = b.getBoundingClientRect(), over = Math.max(0, 12 - r.left) - Math.max(0, r.right - innerWidth + 12); if (over) b.style.translate = b.nextElementSibling.style.translate = `${over}px 0`; }); // a long name by the edge moves in
    n.querySelectorAll('.spot').forEach(b => tap(b, () => { const i = +b.dataset.i; if (cs[i].soon) return toast(`${cs[i].name} opens in an update`); if (!cs[i].unlocked) toast((cs[i].how && cs[i].how.text) || `Opens at ${cs[i].need} stars`); me.close(); choose(i); }, 'swipe'));
  }

  /* ---------- loading: a still of the place you are going to ---------- */
  const TIPS = ['Pull back until the bar reaches the flag, then swipe straight up.', 'Long shadows point away from the sun and show you which way the ground tilts.', 'Drag the dot on the ball to bend a shot or make it stop.', 'Rough takes power away. Take one more club.', 'Slide up or down on the club button to change club without opening the bag.', 'Tap the map button and drag the ring to plan round a corner.', 'Into the wind, a lower punch shot keeps its line.', 'On fast greens, aim for the high side and let the ball fall in.'];
  let tip = Math.random() * TIPS.length | 0;
  const loadHTML = (course, logo, tipText) => { tip = (tip + 1) % TIPS.length; return `<div class="layer load${course ? ' pic' : ''}">${course ? `<img class="vista" src="${img0('load-' + course.theme)}" alt="" onerror="this.remove()"><div class="foot"></div><div class="space"></div><h1 class="shr solid">${esc(course.name)}</h1><p class="lit">${esc(tipText || TIPS[tip])}</p>` : logo}<div class="sunbar" role="progressbar" aria-label="Loading"><i></i></div></div>`; };
  return { badge, waiting, missions, levels, locker, present, gains, map, loadHTML, has, newItems: () => items().filter(i => i.isNew).length };
}
