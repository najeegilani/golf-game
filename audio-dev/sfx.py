"""Club strikes for every club set, landings, water, trees, cup, crowd and menu sounds: recorded hits in layers. python3 sfx.py"""
from clips import *; from insts import KIT, H, M; from multiprocessing import Pool
TAU = 2 * np.pi
def R(seed): return np.random.default_rng(seed)
def smp(pat, k=0): fs = sorted(glob.glob(pat, recursive=True)); assert fs, pat; x = trim(load(fs[k % len(fs)]), .02, .0004); return x / np.abs(x).max()
def cut(x, tau, r=1.0, n=1.2):  # pitch r, dies away with time constant tau
    x = shift(x[:int(n * r * SR) + 400], r); t = np.arange(len(x)) / SR; return x * np.exp(-t / tau)[:, None].astype('float32')
def modes(l, sec=.6, seed=0):
    r = R(seed); t = np.arange(int(sec * SR)) / SR; y = sum(a * np.sin(TAU * f * r.uniform(.997, 1.003) * t + r.uniform(0, .5)) * np.exp(-t / tau) for f, a, tau in l) * np.minimum(1, t / .00012); return np.repeat(y[:, None], 2, 1).astype('float32')
def puff(lo, hi, rise, tau, seed=0, grit=0, sec=None):
    r = R(seed); n = int((sec or rise + tau * 7) * SR); t = np.arange(n) / SR; y = r.standard_normal((n, 2)); y = .75 * y[:, :1] + .5 * y; y = bp(y, lo, min(hi, 20000)); y /= np.abs(y).max()
    if grit: g = 1 - grit + grit * 2.4 * np.repeat(r.random(n // 60 + 1), 60)[:n] ** 3; y = y * g[:, None]
    return (y * np.where(t < rise, t / max(rise, 1e-6), np.exp(-(t - rise) / tau))[:, None]).astype('float32')
def thump(f0, f1, tau, sec=.4): t = np.arange(int(sec * SR)) / SR; e = np.exp(-t / tau); ph = np.cumsum(TAU * (f1 + (f0 - f1) * e * e) / SR); return np.repeat((np.sin(ph) * e * np.minimum(1, t / .0008))[:, None], 2, 1).astype('float32')
def mixdown(sec, *layers):
    d = np.zeros((int(sec * SR), 2), 'float32')
    for x, g, at in layers: add(d, x, at, g)
    return d
def crush(x, k=1.5, peak=.9): x = x / np.abs(x).max(); x = np.tanh(x * k); return x / np.abs(x).max() * peak
def tidy(x, end=.004): m = np.abs(x).max(1); e = np.where(m > end)[0]; return fade(x[:e[-1] + 1], .0002, .03)
ANV, BRK, COW, CLV, WB, SLAP, CAJ, TRI, LOG, SHK, RIM, BD, HAND = (H + s for s in ('Anvil/*v2*', 'Brake Drum/*Hammer*v2*', 'Cowbells/*Muted_v3*', 'Claves/Claves*v3*', 'Woodblock/wood_click_f*', 'Slapstick/slapstick_rr*', 'Cajon/*hit1_f_*', 'Triangles/Triangle3_HitM_v2*', 'Slit Drum/LogDrumLo*v3*', 'Shaker, Small/*Slap*', '../../Membranophones/Struck Membranophones/Tom 1/*rimS_v4*', '../../Membranophones/Struck Membranophones/Bass Drum 1/*v5*', 'Hand Chimes/**/sus_A4_*'))
SLAPC = H + 'Cajon/*hit3_f*'; FD = M + 'Frame Drum/HDrumL_HitMuted_v3*'; GL = H + 'Glockenspiel/glock_loud_C6*'; BELL = H + 'Bell Tree/**/BellTree_Hit_E5*'; WINE = H + 'Triangles/Triangle1_Hit_v2*'
# what each club does: pitch of the ring, how long, weight below, crack, turf taken
CLUB = dict(driver=(1.0, 1.25, .75, 1.0, 0), wood=(.86, 1.0, .85, .85, .25), iron=(.92, .55, 1.0, .8, .8), wedge=(.78, .42, .8, .62, 1.0), putter=(.6, .5, .2, .35, 0))
def strike(kind, club, k):
    p, ln, body, crack, turf = CLUB[club]; s = hash_(kind + club) + k; r = R(s); j = r.uniform(.985, 1.015); p *= j; putt = club == 'putter'; q = .45 if putt else {'iron': 1.35, 'wedge': 1.5}.get(club, 1); L = []
    slap = hp(cut(smp(SLAP, k), .006, 1.05), 1200); low = lp(cut(smp(CAJ, k), .05, .9), 900); L += [(slap, .55 * crack, 0), (puff(1800, 15000, .0002, .0013, s), .8 * crack, 0)]
    if not putt: L += [(low, .6 * body, .0004), (thump(230 if club in ('iron', 'wedge') else 320, 78, .032), .55 * body, .0008), (cut(smp(FD, k), .04, 1.1), .3 * body, .001)]
    if turf: L += [(puff(180, 1500, .003, .035, s + 1, .4), .5 * turf, .003), (puff(1900, 7500, .012, .05, s + 2, .8), .2 * turf, .012), (lp(cut(smp(SHK, k), .06, .8), 6000), .1 * turf, .014)]
    a, t = {'steel': lambda: ([(cut(smp(ANV, k), .03 * ln, 1.0 * p), .34 * q, 0), (cut(smp(CLV, k), .012 * ln, 1.0 * p), .4 * q, 0), (modes([(2380 * p, .5, .016 * ln), (3890 * p, .34, .02 * ln), (6240 * p, .17, .014 * ln)], seed=s), .42 * q, 0)], 1.35),
      'titanium': lambda: ([(cut(smp(BRK, k), .05 * ln, 1.7 * p), .3 * q, 0), (modes([(3480 * p, .5, .05 * ln), (4310 * p, .36, .038 * ln), (5920 * p, .22, .028 * ln), (2210 * p, .3, .02 * ln)], seed=s), .6 * q, 0), (cut(smp(TRI, k), .03 * ln, .9 * p), .12 * q, 0)], 1.5),
      'wood': lambda: ([(cut(smp(WB, k), .028 * ln, .92 * p), .75 * q, 0), (cut(smp(CLV, k + 1), .02 * ln, .72 * p), .5 * q, 0), (cut(smp(LOG, k), .05 * ln, 1.5 * p), .3 * q, .0005)], 1.2),
      'copper': lambda: ([(cut(smp(COW, k), .035 * ln, 1.25 * p), .4 * q, 0), (cut(smp(BRK, k + 1), .06 * ln, .95 * p), .3 * q, 0), (modes([(1180 * p, .5, .05 * ln), (1830 * p, .3, .06 * ln), (2790 * p, .25, .035 * ln)], seed=s), .35 * q, 0)], 1.3),
      'carbon': lambda: ([(cut(smp(RIM, k), .018 * ln, 1.15 * p), .55 * q, 0), (cut(smp(SLAPC, k), .02 * ln, 1.2 * p), .55 * q, 0), (modes([(980 * p, .6, .013 * ln), (1610 * p, .4, .01 * ln)], seed=s), .45 * q, 0)], 1.7),
      'crystal': lambda: ([(cut(smp(GL, k), .16 * ln, 2.0 * p / j), .2 * q, 0), (cut(smp(WINE, k), .12 * ln, 1.1 * p), .1 * q, 0), (cut(smp(BELL, k), .14 * ln, 1.5 * p / j), .14 * q, .001), (cut(smp(CLV, k), .012, 1.1 * p), .4 * q, 0)], 1.15),
      'thunder': lambda: ([(cut(smp(BD, k), .16, 1.25), .8 * q * (0 if putt else 1), 0), (cut(smp(ANV, k + 1), .04 * ln, .7 * p), .3 * q, 0), (lp(cut(smp(SLAP, k + 1), .03, .7), 7000), .6 * crack, 0), (cut(lp(clip_('5-156999-C', .25 + .4 * k), 2600), .35, .9, 1.6), (0 if putt else .42 if club in ('driver', 'wood') else .13), .02)], 1.6)}[kind]()
    x = mixdown(1.4, *L, *a); x = hp(x, 45); return tidy(crush(x, t, .92 if not putt else .8))
def hash_(s): import zlib; return zlib.crc32(s.encode()) % 100000
def clip_(i, at=0, n=2.): x = clip(i); s = int(at * SR); x = x[s:s + int(n * SR)]; return x / np.abs(x).max()
def onset(i, k, n=.35, lo=150, pre=.004, gap=.18):  # the k-th step or drop in a clip
    x = hp(clip(i), lo); m = np.abs(x).max(1); b = 240; e = m[:len(m) // b * b].reshape(-1, b).max(1); d = e[1:] / (e[:-1] + .02 * e.max()); o = []
    for j in np.argsort(-d * e[1:]):
        if all(abs(j - q) * b / SR > gap for q in o): o.append(j)
        if len(o) > 7: break
    o = [q for q in o if (q * b + n * SR) < len(x)] or [0]; s = max(0, o[k % len(o)] * b - int(pre * SR)); y = x[s:s + int(n * SR)]; return fade(y / np.abs(y).max(), .002, n * .4)
def world():
    S = {}
    def put(n, f, c=3):
        for k in range(c): S[f'{n}.{k}'] = tidy(f(k, hash_(n) + k))
    G, LG, GR, SN, WD, DR = '4-218304-A', '4-194979-A', '4-117627-A', '3-94344-A', '4-198962-A', '5-243025-A'
    put('land-fairway', lambda k, s: crush(mixdown(.5, (thump(170, 64, .034), 1, 0), (lp(cut(smp(CAJ, k), .045, .7), 700), .7, 0), (onset(G, k, .22), .4, .002), (puff(1800, 6500, .004, .03, s, .7), .15, .004)), 1.3))
    put('land-green', lambda k, s: crush(mixdown(.4, (thump(215, 88, .028), 1, 0), (lp(cut(smp(FD, k), .035, 1.2), 1100), .6, 0), (puff(260, 1700, .001, .018, s), .4, 0)), 1.2, .85))
    put('land-rough', lambda k, s: crush(mixdown(.6, (thump(140, 60, .03), .6, 0), (onset(LG, k, .4), .8, 0), (onset('4-117630-A', k, .35), .5, .003), (puff(900, 5200, .006, .05, s, .85), .4, 0)), 1.2))
    put('land-bunker', lambda k, s: crush(mixdown(.6, (thump(120, 54, .036), .8, 0), (puff(500, 4600, .003, .05, s, .4), .8, 0), (onset(SN, k, .3), .35, .004), (puff(2500, 8500, .04, .07, s + 1, .9), .16, .05)), 1.2))
    put('land-path', lambda k, s: crush(mixdown(.35, (cut(smp(CLV, k), .02, .8), .8, 0), (puff(1500, 10000, .0002, .001, s), .9, 0), (modes([(1780, .7, .012), (2930, .4, .011), (4480, .2, .009), (830, .5, .01)], .2, s), .6, 0), (onset(GR, k, .2), .15, .004)), 1.4))
    put('land-rock', lambda k, s: crush(mixdown(.45, (cut(smp(CLV, k + 1), .025, .55), .7, 0), (puff(1200, 9000, .0002, .0014, s), .8, 0), (modes([(1420, .6, .016), (2360, .45, .02), (3610, .26, .015), (620, .5, .012)], .3, s), .7, 0), (onset(DR, k, .3), .3, .01)), 1.4))
    put('land-wood', lambda k, s: crush(mixdown(.5, (cut(smp(LOG, k), .06, 1.1), .8, 0), (cut(smp(WB, k), .03, .55), .7, 0), (cut(smp(CAJ, k), .04, 1.3), .4, 0)), 1.2))
    put('trunk', lambda k, s: crush(mixdown(.8, (cut(smp(WB, k + 1), .04, .42 * (1 + .06 * k)), .9, 0), (cut(smp(LOG, k), .07, .85), .7, 0), (cut(smp(SLAPC, k), .03, .8), .5, 0), (thump(170, 92, .03), .4, 0), (onset('4-117630-A', k + 2, .4), .12, .06)), 1.4))
    def leaves(k, s):
        r = R(s); L = [(shift(onset(r.choice(['4-117630-A', LG, '3-94342-A']), int(r.integers(6)), .4), r.uniform(.9, 1.4)), r.uniform(.2, .8) * (1 - i / 14), r.uniform(0, .55) ** 1.2) for i in range(11)]; return crush(mixdown(1.2, *L, (puff(900, 6000, .02, .12, s, .8), .5, 0)), 1.1)
    put('leaves', leaves, 4)
    put('splash', lambda k, s: crush(mixdown(1.7, (onset(['1-50623-A', '3-164593-A', '3-164594-A', '5-241846-A'][k], 0, .9, 90), .9, 0), (shift(onset('4-174797-A', k, 1.1, 80), .8), .5, .004), (shift(onset(['3-164592-A', '3-164595-A', '1-90797-A', '3-160119-A'][k], 0, .6, 90), .8), .4, .12), (thump(210, 70, .06), .5, 0), (puff(1000, 7000, .05, .2, s, .7), .25, .04)), 1.2), 4)
    put('plop', lambda k, s: crush(onset(['3-156907-A', '4-168155-A'][k], k, .5, 90), 1.1), 2)
    put('dig-sand', lambda k, s: crush(mixdown(1., (puff(700, 6500, .012, .085, s, .55), .9, 0), (onset(SN, k, .5), .6, .004), (puff(2200, 9000, .1, .13, s + 1, .9), .3, .09), (thump(130, 62, .05), .6, 0), (cut(smp(SHK, k), .1, .7), .15, .1)), 1.3))
    put('dig-rough', lambda k, s: crush(mixdown(.7, (onset(LG, k + 2, .5), .9, 0), (onset(G, k + 1, .4), .6, .01), (puff(1100, 6500, .02, .06, s, .85), .5, 0), (puff(300, 1700, .02, .05, s + 1, .6), .4, .03)), 1.2))
    def cup(k, s):
        r = R(s); L = []; t, gap, a = 0, .108, 1.
        for i in range(9): j = 1 + r.uniform(-.05, .05); L += [(cut(smp(CAJ, i), .025, 2.3 * j), .4 * a, t), (cut(smp(WB, i), .02, .62 * j), .35 * a, t), (modes([(472 * j, .62, .042), (958 * j, .55, .034), (1610 * j, .36, .021), (2740 * j, .2, .013)], .4, s + i), .75 * a, t), (puff(700, 6000, .0003, .0016, s + i), .6 * a, t)]; t += gap; gap *= .7; a *= .64
        return crush(mixdown(1.1, *L, (thump(190, 116, .05), .5, 0)), 1.2)
    put('cup', cup)
    put('lip', lambda k, s: crush(mixdown(.4, *[(mixdown(.2, (modes([(1010, .5, .017), (1760, .46, .014), (2890, .24, .01)], .15, s + i), .8, 0), (cut(smp(CLV, k), .01, .6), .5, 0)), a, t) for i, (t, a) in enumerate(((0, 1), (.038, .55), (.066, .3)))]), 1.2, .8))
    put('pin', lambda k, s: crush(mixdown(1.2, (cut(smp(BRK, k), .09, .75), .5, 0), (modes([(612, .4, .1), (1390, .46, .085), (2475, .34, .06), (3960, .2, .036)], .8, s), .6, 0), (cut(smp(TRI, k), .06, .5), .2, 0), *[(modes([(1390, .3, .02), (2475, .2, .015)], .1, s + i), .8 * np.exp(-i / 2.4), .03 * i + .003) for i in range(1, 8)]), 1.2))
    def whoosh(k, s): r = R(s); n = int(.62 * SR); t = np.arange(n) / n; y = r.standard_normal((n, 2)); a = bp(y, 250, 900); b = bp(y, 900, 2600); c = bp(y, 2600, 7000); f = np.exp(-((t - .62) / .17) ** 2); e = np.sin(np.pi * np.minimum(1, t * 1.02)) ** 2.4 * (.3 + .7 * t); return crush((a * (1 - .4 * f)[:, None] + b * f[:, None] * 1.2 + .8 * c * (f ** 3)[:, None]) * e[:, None], 1.1, .8)
    put('whoosh', whoosh)
    put('strike-poor', lambda k, s: crush(mixdown(.5, (cut(smp(COW, k), .02, .62), .4, 0), (cut(smp(SLAPC, k), .03, .7), .6, 0), (modes([(760, .5, .02), (1310, .34, .03), (1990, .24, .022), (410, .4, .016)], .3, s), .6, 0), (thump(150, 70, .045), .7, 0), (puff(120, 900, .004, .06, s, .5), .5, .003)), 1.4))
    put('pure', lambda k, s: crush(mixdown(1.4, (cut(smp(HAND, 0), .25, 2.0), .5, 0), (modes([(2093, .5, .12), (3136, .3, .1), (4186, .14, .07)], 1, s), .4, 0)), 1, .7), 1)
    # menus: small, dry, wooden and brass things
    put('tap', lambda k, s: crush(mixdown(.2, (cut(smp(WB, k + 3), .012, 1.1), 1, 0), (cut(smp(CAJ, k), .012, 2.2), .4, 0)), 1, .7), 3)
    put('back', lambda k, s: crush(mixdown(.2, (cut(smp(WB, k), .014, .74), 1, 0), (cut(smp(CAJ, k), .016, 1.6), .5, 0)), 1, .7), 2)
    put('swipe', lambda k, s: crush(mixdown(.35, (shift(whoosh(k, s), 2.1), 1, 0), (cut(smp(KIT['shD'], k), .05, 1.2), .3, .05)), 1, .5), 3)
    put('toggle', lambda k, s: crush(mixdown(.25, (cut(smp(CLV, 3), .01, 1.15), .7, 0), (cut(smp(WB, 2), .012, 1.4), .8, .045)), 1, .7), 1)
    put('club', lambda k, s: crush(mixdown(.4, (cut(smp(ANV, k), .03, 1.35), .5, 0), (cut(smp(CLV, k), .01, .95), .5, 0), (cut(smp(ANV, k + 1), .02, 1.6), .25, .05), (puff(1200, 6000, .02, .03, s, .5), .12, 0)), 1.1, .75), 3)
    put('count', lambda k, s: crush(mixdown(.4, (cut(smp(KIT['wood'], 0), .012, 1.5), .5, 0), (cut(smp(GL, 0), .06, 1.5), .35, 0)), 1, .6), 1)
    put('deny', lambda k, s: crush(mixdown(.4, (cut(smp(CAJ, 1), .03, .9), 1, 0), (cut(smp(CAJ, 1), .03, .8), .9, .11)), 1, .7), 1)
    put('confirm', lambda k, s: crush(mixdown(1.2, (cut(smp(H + 'Marimba/*_C4_*', 0), .2, 1.122), .8, 0), (cut(smp(H + 'Marimba/*_C4_*', 0), .25, 1.498 * 1.122), .8, .07), (cut(smp(WB, 0), .01, 1), .3, 0)), 1, .75), 1)
    put('equip', lambda k, s: crush(mixdown(.8, (cut(smp(KIT['shD'], 0), .06, .8), .3, 0), (cut(smp(ANV, 1), .05, 1.5), .5, .09), (cut(smp(CAJ, 1), .03, 1), .7, .09), (cut(smp(TRI, 1), .1, 1), .2, .1)), 1.2, .8), 1)
    put('coin', lambda k, s: crush(mixdown(.8, (cut(smp(GL, 0), .12, [1.5, 1.68, 2.0][k]), .8, 0), (cut(smp(TRI, k), .04, 1.2), .3, 0)), 1, .6), 3)
    sprite('world', S)
def sprite(name, S, q=6):
    at, idx, L = .02, {}, []
    for n, x in S.items(): idx[n] = [round(at, 4), round(len(x) / SR, 4)]; L.append((at, x)); at += len(x) / SR + .06
    d = np.zeros((int((at + .05) * SR), 2), 'float32'); [add(d, x, t, 1) for t, x in L]; save('sfx/' + name, d, q=q, mono=True); json.dump(idx, open(f'{OUT}/sfx/{name}.json', 'w'), separators=(',', ':'))
def strikes(kind): sprite('strike-' + kind, {f'{c}.{k}': strike(kind, c, k) for c in CLUB for k in range(3)})
def crowd(name, sec, ids, seed, env, l, extra=(), pre=lambda x: hp(x, 180)):
    r = R(seed); d = np.zeros((int(sec * SR), 2), 'float32')
    for i, (c, g, at, p, rate) in enumerate(ids): x = shift(norm(pre(clip(c)), -20), rate); x = x[:len(d)]; add(d, wet(pan(fade(x, .15, .6), p), NEAR) * .35 + pan(fade(x, .15, .6), p), at, g, False) if False else (add(d, pan(fade(x, .1, .7), p), at, g), add(d, wet(pan(fade(x, .1, .7), p), NEAR), at, g * .4))
    t = np.arange(len(d)) / SR; d *= np.interp(t, *env)[:, None].astype('float32'); save('crowd/' + name, limit(norm(d, l), .85), q=5)
def aww():
    r = R(5); sec = 2.6; n = int(sec * SR); d = np.zeros((n, 2), 'float32'); t = np.arange(n) / SR
    for v in range(46):
        f = r.uniform(105, 190) if r.random() < .6 else r.uniform(190, 330); off = r.uniform(0, .32); u = np.clip(t - off, 0, None); b = 1 + .12 * np.exp(-u / .12) - r.uniform(.16, .34) * np.minimum(1, u / 1.3); jit = np.interp(t, np.linspace(0, sec, 30), r.normal(0, .012, 30)); ph = np.cumsum(f * b * (1 + jit + .008 * np.sin(TAU * r.uniform(4, 6) * t)) / SR); saw = 2 * (ph % 1) - 1; y = lp((saw + .25 * r.standard_normal(n))[:, None], 1500, 1)[:, 0]
        k = r.uniform(.92, 1.12) * (1.08 if f > 190 else 1); y = sum(g * filt(y[:, None], 'bandpass', [fc * k * .88, fc * k * 1.12], 1)[:, 0] for fc, g in ((610, 1), (960, .7), (2500, .16), (3300, .08))); e = np.minimum(1, u / .1) * np.clip(1 - u / r.uniform(1.2, 2.1), 0, 1) ** 1.4; p = r.uniform(-.9, .9); d += (y * e * r.uniform(.3, 1))[:, None] * np.array([1 - p, 1 + p], 'float32') * .5
    x = np.zeros((int((sec + 1) * SR), 2), 'float32'); add(x, d, 0, .6); add(x, wet(d, FAR), 0, .5); used.clear(); save('crowd/aww', limit(norm(lp(x, 5200, 1), -23), .8), q=5)
JOBS = {**{'s-' + k: (lambda k=k: strikes(k)) for k in 'steel titanium wood copper carbon crystal thunder'.split()}, 'world': world, 'aww': aww,
 'clap': lambda: crowd('clap', 4.2, [('5-209989-A', .6, 0, -.5, 1), ('1-115921-A', .9, .1, .4, 1), ('3-149465-A', .5, .15, -.1, .97), ('1-104089-B', .35, .2, .7, 1.03)], 1, ([0, .25, 1.6, 4.1], [0, 1, .9, 0]), -22),
 'clap2': lambda: crowd('clap2', 4.6, [('4-205738-A', .5, 0, .4, 1), ('4-189836-A', .8, .1, -.4, 1), ('3-149465-A', .5, .1, .2, 1.03), ('5-221950-A', .4, .1, -.7, 1)], 2, ([0, .3, 2, 4.5], [0, 1, .85, 0]), -21),
 'cheer': lambda: crowd('cheer', 6, [('5-221567-A', 1, 0, -.35, 1), ('5-221568-A', .9, .15, .4, 1), ('4-189833-A', .7, .5, 0, 1), ('4-189832-B', .6, .9, .3, .97)], 3, ([0, .18, 2.6, 5.9], [.2, 1, .85, 0]), -19),
 'roar': lambda: crowd('roar', 9, [('5-221568-A', 1, 0, .4, .95), ('5-221567-A', 1, .1, -.45, 1.02), ('4-189830-A', .7, .3, .1, 1), ('5-249937-A', .8, .5, -.2, 1), ('5-262957-A', .7, 1.2, .3, 1), ('4-189832-A', .8, 3.2, -.3, 1), ('4-189833-A', .8, 3.8, .3, .98), ('5-221567-A', .6, 2.6, .5, .93)], 4, ([0, .15, 5, 8.9], [.3, 1, .8, 0]), -17)}
def run(k): JOBS[k]()
if __name__ == '__main__':
    with Pool(4) as p: p.map(run, sys.argv[1:] or list(JOBS), chunksize=1)
