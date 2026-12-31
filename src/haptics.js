// haptics.js: what the phone feels like in the hand. In the app it drives the vibration motor through window.GolfNative; in a browser it falls back to navigator.vibrate.
const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x || 0);
export function createHaptics() {
  let on = true, lastTick = 0, busy = 0; const native = () => (typeof window !== 'undefined' ? window.GolfNative : null), now = () => performance.now();
  // steps: [ms, strength 0..1, ms, strength, ...]
  function pattern(steps, hold = 0) {
    if (!on) return; busy = now() + hold;
    try { const n = native(); if (n) { let s = ''; for (let i = 0; i < steps.length; i += 2) s += (i ? ',' : '') + Math.round(steps[i]) + ':' + clamp(steps[i + 1]).toFixed(2); n.pattern(s); return; }
      if (!navigator.vibrate) return; const out = []; let vib = true; for (let i = 0; i < steps.length; i += 2) { const buzz = steps[i + 1] > 0.02; if (buzz !== vib) { if (!out.length) out.push(0); out.push(0); vib = buzz; } if (!out.length) out.push(0); out[out.length - 1] += buzz ? Math.max(5, steps[i] * (0.35 + 0.65 * steps[i + 1])) : steps[i]; } navigator.vibrate(out.map(Math.round)); } catch {}
  }
  function click(k, light) { if (!on) return; try { const n = native(); if (n) n.click(clamp(k), !!light); else navigator.vibrate?.(light ? 6 : 12); } catch {} }
  return {
    setEnabled(b) { on = !!b; if (!on) try { native()?.stop(); } catch {} }, isEnabled: () => on,
    /** a notch, such as power building while the club goes back; k is how firm */
    tick(k = 0.4) { const t = now(); if (t - lastTick < 28 || t < busy) return; lastTick = t; click(0.15 + 0.6 * clamp(k), true); },
    strike({ club = 'iron', quality = 1, power = 1 } = {}) {
      const p = clamp(power), q = clamp(quality); if (club === 'putter') return click(0.35 + 0.5 * p, false);
      // a pure strike is one clean hit; a poor one buzzes in the hands
      const hit = [14 + 8 * p, 0.55 + 0.45 * p, 14, 0.35 * p, 22, 0.14 * p]; pattern(q > 0.6 ? hit : [18, 0.6 + 0.3 * p, 18, 0, 26, 0.5, 16, 0, 34, 0.32, 14, 0, 30, 0.18], 160);
    },
    land(speed = 5) { const k = clamp(speed / 28); if (k > 0.08 && now() > busy) click(0.12 + 0.5 * k, k < 0.4); },
    cup() { pattern([16, 0.85, 92, 0, 12, 0.55, 62, 0, 9, 0.35, 42, 0, 7, 0.2], 260); },
    splash() { pattern([26, 0.5, 40, 0.18, 60, 0.08], 140); },
    sting(kind) {
      const S = { ace: [18, 0.6, 70, 0, 18, 0.7, 70, 0, 18, 0.8, 70, 0, 30, 1, 60, 0.6, 120, 0.3, 160, 0.12], eagle: [16, 0.6, 70, 0, 16, 0.75, 70, 0, 28, 1, 90, 0.35], birdie: [14, 0.55, 75, 0, 22, 0.85], par: [14, 0.45], bogey: [30, 0.22], star: [12, 0.6], unlock: [12, 0.4, 60, 0, 12, 0.6, 60, 0, 24, 0.9], record: [14, 0.5, 60, 0, 24, 0.85], roundEnd: [14, 0.5, 90, 0, 14, 0.5, 90, 0, 26, 0.8], levelUp: [12, 0.4, 58, 0, 12, 0.5, 58, 0, 12, 0.6, 58, 0, 30, 1, 60, 0.3], claim: [10, 0.5, 50, 0, 14, 0.75], reveal: [60, 0.12, 60, 0.2, 60, 0.32, 60, 0.45, 40, 0, 32, 1, 80, 0.3], challenge: [22, 0.8, 270, 0, 14, 0.4, 130, 0, 14, 0.5, 130, 0, 26, 0.9], double: [26, 0.25, 60, 0, 26, 0.2] };
      if (S[kind]) pattern(S[kind], 200);
    },
    ui(kind = 'tap') { if (kind === 'claim' || kind === 'levelUp' || kind === 'reveal') return this.sting(kind); if (kind === 'equip') return pattern([8, 0.3, 70, 0, 18, 0.85], 80); if (kind === 'swipe') return click(0.2, true); if (kind === 'confirm') return click(0.7, false); if (kind === 'sweet') { busy = now() + 40; return click(0.85, false); } if (kind === 'deny') return pattern([10, 0.5, 45, 0, 10, 0.5], 60); if (kind === 'count') return this.tick(0.2); click(kind === 'club' ? 0.45 : 0.35, true); },
  };
}
