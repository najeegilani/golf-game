"""The short musical answers: birdie, ace, unlock and so on. All grow from the same four notes, D A B F#."""
import music as MU; from music import *
def P(sec, seed, ir=(2.0, 8000)): return Piece(60, 1, max(1, int(sec)), seed=seed, tail=2.2, ir=ir)
def run(p, inst, notes, step, vel=.6, p0=0, at=0., hold=1.6, grow=.02, g=1., send=.3):
    inst_g(inst, g)
    for i, n in enumerate(notes.split()):
        if n != '-': p.note(inst, 0, at + i * step, midi(n), hold, vel + i * grow, p=p0 + .08 * (i % 3 - 1), send=send, loose=.003)
    inst_g(inst, 1)
def chord(p, insts, notes, at, dur, vel, g=1., send=.45): 
    for i, n in enumerate(notes.split()): k = insts[min(i, len(insts) - 1)]; inst_g(k, g); p.note(k, 0, at, midi(n), dur, vel, p=.3 - .15 * i, send=send, loose=.006); inst_g(k, 1)
ST = ('cellos', 'cellos', 'violas', 'violins', 'violins'); BR = ('horn', 'horn', 'trumpet', 'trumpet')
def holeIntro(): p = P(3, 1); run(p, 'harp', 'D3 A3 D4 F#4 A4 D5', .085, .5, -.1); chord(p, ST, 'D3 A3 F#4 A4', .3, 1.8, .3); p.one('tri', 0, .5, .06); return p, -20
def par(): p = P(2, 2); run(p, 'marimba', 'D5 F#5 A5', .095, .6, .1, g=.8); run(p, 'harp', 'D4 A4 D5', .06, .45, -.2, .19); return p, -20
def bogey(): p = P(2, 3); run(p, 'harp', 'D4 A3', .19, .45); run(p, 'cellos', 'D3', .1, .3, .1, .19, 1.0); return p, -23
def double(): p = P(2, 4); run(p, 'cpizz', 'D3 A2', .2, .5, g=1); run(p, 'clar', 'D4 A3', .2, .3, hold=.35, g=.7); return p, -23
def birdie(): p = P(3, 5); run(p, 'glock', 'D6 A6 B6 F#7', .09, .55, .2, g=1.1); run(p, 'marimba', 'D5 A5 B5 F#6', .09, .6, .05); run(p, 'flute', 'D5 A5 B5 F#6', .09, .5, hold=.12, g=.8); run(p, 'harp', 'D3 A3 D4 F#4 A4 D5', .04, .55, -.2, .36); chord(p, ST, 'D3 A3 F#4 A4 D5', .36, 1.6, .5); p.one('tri', 0, .36, .14, .3); return p, -18
def eagle():
    p = P(4, 6); run(p, 'harp', 'D4 E4 F#4 A4 B4 D5 E5 F#5 A5 B5 D6', .045, .5, -.2); run(p, 'trumpet', 'D4 A4 B4 F#5', .13, .55, .1, .1, .2); run(p, 'horn', 'D4 F#4 G4 A4', .13, .5, .25, .1, .2); chord(p, BR, 'D3 A3 F#4 D5', .64, 1.9, .6); chord(p, ST, 'D3 A3 F#4 D5 F#5', .64, 2.4, .65, 1.2); run(p, 'glock', 'D6 F#6 A6 D7', .1, .5, .3, .7); p.one('swell', 0, 0, .2, r=2.2); p.one('crash', 0, .64, .32); p.one('BD', 0, .64, .5); return p, -17
def ace():
    p = P(7, 7, (2.6, 8000)); p.one('swell', 0, 0, .3, r=1.8); run(p, 'harp', 'D3 F#3 A3 B3 D4 E4 F#4 A4 B4 D5 E5 F#5 A5 B5 D6', .05, .5, -.2)
    for ins, t, g in (('trumpet', 'D5 A4 B4 F#5', 1.2), ('horn', 'F#4 D4 G4 A4', 1.2), ('violins', 'D5 A4 B4 F#5', 1)):
        for i, (n, at, l) in enumerate(zip(t.split(), (1.0, 1.36, 1.54, 1.9), (.3, .15, .3, .9))): inst_g(ins, g); p.note(ins, 0, at, midi(n), l, .7, p=.2 if ins == 'horn' else -.1, send=.45, loose=.004); inst_g(ins, 1)
    chord(p, ST, 'G2 D3 B3 G4', 1.0, .85, .6, 1.2); chord(p, ST, 'D3 A3 F#4 D5 F#5', 1.9, 1.0, .6, 1.2); chord(p, ST, 'G2 D3 B3 D5 G5', 2.95, .95, .7, 1.2); chord(p, ST, 'A2 E3 C#4 E5 A5', 3.95, .7, .72, 1.2)
    for i, (n, at, l) in enumerate([('G5', 2.95, .45), ('F#5', 3.42, .22), ('E5', 3.66, .22), ('E5', 3.95, .3), ('A5', 4.3, .3), ('D5', 4.72, 2.2)]): inst_g('trumpet', 1.1); p.note('trumpet', 0, at, midi(n), l, .72, send=.45, loose=.004); inst_g('trumpet', 1)
    chord(p, ST, 'D2 D3 A3 F#5 D6', 4.72, 2.6, .8, 1.4); chord(p, BR, 'D3 A3 F#4 A4', 4.72, 2.3, .75, 1.2); run(p, 'glock', 'D7 A6 B6 F#7 D7', .12, .5, .3, 4.8); run(p, 'harp', 'D4 F#4 A4 D5 F#5 A5 D6', .05, .6, -.3, 4.72)
    for a, g in ((1.0, .35), (1.9, .4), (2.95, .4), (3.95, .4), (4.72, .8)): p.one('BD', 0, a, g)
    p.one('swell', 0, 3.4, .35, r=1.6); p.one('crash', 0, 4.72, .5); p.one('crash', 0, 1.0, .25); return p, -16
def star(): p = P(1, 8); run(p, 'glock', 'A6 D7', .075, .5, .2, g=1.2); run(p, 'harp', 'A5 D6', .075, .5); return p, -21
def unlock(): p = P(4, 9); run(p, 'harp', 'A3 D4 E4 F#4 A4 B4 D5 E5 F#5 A5', .05, .5, -.2); run(p, 'vibes', 'D5 A5 B5 F#6', .11, .6, .1, .5, g=1.2); run(p, 'chimes', 'D5 F#5', .02, .5, 0, .94, 2.); chord(p, ST, 'D3 A3 F#4 A4 D5', .5, 2.2, .5); p.one('tree', 0, 0, .22, .3); p.one('tri', 0, .94, .12); return p, -18
def record(): p = P(3, 10); run(p, 'trumpet', 'A4 D5 F#5', .14, .5, .1, 0, .2); run(p, 'marimba', 'A5 D6 F#6', .14, .6); chord(p, ST, 'D3 A3 F#4 A4 D5', .42, 1.8, .55); chord(p, BR, 'D3 A3', .42, 1.4, .5); run(p, 'glock', 'A6 D7', .1, .45, .3, .55); p.one('cymb', 0, .42, .2); return p, -18
def roundEnd():
    p = P(7, 11, (2.6, 7000)); run(p, 'harp', 'D3 A3 D4 F#4 A4 D5', .1, .5, -.2); run(p, 'harp', 'G2 D3 B3 D4 G4 B4', .1, .5, -.2, 1.3); run(p, 'harp', 'A2 E3 A3 C#4 E4 A4', .1, .5, -.2, 2.6); run(p, 'harp', 'D3 A3 D4 F#4 A4 D5 F#5 A5', .09, .55, -.2, 3.9); chord(p, ST, 'D3 A3 F#4', 0, 1.35, .4); chord(p, ST, 'G2 D3 B3 G4', 1.3, 1.35, .5); chord(p, ST, 'A2 E3 C#4 A4', 2.6, 1.35, .55); chord(p, ST, 'D3 A3 F#4 A4 D5', 3.9, 3., .6, 1.2)
    for n, a, l in (('D5', 0, .6), ('A4', .65, .3), ('B4', .97, .35), ('D5', 1.3, 1.2), ('E5', 2.6, .6), ('F#5', 3.25, .3), ('E5', 3.57, .3), ('D5', 3.9, 2.4)): inst_g('violins', 1.2); p.note('violins', 0, a, midi(n), l, .6, p=-.1, send=.45); inst_g('violins', 1); p.note('flute', 0, a, midi(n), l, .5, p=.15, send=.4)
    chord(p, ('horn',), 'F#4', 3.9, 2.2, .45); p.one('swell', 0, 2.2, .25, r=1.3); p.one('cymb', 0, 3.9, .2); p.one('bd', 0, 3.9, .4); return p, -18
def levelUp(): p = P(4, 12); run(p, 'marimba', 'D4 F#4 A4 D5 F#5 A5', .07, .6); run(p, 'horn', 'A3 D4', .21, .55, .2, 0, .25); chord(p, BR, 'D3 A3 F#4 D5', .44, 1.5, .6, 1.1); chord(p, ST, 'D3 A3 F#4 A4 F#5', .44, 2.2, .6, 1.1); run(p, 'glock', 'D6 F#6 A6 D7 F#7', .07, .5, .3, .5); p.one('swell', 0, 0, .2, r=3); p.one('crash', 0, .44, .28); p.one('BD', 0, .44, .5); p.one('tamb', 0, .44, .15); return p, -17
def reveal(): p = P(4, 13); p.one('swell4', 0, 0, .25, r=2.4); run(p, 'harp', 'D3 E3 F#3 A3 B3 D4 E4 F#4 A4 B4 D5 E5 F#5 A5 B5 D6', .1, .35, -.3, grow=.02); run(p, 'bowed', 'D5 A5', .05, .5, .2, 0, 1.6, g=.8); chord(p, ST, 'D3 A3 F#4 B4 E5', 1.66, 2.0, .55, 1.1); run(p, 'glock', 'F#6 B6 D7', .06, .5, .2, 1.66); p.one('tree', 0, 1.5, .25, .2); p.one('bd', 0, 1.66, .4); return p, -18
def claim(): p = P(2, 14); run(p, 'kalimba', 'D5 A5 B5 F#6', .06, .65, g=1.1); run(p, 'glock', 'D7', .1, .5, .2, .24); run(p, 'vpizz', 'D4 A4 D5', .06, .5, -.2, .18); return p, -19
def challenge(): p = P(4, 15); [p.one('fdL', 0, a, g) for a, g in ((0, .5), (.3, .3), (.45, .35), (.6, .6), (.9, .3), (1.05, .35), (1.2, .8))]; run(p, 'horn', 'D4 A3 B3 F#4', .3, .6, .1, 0, .28); chord(p, ST, 'D3 A3 D4 A4', 1.2, 1.6, .55); p.one('cymb', 0, 1.2, .2); return p, -18
ALL = {f.__name__: f for f in (holeIntro, par, bogey, double, birdie, eagle, ace, star, unlock, record, roundEnd, levelUp, reveal, claim, challenge)}
def go(n):
    p, l = ALL[n](); dry = sum(p.bus.values()); w = np.zeros_like(dry); add(w, wet(hp(sum(b * k for k, b in p.bus.items()), 180), p.ir), 0, .9); x = hp(dry + w, 32); x = x + .22 * hp(x, 6500, 1); m = np.abs(x).max(1); e = np.where(m > m.max() * 1e-3)[0]; x = x[:e[-1]]
    k = int(.4 * SR); pk = max(rms(x[i:i + k]) for i in range(0, max(1, len(x) - k), k // 4)); x = x * (db(l + 1.5) / pk); write('sting/' + n, fade(limit(x, .85), 0, .5), 6)
if __name__ == '__main__':
    with Pool(4) as pool: pool.map(go, sys.argv[1:] or list(ALL), chunksize=1)
