"""Field recordings from Freesound (the CC0 and CC-BY clips collected in ESC-50). Remembers which file used which clip, for the credits."""
from lib import *; import csv, json
FS = os.environ.get('GOLF_RECORDINGS', '/mnt/project-files/golf-game/assets-src/audio')  # golf strikes, cup and crowd, collected from Freesound
_src = {}
def _table():
    if _src: return _src
    for l in open(E + '/../LICENSE', encoding='utf8'):
        m = re.match(r'- \[(.+?)\.ogg\]: clip derived from (.+?) \((http\S+)\) by (.+?) \[(.+?)\]\s*$', l)
        if m: _src[m[1]] = dict(title=m[2], url=m[3].replace('http://www.', 'https://'), author=m[4], licence=m[5])
    for r in json.load(open(FS + '/credits.json')): _src['fs/' + r['files'].rsplit('.', 1)[0]] = dict(title=r['title'], url=r['url'], author=r['author'], licence=r['licence'], direct=True)
    return _src
used = set()
def clip(i):  # e.g. '3-155583-A'
    s = _table()[i]; assert s['licence'] in ('CC0', 'CC-BY'), (i, s); used.add(i); x = load(glob.glob(f'{E}/{i}-*.wav')[0]); m = np.abs(x).max(1) > 1e-4; k = np.where(m)[0]; return x[k[0]:k[-1] + 1]
def real(n, k=None, lead=.0006):  # one of the golf recordings, cut to start right at the hit
    s = _table()['fs/' + n]; assert s['licence'].startswith(('CC0', 'CC-BY-3', 'CC-BY-4')), (n, s); used.add('fs/' + n); x = load((glob.glob(f'{FS}/{n}.wav') + glob.glob(f'{FS}/{n}.flac'))[0]); m = np.abs(x).max(1)
    if k == 'hit': i = int(np.argmax(m > .4 * m.max())); x = fade(x[max(0, i - int(lead * SR)):], .0003, .02)
    return x / np.abs(x).max()
def save(name, x, **k):
    write(name, x, **k); d = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'used'); os.makedirs(d, exist_ok=True); json.dump(sorted(used), open(os.path.join(d, name.replace('/', '~') + '.json'), 'w')); used.clear()
def clean(x, lo=300, amount=1.0, floor=.06, pct=25):
    """takes away the steady hiss and rumble behind a call"""
    from scipy.signal import stft, istft; from scipy.ndimage import uniform_filter
    m = hp(x, lo, 4).mean(1); f, t, z = stft(m, SR, nperseg=2048, noverlap=1536); a = np.abs(z); n = np.percentile(a, pct, 1, keepdims=True) * 1.6 * amount; g = np.clip((uniform_filter(a, (3, 3)) - n) / (a.max() * 1e-3 + uniform_filter(a, (3, 3))), 0, 1) ** 1.3; g = np.maximum(g, floor)
    _, y = istft(z * g, SR, nperseg=2048, noverlap=1536); return np.repeat(y[:len(m), None].astype('float32'), 2, 1)
def norm(x, l=-23): return x * db(l - lufs(x))
def even(x, win=.8, amt=.7):  # evens out the level
    from scipy.ndimage import gaussian_filter1d
    b = 480; e = np.sqrt(gaussian_filter1d(np.array([(x[i:i + b] ** 2).mean() for i in range(0, len(x) - b, b)]), win * 100 / 2) + 1e-12); g = np.clip((np.median(e) / e) ** amt, .2, 5); return x * np.interp(np.arange(len(x)), np.arange(len(g)) * b, g)[:, None].astype('float32')
def tile(ids, sec, seed=1, xf=1.3, pre=lambda x: x, ev=.5):
    """a seamless stereo loop: left and right run through the clips in different orders"""
    r = np.random.default_rng(seed); L = int(sec * SR); out = np.zeros((L, 2), 'float32'); cl = [even(norm(pre(clip(i))[:, :1].repeat(2, 1)), amt=ev)[:, 0] for i in ids]
    for c in (0, 1):
        n = max(len(ids), int(np.ceil(sec / (np.mean([len(x) for x in cl]) / SR - xf)))); step = sec / n; order = []; 
        while len(order) < n: order += list(r.permutation(len(cl)))
        for k in range(n):
            x = cl[order[k]]; need = int((step + xf) * SR)
            if len(x) < need: x = np.concatenate([x, x[::-1]])
            x = x[:need].copy(); w = int(xf * SR); ramp = np.sin(np.linspace(0, np.pi / 2, w)); x[:w] *= ramp; x[-w:] *= ramp[::-1]
            s = int((k * step + c * step * .37) * SR) % L; i = np.arange(len(x)); np.add.at(out[:, c], (s + i) % L, x)
    m = out.mean(1, keepdims=True); return out * .75 + m * .35
FAR = room(1.7, 3500, .03, 4); NEAR = room(.9, 6000, .015, 5)
def place(d, x, at, p, dist, g=1., wrap=True):  # dist 0 near .. 1 far away
    y = x if dist < .05 else lp(x, 9000 * (1 - dist) + 1800, 1); add(d, pan(fade(y, .04, .15), p), at, g * (1 - .65 * dist), wrap); add(d, wet(pan(fade(y, .04, .15), p * .7), FAR), at, g * (.1 + .35 * dist), wrap)
