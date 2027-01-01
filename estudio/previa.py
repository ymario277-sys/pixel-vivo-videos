#!/usr/bin/env python3
"""Folhas de prévia: python3 estudio/previa.py <nome> [de] [ate] [sc=.3] [k=.12,.5,.9] [so=3,7,12 só estes planos] [pasta=b para rodar duas prévias sem uma apagar a outra] -> .trabalho/<nome>/previa/folha_*.jpg (3 momentos por plano)"""
import json, sys, os, subprocess, glob
from PIL import Image, ImageDraw
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); nome = sys.argv[1]; pos = [a for a in sys.argv[2:] if '=' not in a]; op = dict(a.split('=') for a in sys.argv[2:] if '=' in a); de, ate = (float(pos[0]) if pos else 0), (float(pos[1]) if len(pos) > 1 else 1e9)
D = f'{R}/.trabalho/{nome}'; os.makedirs(D, exist_ok=True); mod = f'/episodios/{nome}/cenas.js'; sc = op.get('sc', '.3'); so = {int(x) for x in op.get('so', '').split(',') if x}; ks = [float(x) for x in op.get('k', '.12,.5,.9').split(',')]
r = subprocess.run(['node', f'{R}/estudio/render.cjs', mod, D, f'info={D}/info{op.get("pasta", "")}.json'], capture_output=True, text=True); print(r.stdout.strip()[-600:])
if 'FALHA' in r.stdout or r.returncode: sys.exit(1)
I = json.load(open(f'{D}/info{op.get("pasta", "")}.json')); P = I['planos'] + [I['total']]; T = [(i, a + (b - a) * k) for i, (a, b) in enumerate(zip(P, P[1:])) for k in ks if b > de and a < ate and (not so or i in so)]
out = f'{D}/previa{op.get("pasta", "")}'; os.makedirs(out, exist_ok=True); subprocess.run(f'rm -f {out}/*.jpg {out}/p[0-3]/*.jpg', shell=True); L = [T[i::4] for i in range(4)]; idx = {round(t, 4): n for n, (_, t) in enumerate(T)}; ps = []
for w, q in enumerate(L):
    if q: ps.append((q, subprocess.Popen(['node', f'{R}/estudio/render.cjs', mod, f'{out}/p{w}', 'tempos=' + ','.join(f'{t:.4f}' for _, t in q), 'n=1', f'sc={sc}', 'q=.85'], stdout=subprocess.PIPE, text=True)))
F = {}
for w, (q, p) in enumerate(ps):
    o = p.communicate()[0].strip(); print(o[-900:])
    for j, (i, t) in enumerate(q):
        f = f'{out}/p{w}/{j:05d}.jpg'
        if os.path.exists(f): F[idx[round(t, 4)]] = (i, t, Image.open(f).convert('RGB'))
cw, ch = int(op.get('w', 236)), int(int(op.get('w', 236)) * 16 / 9); col = int(op.get('col', 9)); lin = int(op.get('lin', 3)); N = col * lin; k = sorted(F)
for s in range(0, len(k), N):
    g = k[s:s + N]; im = Image.new('RGB', (col * cw, -(-len(g) // col) * (ch + 16)), 'white'); d = ImageDraw.Draw(im)
    for j, n in enumerate(g):
        i, t, x = F[n]; a, b = (j % col) * cw, (j // col) * (ch + 16); im.paste(x.resize((cw - 4, ch), Image.LANCZOS), (a, b + 16)); d.text((a + 3, b + 2), f'#{i} {t:.2f}s', fill='black')
    im.save(f'{out}/folha_{s // N:02d}.jpg', quality=88)
print(len(k), 'quadros', sorted(glob.glob(f'{out}/folha_*.jpg')))
