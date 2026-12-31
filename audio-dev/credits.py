"""Writes src/assets/audio/credits.json from what each file was really made of."""
from clips import *
from clips import _table
T = _table(); rows = []; VC = 'https://github.com/sgossner/VCSL'; VS = 'https://github.com/sgossner/VSCO-2-CE'
LABEL = {'surf': 'Sea', 'beach': 'Beach', 'lake': 'Lake water', 'stream': 'Stream', 'wind': 'Light wind', 'gusts': 'Strong wind', 'trees': 'Wind in trees', 'desert': 'Desert wind', 'crickets': 'Crickets', 'place-links': 'The sea at the links', 'place-pines': 'Pine wood with birds', 'place-forest': 'Wind in the pines', 'place-mesa': 'Desert', 'place-tropic': 'Rainforest', 'place-alpine': 'Alpine meadow', 'place-garden': 'Garden', 'brook': 'Brook', 'cicadas': 'Cicadas', 'frogs': 'Frogs', 'clap': 'Applause', 'clap2': 'Applause 2', 'cheer': 'Cheering', 'roar': 'Big cheer', 'aww': 'Disappointed crowd', 'aww2': 'Disappointed crowd 2', 'ooh': 'Impressed crowd', 'ooh2': 'Impressed crowd 2', 'gasp': 'Gasp', 'world': 'Landings, trees, water, sand and menu sounds'}
for f in sorted(glob.glob(os.path.dirname(os.path.abspath(__file__)) + '/used/*.json')):
    n = os.path.basename(f)[:-5].replace('~', '/'); ids = json.load(open(f)); 
    if not os.path.exists(f'{OUT}/{n}.ogg') or not ids: continue
    S = {}; [S.setdefault(T[i]['url'], T[i]) for i in ids]; S = list(S.values()); b = n.split('/')[-1]; by = any(s['licence'].startswith('CC-BY') for s in S); extra = n.startswith('sfx') or b == 'birds-alpine'
    clean_ = lambda t: re.sub(r'\\u\w{4}|\\x\w\w', '', t)
    rows.append(dict(files=f'{n}.*', title=f"{LABEL.get(b, b.replace('birds-', 'Birds, ').replace('strike-', 'Club strikes, '))}. Mixed and edited from " + ', '.join(f'"{clean_(s["title"])}"' for s in S), author=', '.join(dict.fromkeys(clean_(s['author']) for s in S)) + (', Versilian Studios' if extra else ''), licence=('CC-BY-4.0' if any(s['licence'] == 'CC-BY-4.0' for s in S) else 'CC-BY-3.0') if by else 'CC0', url='https://freesound.org',
      how='Freesound recordings, CC0 or CC-BY only, some found through the ESC-50 collection: ' + '; '.join(f'{clean_(s["title"])} by {clean_(s["author"])} [{s["licence"]}] {s["url"]}' for s in S) + (f'; percussion from {VC} [CC0]' if extra else '') + '. Script: audio-dev/'))
rows += [dict(files='music/*', title='Music of Long Shadow Golf, played on the VCSL and VSCO 2 Community Edition instrument recordings', author='Najee and Claude; instruments by Versilian Studios and contributors', licence='CC0', url=VC, how=f'Composed and rendered by audio-dev/music.py. Instruments: {VC} and {VS}, both CC0'),
  dict(files='sting/*', title='Fanfares, played on the same instruments', author='Najee and Claude; instruments by Versilian Studios and contributors', licence='CC0', url=VS, how='Composed and rendered by audio-dev/stings.py'),
  dict(files='sfx/strike-*', title='Club strikes, layered from percussion recordings', author='Najee and Claude; percussion by Versilian Studios', licence='CC0', url=VC, how='audio-dev/sfx.py')]
json.dump(rows, open(OUT + '/credits.json', 'w'), indent=1, ensure_ascii=False); print(len(rows), 'credits', {r['licence'] for r in rows})
