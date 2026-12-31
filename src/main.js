import { createGraphics } from './graphics.js';
import { createUX } from './ux.js';
import { createAudio } from './audio.js';
import { createHaptics } from './haptics.js';
import { COURSES, getHole as rawHole, getDaily as rawDaily } from './courses/index.js';
import { createSave } from './engine/save.js';
import { Game } from './engine/game.js';
const q = new URLSearchParams(location.search), canvas = document.getElementById('view'), save = createSave();
const cache = new Map(), getHole = (c, i) => { const k = c + i; if (!cache.has(k)) { if (cache.size > 3) cache.delete(cache.keys().next().value); cache.set(k, rawHole(c, i)); } return cache.get(k); };
const setting = save.settings.quality, tier = q.get('tier') || (q.get('safe') === '1' ? 'low' : setting !== 'auto' ? setting : 'medium');
const gfx = createGraphics(canvas, { tier }), audio = createAudio(), haptics = createHaptics();
let ux = null; const game = new Game({ gfx, audio, haptics, save, courses: COURSES, getHole, getDaily: rawDaily, canvas, ux: { update() {}, event() {}, showHud() {}, showStart() {} } });
ux = game.ux = createUX({ root: document.getElementById('ui'), api: game.api });
const S = game.state; const G = window.__game = { ready: false, state: S, game, api: game.api, gfx,
  back() { if (ux.back && ux.back()) return true; if (S.phase === 'menu') return false; if (S.phase === 'summary') { game.api.quit(); return true; } if (S.paused) game.api.resume(); else if (S.aim.top) game.setTop(false); else game.api.pause(); return true; },
  pause() { if (S.phase !== 'menu') game.api.pause(); this.hidden = true; }, resume() { this.hidden = false; } };
addEventListener('resize', () => gfx.resize()); addEventListener('contextmenu', e => e.preventDefault());
document.addEventListener('visibilitychange', () => { if (document.hidden) G.pause(); else G.resume(); });
let last = performance.now(), frames = 0; const manual = q.has('manual');
function loop(now) { if (!manual) requestAnimationFrame(loop); const dt = (now - last) / 1000; last = now; try { game.frame(Math.max(0, dt)); } catch (e) { console.error(e); } if (S.phase === 'menu' && !game.loading && ++frames === 2) G.ready = true; }
G.step = (sec, fps = 60) => { for (let i = 0, n = Math.max(1, Math.round(sec * fps)); i < n; i++) { const r = gfx.render; if (i < n - 1) gfx.render = () => {}; try { game.frame(1 / fps); } finally { gfx.render = r; } } };
// Test helpers: a perfect or a given swing without touching the screen
G.swing = (o = {}) => { game.solver.finish(); game.showPreview(); S.phase = 'swing'; game.strike({ power: o.power ?? S.swing.need, path: o.path ?? 0, tempo: o.tempo ?? 0 }); };
G.place = (x, z) => { game.wipe(); game.live = null; game.pos = { x, z }; game.onTee = false; game.beginShot(true); };
game.menu().then(() => { ux.showStart(); if (manual) { G.step(0.05); G.ready = true; } });
if (!manual) requestAnimationFrame(loop);
