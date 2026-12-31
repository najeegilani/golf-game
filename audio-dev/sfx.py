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
# the real golf shots under every set: how loud, how much of the made-up body is left, how far the pitch moves
CORE = dict(steel=(1.0, .3, .97), titanium=(1.05, .35, 1.04), carbon=(.9, .5, .86), wood=(.62, .75, .8), copper=(.62, .75, .9), thunder=(.75, .8, .82), crystal=(.55, .8, 1.06))
SHOT = dict(driver=['driver-1', 'driver-2', 'driver-3', 'driver-4'], wood=['wood-1', 'wood-2', 'driver-4'], iron=['iron-1', 'iron-2', 'iron-3', 'iron-4'], wedge=['wedge-2', 'wedge-3', 'wedge-1'], putter=[f'putter-{i}' for i in range(1, 9)])
HOLD = dict(driver=.11, wood=.1, iron=.075, wedge=.06, putter=.05)
def core(kind, club, k):  # the recording, its hiss dying with the hit instead of ending with the tape
    names = SHOT[club]; o = list(CORE).index(kind); x = real('strike/' + names[(k + o) % len(names)], 'hit'); x = hp(shift(x, CORE[kind][2] * (.93 if names[(k + o) % len(names)] == 'driver-4' and club == 'wood' else 1)), 70); t = np.arange(len(x)) / SR; h = HOLD[club]
    x = x * np.where(t < .012, 1, np.exp(-(t - .012) / h))[:, None]; a = lp(x, 3500, 1); w = np.exp(-t / (h * .8))[:, None]; return (x * w + a * (1 - w)).astype('float32')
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
    g, rest, _ = CORE[kind]; L = [(y, v * rest * (1 if i < 2 else 1.3), at) for i, (y, v, at) in enumerate(L)]; a = [(y, v * rest, at) for y, v, at in a]
    x = mixdown(1.4, (core(kind, club, k), g, 0), *L, *a); x = hp(x, 45); t = 1 + (t - 1) * (.35 if g >= .9 else .6); return tidy(crush(x, t, .92 if not putt else .8))
def hash_(s): import zlib; return zlib.crc32(s.encode()) % 100000
def clip_(i, at=0, n=2.): x = clip(i); s = int(at * SR); x = x[s:s + int(n * SR)]; return x / np.abs(x).max()
def onset(i, k, n=.35, lo=150, pre=.004, gap=.18):  # the k-th step or drop in a clip
    x = hp(clip(i), lo); m = np.abs(x).max(1); b = 240; e = m[:len(m) // b * b].reshape(-1, b).max(1); d = e[1:] / (e[:-1] + .02 * e.max()); o = []
    for j in np.argsort(-d * e[1:]):
        if all(abs(j - q) * b / SR > gap for q in o): o.append(j)
        if len(o) > 7: break
    o = [q for q in o if (q * b + n * SR) < len(x)] or [0]; s = max(0, o[k % len(o)] * b - int(pre * SR)); y = x[s:s + int(n * SR)]; return fade(y / np.abs(y).max(), .002, n * .4)
def onset_(x, k, n=.16):  # the k-th loudest knock of a recording
    m = np.abs(hp(x, 200)).max(1); o = []; m = m.copy()
    for _ in range(k + 1): i = int(np.argmax(m)); o.append(i); m[max(0, i - int(.05 * SR)):i + int(.05 * SR)] = 0
    i = max(0, o[k] - int(.002 * SR)); y = x[i:i + int(n * SR)]; t = np.arange(len(y)) / SR; return fade(y / np.abs(y).max() * np.exp(-t / .045)[:, None], .0005, .05).astype('float32')
def world():
    S = {}
    def put(n, f, c=3):
        for k in range(c): S[f'{n}.{k}'] = tidy(f(k, hash_(n) + k))
    G, LG, GR, SN, WD, DR = '4-218304-A', '4-194979-A', '4-117627-A', '3-94344-A', '4-198962-A', '5-243025-A'
    GROUND = {'land-fairway': (['turf-1', 'turf-2', 'dirt-1'], 1, .5), 'land-green': (['turf-2', 'dirt-1', 'turf-1'], 1.25, .6), 'land-rough': (['tallgrass-1', 'tallgrass-2', 'tallgrass-3', 'tallgrass-4'], 1.05, .45), 'land-bunker': (['sand-1', 'sand-2', 'sand-3'], 1.1, .6), 'land-path': (['rock-1', 'rock-2', 'rock-3'], 1.5, .7), 'land-rock': (['rock-2', 'rock-4', 'rock-3'], 1.1, .5), 'land-wood': (['wood-1', 'wood-2'], 1.1, .6), 'splash': (['water-2', 'water-4', 'water-3', 'water-1'], 1, .45), 'dig-sand': (['sand-4', 'sand-2', 'sand-1'], .85, .7), 'dig-rough': (['dirt-2', 'tallgrass-3', 'dirt-1'], .95, .6)}
    plain = put
    def put(n, f, c=3):  # the real surface on top, the layered body below
        if n not in GROUND: return plain(n, f, c)
        L, r, g = GROUND[n]
        def both(k, s): y = f(k, s); x = hp(shift(real('land/' + L[k % len(L)], 'hit'), r * (1 + .05 * (k // len(L)))), 60); return crush(mixdown(max(len(x), len(y)) / SR + .01, (x, .9, 0), (y, g, 0)), 1.15, .88)
        plain(n, both, c)
    put('land-fairway', lambda k, s: crush(mixdown(.5, (thump(170, 64, .034), 1, 0), (lp(cut(smp(CAJ, k), .045, .7), 700), .7, 0), (onset(G, k, .22), .4, .002), (puff(1800, 6500, .004, .03, s, .7), .15, .004)), 1.3))
    put('land-green', lambda k, s: crush(mixdown(.4, (thump(215, 88, .028), 1, 0), (lp(cut(smp(FD, k), .035, 1.2), 1100), .6, 0), (puff(260, 1700, .001, .018, s), .4, 0)), 1.2, .85))
    put('land-rough', lambda k, s: crush(mixdown(.6, (thump(140, 60, .03), .6, 0), (onset(LG, k, .4), .8, 0), (onset('4-117630-A', k, .35), .5, .003), (puff(900, 5200, .006, .05, s, .85), .4, 0)), 1.2))
    put('land-bunker', lambda k, s: crush(mixdown(.6, (thump(120, 54, .036), .8, 0), (puff(500, 4600, .003, .05, s, .4), .8, 0), (onset(SN, k, .3), .35, .004), (puff(2500, 8500, .04, .07, s + 1, .9), .16, .05)), 1.2))
    put('land-path', lambda k, s: crush(mixdown(.35, (cut(smp(CLV, k), .02, .8), .8, 0), (puff(1500, 10000, .0002, .001, s), .9, 0), (modes([(1780, .7, .012), (2930, .4, .011), (4480, .2, .009), (830, .5, .01)], .2, s), .6, 0), (onset(GR, k, .2), .15, .004)), 1.4))
    put('land-rock', lambda k, s: crush(mixdown(.45, (cut(smp(CLV, k + 1), .025, .55), .7, 0), (puff(1200, 9000, .0002, .0014, s), .8, 0), (modes([(1420, .6, .016), (2360, .45, .02), (3610, .26, .015), (620, .5, .012)], .3, s), .7, 0), (onset(DR, k, .3), .3, .01)), 1.4))
    put('land-wood', lambda k, s: crush(mixdown(.5, (cut(smp(LOG, k), .06, 1.1), .8, 0), (cut(smp(WB, k), .03, .55), .7, 0), (cut(smp(CAJ, k), .04, 1.3), .4, 0)), 1.2))
    put('trunk', lambda k, s: crush(mixdown(.8, (cut(smp(WB, k + 1), .04, .42 * (1 + .06 * k)), .9, 0), (cut(smp(LOG, k), .07, .85), .7, 0), (cut(smp(SLAPC, k), .03, .8), .5, 0), (thump(170, 92, .03), .4, 0), (onset('4-117630-A', k + 2, .4), .12, .06)), 1.4))
    def leaves(k, s):
        r = R(s); L = [(real('land/leaves-' + str(1 + s % 2), 'hit'), .8, 0)] + [(shift(onset(r.choice(['4-117630-A', LG, '3-94342-A']), int(r.integers(6)), .4), r.uniform(.9, 1.4)), r.uniform(.2, .8) * (1 - i / 14), r.uniform(0, .55) ** 1.2) for i in range(11)]; return crush(mixdown(1.2, *L, (puff(900, 6000, .02, .12, s, .8), .5, 0)), 1.1)
    put('leaves', leaves, 4)
    put('splash', lambda k, s: crush(mixdown(1.7, (onset(['1-50623-A', '3-164593-A', '3-164594-A', '5-241846-A'][k], 0, .9, 90), .9, 0), (shift(onset('4-174797-A', k, 1.1, 80), .8), .5, .004), (shift(onset(['3-164592-A', '3-164595-A', '1-90797-A', '3-160119-A'][k], 0, .6, 90), .8), .4, .12), (thump(210, 70, .06), .5, 0), (puff(1000, 7000, .05, .2, s, .7), .25, .04)), 1.2), 4)
    put('plop', lambda k, s: crush(onset(['3-156907-A', '4-168155-A'][k], k, .5, 90), 1.1), 2)
    put('dig-sand', lambda k, s: crush(mixdown(1., (puff(700, 6500, .012, .085, s, .55), .9, 0), (onset(SN, k, .5), .6, .004), (puff(2200, 9000, .1, .13, s + 1, .9), .3, .09), (thump(130, 62, .05), .6, 0), (cut(smp(SHK, k), .1, .7), .15, .1)), 1.3))
    put('dig-rough', lambda k, s: crush(mixdown(.7, (onset(LG, k + 2, .5), .9, 0), (onset(G, k + 1, .4), .6, .01), (puff(1100, 6500, .02, .06, s, .85), .5, 0), (puff(300, 1700, .02, .05, s + 1, .6), .4, .03)), 1.2))
    def cup(k, s):  # the knocks of a real ball in a real cup, set to the rhythm of one drop
        r = R(s); L = []; t, gap, a = 0, .118, 1.; B = [onset_(real(f'cup/drop-{n}'), i) for n in (1, 2, 3) for i in range(4)]; o = r.permutation(len(B))
        for i in range(8): j = 1 + r.uniform(-.04, .04); L += [(shift(B[o[i]], j), a, t), (modes([(472 * j, .62, .042), (958 * j, .55, .034), (1610 * j, .36, .021)], .4, s + i), .16 * a, t)]; t += gap; gap *= .73; a *= .68
        return crush(mixdown(1.1, *L, (thump(190, 116, .05), .3, 0)), 1.1)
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
def people(name, sec, parts, env, l, far=.3):  # (recording, gain, start in the mix, pan, pitch, start in the recording)
    d = np.zeros((int(sec * SR), 2), 'float32')
    for n, g, at, p, rate, frm in parts:
        x = real('crowd/' + n)[int(frm * SR):]; x = fade(shift(hp(norm(x, -20), 120), rate)[:max(1, int((sec - at) * SR))], .015, .3); add(d, pan(x, p), at, g); add(d, wet(pan(x, p * .6), NEAR), at, g * far)
    t = np.arange(len(d)) / SR; d *= np.interp(t, *env)[:, None].astype('float32'); save('crowd/' + name, limit(norm(d, l), .85), q=5)
JOBS = {**{'s-' + k: (lambda k=k: strikes(k)) for k in 'steel titanium wood copper carbon crystal thunder'.split()}, 'world': world,
 'clap': lambda: people('clap', 4.6, [('applause-2', 1, 0, -.25, 1, .55), ('applause-small-1', .5, .1, .5, 1, 0)], ([0, .3, 2, 4.5], [0, 1, .9, 0]), -22),
 'clap2': lambda: people('clap2', 4.2, [('applause-small-3', 1, 0, -.4, 1, 0), ('applause-small-5', .8, .15, .45, 1.02, 0), ('applause-small-2', .5, .3, 0, .97, 0)], ([0, .2, 1.8, 4.1], [0, 1, .85, 0]), -22),
 'cheer': lambda: people('cheer', 6.5, [('cheer-1', 1, 0, -.1, 1, .4), ('applause-1', .8, .2, .3, 1, .5), ('applause-3', .4, .5, -.5, 1, 1)], ([0, .2, 2.8, 6.4], [.1, 1, .85, 0]), -19),
 'roar': lambda: people('roar', 9.5, [('cheer-2', 1, 0, .1, 1, .5), ('cheer-1', .8, .15, -.4, .97, 1), ('applause-1', .6, .6, .45, 1, 0), ('applause-2', .6, 1.2, -.5, 1, .5)], ([0, .15, 5, 9.4], [.2, 1, .8, 0]), -17),
 'aww': lambda: people('aww', 2.9, [('aww-1', 1, 0, -.2, 1, 0), ('aww-2', .6, .06, .4, .97, 0)], ([0, .05, 1.4, 2.8], [.6, 1, .9, 0]), -22, .4),
 'aww2': lambda: people('aww2', 2.7, [('aww-3', 1, 0, .2, 1, 0), ('aww-1', .5, .1, -.5, 1.05, 0)], ([0, .05, 1.4, 2.6], [.6, 1, .9, 0]), -22, .4),
 'ooh': lambda: people('ooh', 3.2, [('ooh-1', 1, 0, -.1, 1, .1)], ([0, .08, 2, 3.1], [.3, 1, .9, 0]), -22),
 'ooh2': lambda: people('ooh2', 3.2, [('ooh-2', 1, 0, .1, 1, .05)], ([0, .08, 2, 3.1], [.3, 1, .9, 0]), -22),
 'gasp': lambda: people('gasp', 1.6, [('gasp-1', 1, 0, -.1, 1, 0), ('gasp-4', .4, .03, .5, 1, 0)], ([0, .02, 1, 1.5], [1, 1, .8, 0]), -23)}
def run(k): JOBS[k]()
if __name__ == '__main__':
    with Pool(4) as p: p.map(run, sys.argv[1:] or list(JOBS), chunksize=1)
