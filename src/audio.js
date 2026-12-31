// audio.js: every sound in the game. See CONTRACT.md for the calls.
// The recordings are in assets/audio (made by audio-dev/): strikes for each club set, the ground, water and trees, crowds, the places,
// the fanfares and the music. Where a recording is missing or not loaded yet, the same call falls back to a sound made on the spot below.
// Nothing here may ever throw into the game loop.
const KEY = 'lsg-muted', TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x || 0), hz = (m) => 440 * 2 ** ((m - 69) / 12);
// the mix: how loud each made sample sits, set from measured recordings (android/audio-check)
const MIX = { 'strike-driver': 2, 'strike-wood': 2.1, 'strike-iron': 2.1, 'strike-wedge': 2.8, 'strike-putter': 4.4, 'strike-poor': 1.7, 'dig-sand': 1.8, 'dig-rough': 1.3, whoosh: 0.5, 'land-fairway': 2.4, 'land-green': 2.6, 'land-rough': 1.8, 'land-bunker': 2, 'land-path': 6, 'land-rock': 5.5, 'land-wood': 5, trunk: 3.4, leaves: 0.7, pin: 2.2, lip: 1.7, club: 2.4, tick: 3.2, swipe: 0.8 };
// loudness of the recordings, so each lands where the made-up one it replaces did
const REC = { driver: 2.9, wood: 2.9, iron: 3.4, wedge: 3, putter: 6, 'strike-poor': 1.1, 'dig-sand': 1.2, 'dig-rough': 1.2, whoosh: 1.1, 'land-fairway': 1.5, 'land-green': 2, 'land-rough': 1.1, 'land-bunker': 1.3, 'land-path': 3, 'land-rock': 2.6, 'land-wood': 3.4, cup: 0.75, lip: 1.2, pin: 1.6, leaves: 0.45, trunk: 1.4, splash: 1.2, pure: 1, tap: 2.2, back: 2.2, swipe: 0.6, toggle: 1.5, club: 1.6, count: 3, deny: 2.2, confirm: 1.6, equip: 1.2, coin: 2 };
const SETS = ['steel', 'titanium', 'wood', 'copper', 'carbon', 'crystal', 'thunder'];
const LONG = new Set(['ace', 'eagle', 'record', 'roundEnd', 'unlock', 'levelUp', 'reveal', 'challenge']); // read when first needed
const rnd = (a = 0, b = 1) => a + Math.random() * (b - a), pick = (l) => l[(Math.random() * l.length) | 0];

// Makes the samples. It uses nothing from outside itself, so the same code also runs in a background worker and never stalls a frame.
function synth() {
  const TAU = Math.PI * 2, rnd = (a = 0, b = 1) => a + Math.random() * (b - a), pick = (l) => l[(Math.random() * l.length) | 0], hz = (m) => 440 * 2 ** ((m - 69) / 12);
  // building blocks that add into a sample array
  const ring = (d, sr, at, modes, amp) => { for (const [f, a, tau] of modes) { const s = Math.floor(at * sr), n = Math.min(d.length - s, Math.floor(tau * 7 * sr)), p = rnd(0, 0.6), w = TAU * f / sr; for (let i = 0; i < n; i++) d[s + i] += Math.sin(w * i + p) * a * amp * Math.exp(-i / (tau * sr)) * Math.min(1, i / 6); } };
  const thump = (d, sr, at, f0, f1, tau, amp) => { const s = Math.floor(at * sr), n = Math.min(d.length - s, Math.floor(tau * 7 * sr)); let ph = 0; for (let i = 0; i < n; i++) { const e = Math.exp(-i / (tau * sr)); ph += TAU * (f1 + (f0 - f1) * e * e) / sr; d[s + i] += Math.sin(ph) * e * amp * Math.min(1, i / 40); } };
  // noise between two edges, with a rise and a fall
  const puff = (d, sr, at, lo, hi, rise, tau, amp, grit = 0) => {
    const s = Math.floor(at * sr), n = Math.min(d.length - s, Math.floor((rise + tau * 6) * sr)), kh = 1 - Math.exp(-TAU * hi / sr), kl = 1 - Math.exp(-TAU * lo / sr); let a = 0, a2 = 0, b = 0, g = 1;
    for (let i = 0; i < n; i++) { const t = i / sr; a += (rnd(-1, 1) - a) * kh; a2 += (a - a2) * kh; b += (a2 - b) * kl; if (grit && i % 60 === 0) g = 1 - grit + grit * 2.4 * Math.random() ** 3; d[s + i] += (a2 - b) * g * amp * (t < rise ? t / rise : Math.exp(-(t - rise) / tau)); }
  };
  const level = (d, peak) => { let m = 1e-6; for (let i = 0; i < d.length; i++) m = Math.max(m, Math.abs(d[i])); m = peak / m; for (let i = 0; i < d.length; i++) d[i] *= m; };
  const soft = (d, k) => { for (let i = 0; i < d.length; i++) d[i] = Math.tanh(d[i] * k); };

  // ---------- the sound library, each made once
  const LIB = {
    'strike-driver': [0.7, (d, sr) => { puff(d, sr, 0, 1800, 14000, 0.0002, 0.0016, 2.6); ring(d, sr, 0.0002, [[3480, 0.5, 0.05], [4310, 0.34, 0.036], [5920, 0.2, 0.026], [7650, 0.12, 0.016], [2210, 0.3, 0.018], [1130, 0.34, 0.012]], 1); thump(d, sr, 0, 330, 105, 0.03, 0.85); puff(d, sr, 0.001, 260, 1900, 0.001, 0.022, 0.7); soft(d, 1.4); }],
    'strike-wood': [0.6, (d, sr) => { puff(d, sr, 0, 1400, 11000, 0.0002, 0.0018, 2.2); ring(d, sr, 0.0002, [[2740, 0.44, 0.034], [3630, 0.26, 0.025], [5100, 0.14, 0.017], [1620, 0.34, 0.016], [860, 0.36, 0.012]], 1); thump(d, sr, 0, 290, 98, 0.032, 0.9); puff(d, sr, 0.002, 200, 1500, 0.002, 0.034, 0.7); soft(d, 1.3); }],
    'strike-iron': [0.55, (d, sr) => { puff(d, sr, 0, 2000, 13000, 0.0002, 0.0014, 2.7); ring(d, sr, 0.0002, [[2380, 0.4, 0.014], [3890, 0.3, 0.017], [6240, 0.16, 0.012], [1180, 0.38, 0.011], [690, 0.32, 0.012]], 1); thump(d, sr, 0.0015, 210, 74, 0.036, 1); puff(d, sr, 0.003, 150, 1100, 0.004, 0.045, 1.1, 0.3); puff(d, sr, 0.012, 1700, 7000, 0.012, 0.05, 0.22, 0.7); soft(d, 1.3); }],
    'strike-wedge': [0.5, (d, sr) => { puff(d, sr, 0, 1700, 10000, 0.0003, 0.0014, 2); ring(d, sr, 0.0002, [[1920, 0.36, 0.013], [3270, 0.22, 0.013], [5300, 0.1, 0.01], [940, 0.4, 0.012]], 1); thump(d, sr, 0.001, 190, 80, 0.028, 0.7); puff(d, sr, 0.003, 220, 1500, 0.004, 0.04, 0.8, 0.4); puff(d, sr, 0.01, 2200, 8000, 0.015, 0.06, 0.24, 0.8); }],
    'strike-putter': [0.3, (d, sr) => { puff(d, sr, 0, 900, 6000, 0.0003, 0.0012, 1.2); ring(d, sr, 0.0002, [[1240, 0.6, 0.016], [2130, 0.3, 0.013], [3420, 0.13, 0.01], [560, 0.4, 0.012]], 1); thump(d, sr, 0, 240, 150, 0.014, 0.5); }],
    'strike-poor': [0.4, (d, sr) => { puff(d, sr, 0, 700, 5000, 0.0004, 0.003, 1.8); ring(d, sr, 0.0003, [[760, 0.5, 0.02], [1310, 0.34, 0.03], [1990, 0.24, 0.022], [410, 0.4, 0.016]], 1); thump(d, sr, 0, 150, 70, 0.045, 0.9); puff(d, sr, 0.003, 120, 900, 0.004, 0.06, 0.9, 0.5); }],
    'pure': [0.9, (d, sr) => ring(d, sr, 0, [[2093, 0.5, 0.12], [3136, 0.3, 0.1], [4186, 0.14, 0.07]], 1)],
    'dig-sand': [0.8, (d, sr) => { puff(d, sr, 0, 700, 6500, 0.012, 0.085, 1.4, 0.55); puff(d, sr, 0.09, 2200, 9000, 0.1, 0.13, 0.35, 0.9); thump(d, sr, 0, 130, 62, 0.05, 0.8); }],
    'dig-rough': [0.5, (d, sr) => { puff(d, sr, 0, 1100, 6500, 0.02, 0.06, 1, 0.85); puff(d, sr, 0.03, 300, 1700, 0.02, 0.05, 0.8, 0.6); }],
    'whoosh': [0.62, (d, sr, n) => { let l = 0, b = 0; for (let i = 0; i < n; i++) { const t = i / n, e = Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 2.4 * (0.3 + 0.7 * t), f = 260 + 2300 * Math.exp(-(((t - 0.6) / 0.2) ** 2)), k = 2 * Math.sin(Math.PI * f / sr); const h = rnd(-1, 1) - l - 0.75 * b; b += k * h; l += k * b; d[i] = b * e; } }],
    'land-fairway': [0.4, (d, sr) => { thump(d, sr, 0, 170, 66, 0.032, 1); puff(d, sr, 0, 200, 1300, 0.001, 0.03, 0.9, 0.3); puff(d, sr, 0.004, 1800, 6500, 0.004, 0.03, 0.2, 0.7); }],
    'land-green': [0.35, (d, sr) => { thump(d, sr, 0, 215, 88, 0.026, 1); puff(d, sr, 0, 260, 1700, 0.001, 0.018, 0.7); }],
    'land-rough': [0.5, (d, sr) => { thump(d, sr, 0, 140, 60, 0.03, 0.7); puff(d, sr, 0, 900, 5200, 0.006, 0.055, 1, 0.85); }],
    'land-bunker': [0.45, (d, sr) => { thump(d, sr, 0, 120, 54, 0.036, 0.9); puff(d, sr, 0, 500, 4600, 0.003, 0.05, 1.1, 0.4); puff(d, sr, 0.05, 2500, 8500, 0.04, 0.07, 0.2, 0.9); }],
    'land-path': [0.3, (d, sr) => { puff(d, sr, 0, 1500, 10000, 0.0002, 0.001, 2.4); ring(d, sr, 0.0002, [[1780, 0.7, 0.012], [2930, 0.4, 0.011], [4480, 0.2, 0.009], [830, 0.5, 0.01]], 1); }],
    'land-rock': [0.35, (d, sr) => { puff(d, sr, 0, 1200, 9000, 0.0002, 0.0014, 2.2); ring(d, sr, 0.0002, [[1420, 0.6, 0.016], [2360, 0.45, 0.02], [3610, 0.26, 0.015], [620, 0.5, 0.012]], 1); }],
    'land-wood': [0.35, (d, sr) => { puff(d, sr, 0, 500, 4000, 0.0003, 0.002, 1.3); ring(d, sr, 0.0003, [[318, 0.7, 0.036], [742, 0.55, 0.026], [1260, 0.34, 0.017], [2010, 0.15, 0.01]], 1); }],
    'trunk': [0.45, (d, sr) => { puff(d, sr, 0, 400, 5200, 0.0003, 0.002, 1.9); ring(d, sr, 0.0003, [[392, 0.7, 0.03], [688, 0.5, 0.026], [1190, 0.4, 0.016], [1850, 0.2, 0.011]], 1); thump(d, sr, 0, 170, 92, 0.03, 0.6); }],
    'leaves': [0.9, (d, sr) => { for (let i = 0; i < 26; i++) puff(d, sr, rnd(0, 0.42) ** 1.25, rnd(1400, 3000), rnd(5000, 10000), 0.002, rnd(0.006, 0.03), rnd(0.2, 1) * (1 - i / 40), 0.6); puff(d, sr, 0, 900, 5000, 0.03, 0.12, 0.5, 0.8); }],
    'splash': [1.5, (d, sr) => { puff(d, sr, 0, 350, 5200, 0.006, 0.09, 1.5, 0.3); puff(d, sr, 0.06, 1100, 7000, 0.07, 0.17, 0.7, 0.7); thump(d, sr, 0, 210, 72, 0.05, 1);
      for (let i = 0; i < 16; i++) { const s = Math.floor(rnd(0.08, 0.9) * sr), f = rnd(480, 1700), n = Math.floor(rnd(0.015, 0.05) * sr), a = rnd(0.1, 0.42); let p = 0; for (let j = 0; j < n && s + j < d.length; j++) { p += TAU * f * (1 + 0.75 * j / n) / sr; d[s + j] += Math.sin(p) * a * Math.sin(Math.PI * j / n); } } }],
    // a ball falling into a plastic cup: hollow knocks that come quicker and quieter
    'cup': [1.1, (d, sr) => { let t = 0, gap = 0.108, a = 1; for (let i = 0; i < 8; i++) { const j = 1 + rnd(-0.05, 0.05); puff(d, sr, t, 700, 6000, 0.0003, 0.0016, 1.5 * a); ring(d, sr, t, [[472 * j, 0.62, 0.042], [958 * j, 0.55, 0.034], [1610 * j, 0.36, 0.021], [2740 * j, 0.2, 0.013]], a); if (!i) thump(d, sr, t, 190, 116, 0.05, 0.7); t += gap; gap *= 0.7; a *= 0.64; } }],
    'lip': [0.4, (d, sr) => { for (const [t, a] of [[0, 1], [0.038, 0.55], [0.066, 0.3]]) { puff(d, sr, t, 900, 7000, 0.0003, 0.0012, 1.3 * a); ring(d, sr, t, [[1010, 0.5, 0.017], [1760, 0.46, 0.014], [2890, 0.24, 0.01]], a); } }],
    'pin': [0.9, (d, sr) => { puff(d, sr, 0, 1500, 10000, 0.0002, 0.0014, 2); ring(d, sr, 0, [[612, 0.4, 0.1], [1390, 0.46, 0.085], [2475, 0.34, 0.06], [3960, 0.2, 0.036]], 1); for (let i = 1; i < 7; i++) ring(d, sr, 0.03 * i + rnd(0, 0.006), [[1390, 0.3, 0.02], [2475, 0.2, 0.015]], Math.exp(-i / 2.4)); }],
    'club': [0.3, (d, sr) => { for (const [t, a, k] of [[0, 1, 1], [0.052, 0.5, 1.13]]) { puff(d, sr, t, 1800, 9000, 0.0003, 0.001, 1.3 * a); ring(d, sr, t, [[1830 * k, 0.4, 0.024], [2960 * k, 0.32, 0.02], [4720 * k, 0.2, 0.013]], a); } }],
    'tick': [0.12, (d, sr) => { puff(d, sr, 0, 700, 5000, 0.0003, 0.001, 0.9); ring(d, sr, 0, [[1050, 0.6, 0.011], [2240, 0.25, 0.007]], 1); }],
    'swipe': [0.2, (d, sr) => puff(d, sr, 0, 900, 4200, 0.045, 0.03, 1)],
    'claps': [4.2, (d, sr) => { for (let p = 0; p < 22; p++) { const rate = rnd(0.2, 0.31), tone = rnd(780, 1900), a = rnd(0.25, 1) ** 1.6, end = rnd(2.2, 3.8); for (let t = rnd(0, 0.55); t < end; t += rate * rnd(0.9, 1.1)) { const e = a * Math.min(1, 0.4 + t) * (1 - (t / 4) ** 3); puff(d, sr, t, tone * 0.6, tone * 2.6, 0.0008, 0.007, e); puff(d, sr, t + 0.004, tone * 0.5, tone * 1.6, 0.002, 0.02, e * 0.3); } } }, 2],
    'cheer': [3.4, (d, sr) => { voices(d, sr, 24, 3.2, (t, u) => 1 + 0.22 * Math.sin(Math.min(1, t / (0.5 + u * 0.3)) * 1.9) - 0.1 * t / 3, [[760, 1], [1240, 0.7], [2650, 0.28]], (t) => Math.min(1, t / 0.16) * Math.max(0, 1 - t / 3.2) ** 1.3); puff(d, sr, 0, 700, 3600, 0.25, 0.9, 0.3); }, 2],
    'aww': [2.2, (d, sr) => { voices(d, sr, 18, 2, (t) => 1.12 - 0.34 * Math.min(1, t / 1.2) ** 0.8, [[540, 1], [930, 0.55], [2450, 0.1]], (t) => Math.min(1, t / 0.14) * Math.max(0, 1 - t / 1.9) ** 1.5); }, 2],
    // looping beds
    'wind': [9, (d, sr, n) => { let a = 0, b = 0, g = 0.5, gt = 0.5; for (let i = 0; i < n; i++) { if (i % 9000 === 0) gt = rnd(0.35, 1); g += (gt - g) / 16000; a += (rnd(-1, 1) - a) * (0.02 + 0.045 * g); b += (a - b) * 0.004; d[i] = (a - b) * g; } }, 2, 1],
    'needles': [8, (d, sr, n) => { let a = 0, b = 0, g = 0.5, gt = 0.5; for (let i = 0; i < n; i++) { if (i % 6000 === 0) gt = rnd(0.15, 1); g += (gt - g) / 12000; a += (rnd(-1, 1) - a) * 0.34; b += (a - b) * 0.12; d[i] = (a - b) * g * g; } }, 2, 1],
    'surf': [17, (d, sr, n, c) => { let a = 0, b = 0, w = 0; for (let i = 0; i < n; i++) { const t = i / sr; let e = 0; for (const [at, up, k] of [[0.3, 2.1, 1], [5.9, 1.7, 0.7], [11.2, 2.3, 0.88]]) { const u = t - at - c * 0.12; if (u > 0) e += k * (u < up ? (u / up) ** 2.4 : Math.exp(-(u - up) / 1.25)); } w += (rnd(-1, 1) - w) * (0.05 + 0.3 * e); a += (w - a) * 0.6; b += (a - b) * 0.012; d[i] = (a - b) * (0.08 + e); } }, 2, 1],
    'lap': [7, (d, sr, n) => { for (let i = 0; i < 30; i++) { const s = Math.floor(rnd(0, 6.6) * sr), f = rnd(260, 720), m = Math.floor(rnd(0.05, 0.16) * sr), a = rnd(0.08, 0.4); let p = 0; for (let j = 0; j < m; j++) { p += TAU * f * (1 + 0.5 * j / m) / sr; d[(s + j) % n] += Math.sin(p) * a * Math.sin(Math.PI * j / m) ** 2; } } let w = 0, b = 0; for (let i = 0; i < n; i++) { w += (rnd(-1, 1) - w) * 0.06; b += (w - b) * 0.01; d[i] += (w - b) * 0.8 * (0.5 + 0.5 * Math.sin(TAU * i / n * 3)) ** 2; } }, 2, 1],
    'crickets': [6, (d, sr, n) => { for (let k = 0; k < 6; k++) { const f = rnd(3900, 4900), gap = 6 / Math.round(rnd(7, 13)), a = rnd(0.12, 0.6) ** 1.5, o = rnd(0, gap); for (let t = o; t < 6 + o - 0.01; t += gap) for (let p = 0; p < 3; p++) { const s = Math.floor((t + p * 0.034) * sr), m = Math.floor(0.021 * sr); for (let j = 0; j < m; j++) d[(s + j) % n] += Math.sin(TAU * f * j / sr) * Math.sin(Math.PI * j / m) * a; } } }, 2, 1],
    'grass': [3, (d, sr, n) => { let a = 0, b = 0, g = 1; for (let i = 0; i < n; i++) { if (i % 90 === 0) g = 0.35 + 1.5 * Math.random() ** 3; a += (rnd(-1, 1) - a) * 0.3; b += (a - b) * 0.05; d[i] = (a - b) * g; } }, 1, 1],
  };
  // a small crowd: each voice is a buzzy tone shaped by the mouth's resonances
  function voices(d, sr, count, sec, bend, formants, env) {
    const mix = new Float32Array(d.length);
    for (let v = 0; v < count; v++) { const f = Math.random() < 0.55 ? rnd(125, 215) : rnd(230, 390), off = rnd(0, 0.24), u = Math.random(), a = rnd(0.35, 1), vib = rnd(4.5, 6.5); let ph = Math.random();
      for (let i = 0, s = Math.floor(off * sr), n = Math.min(d.length - s, Math.floor(sec * sr)); i < n; i++) { const t = i / sr; ph += f * bend(t, u) * (1 + 0.012 * Math.sin(TAU * vib * t + v)) / sr; ph -= ph | 0; const e = env(t); mix[s + i] += ((2 * ph - 1) * 0.6 + rnd(-0.5, 0.5)) * a * (e > 0 ? e : 0); } }
    for (const [f, g] of formants) { const w = TAU * f / sr, r = Math.exp(-Math.PI * f * 0.16 / sr), c1 = 2 * r * Math.cos(w), c2 = -r * r, k = (1 - r) * g; let y1 = 0, y2 = 0; for (let i = 0; i < d.length; i++) { const y = mix[i] * k + c1 * y1 + c2 * y2; y2 = y1; y1 = y; d[i] += y; } }
  }
  const inst = { // s: plucked string, m: mallet, followed by the note number
    s: (m) => [3.4, (d, sr, n) => { const f = hz(m), p = sr / f - 0.5, L = Math.floor(p), fr = p - L, z = new Float32Array(L + 1), keep = Math.exp(-1 / (f * (0.62 + 60 / f))); let q = 0; for (let i = 0; i <= L; i++) { q += (rnd(-1, 1) - q) * 0.42; z[i] = q; } const hit = Math.floor(L * 0.17); const y = z.slice(); for (let i = 0; i <= L; i++) z[i] = y[i] - y[(i + L + 1 - hit) % (L + 1)] * 0.85; let w = 0, prev = 0; for (let i = 0; i < n; i++) { const r = (w + 1) % (L + 1), x = z[w] * (1 - fr) + z[r] * fr, o = (x * 0.62 + prev * 0.38) * keep; prev = x; d[i] = x; z[w] = o; w = r; } ring(d, sr, 0, [[108, 0.03, 0.09], [204, 0.02, 0.07]], 1); let a = 0; for (let i = 0; i < n; i++) { a += (d[i] - a) * 0.45; d[i] = a * Math.min(1, (n - i) / (sr * 0.3)); } }],
    m: (m) => { const f = hz(m); return [1.6, (d, sr) => { ring(d, sr, 0, [[f, 0.8, 0.34 * (440 / f) ** 0.4], [f * 3.93, 0.2, 0.05], [f * 9.4, 0.06, 0.016], [f * 2, 0.05, 0.2]], 1); puff(d, sr, 0, 300, 2600, 0.0005, 0.004, 0.25); }]; },
  };
  return (name, sr) => { // -> one array of samples per channel
    const [sec, fn, ch = 1, loop] = LIB[name] || inst[name[0]](+name.slice(1)), n = Math.floor(sec * sr), f = loop ? Math.floor(0.6 * sr) : 0, out = [];
    for (let c = 0; c < ch; c++) { const d = new Float32Array(n + f); fn(d, sr, n + f, c); let o = d; if (f) { o = d.slice(0, n); for (let i = 0; i < f; i++) o[i] = d[i] * Math.sqrt(i / f) + d[n + i] * Math.sqrt(1 - i / f); } level(o, 0.9); out.push(o); }
    return out;
  };
}

export function createAudio(opts = {}) {
  let ctx = opts.context || null, B = null, muted = false, live = 0, held = false, musicTimer = 0, birdTimer = 0, amb = null, wantAmb = null, wantMusic = null, loops = {};
  const vol = { sfx: 1, ambience: 0.8, music: 0.6 }, cache = new Map(), last = {};
  try { muted = localStorage.getItem(KEY) === '1'; } catch {}

  // ---------- set-up
  function boot() {
    if (B) return;
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' });
    const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; };
    const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -9; lim.knee.value = 8; lim.ratio.value = 8; lim.attack.value = 0.002; lim.release.value = 0.16; lim.connect(ctx.destination);
    const master = g(muted ? 0 : 0.9, lim);
    B = { master, sfx: g(vol.sfx, master), amb: g(vol.ambience, master), music: g(vol.music, master) }; B.duck = g(1, B.music);
    // two outdoor spaces: open ground with a faint slap back from the trees, and a softer, longer one for music
    const air = ctx.createConvolver(); air.buffer = space(1.1, 0.16, 5200, [0.043, 0.071, 0.118]); air.connect(g(0.55, B.sfx));
    const hall = ctx.createConvolver(); hall.buffer = space(2.6, 0.55, 3800, []); hall.connect(g(0.5, B.music)); const far = ctx.createConvolver(); far.buffer = hall.buffer; far.connect(g(0.7, B.amb));
    B.air = air; B.hall = hall; B.far = far;
    if (!opts.context) { startWorker(); if (worker && has('sfx/world.ogg')) ask('grass'); else if (worker) for (const n of ['strike-driver', 'strike-iron', 'strike-wedge', 'strike-putter', 'whoosh', 'grass', 'land-fairway', 'land-green', 'cup', 'strike-wood', 'strike-poor', 'pure', 'dig-rough', 'dig-sand', 'land-rough', 'land-bunker', 'leaves', 'trunk', 'splash', 'lip', 'pin', 'claps', 'cheer', 'aww']) ask(n); }
  }

  function make(sec, fn, ch = 1) {
    const sr = ctx.sampleRate, n = Math.max(1, Math.floor(sec * sr)), b = ctx.createBuffer(ch, n, sr);
    for (let c = 0; c < ch; c++) fn(b.getChannelData(c), sr, n, c); return b;
  }
  function space(sec, tau, bright, taps) {
    return make(sec, (d, sr, n, c) => {
      let y = 0; for (let i = 0; i < n; i++) { const t = i / sr, k = 1 - Math.exp(-TAU * bright * Math.exp(-t * 1.6) / sr); y += (rnd(-1, 1) - y) * k; d[i] = y * Math.exp(-t / tau) * Math.min(1, t / 0.012) * 0.5; }
      taps.forEach((s, j) => { const at = Math.floor((s + c * 0.006) * sr); for (let i = 0; i < 90; i++) d[at + i] += rnd(-1, 1) * Math.exp(-i / 22) * 0.75 / (j + 1.4); });
      let e = 0; for (let i = 0; i < n; i++) e += d[i] * d[i]; e = 0.9 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= e;
    }, 2);
  }
  // ---------- recordings
  const A = opts.assets, rec = new Map(), sprites = {}, coming = new Map(), P = 'audio/', turn = {};
  const has = (f) => !!A && A.has(P + f);
  /** Reads one file at a chosen sample rate: birds and strikes keep their treble, wind needs far less. */
  function fetchRec(file, rate = 32000) {
    if (rec.has(file)) return Promise.resolve(rec.get(file)); if (coming.has(file)) return coming.get(file); if (!A) return Promise.resolve(null);
    const job = Promise.resolve(A.data(P + file)).then((d) => d && new OfflineAudioContext(1, 1, rate).decodeAudioData(d)).then((b) => { if (b) rec.set(file, b); coming.delete(file); return b || null; }).catch((e) => { coming.delete(file); console.warn('audio', file, e && e.message); return null; });
    coming.set(file, job); return job;
  }
  function sprite(name) { return Promise.all([fetchRec('sfx/' + name + '.ogg', 44100), A.json(P + 'sfx/' + name + '.json')]).then(([b, j]) => { if (!b || !j) return; const t = {}; for (const k in j) (t[k.split('.')[0]] = t[k.split('.')[0]] || []).push(j[k]); sprites[name] = { b, t }; }); }
  /** One of the takes of a recorded sound, never the same one twice running. */
  function take(sheet, name) { const s = sprites[sheet], l = s && s.t[name]; if (!l) return null; const k = sheet + name; let i = (Math.random() * l.length) | 0; if (l.length > 1 && i === turn[k]) i = (i + 1) % l.length; turn[k] = i; return { b: s.b, at: l[i][0], len: l[i][1] }; }
  // ---------- samples: asked for early from the worker; a short one that is needed at once is made on the spot
  let here = null, worker = null; const asked = new Set();
  const BIG = new Set(['claps', 'cheer', 'aww', 'wind', 'needles', 'surf', 'lap', 'crickets', 'grass']);
  function keep(name, chans) { const b = ctx.createBuffer(chans.length, chans[0].length, ctx.sampleRate); chans.forEach((d, c) => b.copyToChannel(d, c)); cache.set(name, b); const w = waiting.get(name); if (w) { waiting.delete(name); w.forEach((f) => f()); } return b; }
  const waiting = new Map();
  function startWorker() {
    try { const url = URL.createObjectURL(new Blob([`const S=(${synth.toString()})();onmessage=(e)=>{const [n,sr]=e.data,c=S(n,sr);postMessage([n,c],c.map((d)=>d.buffer))}`], { type: 'text/javascript' }));
      worker = new Worker(url); worker.onmessage = (e) => { if (!cache.has(e.data[0])) keep(...e.data); }; worker.onerror = (e) => { console.warn('audio worker', e.message); worker = null; for (const n of [...waiting.keys()]) buf(n, true); }; } catch { worker = null; }
  }
  function ask(name, then) { if (cache.has(name)) return then?.(); if (then) waiting.set(name, [...(waiting.get(name) || []), then]); if (!worker) { if (then) setTimeout(() => buf(name, true), 30); return; } if (!asked.has(name)) { asked.add(name); worker.postMessage([name, ctx.sampleRate]); } }
  function buf(name, now) { const b = cache.get(name); if (b) return b; if (!now && worker && BIG.has(name)) { ask(name); return null; } here = here || synth(); return keep(name, here(name, ctx.sampleRate)); }
  const on = () => { if (!ctx || muted || (ctx.state !== 'running' && !opts.context)) return false; boot(); return live < 40; };
  /** Plays one sound. v loudness, r pitch, pan, lp muffles (Hz), send how much of the space around it, at a delay in seconds. */
  function play(name, { v = 1, r = 1, pan = 0, lp = 0, send = 0.12, at = 0, bus = 'sfx', room, sheet = 'world', key } = {}) {
    if (v <= 0.002 || !on()) return;
    const t = take(sheet, key || name), sample = t ? t.b : buf(name); if (!sample) return; const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = sample; s.playbackRate.value = r; g.gain.value = v * (t ? REC[key || name] ?? 1 : MIX[name] || (room === 'hall' && bus === 'sfx' ? 0.6 : 1)); let n = s; const used = [s, g];
    if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.4; n.connect(f); n = f; used.push(f); }
    n.connect(g); n = g;
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); n.connect(p); n = p; used.push(p); }
    n.connect(B[bus]); if (send) { const w = ctx.createGain(); w.gain.value = send; n.connect(w); w.connect(B[room || (bus === 'music' ? 'hall' : bus === 'amb' ? 'far' : 'air')]); used.push(w); }
    live++; s.onended = () => { live--; for (const u of used) u.disconnect(); }; t ? s.start(ctx.currentTime + at, t.at, t.len) : s.start(ctx.currentTime + at);
  }
  /** A whole file played once: crowds and fanfares. Waits for it if it is still being read, unless that takes too long. */
  function playFile(file, { v = 1, r = 1, pan = 0, send = 0, at = 0, room = 'air' } = {}, other) {
    if (!on()) return; if (!has(file)) return other && other(); const b = rec.get(file), t0 = performance.now();
    if (!b) { fetchRec(file).then((b) => { if (b && performance.now() - t0 < 900) playFile(file, { v, r, pan, send, at: Math.max(0, at - (performance.now() - t0) / 1000), room }); }); return; }
    const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner(), w = ctx.createGain(); s.buffer = b; s.playbackRate.value = r; g.gain.value = v; p.pan.value = pan; w.gain.value = send; s.connect(g); g.connect(p); p.connect(B.sfx); if (send) { p.connect(w); w.connect(B[room]); }
    live++; s.onended = () => { live--; for (const n of [s, g, p, w]) n.disconnect(); }; s.start(ctx.currentTime + at); return b.duration / r;
  }
  // sound falls off and dulls with distance
  const away = (dist = 0) => ({ k: 1 / (1 + Math.max(0, dist) / 42), lp: Math.max(900, 15000 / (1 + Math.max(0, dist) / 45)), send: 0.12 + Math.min(0.35, dist / 420) });
  const UI = { tap: ['tap', 0.4, 1], back: ['back', 0.4, 1], swipe: ['swipe', 0.3, 1], toggle: ['toggle', 0.4], club: ['club', 0.4, 1], confirm: ['confirm', 0.4], deny: ['deny', 0.35], count: ['count', 0.22, 1], sweet: ['toggle', 0.3, 1.5], equip: ['equip', 0.5], coin: ['coin', 0.3, 1] };
  const STV = 0.68, CRV = { clap: 0.5, cheer: 0.6, roar: 0.75, aww: 0.4, ooh: 0.45, gasp: 0.4 };
  const guard = (f) => (...a) => { try { return f(...a); } catch (e) { if (!last.err) { last.err = 1; console.warn('audio', e); } } };

  // ---------- steady sounds: rolling ball, ball in the air, the club going back
  function loop(id, name, freq, q, type = 'bandpass', bus = 'sfx') {
    if (loops[id]) return loops[id]; const sample = buf(name); if (!sample) return null; const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = sample; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f); f.connect(g); g.connect(B[bus]); s.start(ctx.currentTime, rnd(0, s.buffer.duration * 0.9)); return (loops[id] = { s, f, g, v: 0 });
  }
  function drive(id, make, v, freq, lag = 0.06) {
    if (!loops[id] && v < 0.003) return; if (!on()) return; const l = loops[id] || make(); if (!l || v === 0 && l.v === 0) return; if (Math.abs(v - l.v) < 0.004 && v !== 0) return;
    const t = ctx.currentTime; l.g.gain.setTargetAtTime(v, t, v < l.v ? 0.03 : lag); l.v = v; if (freq) l.f.frequency.setTargetAtTime(freq, t, lag);
  }

  // ---------- instruments for the music and the little fanfares
  const string = (m) => 's' + m, mallet = (m) => 'm' + m;
  function pad(notes, sec, v, at = 0, bus = 'music') { // soft held chord
    if (!on()) return; const t = ctx.currentTime + at, g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.3; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(1250, t + sec * 0.45); f.frequency.linearRampToValueAtTime(380, t + sec); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + sec * 0.32); g.gain.linearRampToValueAtTime(0, t + sec);
    f.connect(g); g.connect(B[bus]); const w = ctx.createGain(); w.gain.value = 0.7; g.connect(w); w.connect(B.hall); live++; let left = notes.length * 2;
    for (const m of notes) for (const c of [-5, 6]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = c + rnd(-2, 2); const og = ctx.createGain(); og.gain.value = 0.16; o.connect(og); og.connect(f); o.onended = () => { og.disconnect(); if (!--left) { live--; f.disconnect(); g.disconnect(); w.disconnect(); } }; o.start(t); o.stop(t + sec + 0.05); }
  }
  const notes = (list, step, inst, v, o = {}) => list.forEach((m, i) => m && play(inst(m), { v: v * (1 - 0.05 * (i % 2)), at: (o.at || 0) + i * step, send: 0.45, pan: (o.pan ?? 0.25) * (i % 2 ? 1 : -1), bus: 'sfx', room: 'hall' }));
  // every fanfare grows out of the same four notes, D A B F#, so they belong together
  const STING = {
    holeIntro() { notes([50, 57, 62, 66], 0.09, string, 0.36); },
    par() { notes([62, 66, 69], 0.085, mallet, 0.4); },
    bogey() { notes([62, 57], 0.17, string, 0.32); },
    birdie() { notes([62, 69, 71, 78], 0.085, mallet, 0.46); notes([50, 57, 62, 66], 0.06, string, 0.3, { at: 0.26 }); },
    eagle() { notes([62, 66, 69, 71, 74, 78, 81], 0.07, mallet, 0.46); notes([50, 57, 62, 66, 69], 0.05, string, 0.36, { at: 0.42 }); pad([50, 57, 62, 66], 2.6, 0.2, 0.35, 'sfx'); },
    ace() { notes([62, 66, 69, 74, 71, 74, 78, 81, 86], 0.075, mallet, 0.5); notes([43, 50, 55, 59, 62], 0.05, string, 0.4, { at: 0.55 }); notes([50, 57, 62, 66, 74], 0.05, string, 0.44, { at: 1.25 }); notes([81, 86, 90, 93], 0.09, mallet, 0.32, { at: 1.35 }); pad([43, 55, 59, 62], 1.6, 0.2, 0.5, 'sfx'); pad([50, 57, 62, 66], 3.6, 0.24, 1.2, 'sfx'); },
    star() { notes([78, 85], 0.06, mallet, 0.34); },
    unlock() { notes([57, 62, 66, 69, 74], 0.07, string, 0.4); notes([81, 86], 0.1, mallet, 0.3, { at: 0.4 }); },
    record() { notes([69, 74, 78], 0.1, mallet, 0.42); notes([50, 57, 62], 0.05, string, 0.34, { at: 0.3 }); },
    roundEnd() { notes([50, 57, 62, 66], 0.11, string, 0.42); notes([43, 50, 59, 62], 0.08, string, 0.36, { at: 0.8 }); notes([50, 57, 62, 66, 74], 0.08, string, 0.42, { at: 1.5 }); notes([78, 81, 86], 0.12, mallet, 0.28, { at: 1.9 }); pad([50, 57, 62, 66], 4.5, 0.2, 0.4, 'sfx'); },
  };
  // ---------- music: slow fingerpicked guitar that never plays quite the same bar twice
  const CHORDS = { // bass, then the four strings above it
    links: [[50, 57, 62, 66, 69], [55, 59, 62, 66, 69], [47, 54, 59, 62, 69], [45, 57, 61, 64, 71]],
    pines: [[43, 55, 59, 62, 69], [48, 55, 60, 64, 71], [52, 55, 59, 64, 67], [50, 57, 60, 66, 69]],
    mesa: [[52, 59, 64, 66, 71], [48, 55, 62, 64, 71], [55, 59, 62, 66, 71], [50, 57, 62, 64, 69]],
  };
  const PATTERN = [[0, 3, 2, 4, 1, 3, 2, 3], [0, 2, 3, 4, 3, 2, 1, 2], [0, null, 3, 2, 4, null, 3, 2], [0, 2, 1, 3, 0, 4, 3, 2]];
  let bar = 0, barAt = 0;
  // the recorded pieces are streamed, not held in memory; each plays through, rests a while, and starts again
  let song = null; const spots = {};
  const songFile = (t) => (has('music/' + t + '.ogg') ? 'music/' + t + '.ogg' : null);
  function songStop(fade = 0.7) { if (!song) return; const o = song; song = null; clearTimeout(o.rest); if (o.el) { spots[o.name] = o.el.currentTime; const t = ctx.currentTime; o.g.gain.cancelScheduledValues(t); o.g.gain.setTargetAtTime(0, t, fade / 2.5); setTimeout(() => { o.el.pause(); o.src.disconnect(); o.g.disconnect(); o.el.removeAttribute('src'); o.el.load(); URL.revokeObjectURL(o.url); }, fade * 1000 + 300); } }
  function songGo(name) {
    if (opts.context || !B || held || (song && song.name === name)) return; songStop(); const me = (song = { name });
    Promise.resolve(A.data(P + songFile(name))).then((d) => { if (!d || song !== me) return; const el = new Audio(); me.url = URL.createObjectURL(new Blob([d], { type: 'audio/ogg' })); el.src = me.url; el.preload = 'auto'; me.el = el; me.src = ctx.createMediaElementSource(el); me.g = ctx.createGain(); me.g.gain.value = 0; me.src.connect(me.g); me.g.connect(B.duck);
      el.onended = () => { spots[name] = 0; me.rest = setTimeout(() => { if (song === me && !held) { el.currentTime = 0; el.play().catch(() => {}); } }, 9000); }; const at = spots[name] || 0; if (at > 4 && at < 90) el.currentTime = at - 1;
      me.g.gain.setTargetAtTime(1, ctx.currentTime + 0.05, at ? 0.5 : 0.12); el.play().catch(() => { me.wait = true; }); }).catch((e) => console.warn('music', e && e.message));
  }
  const songWake = () => { if (song?.el && !held && song.el.paused && !song.el.ended) song.el.play().then(() => { song && (song.wait = false); }).catch(() => {}); };
  function musicStep() {
    musicTimer = 0; if (!wantMusic || held) return; if (songFile(wantMusic)) return songGo(wantMusic); if (!on()) { musicTimer = setTimeout(musicStep, 400); return; }
    const now = ctx.currentTime, beat = 0.36, set = CHORDS[wantMusic] || CHORDS.links; if (barAt < now) barAt = now + 0.12;
    while (barAt < now + 1.6) { const c = set[(bar >> 1) % 4], p = PATTERN[bar % 2 ? (Math.random() * 4) | 0 : 0], at = barAt - now;
      p.forEach((s, i) => { if (s === null || (i && Math.random() < 0.08)) return; play(string(c[s]), { v: (s ? 0.3 : 0.42) * rnd(0.75, 1), at: at + i * beat + rnd(0, 0.014), pan: s ? rnd(-0.25, 0.3) : 0, send: 0.4, bus: 'music' }); });
      if (bar % 2 === 0) pad([c[0], c[1], c[2], c[3]], beat * 17, 0.11, at); if (bar % 4 === 3 && Math.random() < 0.75) [4, 3, 4].forEach((s, i) => play(mallet(c[s] + 12), { v: 0.13, at: at + (3 + i * 1.5) * beat, pan: 0.35, send: 0.8, bus: 'music' }));
      bar++; barAt += beat * 8; }
    musicTimer = setTimeout(musicStep, 700);
  }

  // ---------- the place: beds that follow the wind, plus birds that call now and then
  function chirp(list, v, pan, send = 0.5) { // list of [delay, from Hz, to Hz, length, wobble]
    if (!on()) return; const o = ctx.createOscillator(), g = ctx.createGain(), p = ctx.createStereoPanner(), w = ctx.createGain(), t = ctx.currentTime + 0.02; let end = t; g.gain.value = 0; p.pan.value = pan; w.gain.value = send; o.connect(g); g.connect(p); p.connect(B.amb); p.connect(w); w.connect(B.far);
    for (const [at, a, b, len, wob = 0] of list) { const s = t + at; o.frequency.setValueAtTime(a, s); if (wob) for (let i = 1, n = Math.round(len * 60); i <= n; i++) o.frequency.linearRampToValueAtTime(a + (b - a) * i / n + (i % 2 ? wob : -wob), s + len * i / n); else o.frequency.exponentialRampToValueAtTime(b, s + len); g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(v, s + len * 0.25); g.gain.linearRampToValueAtTime(0, s + len); end = Math.max(end, s + len); }
    live++; o.onended = () => { live--; for (const n of [o, g, p, w]) n.disconnect(); }; o.start(t); o.stop(end + 0.05);
  }
  const CALL = {
    gull() { const n = 2 + (Math.random() * 3 | 0), f = rnd(1150, 1500), l = []; for (let i = 0; i < n; i++) l.push([i * 0.34, f * 1.25, f * 0.8, 0.24, 45]); chirp(l, rnd(0.02, 0.05), rnd(-0.9, 0.9), 0.9); },
    lark() { const l = []; let t = 0; for (let i = 0; i < 14; i++) { const f = rnd(2700, 4600), d = rnd(0.03, 0.08); l.push([t, f, f * rnd(0.8, 1.25), d]); t += d + rnd(0.01, 0.05); } chirp(l, rnd(0.012, 0.026), rnd(-0.8, 0.8)); },
    thrush() { const l = [], f = rnd(2000, 2700); let t = 0; for (const k of [1, 1.26, 0.94, 1.5].slice(0, 2 + (Math.random() * 3 | 0))) { l.push([t, f * k, f * k * rnd(0.92, 1.06), rnd(0.12, 0.24), pick([0, 0, 70])]); t += rnd(0.2, 0.34); } chirp(l, rnd(0.018, 0.04), rnd(-0.9, 0.9), 0.9); },
    tit() { const f = rnd(4300, 5200), l = []; for (let i = 0; i < 6; i++) l.push([i * 0.15, i % 2 ? f * 0.76 : f, (i % 2 ? f * 0.76 : f) * 0.97, 0.09]); chirp(l, rnd(0.01, 0.022), rnd(-0.9, 0.9)); },
    owl() { const f = rnd(370, 420); chirp([[0, f, f * 0.96, 0.32], [0.62, f, f * 1.02, 0.12], [0.8, f * 1.02, f * 0.92, 0.6]], 0.05, rnd(-0.8, 0.8), 1); },
    loon() { chirp([[0, 560, 780, 0.5], [0.5, 780, 1040, 0.35], [0.86, 1030, 700, 0.8]], 0.03, rnd(-0.9, 0.9), 1.2); },
    hawk() { chirp([[0, 2500, 3100, 0.12], [0.12, 3100, 1900, 1, 60]], rnd(0.012, 0.022), rnd(-0.9, 0.9), 1.2); },
    wren() { const l = []; let f = rnd(3900, 4300); for (let i = 0; i < 9; i++) { l.push([i * (0.13 + i * 0.008), f, f * 0.72, 0.1]); f *= 0.93; } chirp(l, rnd(0.014, 0.026), rnd(-0.9, 0.9), 0.9); },
  };
  const PLACE = {
    links: { beds: { wind: 0.34, surf: 0.17 }, water: ['surf', 0.2], day: ['gull', 'gull', 'lark', 'lark'], eve: ['gull', 'lark'], gap: [5, 13] },
    pines: { beds: { wind: 0.18, needles: 0.15 }, water: ['lap', 0.18], day: ['thrush', 'tit', 'thrush', 'wren'], eve: ['thrush', 'loon', 'owl', 'thrush'], gap: [4, 11] },
    mesa: { beds: { wind: 0.4 }, water: ['lap', 0.14], day: ['wren', 'hawk', 'wren'], eve: ['wren', 'hawk', 'owl'], gap: [9, 20] },
  };
  // recorded places. Each bed: file, sample rate, loudness, how much of it hangs on the wind (0 not at all, 1 fully), when (day, eve or both)
  const REAL = {
    links: [['wind', 24000, 0.9, 0.7], ['gusts', 24000, 0.9, 1], ['birds-links', 32000, 0.6, 0, 'day'], ['birds-links', 32000, 0.3, 0, 'eve'], ['crickets', 32000, 0.22, 0, 'eve']], pines: [['trees', 32000, 0.8, 0.6], ['wind', 24000, 0.3, 1], ['birds-pines', 32000, 0.7, 0, 'day'], ['birds-pines', 32000, 0.3, 0, 'eve'], ['crickets', 32000, 0.5, 0, 'eve'], ['frogs', 32000, 0.4, 0, 'eve']],
    mesa: [['desert', 24000, 1, 0.6], ['gusts', 24000, 0.6, 1], ['birds-mesa', 32000, 0.6, 0], ['cicadas', 32000, 0.18, 0, 'day'], ['crickets', 32000, 0.45, 0, 'eve']], tropic: [['trees', 32000, 0.6, 0.8], ['beach', 24000, 0.5, 0], ['birds-tropic', 32000, 0.75, 0, 'day'], ['birds-tropic', 32000, 0.3, 0, 'eve'], ['cicadas', 32000, 0.25, 0], ['frogs', 32000, 0.55, 0, 'eve']],
    alpine: [['wind', 24000, 0.8, 0.7], ['gusts', 24000, 0.7, 1], ['birds-alpine', 32000, 0.8, 0], ['crickets', 32000, 0.25, 0, 'eve']], garden: [['trees', 32000, 0.45, 0.8], ['birds-garden', 32000, 0.75, 0, 'day'], ['birds-garden', 32000, 0.35, 0, 'eve'], ['crickets', 32000, 0.4, 0, 'eve'], ['frogs', 32000, 0.25, 0, 'eve']],
  }, WATER = { links: ['surf', 24000, 1], tropic: ['surf', 24000, 0.6], pines: ['lake', 24000, 0.8], mesa: ['lake', 24000, 0.6], alpine: ['stream', 32000, 0.8], garden: ['stream', 32000, 0.8] }, beds = new Map();
  function realPlace(a) {
    const t = ctx.currentTime, want = new Map(), w = a ? clamp((a.wind || 0) / 11) : 0;
    if (a) { for (const [f, sr, v, k, when] of REAL[a.theme] || REAL.links) if (!when || (when === 'eve') === !!a.evening) want.set(f, [sr, v * AMB * (1 - k + k * (0.1 + 1.25 * w ** 1.2))]); const q = WATER[a.theme] || WATER.links; if (a.water > 0) want.set(q[0], [q[1], q[2] * AMB * (0.25 + 0.75 * clamp(a.water))]); }
    for (const [f, [sr, v]] of want) { let b = beds.get(f); if (!b) { beds.set(f, (b = { v })); fetchRec('amb/' + f + '.ogg', sr).then((buf) => { if (!buf || beds.get(f) !== b) return; const s = ctx.createBufferSource(), g = ctx.createGain(), n = ctx.currentTime; if (!buf.closed) { buf.closed = 1; for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c), n = d.length, gap = d[0] - d[n - 1]; for (let i = 0; i < 400; i++) d[n - 400 + i] += gap * (i / 399) ** 2; } } s.buffer = buf; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(B.amb); s.start(n, rnd(0, buf.duration * 0.95)); g.gain.setTargetAtTime(b.v, n, 1.3); b.s = s; b.g = g; }); } else { b.v = v; clearTimeout(b.end); b.end = 0; if (b.g) { b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(v, t, 1.3); } } }
    for (const [f, b] of beds) if (!want.has(f) && !b.end) { if (b.g) { b.g.gain.cancelScheduledValues(t); b.g.gain.setTargetAtTime(0, t, 0.9); } b.end = setTimeout(() => { if (beds.get(f) === b) beds.delete(f); rec.delete('amb/' + f + '.ogg'); try { b.s?.stop(); b.g?.disconnect(); } catch {} }, 5000); }
  }
  const AMB = 0.9;
  function setAmbience(a) {
    wantAmb = a; if (!ctx || !B) return; if (has('amb/wind.ogg')) return realPlace(a); const t = ctx.currentTime, want = {};
    if (a) { const p = PLACE[a.theme] || PLACE.links, w = clamp((a.wind || 0) / 11); for (const [n, v] of Object.entries(p.beds)) want[n] = v * (n === 'surf' ? 1 : n === 'needles' ? 0.35 + 1.5 * w : 0.22 + 1.1 * w); if (a.water > 0) want[p.water[0]] = (want[p.water[0]] || 0) + p.water[1] * clamp(a.water); if (a.evening) want.crickets = a.theme === 'links' ? 0.035 : 0.1; amb = p; } else amb = null;
    for (const n of new Set([...Object.keys(want), ...Object.keys(loops).filter((k) => k.startsWith('bed-')).map((k) => k.slice(4))])) { const v = want[n] || 0; if (!v && !loops['bed-' + n]) continue; if (!cache.has(n)) { ask(n, () => setAmbience(wantAmb)); continue; } const l = loop('bed-' + n, n, { wind: 760, surf: 4200, needles: 5200, lap: 2600 }[n] || 9000, 0.2, 'lowpass', 'amb'); l.g.gain.cancelScheduledValues(t); l.g.gain.setTargetAtTime(v, t, 1.1);
      if (!v) setTimeout(() => { const wants = wantAmb && loops['bed-' + n] !== l; if (wants || (l.g.gain.value > 0.01)) return; try { l.s.stop(); l.g.disconnect(); } catch {} if (loops['bed-' + n] === l) delete loops['bed-' + n]; }, 9000); }
    if (amb && !birdTimer && !opts.context) birdTimer = setTimeout(birds, 2500);
  }
  function birds() { birdTimer = 0; if (!amb || held) return; try { CALL[pick(wantAmb?.evening ? amb.eve : amb.day)](); } catch {} birdTimer = setTimeout(birds, rnd(...amb.gap) * 1000); }

  // ---------- what the game calls
  const landName = { tee: 'fairway', fairway: 'fairway', semi: 'fairway', rough: 'rough', deep: 'rough', ob: 'rough', bunker: 'bunker', waste: 'bunker', green: 'green', fringe: 'green', path: 'path', rock: 'rock', wood: 'wood' };
  const api = {
    /** Reads what every hole needs. Fanfares and crowds follow quietly; the places and the music come when they are asked for. */
    preload() { if (!has('sfx/world.ogg')) return Promise.resolve(); return Promise.all([sprite('world'), sprite('strike-steel')]).then(() => { const late = async () => { for (const n of SETS) if (!sprites['strike-' + n]) await sprite('strike-' + n); for (const n of ['holeIntro', 'par', 'bogey', 'birdie', 'star', 'claim']) await fetchRec('sting/' + n + '.ogg'); for (const n of ['clap', 'clap2', 'aww', 'aww2', 'ooh', 'ooh2', 'gasp', 'cheer']) await fetchRec('crowd/' + n + '.ogg'); }; api.rest = late().catch(() => {}); }).catch((e) => console.warn('audio', e && e.message)); },
    unlock() { if (held) return; boot(); songWake(); if (ctx.state !== 'running' && ctx.resume) ctx.resume().then(() => { setAmbience(wantAmb); if (wantMusic && !musicTimer) musicStep(); }).catch(() => {}); else if (!last.first) { last.first = 1; setAmbience(wantAmb); if (wantMusic && !musicTimer) musicStep(); } },
    suspend() { held = true; song?.el?.pause(); clearTimeout(musicTimer); clearTimeout(birdTimer); musicTimer = birdTimer = 0; ctx?.suspend?.().catch(() => {}); },
    resume() { held = false; if (!B) return; ctx.resume().then(() => { barAt = 0; setAmbience(wantAmb); if (song) songWake(); else if (wantMusic && !musicTimer) musicStep(); }).catch(() => {}); },
    setVolumes(v = {}) { for (const k in vol) if (v[k] != null) { vol[k] = clamp(v[k]); if (B) B[k === 'ambience' ? 'amb' : k].gain.setTargetAtTime(vol[k], ctx.currentTime, 0.04); } },
    setMuted(m) { muted = !!m; try { localStorage.setItem(KEY, muted ? '1' : '0'); } catch {} if (B) B.master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.02); if (!muted && B) setAmbience(wantAmb); return muted; },
    isMuted: () => muted,
    backswing(k) { // a breath of air that follows how fast the club moves back
      k = clamp(k, 0, 1.2); const now = performance.now(), dt = Math.max(8, now - (last.bt || 0)), sp = Math.abs(k - (last.b || 0)) / dt * 1000; last.b = k; last.bt = now; last.bv = (last.bv || 0) * 0.7 + clamp(sp / 3) * 0.3;
      drive('back', () => loop('back', 'grass', 500, 0.7), k <= 0 ? 0 : 0.03 + last.bv * 0.3, 380 + k * 500, 0.05); clearTimeout(last.bs); last.bs = setTimeout(() => drive('back', null, 0), 120);
    },
    whoosh(p = 1) { p = clamp(p, 0, 1.1); play('whoosh', { v: 0.1 + 0.42 * p * p, r: 0.72 + 0.5 * p, lp: 1900 + 2400 * p, send: 0.05 }); },
    strike({ club = 'iron', lie = 'fairway', power = 1, quality = 1, set = 'steel' } = {}) {
      const p = clamp(power, 0, 1.1), q = clamp(quality), putt = club === 'putter'; drive('back', null, 0);
      const base = club === 'hybrid' ? 'strike-wood' : ['driver', 'wood', 'iron', 'wedge', 'putter'].includes(club) ? 'strike-' + club : 'strike-iron', v = putt ? 0.22 + 0.5 * p : 0.3 + 0.66 * p ** 0.8, bright = 2600 + 13000 * (0.25 + 0.75 * p) * (0.35 + 0.65 * q), bad = clamp((0.62 - q) / 0.6);
      play(base, { sheet: 'strike-' + (sprites['strike-' + set] ? set : 'steel'), key: base.slice(7), v: (set === 'thunder' ? 0.6 : 1) * v * (1 - bad * 0.5), r: rnd(0.985, 1.015) * (club === 'hybrid' ? 1.08 : 1) * (0.93 + 0.07 * p), lp: bright, send: putt ? 0.03 : 0.1 + 0.2 * p });
      if (bad > 0 && !putt) play('strike-poor', { v: v * (0.3 + bad * 0.6), r: rnd(0.95, 1.05), send: 0.12 });
      if (q > 0.93 && !putt && p > 0.35) play('pure', { v: 0.045 + 0.04 * p, r: club === 'driver' ? 1.12 : 1, send: 0.5 });
      if (!putt && (lie === 'bunker' || lie === 'waste')) play('dig-sand', { v: 0.3 + 0.5 * p, r: rnd(0.92, 1.06) }); else if (!putt && (lie === 'rough' || lie === 'deep' || lie === 'semi')) play('dig-rough', { v: (lie === 'deep' ? 0.6 : lie === 'rough' ? 0.42 : 0.2) * (0.4 + 0.6 * p), r: rnd(0.9, 1.1) });
    },
    land({ surface = 'fairway', speed = 10, pan = 0, dist = 0 } = {}) {
      if (surface === 'water') return api.splash({ pan, dist }); const a = away(dist), k = clamp(speed / 26); if (k < 0.012) return; const t = performance.now(); if (t - (last.land || 0) < 45) return; last.land = t;
      const hard = surface === 'path' || surface === 'rock' || surface === 'wood'; play('land-' + (landName[surface] || 'fairway'), { v: (hard ? 0.5 : 0.85) * k ** 0.7 * a.k ** 0.75, r: rnd(0.94, 1.07) * (1.1 - 0.16 * k), pan, lp: a.lp, send: a.send });
    },
    roll(speed = 0, surface = 'green') { const s = clamp(speed / 7), sand = surface === 'bunker' || surface === 'waste', smooth = surface === 'green' || surface === 'fringe'; drive('roll', () => loop('roll', 'grass', 700, 0.6), speed < 0.04 ? 0 : (smooth ? 0.24 : sand ? 0.6 : 0.4) * (0.18 + 0.82 * s), (smooth ? 420 : 700) + s * (sand ? 2400 : 1300)); },
    flight(speed = 0) { const s = clamp(speed / 75); drive('air', () => loop('air', 'grass', 900, 1.4), speed < 2 ? 0 : 0.15 * s * s + 0.01, 500 + 2100 * s, 0.09); },
    tree({ kind = 'leaves', pan = 0, dist = 0 } = {}) { const a = away(dist * 0.7); if (kind === 'trunk') play('trunk', { v: 0.85 * a.k ** 0.7, r: rnd(0.88, 1.12), pan, lp: a.lp, send: a.send + 0.12 }); else play('leaves', { v: 0.6 * a.k ** 0.7, r: rnd(0.85, 1.15), pan, lp: a.lp, send: a.send }); },
    splash({ dist = 0, pan = 0 } = {}) { const a = away(dist * 0.7); play('splash', { v: 0.9 * a.k ** 0.7, r: rnd(0.9, 1.08), pan, lp: a.lp, send: a.send + 0.08 }); },
    flag(speed = 5) { play('pin', { v: 0.25 + 0.5 * clamp(speed / 20), r: rnd(0.96, 1.05), send: 0.2 }); },
    lip() { play('lip', { v: 0.6, r: rnd(0.95, 1.05), send: 0.08 }); },
    cup() { play('cup', { v: 0.85, r: rnd(0.96, 1.04), send: 0.1 }); },
    crowd(kind = 'clap') { if (has('crowd/clap.ogg')) { const f = (kind === 'clap' || kind === 'aww' || kind === 'ooh') && Math.random() < 0.5 ? kind + '2' : kind; return void playFile('crowd/' + (has('crowd/' + f + '.ogg') ? f : 'clap') + '.ogg', { v: CRV[kind] || 0.4, r: rnd(0.97, 1.03), send: 0.12, at: kind === 'aww' || kind === 'ooh' || kind === 'gasp' ? 0 : 0.12 }); } const c = (n, o) => play(n, { send: 0.45, lp: 7000, ...o }); if (kind === 'aww' || kind === 'ooh' || kind === 'gasp') c('aww', { v: 0.24, r: rnd(0.95, 1.05) }); else if (kind === 'cheer') { c('cheer', { v: 0.27, r: rnd(0.97, 1.06) }); c('claps', { v: 0.36, at: 0.25 }); } else if (kind === 'roar') { c('cheer', { v: 0.36, r: 0.93 }); c('cheer', { v: 0.32, r: 1.09, at: 0.22 }); c('cheer', { v: 0.22, r: 1, at: 1.3 }); c('claps', { v: 0.5, at: 0.3 }); c('claps', { v: 0.42, r: 1.05, at: 1.9 }); } else c('claps', { v: 0.32, r: rnd(0.96, 1.04) }); },
    sting(kind) { if (!on()) return; const len = playFile('sting/' + kind + '.ogg', { v: STV }, () => (STING[kind] || STING.par)()); if (LONG.has(kind) && B) { const g = B.duck.gain, t = ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(0.25, t, 0.08); g.setTargetAtTime(1, t + (len || 4) * 0.75, 0.9); } },
    ui(kind = 'tap') {
      if (kind === 'claim' || kind === 'reveal' || kind === 'levelUp') return api.sting(kind);
      if (sprites.world) { const o = UI[kind] || UI.tap; return void play(o[0], { v: o[1], r: o[2] ? o[2] * rnd(0.98, 1.02) : 1, send: 0.03 }); }
      if (kind === 'club') play('club', { v: 0.2, r: rnd(0.95, 1.08), send: 0.04 }); else if (kind === 'swipe') play('swipe', { v: 0.12, r: rnd(0.95, 1.1), send: 0 }); else if (kind === 'confirm') { play('tick', { v: 0.26, send: 0 }); play(mallet(69), { v: 0.2, send: 0.25, room: 'hall' }); play(mallet(74), { v: 0.24, at: 0.07, send: 0.3, room: 'hall' }); }
      else if (kind === 'deny') { play(mallet(57), { v: 0.12, send: 0.1 }); play(mallet(56), { v: 0.1, at: 0.09, send: 0.1 }); } else if (kind === 'sweet') play('tick', { v: 0.13, r: 1.7, send: 0 }); else if (kind === 'count') play(mallet(81), { v: 0.12, r: rnd(0.995, 1.005), send: 0.1 }); else play('tick', { v: 0.26, r: kind === 'back' ? 0.78 : kind === 'toggle' ? 1.22 : 1, send: 0 });
    },
    ambience(a) { setAmbience(a || null); },
    /** Music for menus and flyovers: links, pines, mesa, or null to fade out. */
    music(theme) { theme = theme || null; if (theme === wantMusic) return; const was = wantMusic; wantMusic = theme; if (theme && songFile(theme)) { clearTimeout(musicTimer); musicTimer = 0; if (B) { const t = ctx.currentTime; B.music.gain.cancelScheduledValues(t); B.music.gain.setTargetAtTime(vol.music, t, 0.05); } return songGo(theme); } if (song) { songStop(1.4); if (!theme) return; } if (!theme) { clearTimeout(musicTimer); musicTimer = 0; if (B) { const t = ctx.currentTime, g = B.music.gain; g.setTargetAtTime(0, t, 0.5); } return; } bar = 0; if (B) { const t = ctx.currentTime, g = B.music.gain; g.cancelScheduledValues(t); g.setTargetAtTime(vol.music, t, 0.1); } if (!was && B && !musicTimer) musicStep(); },
  };
  for (const k of Object.keys(api)) if (k !== 'isMuted' && k !== 'rest') api[k] = guard(api[k]);
  if (!opts.context && typeof document !== 'undefined') document.addEventListener('visibilitychange', () => (document.hidden ? api.suspend() : api.resume()));
  return api;
}
