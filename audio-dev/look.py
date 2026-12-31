"""Pictures of sound: python3 look.py out.png file.ogg ... (loudness curve and spectrogram)"""
import sys, subprocess
o, *f = sys.argv[1:]; a = ['ffmpeg', '-y', '-loglevel', 'error']; g = ''
for i, x in enumerate(f): a += ['-i', x]; g += f'[{i}]showspectrumpic=s=900x150:legend=0:scale=log:fscale=log:drange=90[s{i}];[{i}]showwavespic=s=900x60:colors=orange[w{i}];'
g += ''.join(f'[s{i}][w{i}]' for i in range(len(f))) + f'vstack=inputs={2*len(f)}' if len(f) * 2 > 1 else ''
g = g.replace('[s0][w0]', '', 0)
g2 = ''.join(p + ';' for p in g.split(';')[:-1]); pads = ''.join(f'[s{i}]format=rgb24[S{i}];[w{i}]format=rgb24[W{i}];' for i in range(len(f)))
subprocess.run(a + ['-filter_complex', g2 + pads + ''.join(f'[S{i}][W{i}]' for i in range(len(f))) + f'vstack=inputs={2*len(f)}', '-frames:v', '1', o], check=True)
