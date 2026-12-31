"""A two-minute listen: pieces of the music with strikes, the cup, crowds and places between. python3 preview.py out.mp3"""
from lib import *; import json
def sp(sheet, k): i = json.load(open(f'{OUT}/sfx/{sheet}.json'))[k]; x = load(f'{OUT}/sfx/{sheet}.ogg'); return x[int(i[0] * SR):int((i[0] + i[1]) * SR)]
f = lambda n, a, l: fade(load(f'{OUT}/{n}.ogg')[int(a * SR):int((a + l) * SR)], .8, 1.5)
d = np.zeros((SR * 150, 2), 'float32'); t = 0; IR = room(1.1, 6000)
def hit(x, at, g): add(d, x, at, g); add(d, wet(x, IR), at, g * .2)
add(d, f('music/menu', 44, 26), t, .8); t += 25
for th, kind, a in (('links', 'steel', 48), ('pines', 'wood', 56), ('mesa', 'copper', 62), ('tropic', 'titanium', 54), ('alpine', 'crystal', 49), ('garden', 'carbon', 64)):
    add(d, f('amb/birds-' + th, 6, 17), t, 1.0); add(d, f({'links': 'amb/surf', 'tropic': 'amb/beach', 'mesa': 'amb/desert', 'alpine': 'amb/stream'}.get(th, 'amb/trees'), 3, 17), t, .55)
    hit(sp('world', 'whoosh.0'), t + 1.35, .3); hit(sp('strike-' + kind, 'driver.0'), t + 1.8, .55); hit(sp('world', 'land-fairway.1'), t + 3.6, .3); add(d, f('music/' + th, a, 13), t + 3.8, .7); t += 16
hit(sp('strike-steel', 'putter.0'), t + .3, .9); hit(sp('world', 'cup.0'), t + 1.7, .5); add(d, load(f'{OUT}/sting/ace.ogg'), t + 2.1, .7); add(d, load(f'{OUT}/crowd/roar.ogg'), t + 2.0, .5); t += 12
x = limit(d[:int(t * SR)], .89); subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-b:a', '192k', sys.argv[1]], input=x.tobytes(), check=True); print(round(t), 's', lufs(x), np.abs(x).max())
