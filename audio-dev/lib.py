"""Shared tools for the sound workshop: reads recordings, plays them as instruments, adds a room, masters and writes .ogg."""
import os, re, glob, subprocess, functools, sys
import numpy as np, soundfile as sf
from scipy.signal import fftconvolve, resample_poly, butter, sosfilt, sosfiltfilt
SR = 48000
HOME = os.environ.get('SAMPLES', '/home/claude')
V, O, E = HOME + '/sgossner/vcsl', HOME + '/sgossner/vsco-2-ce', HOME + '/karolpiczak/esc-50/audio'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'assets', 'audio')
NAMES = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
def midi(s):
    m = re.match(r'([A-G])([#b]?)(-?\d)$', s); return NAMES[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]] + 12 * (int(m[3]) + 1)
def db(x): return 10 ** (x / 20)
@functools.lru_cache(4000)
def load(path):
    x, sr = sf.read(path, dtype='float32', always_2d=True); x = x[:, :2]
    if x.shape[1] == 1: x = np.repeat(x, 2, 1)
    if sr != SR:
        from math import gcd; g = gcd(sr, SR); x = resample_poly(x, SR // g, sr // g, axis=0).astype('float32')
    return x
def trim(x, thr=0.004, pre=0.002):
    m = np.abs(x).max(1); k = m.max() * thr * 5; i = int(np.argmax(m > k)); return x[max(0, i - int(pre * SR)):]
def shift(x, ratio):  # play faster or slower
    if abs(ratio - 1) < 1e-5: return x
    n = int(len(x) / ratio); t = np.arange(n) * ratio; i = np.minimum(t.astype(int), len(x) - 3); f = (t - i)[:, None].astype('float32'); a = x[np.maximum(i - 1, 0)]; b = x[i]; c = x[i + 1]; d = x[i + 2]
    return b + 0.5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))  # cubic
def filt(x, kind, f, order=2): return sosfilt(butter(order, f, kind, fs=SR, output='sos'), x, axis=0).astype('float32')
def hp(x, f, o=2): return filt(x, 'highpass', f, o)
def lp(x, f, o=2): return filt(x, 'lowpass', f, o)
def bp(x, a, b, o=2): return filt(x, 'bandpass', [a, b], o)
def fade(x, a=0.003, b=0.02):
    x = x.copy(); n, m = min(len(x), int(a * SR)), min(len(x), int(b * SR))
    if n: x[:n] *= np.linspace(0, 1, n)[:, None]
    if m: x[-m:] *= (np.cos(np.linspace(0, np.pi, m)) * .5 + .5)[:, None]
    return x
def pan(x, p):  # keeps the stereo picture, leans it
    a = (p + 1) * np.pi / 4; l, r = np.cos(a) * 1.414, np.sin(a) * 1.414; return x * np.array([min(l, 1.3), min(r, 1.3)], 'float32')
def add(d, x, at, g=1.0, wrap=False):
    s = int(round(at * SR)); 
    if wrap:
        s %= len(d)
        while len(x): n = min(len(x), len(d) - s); d[s:s + n] += x[:n] * g; x = x[n:]; s = 0
        return
    if s < 0: x = x[-s:]; s = 0
    n = min(len(x), len(d) - s)
    if n > 0: d[s:s + n] += x[:n] * g
def room(sec, bright=6000, pre=0.012, seed=1, low=1.15):
    """a stereo hall: early reflections, then noise whose high notes die first"""
    r = np.random.default_rng(seed); n = int(sec * 1.4 * SR); t = np.arange(n) / SR; out = np.zeros((n, 2), 'float32')
    for a, b, k in [(80, 300, low), (300, 1200, 1.0), (1200, 3500, .78), (3500, 9000, .5)]:
        w = r.standard_normal((n, 2)); w = bp(w, a, b); w /= w.std(); out += w * np.exp(-6.9 * t / (sec * k))[:, None] * (1 if b <= bright else .55)
    out *= np.minimum(1, t / 0.03)[:, None]
    for i in range(14): out[int((pre + r.uniform(0, .06)) * SR), i % 2] += r.uniform(3, 9) * (1 - i / 20)
    out = np.concatenate([np.zeros((int(pre * SR), 2), 'float32'), hp(out, 120)]); return out / np.sqrt((out ** 2).sum(0).mean())
def wet(x, ir): return np.stack([fftconvolve(x[:, c], ir[:, c]) for c in (0, 1)], 1).astype('float32')
def rms(x): return float(np.sqrt(np.mean(x ** 2)) + 1e-12)
def limit(x, ceil=0.89, look=0.004, rel=0.12):
    m = np.abs(x).max(1); from scipy.ndimage import maximum_filter1d, uniform_filter1d
    w = int(look * SR); g = np.minimum(1, ceil / np.maximum(maximum_filter1d(m, 2 * w + 1), 1e-9))
    # slow recovery in blocks
    b = 64; k = np.exp(-b / (rel * SR)); gb = g[:len(g) // b * b].reshape(-1, b).min(1); o = np.empty_like(gb); s = 1.0
    for i, v in enumerate(gb): s = min(v, 1 - (1 - s) * k); o[i] = s
    g2 = np.interp(np.arange(len(x)), np.arange(len(o)) * b + b / 2, o); g2 = np.minimum(uniform_filter1d(g2, w), 1); return np.clip(x * g2[:, None], -ceil, ceil).astype('float32')
def lufs(x):  # integrated loudness, near enough to BS.1770
    from scipy.signal import lfilter
    y = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], x, axis=0); y = lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], y, axis=0)
    w = int(.4 * SR); h = w // 4
    p = np.array([(y[i:i + w] ** 2).mean(0).sum() for i in range(0, max(1, len(y) - w), h)]) + 1e-12; l = -.691 + 10 * np.log10(p); a = p[l > -70]; 
    if not len(a): return -70.
    k = -.691 + 10 * np.log10(a.mean()) - 10; b = p[l > max(k, -70)]; return float(-.691 + 10 * np.log10(b.mean()))
def write(name, x, q=6, mono=False, rate=SR):
    p = os.path.join(OUT, name + '.ogg'); os.makedirs(os.path.dirname(p), exist_ok=True); x = np.nan_to_num(x)
    if mono: x = x.mean(1, keepdims=True)
    r = subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', str(x.shape[1]), '-i', '-', '-ar', str(rate), *(['-c:a', 'libopus', '-b:a', '136k' if name.startswith('music/') else '120k', '-vbr', 'on', '-compression_level', '10'] if name.startswith(('music/', 'amb/')) else ['-c:a', 'libvorbis', '-q:a', str(q)]),  # long pieces as Opus: same quality, a third smaller
         '-map_metadata', '-1', p], input=x.astype('<f4').tobytes()); assert r.returncode == 0
    print(f'{name:28s} {len(x)/SR:6.1f}s {os.path.getsize(p)/1024:7.0f} KB  {lufs(x):6.1f} LUFS  peak {np.abs(x).max():.2f}', flush=True)

def pitch(x, near):  # measured frequency close to the expected note, in midi, searched over 3 octaves
    y = x[int(.12 * SR):int(.12 * SR) + 24000].mean(1); 
    if len(y) < 9000: return None
    n = 1 << 17; s = np.abs(np.fft.rfft(y * np.hanning(len(y)), n)); f = np.fft.rfftfreq(n, 1 / SR); best = None
    for m in np.arange(near - 24.5, near + 24.5, .05):
        h = 440 * 2 ** ((m - 69) / 12); 
        if h < 25: continue
        ks = [int(round(h * k * n / SR)) for k in range(1, 9)]; ks = [k for k in ks if k < len(s) - 2]
        v = sum(np.log(s[k - 1:k + 2].max() + 1e-6 * s.max()) for k in ks) / len(ks); half = [int(round(h * (k + .5) * n / SR)) for k in range(0, 6)]; half = [k for k in half if k < len(s) - 2]
        v -= .5 * sum(np.log(s[k - 1:k + 2].max() + 1e-6 * s.max()) for k in half) / len(half)
        if best is None or v > best[0]: best = (v, m)
    return best[1]

class Inst:
    """An instrument made of recordings: nearest recorded note, right loudness layer, alternating takes."""
    def __init__(s, pattern, octave=0, rel=0.25, note=r'_([A-G]#?-?\d)_', layer=r'_v[l]?(\d)', gain=1.0, att=0.0, maxlen=None, words=None, start=True):
        s.rel, s.gain, s.att, s.maxlen, s.k, s.start = rel, gain, att, maxlen, 0, start; s.map = {}
        for p in sorted(sum((glob.glob(q, recursive=True) for q in ([pattern] if isinstance(pattern, str) else pattern)), [])):
            b = os.path.basename(p); m = re.search(note, b); 
            if not m: continue
            v = re.search(layer, b); l = int(v[1]) if v and v[1].isdigit() else (words or {}).get(v[1], 1) if v else 1
            s.map.setdefault(midi(m[1]) + 12 * octave, {}).setdefault(l, []).append(p)
        assert s.map, pattern; s.keys = np.array(sorted(s.map)); s.lev = None
        ref = []; 
        for m in s.keys[len(s.keys) // 4: 3 * len(s.keys) // 4 + 1]: l = s.map[m]; x = trim(load(l[max(l)][0])); ref.append(rms(x[:int(.6 * SR)]))
        s.norm = 0.1 / float(np.median(ref))
    def play(s, d, at, m, dur, vel=.7, p=0, wrap=True, glide=None, even=0.6):
        k = int(s.keys[np.argmin(np.abs(s.keys - m))]); L = s.map[k]; ls = sorted(L); l = ls[min(len(ls) - 1, int(vel * len(ls)))]; s.k += 1; takes = L[l]
        x = load(takes[s.k % len(takes)]); x = trim(x) if s.start else x; n = int((dur + s.rel) * SR * 2 ** ((m - k) / 12) * 1.02) + 64; x = shift(x[:n], 2 ** ((m - k - getattr(s, 'cents', {}).get(k, 0) / 100) / 12)); n = min(len(x), int((dur + s.rel) * SR)); x = x[:n]
        # each layer is evened out so that vel decides loudness and the layer decides colour
        r = rms(x[:int(.5 * SR)]) * s.norm; g = (0.1 / r) ** even * s.norm * s.gain * (0.12 + 0.88 * vel ** 1.6)
        x = fade(x, max(.002, s.att), min(s.rel, n / SR * .5)); add(d, pan(x, p), at, g, wrap)
