import { createAssets } from './engine/assets.js';
import { createGraphics } from './graphics.js';
import { createUX } from './ux.js';
import { createAudio } from './audio.js';
import { createHaptics } from './haptics.js';
import * as Courses from './courses/index.js';
import { createSave } from './engine/save.js';
import { Game } from './engine/game.js';
import { checkForUpdate } from './updates.js';
const q = new URLSearchParams(location.search), { getHole: rawHole, getDaily: rawDaily } = Courses, COURSES = q.has('all') ? [...Courses.COURSES, ...(Courses.COMING || [])] : Courses.COURSES, canvas = document.getElementById('view'), boot = document.getElementById('boot'), bar = document.getElementById('boot-bar'), save = createSave({ courses: COURSES });
const cache = new Map(), getHole = (c, i) => { const k = c + i; if (!cache.has(k)) { if (cache.size > 3) cache.delete(cache.keys().next().value); cache.set(k, rawHole(c, i)); } return cache.get(k); };
const setting = save.settings.quality, tier = q.get('tier') || (q.get('safe') === '1' ? 'low' : setting !== 'auto' ? setting : 'medium'), manual = q.has('manual');
const G = window.__game = { ready: false, playable: false, state: { mode: null, phase: 'boot' }, back: () => false, pause() {}, resume() {} };
const paint = () => new Promise(r => { let n = 0; const go = () => { if (!n++) r(); }; requestAnimationFrame(() => requestAnimationFrame(go)); setTimeout(go, 400); });
const show = k => { if (bar) bar.style.transform = `scaleX(${Math.max(0.03, Math.min(1, k))})`; };

async function begin() {
  show(0); await paint(); G.ready = true; // the loading screen is up: the app can drop its own splash
  const assets = createAssets({ tier }); await assets.start(); assets.begin();
  const gfx = createGraphics(canvas, { tier, assets }); if (gfx.renderer) assets.init(gfx.renderer); const audio = createAudio({ assets }), haptics = createHaptics();
  const game = new Game({ gfx, audio, haptics, save, assets, courses: COURSES, getHole, getDaily: rawDaily, canvas, ux: { update() {}, event() {}, showHud() {}, showStart() {} } }), S = game.state;
  let part = 0, tick = setInterval(() => show(part < 1 ? assets.progress() * 0.6 : 0.6 + game.loadPct() * 0.4), 80);
  await Promise.all([gfx.preload && gfx.preload(), gfx.preloadLook && gfx.preloadLook(save.data.look), audio.preload && audio.preload()].map(p => Promise.resolve(p).catch(e => console.error('preload', e)))); part = 1; await game.wear();
  const ux = game.ux = createUX({ root: document.getElementById('ui'), api: game.api, assets });
  Object.assign(G, { state: S, game, api: game.api, gfx, assets,
    back() { if (ux.back && ux.back()) return true; if (S.phase === 'menu') return false; if (S.phase === 'summary') { game.api.quit(); return true; } if (S.paused) game.api.resume(); else if (S.aim.top) game.setTop(false); else game.api.pause(); return true; },
    pause() { if (S.phase !== 'menu') game.api.pause(); this.hidden = true; }, resume() { this.hidden = false; },
    step: (sec, fps = 60) => { for (let i = 0, n = Math.max(1, Math.round(sec * fps)); i < n; i++) { const r = gfx.render; if (i < n - 1) gfx.render = () => {}; try { game.frame(1 / fps); } finally { gfx.render = r; } } },
    // Test helpers: a perfect or a given swing without touching the screen
    swing: (o = {}) => { game.solver.finish(); game.showPreview(); S.phase = 'swing'; game.strike({ power: o.power ?? S.swing.need, path: o.path ?? 0, tempo: o.tempo ?? 0 }); },
    place: (x, z) => { game.wipe(); game.live = null; game.pos = { x, z }; game.onTee = false; game.beginShot(true); } });
  addEventListener('resize', () => gfx.resize()); let last = performance.now(), frames = 0;
  const open = () => { if (G.playable) return; G.playable = true; checkForUpdate(document.getElementById('ui'), { isMenu: () => S.phase === 'menu' }); clearInterval(tick); show(1); if (boot) { boot.classList.add('done'); setTimeout(() => boot.remove(), 700); } };
  const loop = now => { if (!manual) requestAnimationFrame(loop); const dt = (now - last) / 1000; last = now; try { game.frame(Math.max(0, dt)); } catch (e) { console.error(e); } if (S.phase === 'menu' && !game.loading && game.staged && ++frames === 2) open(); };
  const menu = game.menu(); if (!manual) requestAnimationFrame(loop); await menu; ux.showStart(); if (manual) { G.step(0.05); open(); }
}
addEventListener('contextmenu', e => e.preventDefault()); document.addEventListener('visibilitychange', () => { if (document.hidden) G.pause(); else G.resume(); });
begin().catch(e => { console.error('start', e); const t = document.createElement('p'); t.textContent = 'The game could not start. Close it and open it again.'; if (boot) boot.append(t); });
