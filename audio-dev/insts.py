from lib import *
S, W, B = O + '/Strings/', O + '/Woodwinds/', O + '/Brass/'; I = V + '/Idiophones/'
DEF = dict(
 piano=dict(pattern=V + '/Chordophones/Zithers/Grand Piano, Steinway B/Sus/*Close*', rel=.45, note=r'_([A-G]#?\d)_'),
 folk=dict(pattern=V + '/Chordophones/Composite Chordophones/Folk Harp/*Normal*', rel=.8),
 harp=dict(pattern=S + 'Harp/*.wav', rel=.9, layer=r'_(p|mp|mf|f|ff)\.', words=dict(p=1, mp=2, mf=2, f=3, ff=4)),
 strum=dict(pattern=V + '/Chordophones/Composite Chordophones/Strumstick/Finger/*Main*', rel=.5),
 bass=dict(pattern=S + 'Solo Contrabass/Pizz/*', rel=.2),
 violins=dict(pattern=S + 'Violin Section/susVib/*', rel=.6, att=.12, start=True, note=r'_([A-G]#?\d)_'),
 violas=dict(pattern=S + 'Viola Section/susvib/*', rel=.6, att=.12),
 cellos=dict(pattern=S + 'Cello Section/susvib/*', rel=.6, att=.1),
 vpizz=dict(pattern=S + 'Violin Section/Pizz/*', rel=.3), cpizz=dict(pattern=S + 'Cello Section/pizzT/*', rel=.3),
 flute=dict(pattern=W + 'Flute/susvib/*', rel=.18, att=.03), oboe=dict(pattern=W + 'Oboe/Vib/*', rel=.18, att=.03), clar=dict(pattern=W + 'Clarinet/susLong/*', rel=.2, att=.03),
 horn=dict(pattern=B + 'F Horn/sus/*', rel=.35, att=.03), trumpet=dict(pattern=B + 'Trumpet/sus/*', rel=.25, att=.01),
 marimba=dict(pattern=I + 'Struck Idiophones/Marimba/*', rel=.5, layer=r'_(soft|loud|med|hard)_', words=dict(soft=1, med=2, loud=3, hard=3)),
 vibes=dict(pattern=I + 'Struck Idiophones/Vibraphone/Soft Mallets/*', rel=.8), bowed=dict(pattern=I + 'Struck Idiophones/Vibraphone/Bowed/*', rel=1., att=.05),
 kalimba=dict(pattern=I + 'Plucked Idiophones/Kalimba, Kenya/*Normal*', rel=.5, note=r'_([A-G]#?\d)_'),
 glock=dict(note=r'_([A-G]#?\d)_', layer=r'glock_(soft|medium|loud)', words=dict(soft=1, medium=2, loud=3), pattern=I + 'Struck Idiophones/Glockenspiel/*', rel=.8), chimes=dict(pattern=I + 'Struck Idiophones/Hand Chimes/*', rel=.8),
 ocarina=dict(pattern=V + '/Aerophones/Edge-blown Aerophones/Ocarina, Typical/Sustains/**/*SusVib*', rel=.18, att=.02, note=r'_([A-G]#?\d)\.'),
)
OCT = {k: 1 for k in 'folk strum bass violins violas cellos vpizz cpizz flute oboe clar horn trumpet marimba vibes bowed kalimba glock chimes ocarina'.split()}  # these recordings are named an octave low
import json
_c = {}; _t = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tuning.json'); TUNE = json.load(open(_t)) if os.path.exists(_t) else {}  # how far each recording is off pitch, from stems.py tune
def get(n):
    if n not in _c:
        _c[n] = Inst(octave=OCT.get(n, 0), **DEF[n])
        _c[n].cents = {int(k): c for k, c in TUNE.get(n, {}).items()}
    return _c[n]
H = I + 'Struck Idiophones/'; M = V + '/Membranophones/Struck Membranophones/'
KIT = dict(shD=H + 'Shaker, Small/*HighFaster_Down*', shU=H + 'Shaker, Small/*HighFaster_Up*', shake=H + 'Shaker, Large/*Shake1*', cajB=H + 'Cajon/Cajon_hit1_mp*', cajS=H + 'Cajon/Cajon_hit3_mp*', cajG=H + 'Cajon/Cajon_hit3_p_*',
 fdL=M + 'Frame Drum/HDrumL_Hit_v2*', fdM=M + 'Frame Drum/HDrumL_HitMuted_v2*', fdS=M + 'Frame Drum/HDrumS_Hit_v2*', fdT=M + 'Frame Drum/HDrumS_HitMuted_v2*',
 coO=M + 'Conga/Conga_HitN_v2*', coM=M + 'Conga/Conga_HitFM_v1*', quO=M + 'Conga/Quinto_HitN_v2*', quM=M + 'Conga/Quinto_HitFM1_v1*', tuO=M + 'Conga/Tumba_HitN_v2*', boH=M + 'Bongos/BongoH_Hit1_v2*', boL=M + 'Bongos/BongoL_Hit1_v2*',
 bd=M + 'Bass Drum 1/*v3*', BD=M + 'Bass Drum 1/*v7*', tri=H + 'Triangles/Triangle1_Hit_v1*', triM=H + 'Triangles/Triangle1_HitFM_v1*', wood=H + 'Woodblock/wood_click_mp.wav', clv=H + 'Claves/Claves1_Hit_v1*', tamb=H + 'Tambourine 1/*Shake*', swell=H + 'Suspended Cymbal 1/susCymb1_cresc_2s.wav', swell4=H + 'Suspended Cymbal 1/susCymb1_cresc_4s.wav', cymb=H + 'Suspended Cymbal 1/susCymb1_hit_mp1.wav', crash=H + 'Clash Cymbals 1/cymbal_crash1_mf*',
 tree=H + 'Mark Trees/**/windchimes_asc1.wav', treeD=H + 'Mark Trees/**/windchimes_desc1.wav', bell=H + 'Bell Tree/**/BellTree_Stroke_1_Mid.wav', log=H + 'Slit Drum/LogDrumLo*v1*', logH=H + 'Slit Drum/LogDrumHi*v1*', cab=H + 'Cabasa/*Rub_v1*', hat=H + 'Hi-Hat Cymbal/HiHat_HitC_v1*', snr=M + 'Snare Drum, Modern 1/Snare2_rollNS_v2*')
_k = {}
def hit(d, name, at, g=1.0, p=0, wrap=True, r=1.0, dur=None):
    fs = sorted(glob.glob(KIT[name], recursive=True)) + sum([sorted(glob.glob(KIT[name].replace('/Triangles/', '/Triangles/**/')))], []) if name not in _k else _k[name]
    assert fs, name; _k[name] = fs; f = fs[int(at * 7919) % len(fs)]; x = load(f)
    x = x if name.startswith(('swell', 'tree', 'snr')) else trim(x)
    if dur: x = fade(x[:int(dur * SR)], .001, .08)
    pk = np.abs(x).max(); add(d, pan(shift(x, r), p), at, .55 * g / pk, wrap)
