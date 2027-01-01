// Menus, in-round display and first lesson. DOM over the live scene; all rules and saves stay in the engine.
import { icon, clubIcon, STAR } from './ui_icons.js';
import { logoSVG } from './ui_logo.js';
import { createMeta } from './ui_meta.js';

const NS = 'http://www.w3.org/2000/svg';
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const signed = n => n === 0 ? 'Even' : n > 0 ? '+' + n : '−' + -n;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const stars = (n, of = 3) => `<span class="stars" role="img" aria-label="${n} of ${of} stars">${Array.from({ length: of }, (_, i) => icon.star.replace('class="ic"', `class="ic${i < n ? '' : ' no'}"`)).join('')}</span>`;
const NAMES = { ace: 'Hole in one', albatross: 'Albatross', eagle: 'Eagle', birdie: 'Birdie', par: 'Par', bogey: 'Bogey', double: 'Double bogey', other: 'Finished', pickup: 'Picked up' };
const MODES = [
  ['round', 'Full round', 'nine', c => `All ${c.holes} holes at ${c.name}`],
  ['quick', 'Quick three', 'three', c => `Three holes at ${c.name}`],
  ['daily', 'Three for today', 'sun', () => 'New holes every day, the same for everyone'],
  ['ctp', 'Closest to the pin', 'target', () => 'One par 3 and a handful of balls'],
  ['range', 'Practice range', 'bucket', () => 'Every club, no score'],
];

export function createUX({ root, api, assets }) {
  const on = f => api[f] ? api[f].bind(api) : () => {};
  const tick = k => { try { api.ui && api.ui(k); } catch (e) { /* sound is optional */ } };
  const el = (html, parent) => { const t = document.createElement('template'); t.innerHTML = html.trim(); const n = t.content.firstElementChild; if (parent) parent.append(n); return n; };
  // Act when the finger lifts: Android can swallow the click that follows a drag. The late click, if one comes, is dropped.
  let lifted = 0;
  const press = (n, f) => {
    let id = null, x = 0, y = 0;
    n.addEventListener('pointerdown', e => { if (e.isPrimary !== false && (e.button || 0) === 0) { id = e.pointerId; x = e.clientX; y = e.clientY; } });
    n.addEventListener('pointercancel', () => { id = null; });
    n.addEventListener('pointerup', e => { if (e.pointerId !== id) return; id = null; const b = n.getBoundingClientRect(), pad = 12; if (Math.hypot(e.clientX - x, e.clientY - y) > 40 || e.clientX < b.left - pad || e.clientX > b.right + pad || e.clientY < b.top - pad || e.clientY > b.bottom + pad) return; e.stopPropagation(); lifted = performance.now(); f(e); });
    n.addEventListener('click', e => { e.stopPropagation(); f(e); });
  };
  root.addEventListener('click', e => { if (e.isTrusted && e.detail && performance.now() - lifted < 700) { e.stopPropagation(); e.preventDefault(); } }, true);
  const tap = (n, f, k = 'tap') => { if (n) press(n, e => { tick(k); f(e); }); return n; };
  const $ = (n, q) => n.querySelector(q);
  root.innerHTML = '';
  const base = el('<div class="base"></div>', root), over = el('<div></div>', root), msgs = el('<div></div>', root);
  let unlT = 0; const unseen = [], shown = new Set(); let S = null, view = '', stack = [], courseIx = 0, timers = [], hud = null, lastPhase = '';
  const later = (f, ms) => { const t = setTimeout(f, ms); timers.push(t); return t; };
  const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
  const cfg = () => (api.settings && api.settings.get()) || {};
  const set = o => { api.settings.set(o); root.classList.toggle('lefty', !!cfg().leftHanded); };
  const unit = m => cfg().units === 'm' ? `${Math.round(m)} m` : `${Math.round(m * 1.09361)} yd`;
  const short = m => { if (m == null) return ''; if (cfg().units === 'm') return m < 10 ? `${m.toFixed(1)} m` : `${Math.round(m)} m`; const ft = m * 3.28084; return ft < 60 ? `${ft < 10 ? ft.toFixed(1) : Math.round(ft)} ft` : `${Math.round(m * 1.09361)} yd`; };
  const numU = t => { const m = String(t).match(/^([\d.,]+)\s*(.*)$/); return m ? `${esc(m[1])}${m[2] ? `<u>${esc(m[2])}</u>` : ''}` : esc(t); };
  const LIE = { fairway: 'Fairway', green: 'On the green', fringe: 'Fringe', semi: 'First cut', rough: 'Rough', deep: 'Deep rough', bunker: 'Bunker', waste: 'Waste', path: 'Path', rock: 'Rock', tee: 'Tee', hazard: 'Hazard' };

  const ctpBest = () => { const c = ((api.records && api.records()) || {}).ctp, v = c && typeof c === 'object' ? c.dist : c; return typeof v === 'number' ? v : null; };
  const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

  const meta = createMeta({ el, $, tap, press, tick, esc, api, over, root, preview: i => preview(i), plural, toast: t => toast(t), later, start: (m, c) => start(m, c), records: () => records(),
    push: me => { stack.push(me); root.classList.add('under'); }, pop: me => { stack = stack.filter(x => x !== me); root.classList.toggle('under', stack.length > 0); }, asset: f => assets && assets.url ? assets.url(f) : 'assets/' + f });
  const deep = meta.has('levels'); // the engine keeps levels, missions and events

  /* ---------- sheets ---------- */
  function sheet(title, body, { onClose, cls = '', head = '' } = {}) {
    const n = el(`<section class="layer sheet ${view === 'start' ? 'deep' : ''} ${cls}" role="dialog" aria-label="${esc(title)}"><header><button class="glass rnd" aria-label="Back">${icon.left}</button><h1 class="shr">${esc(title)}</h1>${head}</header>${body}</section>`, over);
    const me = { n, close() { n.remove(); stack = stack.filter(x => x !== me); root.classList.toggle('under', stack.length > 0); onClose && onClose(); } };
    tap($(n, 'header button'), () => me.close(), 'back'); stack.push(me); root.classList.add('under'); return n;
  }
  const closeAll = () => { const s = stack; stack = []; s.forEach(x => x.n.remove()); over.innerHTML = ''; root.classList.remove('under', 'trayed'); dropCard(); };

  /* ---------- start ---------- */
  function showStart() {
    clearTimers(); closeAll(); base.innerHTML = ''; msgs.innerHTML = ''; hud = null; view = 'start';
    root.classList.toggle('lefty', !!cfg().leftHanded);
    const cs = api.courses();
    const nav = (a, ic, t, extra = '') => `<button class="glass" data-a="${a}">${ic}<span>${t}</span>${extra}</button>`, news = deep ? meta.newItems() : unseen.length, wait = deep ? meta.waiting() : 0;
    const n = el(`<main class="layer start"><div class="foot"></div><div class="top0">${deep ? meta.badge() : '<span></span>'}<button class="glass rnd" data-a="settings" aria-label="Settings">${icon.sliders}</button></div>${api.sceneLogo ? '' : logoSVG('logo fallback')}<div class="space"></div>
      <div class="pick"><button class="glass rnd" data-a="prev" aria-label="Previous course">${icon.left}</button><div class="mid" aria-live="polite"></div><button class="glass rnd" data-a="next" aria-label="Next course">${icon.right}</button></div>
      <div class="dots">${cs.map(() => '<i></i>').join('')}</div><button class="go" data-a="go"></button>
      <div class="nav">${deep ? nav('map', icon.pin, 'Map', cs.some(c => c.isNew) ? '<i class="new"></i>' : '') : nav('records', icon.trophy, 'Records')}${deep ? nav('missions', icon.check2, 'Missions', wait ? `<i class="cnt">${wait}</i>` : '') : ''}${nav('locker', icon.shirt, 'Locker', news ? '<i class="new"></i>' : '')}${nav('modes', icon.nine, 'Modes')}</div></main>`, base);
    let goAct = () => {}; tap($(n, '.go'), () => goAct(), 'confirm');
    const paint = dx => {
      const c = cs[courseIx], saved = api.hasSave && api.hasSave(), mid = $(n, '.mid');
      mid.innerHTML = `<div class="swap" style="--dx:${dx * 26}px"><h1 class="shr lit">${esc(c.name)}</h1><p class="lit">${esc(c.tagline)}</p><div class="meta lit"><span>${icon.star}${c.stars} of ${c.maxStars}</span>${c.best != null ? `<span>Best ${typeof c.best === 'object' ? signed(c.best.toPar) : signed(c.best - c.par)}</span>` : `<span>Par ${c.par}</span>`}</div></div>`;
      n.querySelectorAll('.dots i').forEach((d, i) => d.classList.toggle('on', i === courseIx));
      const go = $(n, '.go'), short = Math.max(0, (c.need || 0) - ((api.progress && api.progress().stars) || 0));
      go.classList.toggle('off', !c.unlocked && !saved); go.innerHTML = saved ? 'Resume round' : c.unlocked ? 'Play' : `${icon.lock}<span>${short || !c.how ? `Earn ${plural(short, 'more star')} to open` : esc(c.how.text)}</span>`; goAct = () => { if (saved) return api.resumeRound(); if (!c.unlocked) return tick('deny'); start('round', c.id); };
      if (dx) on('previewCourse')(c.id);
    };
    const move = d => { courseIx = (courseIx + d + cs.length) % cs.length; paint(d); tick('swipe'); };
    press($(n, '[data-a=prev]'), () => move(-1)); press($(n, '[data-a=next]'), () => move(1));
    let x0 = null; n.style.pointerEvents = 'auto';
    n.addEventListener('pointerdown', e => { x0 = e.clientX; }); n.addEventListener('pointerup', e => { if (x0 != null && Math.abs(e.clientX - x0) > 48) move(e.clientX < x0 ? 1 : -1); x0 = null; });
    tap($(n, '[data-a=modes]'), modes); tap($(n, '[data-a=locker]'), () => deep ? meta.locker() : locker()); tap($(n, '[data-a=map]'), () => meta.map(courseIx, i => { const d = Math.sign(i - courseIx); courseIx = i; paint(d); })); tap($(n, '[data-a=missions]'), meta.missions); tap($(n, '[data-a=level]'), meta.levels); tap($(n, '[data-a=records]'), records); tap($(n, '[data-a=settings]'), settings);
    paint(0);
  }
  function start(mode, courseId) { lesson.reset(); rangeLast = null; closeAll(); loading(courseId, mode); Promise.resolve(api.startRound({ mode, courseId })).catch(() => { showStart(); toast('That hole did not load. Try again.'); }); }
  function loading(courseId, mode) {
    clearTimers(); msgs.innerHTML = ''; if (view === 'load') return; view = 'load'; hud = null; base.innerHTML = '';
    const c = courseId && mode !== 'daily' ? api.courses().find(x => x.id === courseId) : S && S.phase !== 'menu' && S.course && S.course.theme ? S.course : null; base.append(el(meta.loadHTML(c, logoSVG(), S && S.loadTip)));
  }
  function modes() {
    const cs = api.courses(); let c = cs[courseIx]; if (!c.unlocked) c = cs.filter(x => x.unlocked).pop() || cs[0];
    const p = (api.progress && api.progress()) || {};
    const side = { daily: p.daily && p.daily.days && p.daily.days[today()] != null ? `Today: ${signed(p.daily.days[today()])}` : '', ctp: ctpBest() != null ? `Your closest is ${short(ctpBest())}` : '' };
    const ev = deep && meta.has('event') && api.event(), list = ev ? [['event', ev.name, 'trophy', () => ev.text], ...MODES] : MODES; if (ev) side.event = 'This week’s event';
    const n = sheet('Ways to play', `<div class="scroll">${list.map(([id, name, ic, d]) => `<button class="mode" data-m="${id}"><span class="badge">${icon[ic]}</span><span><b>${esc(name)}</b><small>${esc(d({ ...c, holes: Array.isArray(c.holes) ? c.holes.length : c.holes }))}</small>${side[id] ? `<em>${esc(side[id])}</em>` : ''}</span></button>`).join('')}</div>`, { cls: 'modes' });
    n.querySelectorAll('.mode').forEach(b => tap(b, () => start(b.dataset.m, c.id), 'confirm'));
  }

  /* ---------- locker, records, settings ---------- */
  const preview = i => {
    if (i.type === 'ball') return `<svg class="pv" viewBox="0 0 64 64"><ellipse cx="25" cy="47" rx="21" ry="4.500" fill="#0d2828" opacity=".55"/>${ball(32, 31, 17, i.color)}</svg>`;
    if (i.type === 'trail') return `<svg class="pv" viewBox="0 0 64 64"><defs><linearGradient id="${i.id}" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="${i.color2 || i.color}" stop-opacity="0"/><stop offset=".45" stop-color="${i.color2 || i.color}"/><stop offset="1" stop-color="${i.color}"/></linearGradient></defs><path d="M10 52C16 28 30 16 46 19" fill="none" stroke="url(#${i.id})" stroke-width="7" stroke-linecap="round"/><circle cx="47.500" cy="19.500" r="5.500" fill="#fff"/></svg>`;
    return `<svg class="pv" viewBox="0 0 64 64"><path d="M24 40h16l1.500 17h-7.300L32 46l-2.200 11h-7.300z" fill="${i.trousers}"/><path d="M25.500 24h13l8.500 5-3 6.500-4-1.500V42H24v-8l-4 1.500-3-6.500z" fill="${i.shirt}"/><path d="M28.500 24h7L32 29z" fill="${i.trim || i.cap}"/><circle cx="32" cy="17.500" r="5.500" fill="#c98f6b"/><path d="M26 16.500a6.200 6.200 0 0 1 12.200-1.300l5 1.600c.6.300.4 1.200-.3 1.200H26z" fill="${i.cap}"/></svg>`;
  };
  function ball(x, y, r, c = '#fff', id = 'b' + (Math.random() * 1e6 | 0)) {
    let d = ''; for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) { const u = (i + (j & 1) / 2) * .235, v = j * .205, q = u * u + v * v; if (q < .8) { const k = Math.sqrt(1 - q); d += `<circle cx="${(x + u * r).toFixed(1)}" cy="${(y + v * r).toFixed(1)}" r="${(r * .078 * (.5 + k / 2)).toFixed(2)}"/>`; } }
    return `<defs><radialGradient id="${id}" cx=".68" cy=".26" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".35" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#0d2828" stop-opacity=".62"/></radialGradient></defs><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><g fill="#0d2828" opacity=".17">${d}</g><circle cx="${x}" cy="${y}" r="${r}" fill="url(#${id})"/>`;
  }
  function locker() {
    unseen.length = 0; const nw = $(base, '.new'); if (nw) nw.remove();
    const n = sheet('Locker', '<div class="scroll"></div>', { head: `<span class="tot">${icon.star}<span></span></span>` }), box = $(n, '.scroll');
    const paint = () => {
      const p = api.progress(), look = p.look || {}; $(n, '.tot span').textContent = p.stars;
      box.innerHTML = [['outfit', 'Outfit'], ['ball', 'Ball'], ['trail', 'Ball trail']].map(([t, h]) => `<section class="lk"><h2>${h}</h2><div class="sws">${(p.items || []).filter(i => i.type === t).map(i => { const open = i.unlocked ?? p.stars >= i.need; return `<button class="it${open ? '' : ' lkd'}" data-i="${i.id}" data-o="${open ? 1 : ''}" data-n="${i.need}" aria-pressed="${look[t] === i.id}">${preview(i)}<span>${open ? esc(i.name) : `${icon.star}${i.need}`}</span></button>`; }).join('')}</div></section>`).join('') + '<p class="note">Stars open new gear. Par earns two on a hole, a birdie earns three.</p>';
      box.querySelectorAll('.it').forEach(b => tap(b, () => { if (!b.dataset.o) return toast(`Opens at ${b.dataset.n} stars`); const y = box.scrollTop; api.equip(b.dataset.i); paint(); box.scrollTop = y; }, 'toggle'));
    }; paint();
  }
  function records() {
    const r = (api.records && api.records()) || {}, p = (api.progress && api.progress()) || {}, st = p.stats || r.stats || {}, cs = api.courses();
    const bestOf = c => c.best == null ? null : typeof c.best === 'object' ? c.best.toPar : c.best - c.par;
    const cells = [[st.rounds, 'Rounds'], [st.holes, 'Holes'], [st.birdies, 'Birdies'], [st.eagles, 'Eagles'], [st.aces, 'Holes in one'], [st.longest || r.longest ? unit(st.longest || r.longest.dist || r.longest) : null, 'Longest drive'], [st.longPutt || r.longPutt ? short(st.longPutt || r.longPutt) : null, 'Longest putt'], [ctpBest() != null ? short(ctpBest()) : null, 'Closest to the pin']].filter(x => x[0]);
    sheet('Records', `<div class="scroll">${cs.map(c => { const b = bestOf(c); return `<div class="rec"><b>${esc(c.name)}<small>${c.unlocked ? `${c.stars} of ${c.maxStars} stars` : `Opens at ${c.need} stars`}</small></b><i>${b == null ? '' : signed(b)}</i></div>`; }).join('')}${cells.length ? `<div class="stat">${cells.map(([a, b]) => `<div><b>${esc(a)}</b><span>${b}</span></div>`).join('')}</div>` : '<p class="note">Finish a hole and your best scores, drives and putts are kept here.</p>'}</div>`, { head: `<span class="tot">${icon.star}${p.stars || 0}</span>` });
  }
  function settings() {
    const s = cfg();
    const seg = (k, name, opts, sub = '') => `<div class="set col"><span>${name}${sub && `<small>${sub}</small>`}</span><div class="seg" role="radiogroup" aria-label="${name}">${opts.map(([v, t]) => `<button role="radio" data-k="${k}" data-v="${v}" aria-checked="${s[k] === v}">${t}</button>`).join('')}</div></div>`;
    const sw = (k, name, sub = '') => `<div class="set"><span>${name}${sub && `<small>${sub}</small>`}</span><button class="sw" role="switch" data-t="${k}" aria-label="${name}" aria-checked="${!!s[k]}"></button></div>`;
    const lvl = v => v === true ? 1 : v === false || v == null ? 0 : +v;
    const rng = (k, name) => `<div class="set"><span>${name}</span><input type="range" min="0" max="100" data-r="${k}" aria-label="${name}" value="${lvl(s[k]) * 100}" style="--v:${lvl(s[k]) * 100}%"></div>`;
    const about = { easy: 'Straightens your swing and shows the full putting line.', normal: 'Small mistakes are softened.', pro: 'The ball goes exactly where you hit it.' };
    const n = sheet('Settings', `<div class="scroll">${seg('assist', 'Swing help', [['easy', 'Easy'], ['normal', 'Normal'], ['pro', 'Pro']], about[s.assist] || ' ')}${seg('units', 'Distances', [['yd', 'Yards'], ['m', 'Metres']])}${rng('sound', 'Shots')}${rng('ambience', 'Birds and wind')}${rng('music', 'Music')}${sw('vibration', 'Vibration')}${sw('leftHanded', 'Left-handed controls', 'Clubs sit under your left thumb')}${sw('flyover', 'Fly over each hole')}${sw('fastPlay', 'Faster ball flight')}${seg('quality', 'Picture quality', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], 'Lower it if the game stutters or the phone gets warm.')}<p class="note">Lettering: Shrikhand by Jonny Pinhorn and Gabarito by Naipe Foundry, SIL Open Font License. 3D: three.js, MIT.</p><button class="glass pill" style="width:100%;margin:1.2rem 0 .5rem" data-a="credits">Pictures, models and sounds</button></div>`);
    tap($(n, '[data-a=credits]'), async () => { let l = []; try { l = (await assets.json('manifest.json')).credits || []; } catch (e) { /* no list in this build */ } sheet('Credits', `<div class="scroll">${l.map(c => `<div class="rec"><b>${esc(c.title)}<small>${esc(c.author)}<br>${esc(c.licence)}${c.url ? `<br>${esc(c.url.replace(/^https?:\/\//, ''))}` : ''}</small></b></div>`).join('') || '<p class="note">Everything here was made for this game.</p>'}</div>`); });
    n.querySelectorAll('[data-k]').forEach(b => tap(b, () => { set({ [b.dataset.k]: b.dataset.v }); b.parentNode.querySelectorAll('button').forEach(x => x.setAttribute('aria-checked', x === b)); if (b.dataset.k === 'assist') $(b.closest('.set'), 'small').textContent = about[b.dataset.v]; }, 'toggle'));
    n.querySelectorAll('[data-t]').forEach(b => tap(b, () => { const v = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', v); set({ [b.dataset.t]: v }); if (hud) { base.innerHTML = ''; view = ''; } }, 'toggle'));
    n.querySelectorAll('[data-r]').forEach(i => { i.oninput = () => { i.style.setProperty('--v', i.value + '%'); set({ [i.dataset.r]: i.value / 100 }); }; i.onchange = () => tick('tap'); });
  }

  /* ---------- scorecard ---------- */
  const mark = (s, par) => { if (s == null) return ''; const d = s - par; return d <= -2 || s === 1 ? 'u2' : d === -1 ? 'u1' : d === 1 ? 'o1' : d >= 2 ? 'o2' : ''; };
  function cardHTML(card, now) {
    const tp = card.reduce((a, h) => a + h.par, 0), done = card.filter(h => h.strokes != null), ts = done.reduce((a, h) => a + h.strokes, 0);
    return `<div class="card" style="grid-template-columns:repeat(${card.length + 1},1fr)">${card.map(h => `<span class="h${h.n === now ? ' now' : ''}">${h.n}</span><span class="p">${h.par}</span><span class="s ${mark(h.strokes, h.par)}">${h.strokes ?? ''}</span>`).join('')}<span class="h"></span><span class="p">${tp}</span><span class="sum">${done.length ? ts : ''}</span></div>`;
  }
  function scorecard() { sheet('Scorecard', `<div class="scroll"><p class="line">${esc(S.course.name)}, ${S.toPar === 0 ? 'even par' : signed(S.toPar)}</p>${cardHTML(S.card, S.hole.n)}<p class="legend">Top row is the hole, then its par, then your score. A ring is under par and a square is over.</p></div>`); }

  /* ---------- pause ---------- */
  function paused() {
    if (stack.some(x => x.kind === 'pause')) return;
    const scored = S && S.mode !== 'range' && S.mode !== 'ctp';
    const n = el(`<section class="layer sheet res" role="dialog" aria-label="Paused"><h1 class="shr solid" style="font-size:3.4rem">Paused</h1>${S && scored ? `<p class="line" style="margin-top:1rem">Hole ${S.hole.n}, ${S.strokes ? `${plural(S.strokes, 'shot')} played` : 'on the tee'}</p>${cardHTML(S.card, S.hole.n)}` : ''}<div class="btns"><button class="go">Resume</button><div class="menu">${scored ? '<button class="glass pill" data-a="hole">Restart hole</button>' : ''}${S && S.phase === 'aim' && S.strokes > 0 && scored && !S.onGreen ? '<button class="glass pill" data-a="drop">Drop clear, one stroke</button>' : ''}<button class="glass pill" data-a="set">Settings</button><button class="glass pill" data-a="quit">${scored ? 'Leave and save round' : 'Leave'}</button></div></div></section>`, over);
    root.classList.add('under'); const me = { n, kind: 'pause', close(silent) { n.remove(); stack = stack.filter(x => x !== me); root.classList.remove('under'); if (!silent) on('resume')(); } }; stack.push(me);
    tap($(n, '.go'), () => me.close(), 'confirm'); tap($(n, '[data-a=set]'), settings); tap($(n, '[data-a=quit]'), () => { me.close(true); api.quit(); }, 'back');
    tap($(n, '[data-a=hole]'), () => { me.close(); lesson.reset(); on('restartHole')(); }); tap($(n, '[data-a=drop]'), () => { me.close(); on('dropAgain')(); });
  }

  /* ---------- club and shape trays ---------- */
  function tray(html, cls = '') {
    const n = el(`<div class="tray ${cls}">${html}</div>`, over); root.classList.add('trayed'); const me = { n, close() { n.remove(); stack = stack.filter(x => x !== me); root.classList.remove('trayed'); } };
    press(n, e => { if (e.target === n) { tick('back'); me.close(); } }); stack.push(me); me.kind = 'tray'; return [n, me];
  }
  function clubTray() {
    const [n, me] = tray(`<header><h2 class="shr">Clubs</h2><span>${S.mode === 'range' ? '' : `${esc(S.distText)} to the pin`}</span></header><div class="clubs">${S.clubs.map(c => `<button data-c="${c.id}" aria-pressed="${c.id === S.club.id}" aria-label="${esc(c.name)}">${clubIcon(c.kind)}<b>${esc(c.short)}</b><small>${c.kind === 'putter' ? '' : esc(c.carryText)}</small></button>`).join('')}</div><button class="glass pill" style="flex:none;width:100%" data-a="auto">${S.clubAuto ? 'Picking for you' : 'Pick for me'}</button>`);
    n.querySelectorAll('[data-c]').forEach(b => tap(b, () => { api.clubSet(b.dataset.c); me.close(); }, 'club')); tap($(n, '[data-a=auto]'), () => { on('clubAuto')(); me.close(); }, 'club');
  }
  function shapeTray() {
    const cur = { side: S.shape.side || 0, spin: S.shape.spin || 0 }, r = 82;
    const [n, me] = tray(`<header><h2 class="shr">Shot</h2><span>${esc(S.club.name)}</span></header><div class="shots">${(S.shots.length > 1 ? S.shots : []).map(s => `<button data-s="${s.id}" aria-pressed="${s.id === S.shot.id}">${esc(s.name)}</button>`).join('')}</div>
      <div class="vlab" data-l="top">Topspin</div><div class="sides"><span data-l="draw">Draw</span><div class="bigball" role="application" aria-label="Where the club meets the ball"><svg viewBox="0 0 200 200">${ball(100, 100, 94)}<path d="M100 22v156M22 100h156" stroke="#0d2828" stroke-opacity=".22" stroke-width="2"/><g class="dot"><circle r="17" fill="#ff7d40" stroke="#fff4e1" stroke-width="4"/></g></svg></div><span data-l="fade">Fade</span></div><div class="vlab" data-l="back">Backspin</div><p class="shapetext"></p>
      <div class="row"><button class="glass pill" data-a="reset">Centre</button><button class="go" style="flex:1.500;min-height:3.250rem;font-size:1.300rem!important" data-a="ok">Done</button></div>`);
    const dot = $(n, '.dot'), txt = $(n, '.shapetext');
    const paint = () => {
      dot.setAttribute('transform', `translate(${100 + cur.side * r * .8} ${100 - cur.spin * r * .8})`);
      const big = v => Math.abs(v) > .6 ? 'Big' : Math.abs(v) > .3 ? 'Medium' : 'Small', a = [];
      if (Math.abs(cur.side) > .08) a.push(`${big(cur.side)} ${cur.side < 0 ? 'draw, curves left' : 'fade, curves right'}`); if (Math.abs(cur.spin) > .08) a.push(cur.spin > 0 ? 'runs on after landing' : 'checks after landing');
      txt.textContent = a.length ? (a.join(', ')[0].toUpperCase() + a.join(', ').slice(1)) : 'Straight, normal spin';
      for (const [k, v] of [['draw', -cur.side], ['fade', cur.side], ['top', cur.spin], ['back', -cur.spin]]) $(n, `[data-l=${k}]`).classList.toggle('hot', v > .08);
    };
    const bb = $(n, '.bigball'); let last = 0; const mv = e => { const b = bb.getBoundingClientRect(); let x = (e.clientX - b.x) / b.width * 2 - 1, y = 1 - (e.clientY - b.y) / b.height * 2; x /= .66; y /= .66; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } if (l < .1) x = y = 0; cur.side = x; cur.spin = y; paint(); api.setShape({ ...cur }); const q = Math.round(l * 6); if (q !== last) { last = q; tick('tap'); } };
    bb.onpointerdown = e => { bb.setPointerCapture(e.pointerId); mv(e); bb.onpointermove = mv; }; bb.onpointerup = bb.onpointercancel = () => { bb.onpointermove = null; };
    n.querySelectorAll('[data-s]').forEach(b => tap(b, () => { api.shotSet(b.dataset.s); n.querySelectorAll('[data-s]').forEach(x => x.setAttribute('aria-pressed', x === b)); }, 'toggle'));
    tap($(n, '[data-a=reset]'), () => { cur.side = cur.spin = 0; api.setShape({ ...cur }); paint(); }); tap($(n, '[data-a=ok]'), () => me.close(), 'confirm'); paint();
  }

  /* ---------- in play ---------- */
  function buildHud() {
    clearTimers(); view = 'hud'; root.classList.toggle('lefty', !!cfg().leftHanded); base.innerHTML = '';
    const n = el(`<div class="layer hud"><div class="shade"></div><div class="top lit"><div><div class="holeline"></div><div class="dist"></div><div class="sub"></div></div><div class="space"></div><div class="rt"><button class="glass rnd" data-a="pause" aria-label="Pause">${icon.pause}</button><div class="windd"></div><div class="read" hidden></div></div></div>
      <div class="pin lit land" hidden><span></span></div>
      <svg class="swing" aria-hidden="true"><defs><linearGradient id="pw" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe0b8"/><stop offset="1" stop-color="#ff7d40"/></linearGradient></defs><g class="m" opacity="0"><path class="cone" fill="#fff4e1" opacity=".13"/><path class="mid" stroke="#fff4e1" stroke-width="2.500" stroke-dasharray="1 9" stroke-linecap="round" opacity=".85"/><polyline class="path" fill="none" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/><circle class="home" r="24" fill="none" stroke="#fff4e1" stroke-width="2.500"/><circle class="th" r="33" fill="#fff4e1" fill-opacity=".16" stroke="#fff4e1" stroke-width="3"/><g class="g"><rect class="bg" x="-9" width="18" rx="9" fill="#0d2828" fill-opacity=".62"/><rect class="ov" x="-9" width="18" rx="9" fill="#ff5b45" opacity=".55"/><rect class="sweet" x="-9" width="18" rx="5" fill="#a5efbd"/><rect class="fl" x="-6" y="3" width="12" rx="6" fill="url(#pw)"/><g class="nd"><path d="M-15 0h30" stroke="#fff4e1" stroke-width="4" stroke-linecap="round"/><g class="ndf"><path d="M0 1V-21" stroke="#fff4e1" stroke-width="3" stroke-linecap="round"/><path d="M1-21l15 5-15 5.500z" fill="#ffc852"/></g></g><text class="pc" y="-14" text-anchor="middle"></text></g></g></svg>
      <div class="hint" hidden><div class="ring"></div></div>
      <div class="corner a"><button class="glass rnd" data-a="map" aria-label="Map view">${icon.map}</button><button class="glass club" data-a="club"></button><div class="cap lit"></div></div>
      <div class="corner z"><button class="glass rnd" data-a="grid" aria-label="Show slopes">${icon.slope}</button><button data-a="shape" aria-label="Shot shape and spin"><svg class="ballface" viewBox="0 0 64 64">${ball(32, 32, 30)}<circle class="d" r="6.500" fill="#ff7d40" stroke="#fff4e1" stroke-width="2"/></svg></button><div class="cap lit shotcap"></div></div></div>`, base);
    const q = s => $(n, s); hud = { n, c: {}, top: q('.top'), hole: q('.holeline'), dist: q('.dist'), sub: q('.sub'), read: q('.read'), wind: q('.windd'), land: q('.land'), svg: q('.swing'), m: q('.m'), a: q('.corner.a'), z: q('.corner.z'), club: q('.club'), cap: q('.corner.a .cap'), shotcap: q('.shotcap'), dot: q('.ballface .d'), map: q('[data-a=map]'), grid: q('[data-a=grid]'), shape: q('[data-a=shape]'), hint: q('.hint'), pts: [], sent: 0 };
    for (const k of ['cone', 'mid', 'path', 'home', 'th', 'g', 'bg', 'ov', 'sweet', 'fl', 'nd', 'pc']) hud['s_' + k] = q('.m .' + k);
    tap(q('[data-a=pause]'), () => { on('pause')(); paused(); }); tap(hud.map, () => on('toggleTopView')(), 'toggle'); tap(hud.grid, () => on('toggleGrid')(), 'toggle'); tap(hud.shape, shapeTray);
    // the club button: tap for the bag, slide up or down to step through it
    let y0 = null, moved = false; hud.club.onpointerdown = e => { y0 = e.clientY; moved = false; hud.club.setPointerCapture(e.pointerId); };
    hud.club.onpointermove = e => { if (y0 == null) return; const d = e.clientY - y0; if (Math.abs(d) > 26) { moved = true; y0 = e.clientY; tick('club'); d < 0 ? api.clubPrev() : api.clubNext(); } };
    hud.club.onpointerup = () => { y0 = null; }; press(hud.club, () => { if (moved) return; tick('tap'); clubTray(); }); hud.club.style.touchAction = 'none';
  }
  const put = (k, v, f) => { if (hud.c[k] !== v) { hud.c[k] = v; f(v); } };
  const show = (k, n, v) => put(k, !!v, x => { n.hidden = !x; });
  function readHTML(p) {
    const b = Math.max(-26, Math.min(26, p.breakIn * 1.7)), side = p.breakIn > 0 ? 'right' : 'left', a = Math.abs(p.breakIn);
    const metric = cfg().units === 'm', amt = metric ? `${Math.max(1, Math.round(a * 2.54))} cm` : a > 23 ? `${(a / 12).toFixed(1)} ft` : `${Math.max(1, Math.round(a))} in`;
    const e = Math.abs(p.elev) * (metric ? 100 : 39.37), lift = e < (metric ? 1.5 : .6) ? 'Level' : `${p.elev > 0 ? 'Uphill' : 'Downhill'} ${Math.round(e)} ${metric ? 'cm' : 'in'}`;
    // seen from behind the ball: start line bows out to the high side, then falls to the cup
    return `<svg viewBox="0 0 54 70" fill="none"><path d="M27 62V14" stroke="#fff4e1" stroke-opacity=".4" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round"/><path d="M27 62Q${27 - b * 1.5} 34 27 14" stroke="#ff9a5e" stroke-width="4.500" stroke-linecap="round"/><ellipse cx="27" cy="12" rx="7.500" ry="4" fill="#0d2828" stroke="#fff4e1" stroke-width="2"/><circle cx="27" cy="62" r="5" fill="#fff"/></svg><span>${a < .7 ? 'Straight' : `Breaks ${amt} ${side}`}<br>${lift}</span>`;
  }
  let rangeLast = null;
  function update(s) {
    S = s; const ph = s.phase;
    if (ph !== lastPhase) { const was = lastPhase; lastPhase = ph; phase(ph, was); }
    if (view === 'load' && s.loadPct != null) { const b = $(base, '.sunbar'); if (b) { b.classList.add('real'); b.firstChild.style.width = `${Math.max(3, s.loadPct * 100)}%`; } }
    if (ph === 'menu') { if (view !== 'start') loading(); return; } // the engine calls showStart() once the menu scene stands
    if (ph === 'loading' || ph === 'flyover' || ph === 'holed' || ph === 'summary') { if (ph === 'loading' && view !== 'load' && view !== 'result') loading(); return; }
    if (view !== 'hud') buildHud();
    if (s.paused && !stack.length) paused();
    const h = hud, aim = ph === 'aim' || ph === 'swing', sw = s.swing, busy = ph === 'swing' && sw.active;
    const line = s.mode === 'range' ? '<b>Practice range</b>' : s.mode === 'ctp' ? '<b>Closest to the pin</b>' : `<b>Hole ${s.hole.n}</b>, par ${s.hole.par}<span class="tp">${s.event ? plural(s.event.points || 0, 'point') : signed(s.toPar)}</span>`;
    put('hole', line, v => { h.hole.innerHTML = v; });
    const range = s.mode === 'range';
    put('dist', range ? rangeLast ? unit(rangeLast.carry || rangeLast.total) : s.club.carryText : s.distText, v => { const m = String(v).match(/^([\d.,]+)\s*(.*)$/); h.dist.innerHTML = m ? `${m[1]}<small>${esc(m[2])}</small>` : esc(v); });
    const el_ = Math.abs(s.pinElev) >= 1.5 && !s.onGreen ? `${cfg().units === 'm' ? Math.round(Math.abs(s.pinElev)) + ' m' : Math.round(Math.abs(s.pinElev) * 3.28) + ' ft'} ${s.pinElev > 0 ? 'uphill' : 'downhill'}` : '';
    const lie = s.lie && s.lie.label && !['tee', 'fairway', 'green'].includes(s.lie.kind) ? `<span class="bad">${esc(s.lie.label)}${s.lie.powerPct && s.lie.powerPct < 97 ? `, ${Math.round(s.lie.powerPct)}% power` : ''}</span>` : '';
    put('sub', aim ? (range ? [rangeLast ? `Last carry, ${Math.abs(rangeLast.offline) > 2 ? `${unit(Math.abs(rangeLast.offline))} ${rangeLast.offline > 0 ? 'right' : 'left'}` : 'dead straight'}` : `Full ${s.club.name.toLowerCase()}`] : [s.mode === 'ctp' ? `Ball ${s.hole.index + 1} of ${s.hole.count}` : s.onGreen ? '' : `Shot ${s.strokes + 1}`, el_]).filter(Boolean).join(', ') + (lie ? `<div>${lie}</div>` : '') : '', v => { h.sub.innerHTML = v; });
    const p = aim && s.putting && s.putt; show('readon', h.read, p); if (p) put('read', `${Math.round(p.breakIn * 2) / 2}|${Math.round(p.elev * 50)}|${cfg().units}`, () => { h.read.innerHTML = readHTML(p); });
    const wd = s.wind && !s.putting; show('windon', h.wind, wd);
    if (wd) {
      put('windv', `${s.wind.text || s.wind.mph + ' mph'}`, v => { const m = v.match(/^([\d.]+)\s*(.*)$/); h.wind.innerHTML = `${s.wind.mph < 1 ? '' : icon.wind}<span>${m ? `${m[1]} <small>${esc(m[2])}</small>` : esc(v)}</span><i class="gst" aria-hidden="true">gust</i>`; h.c.ang = null; h.c.gust = null; });
      const g = s.wind.gust != null ? +s.wind.gust : null, live = g != null && s.wind.mph >= 1, ang = s.wind.angle * 57.3;
      if (live) { // the arrow leans and swells with each gust, and a small word says when one is blowing
        const sway = Math.max(-16, Math.min(20, (g - 1) * 46)), sc = 1 + Math.max(-.12, Math.min(.22, (g - 1) * .45)), key = `${ang.toFixed(1)}|${sway.toFixed(1)}|${sc.toFixed(2)}`;
        put('ang', key, () => { const i = $(h.wind, '.ic'); if (i) i.style.transform = `rotate(${(ang + sway).toFixed(1)}deg) scale(${sc.toFixed(2)})`; });
        put('gust', g > 1.16 ? 1 : 0, v => h.wind.classList.toggle('gusty', !!v));
      } else { put('ang', Math.round(ang), v => { const i = $(h.wind, '.ic'); if (i) i.style.transform = `rotate(${v}deg)`; }); put('gust', 0, v => h.wind.classList.toggle('gusty', false)); }
    }
    const quiet = lesson.on && lesson.step < 4; show('ca', h.a, aim && !busy && !quiet); show('cz', h.z, aim && !busy && !quiet);
    put('club', s.club.id, () => { h.club.innerHTML = `${clubIcon(s.club.kind)}<b>${esc(s.club.short)}</b>`; h.club.setAttribute('aria-label', `${s.club.name}, change club`); });
    put('ccap', s.putting ? '' : s.club.carryText, v => { h.cap.textContent = v || ''; });
    put('scap', s.shot && !s.putting && s.shot.id !== 'full' ? s.shot.name : '', v => { h.shotcap.textContent = v; });
    put('dot', `${s.shape.side.toFixed(2)},${s.shape.spin.toFixed(2)}`, () => { h.dot.setAttribute('cx', 32 + s.shape.side * 16); h.dot.setAttribute('cy', 32 - s.shape.spin * 16); });
    show('shp', h.shape, !s.putting); show('map', h.map, !s.putting && s.mode !== 'range'); show('grid', h.grid, s.onGreen || s.dist < 40);
    put('mapon', s.aim.top, v => { h.map.innerHTML = v ? icon.close : icon.map; h.map.setAttribute('aria-label', v ? 'Leave map view' : 'Map view'); }); put('gridon', s.aim.grid, v => h.grid.classList.toggle('on', !!v));
    const L = s.landScreen, lv = aim && !busy && L && L.visible && !s.putting && !(lesson.on && lesson.step !== 1) && L.y > 150; show('land', h.land, lv);
    if (lv) { h.land.style.transform = `translate(${L.x.toFixed(1)}px,${L.y.toFixed(1)}px)`; put('landt', `${s.aim.carryText}|${s.aim.landLie || ''}`, () => { const bad = /^(water|ob|out of bounds|bunker|chasm|deep)/i.test(s.aim.landLie || '') && s.aim.landLie; h.land.firstChild.innerHTML = `${esc(s.aim.carryText)}${bad ? ` <small style="color:#ffb48a">${bad}</small>` : ''}`; }); }
    show('hint', h.hint, ph === 'aim' && !s.aim.top && (h.sent < 1 && (S.strokes === 0 && s.hole.index === 0)) && (!lesson.on || lesson.step === 2) && !stack.length && !s.putting);
    meter(s, busy);
    lesson.frame(s);
  }
  // Power gauge beside the thumb (on the side the hand does not cover), target flag on it, and the straight path to follow back through.
  const RED = '#ff6a52', GREEN = '#a5efbd';
  function meter(s, busy) {
    const h = hud, w = s.swing; if (!busy && !h.fading) { if (h.live) { h.live = false; h.fading = true; h.m.style.transition = 'opacity .5s .35s'; h.m.setAttribute('opacity', 0); later(() => { if (hud === h) h.fading = false; h.pts = []; }, 850); } return; }
    if (!busy) return;
    if (!h.live) { h.live = true; h.fading = false; h.pts = []; h.m.style.transition = 'none'; h.m.setAttribute('opacity', 1); h.c.geo = null; }
    const W = innerWidth, sx = w.start.x, sy = w.start.y, T = w.travel, lefty = cfg().leftHanded; let gx = sx + (lefty ? 86 : -86); gx = Math.max(34, Math.min(W - 34, gx)); if (Math.abs(gx - sx) < 60) gx = sx + (sx < W / 2 ? 86 : -86);
    put('geo', `${sx | 0},${sy | 0},${T | 0},${lefty}`, () => {
      const up = 190; h.s_cone.setAttribute('d', `M${sx - 9} ${sy}L${sx - 42} ${sy - up}H${sx + 42}L${sx + 9} ${sy}z`); h.s_mid.setAttribute('d', `M${sx} ${sy + T}V${sy - up}`); h.s_home.setAttribute('cx', sx); h.s_home.setAttribute('cy', sy);
      h.s_g.setAttribute('transform', `translate(${gx} ${sy})`); h.s_bg.setAttribute('height', T * 1.1); h.s_ov.setAttribute('y', T); h.s_ov.setAttribute('height', T * .1);
    });
    const [lo, hi] = w.sweet || [w.need - .04, w.need + .04], need = Math.min(1.08, w.need);
    put('need', `${lo.toFixed(3)}|${hi.toFixed(3)}|${need.toFixed(3)}`, () => { h.s_sweet.setAttribute('y', Math.max(0, lo) * T); h.s_sweet.setAttribute('height', Math.max(7, (Math.min(1.1, hi) - Math.max(0, lo)) * T)); h.s_nd.setAttribute('transform', `translate(0 ${need * T})`); $(h.s_nd, '.ndf').setAttribute('transform', `translate(${gx < sx ? -15 : 15} 0)${gx < sx ? ' scale(-1 1)' : ''}`); });
    const pw = Math.max(0, w.power), inn = pw >= lo && pw <= hi;
    h.s_fl.setAttribute('height', Math.max(12, pw * T - 3)); h.s_fl.setAttribute('fill', pw > 1.005 ? RED : 'url(#pw)');
    put('pc', Math.round(pw * 100), v => { h.s_pc.textContent = v + '%'; }); put('inn', inn ? 1 : pw > 1.005 ? 2 : 0, v => { h.s_pc.style.fill = ['', GREEN, RED][v]; h.s_th.setAttribute('stroke', ['#fff4e1', GREEN, RED][v]); if (v === 1 && w.stage === 'back') tick('sweet'); });
    h.s_th.setAttribute('cx', w.thumb.x); h.s_th.setAttribute('cy', w.thumb.y);
    if (w.stage === 'forward' || w.stage === 'done') { const l = h.pts[h.pts.length - 1]; if (!l || Math.hypot(l[0] - w.thumb.x, l[1] - w.thumb.y) > 3) h.pts.push([w.thumb.x, w.thumb.y]); } else if (h.pts.length) h.pts = [];
    h.s_path.setAttribute('points', h.pts.map(p => p.join(',')).join(' ')); const off = Math.abs(w.path || 0); h.s_path.setAttribute('stroke', off < .25 ? GREEN : off < .6 ? '#ffc852' : RED);
  }

  /* ---------- moments ---------- */
  function phase(ph, was) {
    if (['flyover', 'holed', 'summary', 'loading', 'menu'].includes(ph)) { dropCard(); closeAll(); }
    if (ph === 'flyover') fly(); if (ph === 'swing' && stack.length) closeAll();
    if (ph === 'aim' && was === 'rest') msgs.querySelectorAll('.say,.toast').forEach(x => x.remove());
  }
  function fly() {
    view = 'fly'; hud = null; base.innerHTML = ''; msgs.innerHTML = ''; const h = S.hole;
    const n = el(`<div class="layer fly" style="pointer-events:auto"><div class="foot"></div><div class="no lit">${S.mode === 'ctp' ? 'Closest to the pin' : S.mode === 'range' ? 'Practice range' : `Hole ${h.n}${S.mode === 'daily' ? ' of today' : S.mode === 'event' ? `, ${esc(S.course.name)}` : ` at ${esc(S.course.name)}`}`}</div><h1 class="shr solid">${esc(h.name)}</h1>${S.mode === 'range' ? '' : `<div class="nums lit"><span>Par ${h.par}</span><span>${unit(h.length).replace(/ (\w+)$/, '<small>$1</small>')}</span></div>`}<p class="tip lit">${esc(h.tip)}</p><button class="go">Tee off</button></div>`, base);
    const go = () => on('skipFlyover')(); press(n, go); tap($(n, '.go'), go, 'confirm');
  }
  function say(big, small = '', ms = 1500) {
    msgs.querySelectorAll('.say').forEach(x => x.remove()); const n = el(`<div class="say" role="status"><div class="shr solid">${esc(big)}</div>${small ? `<p class="lit">${esc(small)}</p>` : ''}</div>`, msgs);
    setTimeout(() => { n.classList.add('bye'); setTimeout(() => n.remove(), 320); }, ms);
  }
  function toast(t) { dropCard(); msgs.querySelectorAll('.toast,.say').forEach(x => x.remove()); const n = el(`<div class="toast" role="status">${esc(t)}</div>`, msgs); setTimeout(() => n.remove(), 2400); }
  // After the ball stops: a small strip with what the shot did. Sits under the top readout, never over the swing area.
  let cardN = null, cardT = [];
  function dropCard() { cardT.forEach(clearTimeout); cardT = []; if (cardN) { cardN.remove(); cardN = null; } msgs.querySelectorAll('.scard').forEach(x => x.remove()); root.classList.remove('cardup'); }
  function shotCard(d) {
    dropCard(); msgs.querySelectorAll('.say,.toast').forEach(x => x.remove());
    const holed = d.toPin == null || d.toPin <= 0.05, lie = LIE[d.lie] || '';
    const cell = (cap, val, cls = '') => `<div class="st ${cls}"><b>${val}</b><small>${cap}</small></div>`;
    const n = el(`<div class="scard" role="status" aria-live="polite">${d.carry > 0 ? cell('carry', numU(unit(d.carry))) : ''}${d.carry > 0 ? '<i class="sep"></i>' : ''}${cell('total', numU(unit(d.total)))}<i class="sep"></i>${holed ? cell('in the hole', 'Holed!', 'in') : cell('to pin', numU(short(d.toPin)), 'near')}${lie ? `<i class="sep"></i><div class="st lie"><b>${esc(lie)}</b><small>lie</small></div>` : ''}</div>`, msgs);
    cardN = n; root.classList.add('cardup'); cardT.push(setTimeout(() => { n.classList.add('bye'); }, 2050), setTimeout(() => { if (cardN === n) { cardN = null; root.classList.remove('cardup'); } n.remove(); }, 2420));
  }
  const swingWords = d => { const a = []; if (d.tempo > .35) a.push('a touch quick'); else if (d.tempo < -.35) a.push('a touch slow'); if (d.path > .22) a.push('swiped right'); else if (d.path < -.22) a.push('swiped left'); const t = a.join(', '); return t ? t[0].toUpperCase() + t.slice(1) : ''; };
  // One line, whatever the word, phone width or text size: shrink until the letters fit. The entrance animation is held while measuring, and the slanted shadow does not count.
  const fit = n => { for (const h of n.querySelectorAll('.huge')) { h.style.animation = 'none'; const r = document.createRange(); r.selectNodeContents(h); const w = r.getBoundingClientRect().width, room = h.clientWidth - 8; if (w > room) h.style.fontSize = `${parseFloat(getComputedStyle(h).fontSize) * room / w}px`; h.style.animation = ''; } return n; };
  const big3 = n => `<div class="big3" role="img" aria-label="${n} of 3 stars">${[0, 1, 2].map(i => `<svg class="ic${i < n ? ' got' : ''}" style="animation-delay:${.35 + i * .16}s" viewBox="0 0 24 24" fill="currentColor"><path d="${STAR}"/></svg>`).join('')}</div>`;
  function result(d) {
    if (S.phase === 'menu') return; view = 'result'; hud = null; lesson.end(); msgs.innerHTML = ''; const over = d.strokes - d.par, name = d.name === 'other' ? over === 3 ? 'Triple bogey' : signed(over) : NAMES[d.name] || NAMES.other, card = S.card.map(c => c.n === S.hole.n && c.strokes == null ? { ...c, strokes: d.strokes } : c), lastHole = S.hole.index >= S.hole.count - 1;
    base.innerHTML = ''; const n = el(`<div class="layer res"><div class="foot"></div><h1 class="shr solid huge${name.length > 7 ? ' mid' : ''}" data-t="${name}">${name}</h1>${big3(d.stars || 0)}<p class="line lit">${plural(d.strokes, 'shot')} on a par ${d.par}</p>${d.record ? '<p class="rcd">Your best on this hole</p>' : ''}${cardHTML(card, S.hole.n)}<div class="btns"><button class="go">${lastHole ? 'See your round' : 'Next hole'}</button></div></div>`, base); fit(n);
    for (let i = 0; i < (d.stars || 0); i++) later(() => tick('count'), 380 + i * 160);
    let done = false; tap($(n, '.go'), () => { if (done) return; done = true; api.nextHole(); }, 'confirm');
  }
  // The last page of a round hands over to one sequence: points, levels, missions, prizes.
  const onward = (n, d, again) => { const g = d.gains; if (!g || !g.xp || !deep) return false; const box = $(n, '.btns'); box.innerHTML = '<button class="go">Carry on</button>'; let done = false; tap($(box, '.go'), () => { if (done) return; done = true; meta.gains(g, (b, me) => { b.innerHTML = `<button class="go">${again}</button><div class="row"><button class="glass pill">Main menu</button></div>`; tap($(b, '.go'), () => { me.close(); loading(); on('restart')(); }, 'confirm'); tap($(b, '.pill'), () => { me.close(); api.quit(); }, 'back'); }); }, 'confirm'); return true; };
  function roundEnd(d) {
    if (d.mode === 'ctp') return ctp(d);
    view = 'result'; hud = null; clearTimers(); lesson.end(); closeAll(); msgs.innerHTML = ''; base.innerHTML = ''; const t = signed(d.toPar), rec = d.records || [];
    const n = el(`<div class="layer res"><div class="foot"></div><h1 class="shr solid huge num" data-t="${t}">${t}</h1><p class="line lit after">${plural(d.total, 'shot')} ${d.mode === 'daily' ? 'over today’s three holes' : `${d.mode === 'event' ? 'in' : 'at'} ${esc(S.course.name)}`}, par ${d.par}</p>${d.mode === 'daily' && d.daily && d.daily.streak > 1 ? `<p class="rcd">${d.daily.streak} days in a row</p>` : ''}<p class="line2">${d.best != null && !rec.length ? `Your best here is ${signed(typeof d.best === 'object' ? d.best.toPar : d.best)}` : `${icon.star.replace('class="ic"', 'class="ic" style="display:inline-block;width:1.200rem;height:1.200rem;vertical-align:-.200rem;color:var(--gold)"')} ${plural(d.stars || 0, 'star')} this round`}</p>${rec.length ? `<p class="rcd">${esc(rec.map(r => r.text || r.label || r.name || r).join('. '))}</p>` : ''}${cardHTML(d.card || S.card)}<div class="btns"><button class="go">Play again</button><div class="row"><button class="glass pill">Main menu</button></div></div></div>`, base); fit(n);
    if (onward(n, d, 'Play again')) return; tap($(n, '.go'), () => { loading(); on('restart')(); }, 'confirm'); tap($(n, '.pill'), () => api.quit(), 'back');
    if (unseen.length) unlT = later(unlocks, 2600);
  }
  // New gear is announced in one line after a hole, and shown properly once, at the end of the round.
  const KIND = { golfer: 'New golfer', clubs: 'New clubs', ball: 'New ball', trail: 'New ball trail', outfit: 'New outfit', course: 'New course' };
  const full = i => (i.kind || i.type) === 'course' ? { ...i, type: 'course' } : { type: i.kind, ...((api.progress().items || []).find(x => x.id === i.id) || {}), ...(i.item || {}), id: i.id, name: i.name };
  function unlocks() {
    if (deep) return meta.present(unseen.splice(0).map(i => ({ type: i.type || i.kind, id: i.id, name: i.name })));
    const list = unseen.splice(0).map(full); if (!list.length) return; const one = list.length === 1 && list[0], gear = one && one.type !== 'course';
    const flag = `<svg class="pv" viewBox="0 0 64 64"><g transform="translate(17 14) scale(1.4)" fill="#ff7d40">${icon.flag.replace(/<\/?svg[^>]*>/g, '')}</g></svg>`;
    const n = el(`<section class="layer sheet res" role="dialog" aria-label="Unlocked"><div class="space"></div>${one ? `<div class="unl">${gear ? preview(one) : flag}<h1 class="shr solid">${esc(one.name)}</h1><p class="line">${gear ? `${KIND[one.type]} in your locker` : 'A new course is open'}</p></div>` : `<div class="unl"><h1 class="shr solid">New for you</h1><div class="many">${list.map(i => `<div>${i.type === 'course' ? flag : preview(i)}<b>${esc(i.name)}</b><span>${KIND[i.type].slice(4).replace(/^./, c => c.toUpperCase())}</span></div>`).join('')}</div></div>`}<div class="space"></div><div class="btns"><button class="go">${gear ? 'Use it now' : 'Carry on'}</button>${gear ? '<div class="row"><button class="glass pill">Keep my own</button></div>' : ''}</div></section>`, over);
    const me = { n, close() { n.remove(); stack = stack.filter(x => x !== me); root.classList.remove('under'); } }; root.classList.add('under'); stack.push(me); tap($(n, '.go'), () => { if (gear) api.equip(one.id); me.close(); }, 'confirm'); tap($(n, '.pill'), () => me.close(), 'back');
  }
  const balls = (sh, of) => { const ok = sh.filter(x => x != null), near = ok.length ? Math.min(...ok) : null; return `<div class="balls">${Array.from({ length: of }, (_, i) => `<div class="${i < sh.length && sh[i] === near && near != null ? 'best' : ''}"><span>Ball ${i + 1}</span><b>${i >= sh.length ? '' : sh[i] == null ? 'Lost' : short(sh[i])}</b></div>`).join('')}</div>`; };
  function ctpShot(d) {
    if (S.phase !== 'holed') return; view = 'result'; hud = null; msgs.innerHTML = ''; base.innerHTML = ''; const v = d.dist == null ? 'Lost ball' : d.dist < .05 ? 'In the hole' : short(d.dist), of = S.hole.count, last = S.hole.index >= of - 1;
    const n = el(`<div class="layer res"><div class="foot"></div><h1 class="shr solid huge${v.length > 7 ? ' mid' : ''}" data-t="${v}">${v}</h1><p class="line lit after">${d.dist == null ? 'It has to finish in play to count' : d.dist < .05 ? 'From the tee, in one' : 'from the pin'}</p>${d.record ? '<p class="rcd">Your closest ever</p>' : ''}${balls(d.shots, of)}<div class="btns"><button class="go">${last ? 'See your result' : 'Next ball'}</button></div></div>`, base); fit(n);
    let done = false; tap($(n, '.go'), () => { if (done) return; done = true; api.nextHole(); }, 'confirm');
  }
  function ctp(d) {
    view = 'result'; hud = null; clearTimers(); closeAll(); msgs.innerHTML = ''; base.innerHTML = '';
    const sh = (d.shots || []).map(x => x && x.dist !== undefined ? x.dist : x), ok = sh.filter(x => x != null), near = ok.length ? Math.min(...ok) : null, v = near == null ? 'No luck' : short(near), rec = d.records || [];
    const n = el(`<div class="layer res"><div class="foot"></div><h1 class="shr solid huge mid" data-t="${v}">${v}</h1><p class="line lit after">${near == null ? 'No ball finished in play' : `Closest of your ${plural(sh.length, 'ball')}`}</p>${rec.length ? `<p class="rcd">${esc(rec.map(r => r.text || r.name || r).join('. '))}</p>` : ''}${balls(sh, sh.length)}<div class="btns"><button class="go">Go again</button><div class="row"><button class="glass pill">Main menu</button></div></div></div>`, base); fit(n);
    if (onward(n, d, 'Go again')) return; tap($(n, '.go'), () => { loading(); on('restart')(); }, 'confirm'); tap($(n, '.pill'), () => api.quit(), 'back'); if (unseen.length) unlT = later(unlocks, 2600);
  }

  /* ---------- first round: learn by playing ---------- */
  const lesson = (() => {
    const KEY = 'lsg-ui-lesson'; let step = 0, node = null, slide = null, puttTold = (() => { try { return !!localStorage.getItem('lsg-ui-putt'); } catch (e) { return false; } })(), wait = 0; const done = () => { try { return localStorage.getItem(KEY); } catch (e) { return 1; } };
    const T = {
      1: ['Aim first', 'Slide a finger across the course to turn. The ball should land by the ring.', '', 'low'],
      2: ['Now pull back', 'Drag from the circle towards you until the bar reaches the flag.', '', 'high'],
      3: ['Swipe up', 'Push straight up through the dotted line in one smooth go.', '', 'high'],
      4: ['', '', '', 'mid'],
    };
    const clear = () => { node && node.remove(); slide && slide.remove(); node = slide = null; };
    const L = {
      get on() { return !!node; }, get step() { return step; }, reset() { clear(); step = 0; }, end() { clear(); },
      go(i) { if (step === i && node) return; clear(); step = i; const t = T[i]; if (!t) return; node = el(`<div class="teach lit ${t[3]}">${t[0] ? `<span class="shr">${t[0]}</span>` : ''}${i === 4 ? cfg().assist === 'easy' ? 'Slide across to turn the line until it meets the cup.' : 'Aim to the high side. The ball falls back to the cup.' : t[1]}${i > 2 ? '' : '<div><button>Skip the lesson</button></div>'}</div>`, msgs); if (i === 1) slide = el('<div class="slide"></div>', msgs); tap($(node, 'button'), () => { clear(); if (i !== 4) L.finish(); step = 9; }, 'back'); },
      finish() { try { localStorage.setItem(KEY, '1'); } catch (e) { /* private mode */ } },
      frame(s) {
        const hid = !!stack.length; if (node) node.hidden = hid; if (slide) slide.hidden = hid; if (hid) return;
        if (!done() && s.strokes === 0 && step === 0 && s.phase === 'aim' && !s.putting) L.go(1);
        if (node && step < 4 && (s.phase === 'flight' || s.phase === 'roll')) clear();
        if (!node && s.phase === 'aim' && s.putting && !puttTold && !msgs.querySelector('.say')) { puttTold = true; try { localStorage.setItem('lsg-ui-putt', '1'); } catch (e) { /* private mode */ } L.go(4); }
        if (step === 4 && s.phase === 'swing') clear(); if (step === 3 && s.swing.stage === 'back' && s.swing.power < Math.min(.35, s.swing.need * .6)) L.go(2);
        if (step === 2 && s.swing.active && s.swing.power >= (s.swing.sweet ? s.swing.sweet[0] : s.swing.need) - .02) L.go(3);
      },
      ev(name) { if (done() && step === 0) return; if (name === 'aimMoved' && step === 1) { clearTimeout(wait); wait = later(() => step === 1 && L.go(2), 700); } if (name === 'swingBack' && step === 1) L.go(2); if (name === 'swingCancel' && step === 3) L.go(2); if (name === 'strike' && step && step < 4) { clear(); L.finish(); step = 5; } },
    }; return L;
  })();

  function event(name, d = {}) {
    lesson.ev(name);
    if (name === 'strike') { dropCard(); if (hud) hud.sent++; const w = swingWords(d); say(d.label || (d.quality > .92 ? 'Pure' : d.quality > .75 ? 'Good' : 'Off centre'), w, 1250); }
    else if (name === 'penalty') { dropCard(); say({ water: 'In the water', chasm: 'Into the canyon', ob: 'Out of bounds', unplayable: 'Dropped clear' }[d.type] || 'Penalty', `${plural(d.strokes || 1, 'penalty stroke')} added`, 2100); }
    else if (name === 'lipOut') toast('Caught the lip');
    else if (name === 'shotEnd') { if (S && S.mode !== 'range' && !d.putt && !(S.putting)) shotCard(d); }
    else if (name === 'rangeShot') { rangeLast = d; toast(`${d.carry ? `${unit(d.carry)} carry, ` : ''}${unit(d.total)} total${Math.abs(d.offline) > 2 ? `, ${unit(Math.abs(d.offline))} ${d.offline > 0 ? 'right' : 'left'}` : ', dead straight'}`); }
    else if (name === 'holeOut') { dropCard(); later(() => result(d), d.name === 'ace' ? 1900 : 1100); }
    else if (name === 'roundEnd') { dropCard(); roundEnd(d); } else if (name === 'ctpResult') { dropCard(); later(() => ctpShot(d), 700); } else if (name === 'unlock') { const i = d.item || d, k = (i.kind || i.type) + i.id; if (!shown.has(k)) { shown.add(k); unseen.push(i); if (S.phase === 'summary') { if (view === 'result') { clearTimeout(unlT); unlT = later(unlocks, 2600); } } else toast(`${KIND[i.kind || i.type] || 'New'}: ${i.name}`); } }
    else if (name === 'toast') toast(d.text); else if (name === 'error') toast(d.text || 'Something went wrong');
  }
  function back() {
    const top = stack[stack.length - 1]; if (top) { tick('back'); top.close(); return true; }
    if (view === 'start') return false; if (view === 'load') return true;
    if (view === 'fly') { on('skipFlyover')(); return true; }
    if (view === 'result') { api.quit(); return true; }
    if (S && S.aim && S.aim.top) { on('toggleTopView')(); return true; }
    on('pause')(); paused(); return true;
  }
  root.classList.toggle('lefty', !!cfg().leftHanded);
  return { rewards: deep, showStart, showHud(s) { S = s; }, update, event, back, setSafeArea(a) { for (const [k, v] of [['--sat', a.top], ['--sar', a.right], ['--sab', a.bottom], ['--sal', a.left]]) document.documentElement.style.setProperty(k, (v || 0) + 'px'); }, _: { meta, clubTray: () => clubTray(), shapeTray: () => shapeTray(), paused, settings, locker, records, modes, scorecard, unlock: i => { unseen.push(...[].concat(i)); unlocks(); } } };
}
