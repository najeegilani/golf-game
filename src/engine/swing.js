// Thumb to swing. Drag back = power, swipe forward through the start = strike.
// Power follows the thumb, so it can still be corrected by easing forward slowly. A quick forward move commits.
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export class SwingInput {
  constructor(cb) { this.cb = cb; this.reset(); }
  reset() { this.stage = 'idle'; this.id = null; this.power = 0; this.path = 0; this.tempo = 0; this.start = { x: 0, y: 0 }; this.thumb = { x: 0, y: 0 }; this.travel = 240; this.s = []; }
  get active() { return this.stage !== 'idle' && this.stage !== 'done'; }
  down(id, x, y, H, t) { this.reset(); this.id = id; this.start = { x, y }; this.thumb = { x, y }; this.travel = clamp(Math.min(H * 0.24, (H - y - 24) / 1.1), 110, 240); this.stage = 'back'; this.H = H; this.s = [{ x, y, t }]; }
  move(id, x, y, t) {
    if (id !== this.id || !this.active) return; const s = this.s; s.push({ x, y, t }); while (s.length > 40) s.shift(); this.thumb = { x, y };
    const back = (y - this.start.y) / this.travel;
    // speed over the last 45 ms
    let k = s.length - 1; while (k > 0 && t - s[k].t < 45) k--; const dt = Math.max(8, t - s[k].t), vy = (s[k].y - y) / dt; // px per ms, + is forward
    const quick = Math.max(0.42, this.travel * 0.0019);
    if (this.stage === 'back') {
      const raw = clamp(back, 0, 1.1); if (vy > quick && this.power > 0.03) { // find the top of the swing: the lowest point in the last 260 ms
        let top = null; for (let i = s.length - 1; i >= 0 && t - s[i].t < 260; i--) if (!top || s[i].y > top.y) top = s[i]; this.top = top; this.power = clamp((top.y - this.start.y) / this.travel, 0.02, 1.1); this.stage = 'forward'; this.cb.forward && this.cb.forward(this.power); }
      else { this.power = raw; this.cb.back && this.cb.back(raw); return; }
    }
    if (this.stage === 'forward') {
      if (y <= this.start.y) return this.strike(x, y, t);
      if (vy < 0.05 && t - this.top.t > 160) { this.stage = 'back'; this.power = clamp(back, 0, 1.1); this.cb.back && this.cb.back(this.power); return; }
      this.cb.down && this.cb.down(clamp(back, 0, 1.1));
    }
  }
  up(id, x, y, t) {
    if (id !== this.id || !this.active) return; this.id = null; const gone = this.top ? (this.top.y - y) / Math.max(1, this.top.y - this.start.y) : 0;
    if (this.stage === 'forward' && gone > 0.45) return this.strike(x, y, t); // lifted early but clearly swung
    this.stage = 'idle'; this.power = 0; this.cb.cancel && this.cb.cancel();
  }
  cancel() { if (this.active) { this.stage = 'idle'; this.id = null; this.power = 0; this.cb.cancel && this.cb.cancel(); } }
  strike(x, y, t) {
    const pull = Math.max(30, this.top.y - this.start.y), ms = Math.max(16, t - this.top.t), s = this.s; let px = x; // where the thumb crosses the start line
    const a = s[s.length - 2]; if (a && a.y > this.start.y && y < this.start.y) px = a.x + (x - a.x) * (a.y - this.start.y) / (a.y - y);
    if (y > this.start.y) px = this.top.x + (x - this.top.x) * pull / Math.max(1, this.top.y - y);
    const dev = Math.atan2(px - this.start.x, Math.max(pull, 60)), dead = 0.045; this.path = Math.sign(dev) * clamp((Math.abs(dev) - dead) / 0.36, 0, 1);
    // pace: how long the forward stroke took for its length. 80 to 330 ms is fine for a full pull.
    const full = ms * Math.sqrt(this.travel / pull), hi = 330, lo = 55; this.tempo = full > hi ? -clamp((full - hi) / 420, 0, 1) : full < lo ? clamp((lo - full) / 45, 0, 1) : 0;
    this.stage = 'done'; this.id = null; this.cb.strike && this.cb.strike({ power: this.power, path: this.path, tempo: this.tempo, ms });
  }
}
