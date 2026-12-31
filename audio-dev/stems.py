"""Balance check: loudness of every instrument against the whole piece, tuning of the recordings, clashes with the chords."""
import insts; from insts import *; from multiprocessing import Pool; import music as M
def bal(song):
    lev = {}; P = M.Piece; play = Inst.play; D = {}
    names = {}
    def rec(s, d, at, m, dur, vel=.7, p=0, wrap=True, **k):
        n = next(a for a, b in insts._c.items() if b is s); e = D.setdefault(n, np.zeros_like(d)); play(s, e, at, m, dur, vel, p, wrap); play(s, d, at, m, dur, vel, p, wrap)
    Inst.play = rec; h = M.hit
    def rh(d, name, at, *a, **k): e = D.setdefault('KIT', np.zeros_like(d)); h(e, name, at, *a, **k); h(d, name, at, *a, **k)
    M.hit = rh; mix = P.mix; out = {}
    def mx(s, *a, **k): x = sum(s.bus.values()); out['all'] = lufs(x); return x
    P.mix = mx; M.SONGS[song](); return song + ': ' + ' '.join(f'{n}{lufs(x) - out["all"]:+.0f}' for n, x in D.items())
def tune(n):
    i = get(n); r = []
    for k in i.keys:
        x = trim(load(i.map[k][max(i.map[k])][0])); y = x[int(.15 * SR):int(.15 * SR) + 40000].mean(1); N = 1 << 19; s = np.abs(np.fft.rfft(y * np.hanning(len(y)), N)); f0 = 440 * 2 ** ((k - 69) / 12); a, b = int(f0 * 2 ** (-.8 / 12) * N / SR), int(f0 * 2 ** (.8 / 12) * N / SR) + 1; r.append((k, round(1200 * np.log2((a + s[a:b].argmax()) * SR / N / f0))))
    i.cents = {int(k): int(c) for k, c in r if 4 < abs(c) < 75 and not (n == 'piano' and k < 46)}; return n, i.cents
    return n + ' cents ' + ' '.join(f'{k}:{c}' for k, c in r if abs(c) > 7)
if __name__ == '__main__':
    import json; what = sys.argv[1:]
    with Pool(4) as p:
        if what == ['tune']: json.dump(dict(p.map(tune, DEF)), open('tuning.json', 'w'), indent=0, sort_keys=True)
        else:
            for l in p.imap(bal, what or M.SONGS): print(l)
