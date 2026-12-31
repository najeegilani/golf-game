"""The music of Long Shadow Golf, played by recorded instruments. python3 music.py [name ...]"""
from insts import *
from multiprocessing import Pool
Q = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'm7': [0, 3, 7, 10], 'maj7': [0, 4, 7, 11], 'maj9': [0, 4, 7, 11, 14], 'm9': [0, 3, 7, 10, 14], 'sus': [0, 5, 7], 'sus2': [0, 2, 7], '6': [0, 4, 7, 9], 'add9': [0, 4, 7, 14], '9': [0, 4, 7, 10, 14], '7sus': [0, 5, 7, 10], '69': [0, 4, 7, 9, 14]}
def ch(s):
    a, _, b = s.partition('/'); m = re.match(r'([A-G][#b]?)(.*)', a); r = midi(m[1] + '3') % 12; return r, Q[m[2]], midi((b or m[1]) + '3') % 12
class Piece:
    def __init__(s, bpm, beats, bars, trans=0, seed=1, loop=False, tail=7, ir=(2.4, 7000)):
        s.b, s.n, s.tr, s.loop = 60 / bpm, beats, trans, loop; s.len = bars * beats * s.b; s.r = np.random.default_rng(seed); s.L = int((s.len + tail) * SR); s.bus = {}; s.ir = room(ir[0], ir[1], seed=seed)
    def at(s, bar, beat=0): return (bar * s.n + beat) * s.b
    def d(s, send):
        if send not in s.bus: s.bus[send] = np.zeros((s.L, 2), 'float32')
        return s.bus[send]
    def note(s, inst, bar, beat, m, beats, vel, g=1., p=0., send=.25, loose=.008):
        get(inst).play(s.d(send), max(0, s.at(bar, beat) + s.r.normal(0, loose)) if not s.loop else s.at(bar, beat) + s.r.normal(0, loose), m + s.tr, beats * s.b, float(np.clip(vel + s.r.normal(0, .035), .05, 1)), p, s.loop); 
    def mel(s, inst, bar, text, vel=.6, g=1., p=0., send=.3, up=0, legato=1.04, late=.0):
        inst_g(inst, g); t = 0.0
        for bar_i, line in enumerate(text.split('|')):
            t = bar_i * s.n; toks = line.split()
            for i, k in enumerate(toks):
                n, _, l = k.partition('/'); l = float(l or 1)
                if n != '-':
                    shape = .04 * np.sin(np.pi * ((bar_i % 4) + t % s.n / s.n) / 4) + (.03 if t % s.n == 0 else 0)
                    s.note(inst, bar, t + late, midi(n) + up, l * legato, vel + shape, p=p, send=send)
                t += l
        inst_g(inst, 1)
    def arp(s, inst, bar, chords, pat, step=.5, vel=.45, lo=52, p=0., send=.25, g=1., hold=2.0, spread=.0, drop=0.0):
        inst_g(inst, g)
        for i, c in enumerate(chords):
            r, q, b = ch(c); pool = [m for m in range(lo, lo + 44) if (m - r) % 12 in {x % 12 for x in q}]; bassn = min((m for m in range(lo - 12, lo) if m % 12 == b), default=pool[0]); 
            for j, k in enumerate(pat):
                if k is None or (drop and j and s.r.random() < drop): continue
                m = bassn if k == 'b' else pool[k]; s.note(inst, bar + i, j * step, m, hold, vel + (.07 if j == 0 else 0) - (.04 if j % 2 else 0), p=p + spread * (j % 3 - 1), send=send)
        inst_g(inst, 1)
    def pads(s, bar, chords, insts=('cellos', 'violas', 'violins'), vel=.35, send=.45, g=1., lo=43, per=1, top=None):
        """string section with smooth voice leading"""
        prev = None; runs = []
        for c in chords:
            if runs and runs[-1][0] == c: runs[-1][1] += 1
            else: runs.append([c, 1])
        t = bar; cent = (lo + 7, lo + 14, lo + 19, lo + 24)
        for c, n in runs:
            r, q, b = ch(c); pcs = [(r + x) % 12 for x in q]; want = prev or cent; used = []; v = []
            order = [pcs[0], pcs[2], pcs[1], pcs[3] if len(pcs) > 3 else pcs[0]]
            for w, i in zip(want, range(4)):
                cand = [m for m in range(int(w) - 7, int(w) + 8) if m % 12 in pcs and m not in v and lo + 3 <= m <= lo + 34]
                cand.sort(key=lambda m: abs(m - w) + 5 * used.count(m % 12) + (.3 * abs(m - cent[i]))); v.append(cand[0]); used.append(cand[0] % 12)
            prev = sorted(v); bn = min(m for m in range(36, 48) if m % 12 == b)
            for m, ins, pp in zip([bn] + prev, [insts[0], insts[0], insts[1], insts[1], insts[-1]], [.3, .2, .05, -.1, -.35]):
                inst_g(ins, g * (.8 if m == bn else 1)); s.note(ins, t, -.06, m, n * s.n + .25, vel, p=pp, send=send, loose=.02); inst_g(ins, 1)
            t += n
    def bass(s, bar, chords, pat, vel=.5, g=1., send=.08):  # pat: [beat, degree, length]; degree 0 root, 1 fifth, 2 octave, 'n' step to the next root
        inst_g('bass', g)
        for i, c in enumerate(chords):
            r, q, b = ch(c); root = min(m for m in range(28, 40) if m % 12 == b); nx = ch(chords[(i + 1) % len(chords)])[2]
            for at, deg, l in pat:
                if deg == 'n': m = min((m for m in range(28, 41)), key=lambda m: abs(m - root) * .2 + (0 if m % 12 == nx else 9)); m = m - 2 if m > root else m + 2 if m < root else root + 7
                else: m = root + (0, 7, 12)[deg]
                s.note('bass', bar + i, at, m, l, vel, send=send)
        inst_g('bass', 1)
    def kit(s, bar, bars, pats, send=.12, g=1.):  # pats: name -> (string of steps, gain, pan, step length)
        for name, (pat, gg, p, step) in pats.items():
            pat = pat.replace(' ', '')
            for b in range(bars * s.n if False else 0): pass
            total = int(round(bars * s.n / step))
            for j in range(total):
                c = pat[j % len(pat)]
                if c != '.': hit(s.d(send), name, (bar * s.n + j * step) * s.b + s.r.normal(0, .004), g * gg * {'x': 1, 'o': .6, '-': .35}[c] * s.r.uniform(.85, 1.1), p, s.loop)
    def end(s, inst, chord, vel=.45):  # the last chord, rolled upwards and left to ring
        r, q, b = ch(chord); bar = round(s.len / s.b / s.n); pool = [m for m in range(48, 90) if (m - r) % 12 in {x % 12 for x in q}]
        for i, m in enumerate([min(m for m in range(36, 48) if m % 12 == b)] + pool[1:7]): s.note(inst, bar, i * .07 / s.b, m, 5 / s.b, vel + i * .015, p=-.2 + i * .06, send=.35)
        s.bass(bar, [chord], [(0, 0, 3 / s.b)], .4); s.pads(bar, [chord], vel=.24, g=.8)
    def one(s, name, bar, beat=0, g=1., p=0., send=.3, **k): hit(s.d(send), name, s.at(bar, beat), g, p, s.loop, **k)
    def mix(s, lo=-17.5, warm=1.0):
        dry = sum(s.bus.values()); w = np.zeros((s.L, 2), 'float32'); src = sum(b * k for k, b in s.bus.items()); y = wet(hp(src, 180), s.ir)
        add(w, y, 0, .9, s.loop); x = dry + w
        x = x if not s.loop else np.concatenate([x[-SR:], x, x[:SR]]); x = hp(x, 32); air = hp(x, 7000, 1); x = x + .18 * air + warm * .1 * lp(x, 220, 1); x = level(x)
        x = x * db(lo - lufs(x)); x = limit(x, .88); return x[SR:-SR] if s.loop else fade(x, .004, 1.8)
def level(x, ratio=.45, win=1.2):  # rides the volume so quiet passages stay audible on a phone
    from scipy.ndimage import gaussian_filter1d
    b = SR // 50; e = np.array([(x[i:i + b] ** 2).mean() for i in range(0, len(x) - b, b)]); l = 10 * np.log10(gaussian_filter1d(e, win * 50 / 2) + 1e-9); ref = np.percentile(l, 75); g = np.clip((ref - l) * ratio, -4, 7)
    return x * db(np.interp(np.arange(len(x)), np.arange(len(g)) * b + b / 2, g))[:, None].astype('float32')
def inst_g(n, g): get(n).gain = g * LEVEL.get(n, 1)
LEVEL = dict(piano=1.0, folk=.8, harp=.8, strum=.6, bass=1.3, violins=.42, violas=.42, cellos=.5, flute=.62, oboe=.5, clar=.55, horn=.6, trumpet=.4, marimba=1.0, vibes=1.15, bowed=.07, kalimba=.8, glock=.65, chimes=.8, ocarina=.45, vpizz=.7, cpizz=.8)

def menu():
    p = Piece(88, 4, 44, seed=3); A = 'D D/F# Gmaj9 Asus Bm7 G D/A A'.split(); A2 = 'D D/F# Gmaj9 Asus Bm7 G Asus D'.split(); B = 'G A/G F#m7 Bm7 Em9 A7 D Asus'.split(); I = 'Dadd9 Gmaj9 Dadd9 Asus'.split()
    mA = 'D5/1.5 A4/.5 B4 F#4|A4/3 -|B4/1.5 D5/.5 E5 D5|A4/1.5 B4/.5 E4/2|D5/1.5 A4/.5 B4 F#5|E5 D5 B4/2|A4 D5 F#4 E4|E4/3 -'; mE = 'D5/1.5 A4/.5 B4 F#4|A4/3 -|B4/1.5 D5/.5 E5 D5|A4/1.5 B4/.5 E4/2|D5/1.5 A4/.5 B4 F#5|E5 D5 B4 G4|A4/1.5 F#4/.5 E4 C#4|D4/3 -'
    mB = 'B4 D5 G5/2|E5/1.5 C#5/.5 A4/2|E5 F#5 A5/2|F#5/3 D5|G5/1.5 F#5/.5 E5 D5|E5/1.5 D5/.5 C#5 B4|D5/1.5 A4/.5 B4 F#4|A4/3 -'
    P1 = ['b', 1, 3, 2, 4, 3, 5, 3]; P2 = ['b', 2, 3, 4, 3, 2, 4, 3]
    p.arp('folk', 0, I, P1, vel=.42, lo=50, p=-.25); p.one('swell', 3, 1.2, .16)
    p.arp('folk', 4, A, P1, vel=.4, lo=50, p=-.25); p.mel('piano', 4, mA, .55, 1.0, .1); p.bass(4, A, [(0, 0, 3), (3, 1, 1)], .45); p.kit(4, 8, dict(shD=('x.x.x.x.', .10, .35, .5), shU=('.x.x.x.x', .06, .35, .5)))
    p.arp('folk', 12, A2, P2, vel=.44, lo=50, p=-.25); p.mel('flute', 12, mE, .6, 1.0, .12, .35); p.pads(12, A2, vel=.3); p.bass(12, A2, [(0, 0, 1.4), (1.5, 0, .5), (2, 1, 1), (3, 'n', 1)], .5); p.arp('piano', 12, A2, [None, None, 3, None, None, None, 5, None], vel=.34, lo=57, p=.2)
    G = dict(shD=('x.x.x.x.', .11, .35, .5), shU=('.x.x.x.x', .07, .35, .5), cajB=('x..o....', .34, 0, .5), cajG=('....x..-', .2, .05, .5)); p.kit(12, 8, G); p.one('swell', 19, 1.2, .2)
    p.pads(20, B, vel=.42, g=1.1); p.mel('violins', 20, mB, .62, 1.25, -.15, .4); p.mel('horn', 20, 'D4/4|C#4/4|C#4/4|D4/4|E4/4|C#4/2 E4/2|D4/2 F#4/2|E4/3 -', .4, .7, .25, .5); p.arp('folk', 20, B, P1, vel=.5, lo=50, p=-.3); p.arp('piano', 20, B, ['b', None, 3, 5, None, 4, 3, None], vel=.42, lo=52, p=.15); p.bass(20, B, [(0, 0, 1.4), (1.5, 0, .5), (2, 1, 1), (3, 'n', 1)], .58); p.kit(20, 8, G, g=1.15); p.one('tri', 20, 0, .1, .4); p.one('swell', 27, 1.2, .25)
    p.arp('folk', 28, A2, P2, vel=.48, lo=50, p=-.25); p.mel('flute', 28, mE, .6, .55, .15, .4, 12); p.mel('violins', 28, mE, .55, 1.0, -.2, .4); p.pads(28, A2, vel=.38); p.bass(28, A2, [(0, 0, 1.4), (1.5, 0, .5), (2, 1, 1), (3, 'n', 1)], .58); p.arp('piano', 28, A2, ['b', None, 3, 5, None, 4, 3, None], vel=.4, lo=52, p=.1); p.kit(28, 8, dict(G, tamb=('..x...x.', .06, -.4, .5)), g=1.1); p.mel('glock', 28, '-/4|- A5 D6 -|-/4|- E6 A5 -|-/4|- D6 G6 -|-/4|- A5 D6 F#6', .4, .6, .4, .5)
    p.arp('folk', 36, A, P1, vel=.4, lo=50, p=-.25); p.mel('oboe', 36, mA, .55, .9, .1, .35); p.bass(36, A, [(0, 0, 3), (3, 1, 1)], .42); p.pads(36, A, vel=.22, g=.8); p.kit(36, 6, dict(shD=('x.x.x.x.', .09, .35, .5), shU=('.x.x.x.x', .05, .35, .5)))
    p.end('folk', 'Dadd9'); return p.mix(-17)
def links():
    p = Piece(200, 6, 56, seed=5); p.b = .29; p.len = 56 * 6 * p.b; p.L = int((p.len + 7) * SR)  # counted in quavers, six to the bar
    A = 'G D/F# Em C G/B C Am7 D'.split(); A2 = 'G D/F# Em C G/B C D G'.split(); B = 'Em Bm C G Am Em C D'.split(); I = 'G Cadd9 G D'.split()
    mA = 'G4/2 A4 B4/2 D5|A4/2 B4 A4/3|E5/2 D5 B4/2 G4|C5/2 B4 G4/3|B4/2 D5 G5/2 E5|E5/2 D5 C5/3|C5/2 B4 A4/2 G4|A4/5 D4'; mE = 'G4/2 A4 B4/2 D5|A4/2 B4 A4/3|E5/2 D5 B4/2 G4|C5/2 B4 G4/3|B4/2 D5 G5/2 E5|E5/2 D5 C5/3|C5/2 B4 A4/2 F#4|G4/5 -'
    mB = 'G5/3 F#5/2 E5|F#5/2 D5 B4/3|E5/2 D5 C5/2 E5|D5/6|C5/2 D5 E5/3|G5/2 E5 B4/3|E5/2 D5 C5/2 A4|A4/3 D5/3'
    P = ['b', 2, 3, 4, 3, 2]; P2 = ['b', 3, 5, 4, 3, 5]; S = [0, None, 2, 3, None, 2]; k = dict(fdL=('x.....', .3, 0, 1), fdT=('...x.-', .16, .1, 1), shD=('x..x..', .07, .35, 1), shU=('..x..x', .05, .35, 1)); bs = [(0, 0, 3), (3, 1, 2.5)]
    p.arp('folk', 0, I, P, 1, .45, 50, -.2, hold=5)
    for bar, c, m, ins, u in [(4, A, mA, 'ocarina', 0), (12, A2, mE, 'flute', 0)]: p.arp('folk', bar, c, P, 1, .44, 50, -.2, hold=5); p.mel(ins, bar, m, .6, 1.1, .1, .4, u); p.bass(bar, c, bs, .42)
    p.arp('strum', 12, A2, S, 1, .4, 55, .35, hold=3); p.kit(12, 8, k); p.pads(12, A2, vel=.24)
    p.pads(20, B, vel=.4); p.mel('violins', 20, mB, .6, 1.2, -.15, .4); p.arp('folk', 20, B, P2, 1, .5, 50, -.25, hold=5); p.arp('strum', 20, B, S, 1, .44, 55, .35, hold=3); p.bass(20, B, bs, .52); p.kit(20, 8, k, g=1.2); p.one('swell', 19, 1.6, .2)
    p.mel('flute', 28, mE, .64, 1, .1, .4); p.mel('oboe', 28, mE.replace('5', '4x').replace('4', '4').replace('4x', '4') if False else 'B3/3 G4/3|F#4/6|G4/6|E4/3 E4/3|D4/3 G4/3|G4/3 E4/3|F#4/3 F#4/3|D4/5 -', .45, .8, .3, .4); p.arp('folk', 28, A2, P2, 1, .5, 50, -.25, hold=5); p.arp('strum', 28, A2, S, 1, .44, 55, .35, hold=3); p.pads(28, A2, vel=.34); p.bass(28, A2, bs, .52); p.kit(28, 8, dict(k, tri=('x...........', .06, -.4, 1)), g=1.2)
    p.arp('folk', 36, B, P, 1, .4, 50, -.2, hold=5); p.mel('cellos', 36, mB, .5, 1.3, .15, .4, -12); p.pads(36, B, vel=.2, g=.7); p.bass(36, B, [(0, 0, 5)], .4)
    p.arp('folk', 44, A2, P2, 1, .46, 50, -.2, hold=5); p.mel('ocarina', 44, mE, .55, 1, .1, .45); p.mel('glock', 44, '-/6|-/3 A5 D6 F#6|-/6|-/3 G5 C6 E6|-/6|-/3 G5 C6 E6|-/6|-/3 G5 B5 D6', .35, .5, .4, .5); p.bass(44, A2, bs, .42); p.kit(44, 6, k, g=.8); p.pads(44, A2, vel=.22)
    p.arp('folk', 52, I, P, 1, .4, 50, -.2, hold=5); p.pads(52, I, vel=.18, g=.7); p.end('folk', 'G'); return p.mix(-17.5)
def pines():
    p = Piece(69, 4, 36, trans=3, seed=7, ir=(3.2, 5000)); A = 'Cmaj9 Am9 Fmaj7 G6 Em7 Am9 Dm9 Gsus'.split(); A2 = 'Cmaj9 Am9 Fmaj7 G6 Em7 Am9 G7sus Cadd9'.split(); B = 'Fmaj7 G/F Em7 Am Dm7 Em7 Fmaj7 Gsus'.split(); I = 'Cmaj9 Fmaj7 Cmaj9 Gsus'.split()
    mA = 'E4/3 D4|C4/2 B3 G3|A3/3 C4|B3/2 D4/2|G4/3 E4|C4/2 E4/2|F4/2 E4 D4|D4/4'; mE = 'E4/3 D4|C4/2 B3 G3|A3/3 C4|B3/2 D4/2|G4/3 E4|C4/2 E4/2|F4/2 D4 B3|C4/4'; mB = 'A4 C5 E5/2|D5/3 B4|G4 B4 D5/2|C5/4|F4 A4 C5/2|B4/2 G4/2|A4/2 C5 E5|D5/4'
    P = ['b', 1, 3, 4, 5, 4, 3, 4]; P2 = ['b', None, 3, 4, None, 5, None, 4]
    p.arp('piano', 0, I, P, vel=.36, lo=52, hold=4); p.one('tree', 0, 2, .05, -.4)
    p.arp('piano', 4, A, P, vel=.38, lo=52, hold=4); p.mel('cellos', 4, mA, .55, 1.5, .1, .45); p.bass(4, A, [(0, 0, 3.6)], .36)
    p.arp('piano', 12, A2, P, vel=.42, lo=52, hold=4); p.mel('cellos', 12, mE, .6, 1.4, .15, .45); p.pads(12, A2, vel=.26, g=.9); p.mel('vibes', 12, '-/2 G5 B5|-/4|-/2 E5 A5|-/4|-/2 D5 B5|-/4|-/2 C5 F5|-/2 E5 G5', .4, .7, .4, .5); p.bass(12, A2, [(0, 0, 2.4), (2.5, 1, 1.4)], .42)
    k = dict(cajB=('x.....o.', .2, 0, .5), cab=('..x...x.', .07, .35, .5), triM=('....x...', .05, -.4, .5)); p.kit(12, 16, k)
    p.pads(20, B, vel=.36); p.mel('clar', 20, mB, .55, 1.1, -.1, .4); p.arp('piano', 20, B, P2, vel=.42, lo=52, hold=4); p.mel('horn', 20, 'C4/4|B3/4|B3/4|A3/4|A3/4|B3/4|C4/4|B3/2 D4/2', .32, .6, .3, .5); p.bass(20, B, [(0, 0, 2.4), (2.5, 1, 1.4)], .46); p.one('swell4', 26, 3.0, .14)
    p.arp('piano', 28, A2, P, vel=.42, lo=52, hold=4); p.mel('flute', 28, mE, .52, .9, -.1, .45, 12); p.mel('cellos', 28, mE, .5, 1.1, .15, .45); p.pads(28, A2, vel=.3); p.bass(28, A2, [(0, 0, 3.6)], .4); p.end('piano', 'Cadd9'); return p.mix(-18)
def mesa():
    p = Piece(94, 4, 44, seed=9, ir=(2.8, 5500)); A = 'Em G D A Cadd9 G D Em'.split(); B = 'Am Em C G Am C D 7'.replace(' 7', ' B7sus').split(); I = 'Em Em Dadd9 Em'.split()
    mA = 'B4/3 A4|G4 A4 B4/2|A4/3 F#4|E4/3 -|E4 G4 C5/2|B4/2 G4/2|F#4 G4 A4/2|E4/3 -'; mB = 'C5 B4 A4/2|B4/2 G4/2|E5 D5 C5/2|D5/2 B4/2|C5 D5 E5/2|G5/2 E5/2|F#5/2 E5 D5|B4/3 -'
    R = ['b', 1, 3, None, 2, 3, 1, 2]; R2 = ['b', None, 3, 2, 'b', 1, 3, 2]; k = dict(fdL=('x.....x...o.....', .42, 0, .25), fdM=('....x.......x..o', .24, .12, .25), shake=('..x...x...x...x.', .06, .4, .25), log=('...o......o.....', .12, -.4, .25)); bs = [(0, 0, 1.4), (1.5, 0, 1), (2.5, 1, .5), (3, 0, 1)]
    p.arp('strum', 0, I, R, vel=.5, lo=52, p=-.2); p.kit(2, 2, dict(fdL=('x.......o.......', .36, 0, .25)))
    p.arp('strum', 4, A, R, vel=.5, lo=52, p=-.2); p.kit(4, 8, k, g=.8); p.mel('clar', 4, mA, .55, 1.1, .15, .4); p.bass(4, A, [(0, 0, 3)], .45)
    p.arp('strum', 12, A, R2, vel=.54, lo=52, p=-.25); p.kit(12, 8, k); p.mel('horn', 12, mA, .6, 1.2, .1, .5); p.bass(12, A, bs, .5); p.pads(12, A, vel=.26); p.mel('vibes', 12, '-/4|-/2 D5 G5|-/4|-/2 E5 A5|-/4|-/2 D5 B5|-/4|-/2 G5 E5', .4, .6, .4, .5)
    p.one('swell', 19, 1.6, .22); p.pads(20, B, vel=.42); p.mel('violins', 20, mB, .62, 1.3, -.1, .42); p.arp('strum', 20, B, R2, vel=.56, lo=52, p=-.3); p.arp('piano', 20, B, ['b', None, None, 3, None, None, 4, None], vel=.44, lo=52, p=.2); p.kit(20, 8, dict(k, bd=('x...............', .3, 0, .25)), g=1.15); p.bass(20, B, bs, .56)
    p.one('swell', 27, 1.6, .25); p.pads(28, A, vel=.38); p.mel('trumpet', 28, mA, .5, 1.0, .1, .55); p.mel('horn', 28, 'G4/4|D4/4|F#4/4|C#4/4|G4/4|D4/4|F#4/4|B3/3 -', .4, .7, .3, .5); p.arp('strum', 28, A, R2, vel=.56, lo=52, p=-.3); p.kit(28, 8, dict(k, bd=('x...............', .3, 0, .25)), g=1.15); p.bass(28, A, bs, .56)
    p.arp('strum', 36, A, R, vel=.46, lo=52, p=-.2); p.mel('ocarina', 36, mA, .5, 1, .15, .5); p.bass(36, A, [(0, 0, 3)], .42); p.kit(36, 7, k, g=.7); p.pads(36, A, vel=.18, g=.7); p.end('strum', 'Em'); return p.mix(-17.5)
def tropic():
    p = Piece(108, 4, 48, seed=11, ir=(1.6, 8000)); A = 'C Am7 Dm7 G C Am7 F G'.split(); A2 = 'C Am7 Dm7 G C Am7 G7sus C'.split(); B = 'F G Em7 Am F G C C7'.split()
    mA = 'G4/.5 C5/.5 E5 D5/.5 C5/1.5|A4/.5 C5/.5 E5 D5/.5 C5/1.5|F5 E5/.5 D5 A4/1.5|B4/.5 D5/.5 G5 F5/.5 D5/1.5|E5 G5/.5 E5 C5/1.5|A5 G5/.5 E5 C5/1.5|A4/.5 C5/.5 F5 E5/.5 C5/1.5|D5/1.5 B4/.5 G4/2'; mE = mA.rsplit('|', 2)[0] + '|D5/.5 F5/.5 E5 D5/.5 B4/1.5|C5/3 -'
    mB = 'A4 C5 F5/1.5 E5/.5|D5/3 B4|G5 E5 B4/1.5 D5/.5|C5/3 A4|A5/1.5 G5/.5 F5 C5|B4 D5 G5/2|E5/1.5 D5/.5 C5 G4|E5/3 -'
    R = ['b', None, 3, 4, None, 3, None, 5]; R2 = [None, 3, None, 4, 5, None, 3, None]; bs = [(0, 0, 1.4), (1.5, 1, 1), (2.5, 0, .5), (3, 1, .9)]
    k = dict(shD=('x.x.x.x.x.x.x.x.', .09, .4, .25), shU=('.x.x.x.x.x.x.x.x', .06, .4, .25), coO=('......x.......xo', .3, -.3, .25), coM=('x.o.x.o.x.o.x.o.', .12, -.3, .25), quO=('...x......x.....', .22, .3, .25), tuO=('x.......x.......', .22, 0, .25), clv=('x..x..x...x.x...', .08, .2, .25))
    k0 = {a: k[a] for a in ('shD', 'shU', 'coM', 'tuO')}
    p.arp('marimba', 0, A[:4], R, vel=.5, lo=52, p=-.2, send=.15); p.kit(0, 4, {a: k[a] for a in ('shD', 'shU')})
    p.arp('marimba', 4, A, R, vel=.5, lo=52, p=-.2, send=.15); p.mel('kalimba', 4, mA, .65, 1.2, .2, .25, legato=1.6); p.bass(4, A, bs, .5); p.kit(4, 8, k0)
    p.arp('marimba', 12, A2, R, vel=.5, lo=52, p=-.25, send=.15); p.arp('strum', 12, A2, R2, vel=.45, lo=59, p=.35, send=.15, g=.8); p.mel('flute', 12, mE, .62, 1, .1, .28); p.bass(12, A2, bs, .54); p.kit(12, 8, k); p.pads(12, A2, vel=.18, g=.7)
    p.one('swell', 19, 2.2, .16); p.pads(20, B, vel=.34); p.mel('violins', 20, mB, .55, 1.0, -.15, .32); p.mel('vibes', 20, mB, .5, .5, .2, .3); p.arp('marimba', 20, B, R, vel=.52, lo=52, p=-.25, send=.15); p.bass(20, B, bs, .56); p.kit(20, 8, k, g=1.1)
    p.arp('marimba', 28, A2, R, vel=.52, lo=52, p=-.25, send=.15); p.arp('strum', 28, A2, R2, vel=.48, lo=59, p=.35, send=.15, g=.8); p.mel('flute', 28, mE, .64, 1, .1, .28); p.mel('kalimba', 28, mE, .6, 1, -.1, .25, legato=1.5); p.bass(28, A2, bs, .56); p.kit(28, 8, k, g=1.1); p.pads(28, A2, vel=.28, g=.8); p.mel('vpizz', 28, '-/.5 E5 G5/.5 -/2|-/.5 E5 A5/.5 -/2|-/.5 D5 F5/.5 -/2|-/.5 D5 G5/.5 -/2|-/.5 E5 G5/.5 -/2|-/.5 E5 A5/.5 -/2|-/.5 F5 G5/.5 -/2|-/4', .5, .7, -.4, .3)
    p.kit(36, 4, k, g=1.05); p.bass(36, A[:4], bs, .52); p.arp('marimba', 36, A[:4], ['b', 3, 4, 3, 5, 4, 3, 5], vel=.55, lo=52, p=-.1, send=.15); p.arp('kalimba', 36, A[:4], [None, 3, 5, None, 4, None, 6, None], vel=.5, lo=60, p=.3)
    p.arp('marimba', 40, A2, R, vel=.46, lo=52, p=-.2, send=.15); p.mel('ocarina', 40, mE, .5, .9, .15, .3); p.bass(40, A2, bs, .48); p.kit(40, 7, k0); p.end('marimba', 'C6'); return p.mix(-17)
def alpine():
    p = Piece(102, 3, 60, trans=-2, seed=13, ir=(3.0, 6500)); A = 'C G/B Am F C/G Dm7 Gsus G'.split(); A2 = 'C G/B Am F C/G Dm7 G C'.split(); B = 'Am Em F C Dm Am F G'.split(); I = 'C Cadd9 F G'.split()
    mA = 'G4/2 C5|D5/2 B4|C5/2 E5|A4/3|G4/2 C5|F5 E5 D5|C5/2 D5|D5/3'; mE = 'G4/2 C5|D5/2 B4|C5/2 E5|A4/3|G4/2 C5|F5 E5 D5|E5 D5 B4|C5/3'; mB = 'E5/2 C5|B4/2 G4|A4 C5 F5|E5/3|F5/2 D5|E5 C5 A4|A4 C5 F5|G5/3'
    P = ['b', 2, 3, 4, 5, 4]; P2 = ['b', 3, 5, 6, 5, 3]; bs = [(0, 0, 2), (2, 1, 1)]
    p.arp('harp', 0, I, P, vel=.5, lo=50, p=-.25, hold=3); p.pads(0, I, vel=.18, g=.7)
    p.arp('harp', 4, A, P, vel=.5, lo=50, p=-.25, hold=3); p.mel('horn', 4, mA, .5, 1.2, .15, .5); p.bass(4, A, [(0, 0, 2.6)], .42); p.pads(4, A, vel=.2, g=.8)
    p.arp('harp', 12, A2, P2, vel=.54, lo=50, p=-.25, hold=3); p.mel('flute', 12, mE, .6, 1, -.1, .4); p.mel('clar', 12, 'E4/3|D4/3|E4/3|C4/3|E4/3|F4/3|D4/3|E4/3', .4, .7, .2, .4); p.pads(12, A2, vel=.3); p.bass(12, A2, bs, .46); p.mel('glock', 12, '- G5 C6|- G5 D6|- A5 E6|- A5 C6|- G5 C6|- A5 D6|- G5 B5|- G5 C6', .35, .45, .4, .5)
    p.one('swell', 19, 0.3, .22); p.pads(20, B, vel=.44, g=1.1); p.mel('violins', 20, mB, .64, 1.35, -.15, .42); p.mel('horn', 20, 'C4/3|B3/3|C4/3|C4/3|D4/3|C4/3|C4/3|B3 D4 G4', .46, .8, .3, .5); p.arp('harp', 20, B, P2, vel=.56, lo=50, p=-.3, hold=3); p.bass(20, B, bs, .52); k = dict(bd=('x..', .3, 0, 1), tri=('x.....', .07, -.4, 1), cpz=('', 0, 0, 1)); k.pop('cpz'); p.kit(20, 8, k)
    p.one('swell', 27, 0.3, .3); p.one('cymb', 28, 0, .22); p.pads(28, A2, vel=.5, g=1.2); p.mel('horn', 28, mE, .66, 1.3, .15, .5); p.mel('trumpet', 28, mE, .5, .7, .05, .5); p.mel('violins', 28, mE, .6, 1.1, -.2, .42, 12); p.arp('harp', 28, A2, P2, vel=.6, lo=50, p=-.3, hold=3); p.bass(28, A2, bs, .6); p.kit(28, 8, dict(bd=('x..', .4, 0, 1), tamb=('.xx', .05, .4, 1)))
    p.arp('harp', 36, B, P, vel=.46, lo=50, p=-.25, hold=3); p.mel('oboe', 36, mB, .52, .95, .1, .42); p.pads(36, B, vel=.24, g=.8); p.bass(36, B, [(0, 0, 2.6)], .42)
    p.arp('harp', 44, A2, P2, vel=.5, lo=50, p=-.25, hold=3); p.mel('violins', 44, mE, .5, 1.1, -.15, .42); p.mel('chimes', 44, 'G5/3|G5/3|E5/3|C5/3|G5/3|A5/3|G5/3|E5/3', .4, .6, .35, .5); p.pads(44, A2, vel=.3); p.bass(44, A2, bs, .46)
    p.arp('harp', 52, A2, P, vel=.42, lo=50, p=-.25, hold=3); p.mel('horn', 52, mE, .4, 1, .15, .6); p.pads(52, A2, vel=.18, g=.7); p.end('harp', 'C'); return p.mix(-17.5)
def garden():
    p = Piece(76, 4, 40, trans=2, seed=17, ir=(3.0, 6000)); A = 'C69 Fmaj9 Am7 Gsus Fmaj9 Em7 Dm7 Gsus'.split(); A2 = 'C69 Fmaj9 Am7 Gsus Fmaj9 Em7 G7sus C69'.split(); B = 'Am7 Em7 Fmaj7 C Dm7 Am7 Fmaj7 Gsus'.split(); I = 'C69 Fmaj9 C69 Gsus'.split()
    mA = 'E5/1.5 G5/.5 A5/2|G5 E5 D5/2|C5/1.5 D5/.5 E5 A4|D5/4|A5/1.5 G5/.5 E5/2|G5 D5 E5/2|D5 E5/.5 C5/.5 A4/2|G4/2 D5/2'; mE = mA.rsplit('|', 2)[0] + '|D5 E5 G4/2|C5/4'; mB = 'A4 C5 E5/2|D5/3 B4|C5/1.5 D5/.5 A4/2|G4/4|A4 D5 F5 E5|E5/2 C5/2|C5 D5 E5 G5|D5/4'
    P = ['b', None, 2, 3, None, 4, 5, None]; P2 = ['b', 2, 3, 5, 4, 3, 5, 6]
    p.arp('harp', 0, I, P, vel=.48, lo=55, p=-.2, hold=4); p.one('treeD', 0, 0, .06, .4)
    p.arp('harp', 4, A, P, vel=.48, lo=55, p=-.2, hold=4); p.mel('flute', 4, mA, .54, 1, .1, .45); p.bass(4, A, [(0, 0, 3.6)], .34)
    k = dict(wood=('........x.....x.', .06, .4, .25), cab=('....x.......x...', .05, -.3, .25), log=('x.........o.....', .14, .1, .25))
    p.arp('harp', 12, A2, P2, vel=.5, lo=55, p=-.25, hold=4); p.mel('ocarina', 12, mE.replace('A5', 'A4x').replace('G5', 'G4x').replace('E5', 'E4x').replace('D5', 'D4x').replace('C5', 'C4x').replace('A4/', 'A3/').replace('A4|', 'A3|').replace('G4/', 'G3/').replace('4x', '4') if False else mE, .5, .9, .15, .45); p.pads(12, A2, vel=.24, g=.9); p.bass(12, A2, [(0, 0, 2.4), (2.5, 1, 1.4)], .4); p.kit(12, 8, k)
    p.pads(20, B, vel=.36); p.mel('oboe', 20, mB, .52, 1, -.1, .42); p.mel('chimes', 20, 'E5/2 C6/2|B5/2 G5/2|A5/2 E5/2|G5/2 E5/2|A5/2 F5/2|G5/2 E5/2|A5/2 E5/2|G5/2 D5/2', .4, .5, .35, .5); p.arp('harp', 20, B, P2, vel=.54, lo=52, p=-.25, hold=4); p.bass(20, B, [(0, 0, 2.4), (2.5, 1, 1.4)], .44); p.kit(20, 8, k, g=1.2)
    p.arp('harp', 28, A2, P2, vel=.52, lo=55, p=-.25, hold=4); p.mel('violins', 28, mE, .5, 1.1, -.15, .45); p.mel('flute', 28, 'C5/4|A4/4|C5/4|G4/4|C5/4|B4/4|A4/2 B4/2|E5/4', .42, .7, .25, .45); p.pads(28, A2, vel=.3); p.bass(28, A2, [(0, 0, 2.4), (2.5, 1, 1.4)], .42); p.kit(28, 8, k)
    p.arp('harp', 36, I, P, vel=.44, lo=55, p=-.2, hold=4); p.mel('bowed', 36, 'G5/4|E5/4|G5/4|D5/4', .5, .8, .2, .5); p.end('harp', 'C69'); return p.mix(-18)
SONGS = dict(menu=menu, links=links, pines=pines, mesa=mesa, tropic=tropic, alpine=alpine, garden=garden)
def go(n): x = SONGS[n](); write('music/' + n, x, 6)
if __name__ == '__main__':
    with Pool(4) as pool: pool.map(go, sys.argv[1:] or list(SONGS), chunksize=1)
