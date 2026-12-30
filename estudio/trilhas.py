#!/usr/bin/env python3
"""Trilhas de verdade (gravações em domínio público / CC0) guardadas em estudio/trilhas/*.opus, com catálogo em estudio/trilhas/catalogo.json.
Usar na mixagem: trilhas.faixa('coelho', dur, ini) -> estéreo float32 em 48 kHz, já no começo de um tempo forte.
Guardar uma nova (só domínio público ou CC0): python3 estudio/trilhas.py nova <arquivo> <apelido> "<título>" "<autor>" "<clima>" "<licença e origem>" "<frase da licença>" [segundo do começo]
Ver a lista: python3 estudio/trilhas.py"""
import json, os, subprocess, sys, numpy as np, soundfile as sf
SR = 48000; D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'trilhas'); CAT = f'{D}/catalogo.json'
def catalogo(): return json.load(open(CAT)) if os.path.exists(CAT) else {}
def nivel(x, p=480): m = x.mean(1); n = len(m) // p; return np.sqrt((m[:n * p].reshape(n, p) ** 2).mean(1)) + 1e-7   # a cada 10 ms
def ataques(x):
    """força do ataque a cada 10 ms (subida de energia em 4 faixas)"""
    m = x.mean(1); w, h = 1024, 480; k = (len(m) - w) // h; F = np.abs(np.fft.rfft(np.lib.stride_tricks.sliding_window_view(m, w)[::h][:k] * np.hanning(w))); L = np.log1p(200 * np.stack([F[:, a:b].mean(1) for a, b in ((1, 5), (5, 20), (20, 80), (80, 300))], 1)); return np.maximum(0, np.diff(L, axis=0, prepend=L[:1])).sum(1)
def gruda(x, s, folga=.45):
    """leva um instante (s) para o ataque mais forte por perto"""
    a = ataques(x[max(0, int((s - folga) * SR)):int((s + folga) * SR) + 2048]); return max(0, max(0, s - folga) + np.argmax(a) * .01 - .005) if len(a) else s
def faixa(nome, dur, ini=None):
    """trecho de `dur` segundos; se a gravação acabar antes, emenda com o começo dela"""
    x, sr = sf.read(f'{D}/{nome}.opus', dtype='float32', always_2d=True); assert sr == SR; x = np.repeat(x, 2, 1) if x.shape[1] == 1 else x
    a = 0 if not ini else gruda(x, ini % (len(x) / SR)); y = x[int(a * SR):]; n = int(dur * SR); c = int(.35 * SR)
    while len(y) < n + c: r = np.linspace(0, 1, c)[:, None]; y = np.concatenate([y[:-c], y[-c:] * (1 - r) + x[:c] * r, x[c:]])
    return y[:n + c].copy()
def nova(arq, nome, titulo, autor, clima, licenca, prova='', comeco=0, maximo=82):
    """guarda uma gravação: corta o silêncio, iguala o volume; `prova` = frase da licença que veio com o arquivo; `comeco` = segundo em que começa a parte boa"""
    x = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-ss', str(comeco), '-i', arq, '-ac', '2', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, np.float32).reshape(-1, 2); total = len(x) / SR
    e = nivel(x); forte = np.percentile(e, 85); a = int(np.argmax(e > forte * 10 ** (-30 / 20))) * 480; f = len(e) - int(np.argmax(e[::-1] > forte * 10 ** (-34 / 20))); x = x[max(0, a - 480):f * 480][:maximo * SR].copy()
    e = nivel(x); x *= .09 / np.percentile(e, 75); pk = np.abs(x).max(); x *= min(1, .84 / pk); k = min(240, len(x)); x[:k] *= np.linspace(0, 1, k)[:, None]
    p = subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-i', '-', '-map_metadata', '-1', '-metadata', f'title={titulo}', '-metadata', f'artist={autor}', '-metadata', f'copyright={licenca}', '-c:a', 'libopus', '-b:a', '104k', f'{D}/{nome}.opus'], input=x.tobytes(), capture_output=True); assert not p.returncode, p.stderr
    b = np.array([e[i:i + 200].mean() for i in range(0, len(e) - 100, 200)]); q = 20 * np.log10(b / np.percentile(b, 85)); cresce = [round(gruda(x, 2. * i), 1) for i in range(2, len(q)) if q[i] - q[max(0, i - 3):i].mean() > 2.6 and q[i] > -4]; cresce = [c for i, c in enumerate(cresce) if i == 0 or c - cresce[i - 1] > 5]
    return nome, dict(titulo=titulo, autor=autor, clima=clima, dur=round(len(x) / SR, 1), cresce=cresce[:4], licenca=licenca, prova=prova)
def guarda(c):
    c = dict(sorted(c.items())); json.dump(c, open(CAT, 'w'), ensure_ascii=False, indent=1)
    with open(f'{D}/LEIA.md', 'w') as f:
        f.write('# Trilhas do Pixel Vivo\n\nGravações reais em **domínio público / CC0**: podem ser usadas em qualquer vídeo, inclusive comercial, sem pagar e sem dar crédito. Guardamos título, autor e a frase da licença para o caso de alguma rede marcar a música por engano (é só contestar com estes dados).\n\n| Apelido | Música | Autor | Clima | Licença | Frase que veio no arquivo |\n|---|---|---|---|---|---|\n')
        f.writelines(f"| {n} | {d['titulo']} | {d['autor']} | {d['clima']} | {d['licenca']} | {d.get('prova', '')} |\n" for n, d in c.items())
if __name__ == '__main__':
    if len(sys.argv) > 2 and sys.argv[1] == 'nova': a = sys.argv[2:]; n, d = nova(*a[:7], comeco=float(a[7]) if len(a) > 7 else 0); c = catalogo(); c[n] = d; guarda(c); print(n, d)
    else: print('\n'.join(f"{n:12s} {d['dur']:4.0f}s  cresce em {d['cresce'] or '-'}  {d['clima']}  [{d['titulo']}, {d['autor']}]" for n, d in catalogo().items()))
