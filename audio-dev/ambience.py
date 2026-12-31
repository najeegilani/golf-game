"""The places: seamless recorded beds. python3 ambience.py"""
from clips import *; from multiprocessing import Pool
def birds(name, ids, sec, seed, n, dist=(.25, .95), lo=1200, l=-27, extra=None):
    r = np.random.default_rng(seed); d = np.zeros((int(sec * SR), 2), 'float32'); C = [norm(clean(clip(i), lo), -20) for i in ids]; seq = []
    while len(seq) < n: seq += list(r.permutation(len(C)))
    for k in range(n): x = C[seq[k]]; place(d, shift(x, r.uniform(.94, 1.05)), (k + r.uniform(0, .8)) * sec / n, r.uniform(-.9, .9), r.uniform(*dist))
    if extra is not None: extra(d, r, sec)
    save('amb/' + name, limit(norm(d, l), .8), q=5)
def bed(name, ids, sec, seed, pre=lambda x: x, l=-24, **k): save('amb/' + name, limit(norm(tile(ids, sec, seed, pre=pre, **k), l), .85), q=5)
soft = lambda x: lp(hp(x, 90), 5000, 1)
def cows(d, r, sec):
    B = [fade(trim(load(p))[:int(1.6 * SR)], .002, .5) for p in glob.glob(V + '/Idiophones/Struck Idiophones/Cowbells/*Normal*')]
    for i in range(26): t = r.uniform(0, sec); [place(d, shift(B[int(r.integers(len(B)))], r.uniform(.9, 1.35)), t + j * r.uniform(.16, .5), r.uniform(-.8, .8), .93, .16 * r.uniform(.3, 1)) for j in range(int(r.integers(1, 4)))]
JOBS = {
 'wind': lambda: bed('wind', ['1-51035-A', '1-51036-A', '3-136608-A', '1-47709-A', '4-163609-A'], 34, 1, pre=lambda x: hp(x, 110), l=-24, ev=.35),
 'gusts': lambda: bed('gusts', ['1-51037-A', '1-47709-A', '4-163609-B', '4-163608-B', '1-47714-A'], 34, 2, pre=lambda x: hp(x, 130), l=-24, ev=.2),
 'trees': lambda: bed('trees', ['3-136608-A', '1-69760-A', '1-51037-A'], 34, 3, pre=lambda x: hp(x, 260), l=-25, ev=.35),
 'desert': lambda: bed('desert', ['2-104952-A', '2-104952-B', '5-217186-A', '4-163609-A', '1-51035-A'], 38, 4, pre=lambda x: hp(x, 90), l=-24, ev=.3),
 'surf': lambda: bed('surf', ['2-125966-A', '2-133863-A', '5-208810-A', '5-208810-B', '4-195497-A', '4-195497-B', '5-219379-A', '5-219379-B', '4-182613-A'], 40, 5, pre=lambda x: hp(x, 70), l=-23, ev=.25, xf=1.6),
 'beach': lambda: bed('beach', ['1-43760-A', '4-167063-B', '4-167063-C', '1-61252-A', '2-133863-A', '3-187710-A'], 38, 6, pre=lambda x: hp(x, 90), l=-24, ev=.25, xf=1.4),
 'lake': lambda: bed('lake', ['1-39901-A', '1-39901-B', '5-200461-A', '5-200461-B'], 32, 7, pre=lambda x: lp(hp(x, 180), 6000, 1), l=-26, ev=.5),
 'stream': lambda: bed('stream', ['3-161500-A', '4-168868-A', '5-205589-A', '5-205589-B', '5-212730-A'], 30, 8, pre=lambda x: shift(lp(hp(x, 250), 7000, 1), .72), l=-26, ev=.8),
 'crickets': lambda: bed('crickets', ['3-155766-A', '4-195707-A', '4-202749-A', '5-216216-A', '3-129678-A'], 32, 9, pre=lambda x: hp(x, 2200, 4), l=-27, ev=.7),
 'cicadas': lambda: bed('cicadas', ['1-59102-A', '4-163697-A', '5-210540-A', '1-80841-A'], 32, 10, pre=lambda x: hp(x, 1800, 4), l=-28, ev=.7),
 'frogs': lambda: birds('frogs', ['1-15689-A', '3-102908-A', '3-71964-A', '2-52789-A', '5-187201-B', '4-99644-A', '1-31836-A'], 40, 11, 13, (.55, .98), 500, -29),
 'birds-links': lambda: birds('birds-links', ['3-155583-A', '3-155584-A', '2-108761-A', '5-243459-B', '3-155577-A', '4-223127-A'], 52, 12, 15),
 'birds-pines': lambda: birds('birds-pines', ['2-122616-A', '4-187769-B', '1-54918-A', '1-54918-B', '2-108760-A', '5-242491-A'], 52, 13, 15),
 'birds-mesa': lambda: birds('birds-mesa', ['3-181132-A', '5-242491-A', '4-182795-A', '3-156581-B'], 56, 14, 8, (.5, .98), l=-30),
 'birds-tropic': lambda: birds('birds-tropic', ['1-38559-A', '1-38560-A', '1-100038-A', '3-156581-A', '4-216211-A', '5-243459-A', '3-102908-A'], 52, 15, 18, (.3, .95), 700),
 'birds-alpine': lambda: birds('birds-alpine', ['5-243448-A', '5-243449-A', '5-243450-A', '4-187769-A', '1-54918-B'], 54, 16, 11, (.4, .98), l=-29, extra=cows),
 'birds-garden': lambda: birds('birds-garden', ['4-159609-A', '4-159609-B', '3-155579-A', '5-242490-A', '3-181132-A', '2-122616-A'], 52, 17, 14, (.3, .95)),
}
def run(k): JOBS[k]()
if __name__ == '__main__':
    with Pool(4) as p: p.map(run, sys.argv[1:] or list(JOBS), chunksize=1)
