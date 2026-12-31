#!/usr/bin/env python3
"""Mixagem: python3 estudio/som.py <nome> -> .trabalho/<nome>/mix.wav
Música: {faixa: 'coelho', ini?: segundo da gravação} toca uma gravação de estudio/trilhas (sem ini, a mesma faixa continua de onde parou); {tema: 'festa'} toca um tema sintetizado.
Lê .trabalho/<nome>/info.json (efeitos e trechos de música marcados em cenas.js) e as vozes de tempo.py. A música abaixa sozinha quando alguém fala."""
import json, sys, os, glob, re, subprocess, zlib, numpy as np, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from scipy.signal import butter, sosfiltfilt
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, f'{R}/estudio')
import musicas, sons, trilhas
from musicas import SR, filtro
def segue(x, sobe, desce, passo=48):
    """envelope com ataque e soltura (s), calculado a 1 kHz"""
    e = np.sqrt(np.add.reduceat(x ** 2, np.arange(0, len(x), passo)) / passo); a, d = np.exp(-passo / SR / sobe), np.exp(-passo / SR / desce); y = np.empty_like(e); v = 0.
    for i, q in enumerate(e): v = q + (v - q) * (a if q > v else d); y[i] = v
    return np.interp(np.arange(len(x)), np.arange(len(e)) * passo, y)
def nivela(x, alvo=-23, forca=.62, maximo=12):
    """levanta sozinha a fala que saiu baixinha (fim de frase, sussurro), sem mexer no silêncio"""
    e = 20 * np.log10(segue(x, .02, .22) + 1e-7); g = np.clip((alvo - e) * forca, 0, maximo) * np.clip((e + 60) / 12, 0, 1); return x * 10 ** (uniform_filter1d(g, int(.06 * SR)) / 20)
def voz(x):
    x = nivela(filtro(x, 'high', 85)); x = x + .32 * filtro(x, 'band', (2600, 6200), 1) - .10 * filtro(x, 'band', (220, 420), 1); e = segue(x, .004, .11); lim = 10 ** (-21 / 20); g = np.where(e > lim, (np.maximum(e, 1e-6) / lim) ** (1 / 2.6 - 1), 1); return x * g * 1.35
def forca(y): z = filtro(filtro(y.mean(1), 'high', 110), 'low', 9000); b = np.sqrt(np.convolve(z ** 2, np.ones(4800) / 4800, 'same')); return np.percentile(b, 75) + 1e-6
def limita(x, teto=.74):
    n = int(.0035 * SR); p = maximum_filter1d(np.abs(x).max(1), 2 * n + 1); g = np.minimum(1, teto / np.maximum(p, 1e-9)); return x * uniform_filter1d(g, n)[:, None]
def lufs(arq): t = subprocess.run(['ffmpeg', '-hide_banner', '-nostats', '-i', arq, '-af', 'ebur128=peak=true', '-f', 'null', '-'], capture_output=True, text=True).stderr; u = t[t.rindex('Summary'):]; f = lambda k: float(re.search(k + r':\s+(-?[\d.]+|-inf)', u)[1]); return f('I'), f('LRA'), f('Peak')
def faixa_fala(x): return sosfiltfilt(butter(1, (380, 3800), 'band', fs=SR, output='sos'), x, axis=0)
def abafadas(nome, V, M, E, minimo=6):
    """avisa quais palavras ficam cobertas por música e efeitos (compara só a faixa da fala, 300 a 4000 Hz, no miolo de cada palavra)"""
    arq = f'{R}/episodios/{nome}/linha.json'
    if not os.path.exists(arq): return
    q = int(.02 * SR); v, m, e = [(lambda y: np.add.reduceat(y ** 2, np.arange(0, len(y), q)) / q + 1e-12)(filtro(x, 'band', (300, 4000), 2)) for x in (V, M, E)]; L = []
    for w, a, b, _ in json.load(open(arq))['palavras']:
        i, j = int(a / .02), max(int(b / .02), int(a / .02) + 4); x = v[i:j]; k = x >= np.percentile(x, 50)  # metade mais forte da palavra
        d = 10 * np.log10(x[k].mean() / (m[i:j][k].mean() + e[i:j][k].mean()))
        if d < minimo: L.append(f'{w} {a:.2f}s ({d:+.0f} dB, {"efeito" if e[i:j][k].mean() > m[i:j][k].mean() else "música"})')
    print('palavras cobertas: ' + (', '.join(L) or 'nenhuma'))
def main(nome):
    P = f'{R}/.trabalho/{nome}'; I = json.load(open(f'{P}/info.json')); N = int(I['total'] * SR); t = np.arange(N) / SR; semente = zlib.crc32(nome.encode()) % 997; tom0 = [0, 2, -2, 1, -1, 3, -3][semente % 7]
    V = np.zeros(N, np.float32)
    arq = f'{R}/episodios/{nome}/linha.json'; frases = json.load(open(arq))['trechos'] if os.path.exists(arq) else []
    for f in sorted(glob.glob(f'{P}/voz_*.wav')):
        x = voz(sf.read(f, dtype='float32')[0][:N]); quem = os.path.basename(f)[4:-4]
        for q, a, b in frases:  # aproxima o volume de uma frase para outra (70% do caminho), para ninguém ficar baixo demais
            if q == quem and b - a > .15: i, j = int(a * SR), int(b * SR); z = filtro(x[i:j], 'band', (200, 5000), 2); n = np.sqrt(np.convolve(z ** 2, np.ones(4800) / 4800, 'same')); x[i:j] *= 10 ** (np.clip((-21.5 - 20 * np.log10(np.percentile(n, 80) + 1e-7)) * .7, -3, 6) / 20)
        V[:len(x)] += x.astype(np.float32)
    env = np.clip(segue(V, .03, .30) / 10 ** (-24 / 20), 0, 1)
    M = np.zeros((N, 2), np.float32); L = I['musica']
    pos = {}
    for m in L:  # gravação repetida continua de onde parou
        if 'faixa' in m: m['ini'] = m.get('ini', pos.get(m['faixa'], 0)); pos[m['faixa']] = m['ini'] + m['ate'] - m['de']
    with ThreadPoolExecutor(4) as ex: Y = list(ex.map(lambda m: trilhas.faixa(m['faixa'], m['ate'] - m['de'] + 1.4, m['ini']) if 'faixa' in m else musicas.tema(m['tema'], m['ate'] - m['de'], m.get('sem', semente), m.get('tom', tom0)), L))
    for m, y in zip(L, Y):
        n = int((m['ate'] - m['de']) * SR); y = y * (10 ** (-27 / 20) / forca(y[:n])) * m.get('vol', 1); a = int(m['de'] * SR); k = int(m.get('entra', .012) * SR); y[:k] *= np.linspace(0, 1, k)[:, None]; fim = m.get('fim', 'some')
        if fim == 'freio': d = int(.42 * SR); u = np.arange(d) / d; pos = n + np.cumsum(1 - u); pos = np.minimum(pos, len(y) - 2); c = np.stack([np.interp(pos, np.arange(len(y)), y[:, i]) for i in (0, 1)], 1) * (1 - u ** 2)[:, None]; y = np.concatenate([y[:n], c])
        else: d = min(len(y) - n, int({'some': .30, 'corta': .03, 'longo': 1.6}[fim] * SR)); y = y[:n + d].copy(); y[n:] *= np.linspace(1, 0, d)[:, None] ** 1.5
        b = min(N, a + len(y)); M[a:b] += y[:b - a]
    E = np.zeros((N, 2), np.float32); conta = {}
    for s in I['sons']:
        k = conta.get(s['n'], 0); conta[s['n']] = k + 1; x = sons.som(s['n'], k) * s['v'] * .58; p = s.get('x', 0) or 0; a = int(max(0, s['t']) * SR); b = min(N, a + len(x))
        if b > a: E[a:b] += x[:b - a] * np.array([min(1, 1 - p), min(1, 1 + p)], np.float32)
    duck = 10 ** (-12 * env / 20); duckE = 10 ** (-4.5 * env / 20)
    for Z, dB in ((M, 3), (E, 9)): Z -= (faixa_fala(Z) * (1 - 10 ** (-dB * env / 20))[:, None]).astype(np.float32)  # abre espaço só na faixa da voz: graves e brilho ficam
    X = V[:, None] * np.array([1, 1], np.float32) + M * duck[:, None] + E * duckE[:, None]; X = filtro(X, 'high', 28)
    fala = env > .6; q = lambda z: 20 * np.log10(np.sqrt((z[fala] ** 2).mean()) + 1e-9); print(f'na fala: voz {q(V):.1f} dB | música {q((M * duck[:, None]).mean(1)):.1f} dB | efeitos {q((E * duckE[:, None]).mean(1)):.1f} dB')
    abafadas(nome, V, (M * duck[:, None]).mean(1), (E * duckE[:, None]).mean(1))
    sf.write(f'{P}/bruto.wav', X.astype(np.float32), SR, subtype='FLOAT'); g = 10 ** ((-14 - lufs(f'{P}/bruto.wav')[0]) / 20)
    for _ in range(3):  # o limitador tira um pouco de volume: compensa
        y = limita(X * g); sf.write(f'{P}/mix.wav', y.astype(np.float32), SR, subtype='FLOAT'); i, lra, pk = lufs(f'{P}/mix.wav')
        if abs(i + 14) < .25: break
        g *= 10 ** ((-14 - i) / 20)
    os.remove(f'{P}/bruto.wav'); print(f'mix: {i:.1f} LUFS, variação {lra:.1f}, pico {pk:.1f} dBTP, {N / SR:.2f} s')
if __name__ == '__main__': main(sys.argv[1])
