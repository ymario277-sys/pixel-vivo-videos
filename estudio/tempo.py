#!/usr/bin/env python3
"""Monta a linha do tempo de um episódio a partir de episodios/<nome>/falas.json.
Junta as vozes, encurta silêncios, alinha o texto do roteiro às palavras ouvidas e mede o volume (boca).
"linha" aceita: 0.5 (silêncio em s) | ["quem"] (a voz toda) | ["quem", "frase exata do texto"] | ["quem", "começo ... fim"] | ["quem", de_s, ate_s];
o último item pode ser {"pausa": maior silêncio dentro do trecho, "depois": silêncio depois, "n": qual ocorrência da frase, "vel": 1.12 = fala 12% mais rápida sem afinar}.
"vel" também pode ficar em cada voz ou na raiz do falas.json (vale para tudo): comédia aguenta 1.10 a 1.18; emoção, até 1.06.
Uso: python3 estudio/tempo.py <nome>     Saída: .trabalho/<nome>/voz_<quem>.wav e episodios/<nome>/linha.json"""
import json, sys, os, subprocess, difflib, re, unicodedata
import numpy as np, soundfile as sf
RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SR = 48000
norma = lambda w: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', w.lower()).encode('ascii', 'ignore').decode())
IGUAL = {'ce': 'voce', 'pra': 'para', 'vo': 'avo', 'escuro': 'escuros'}

def le(arq):
    b = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', arq, '-f', 'f32le', '-ac', '1', '-ar', str(SR), '-'], capture_output=True, check=True).stdout
    return np.frombuffer(b, np.float32).copy()
def acelera(x, vel):
    if abs(vel - 1) < .005: return x
    b = subprocess.run(['ffmpeg', '-loglevel', 'error', '-f', 'f32le', '-ar', str(SR), '-ac', '1', '-i', '-', '-af', f'atempo={vel}', '-f', 'f32le', '-ar', str(SR), '-'], input=x.astype(np.float32).tobytes(), capture_output=True, check=True).stdout; y = np.frombuffer(b, np.float32).copy(); n = int(len(x) / vel); return np.pad(y, (0, max(0, n - len(y))))[:n]
def rms(x, passo=480, jan=960):
    n = len(x) // passo + 1; y = np.pad(x, (jan // 2, jan)); return np.sqrt(np.array([np.mean(y[i * passo:i * passo + jan] ** 2) for i in range(n)]) + 1e-12)
def alinha(texto, ouvido):
    """texto: palavras do roteiro; ouvido: [[palavra, inicio]]. Devolve [[palavra, inicio]] com os tempos do áudio."""
    A = [IGUAL.get(norma(w), norma(w)) for w in texto]; B = [IGUAL.get(norma(w), norma(w)) for w, _ in ouvido]; T = [None] * len(A)
    for a, b, n in difflib.SequenceMatcher(None, A, B, autojunk=False).get_matching_blocks():
        for i in range(n): T[a + i] = ouvido[b + i][1]
    for i in range(len(T)):  # palavras sem par: divide o intervalo entre as vizinhas
        if T[i] is None:
            j = i
            while j < len(T) and T[j] is None: j += 1
            a = T[i - 1] if i else 0; b = T[j] if j < len(T) else (ouvido[-1][1] + .4); k = j - i + (1 if i else 0)
            for q in range(i, j): T[q] = a + (b - a) * (q - i + (1 if i else 0)) / max(1, k)
    ruins = [texto[i] for i in range(len(A)) if A[i] not in B]
    return [[w, round(t, 3)] for w, t in zip(texto, T)], ruins

def trecho(v, t, n=0):
    """acha a frase (ou 'começo ... fim') no texto da voz e devolve (de, ate) em segundos no áudio"""
    W = v['W']; N = [norma(w) for w, _ in W]; a, _, b = t.partition(' ... '); A, B = ([norma(w) for w in z.split() if norma(w)] for z in (a, b)); I = [i for i in range(len(N)) if N[i:i + len(A)] == A]
    if len(I) <= n: sys.exit(f'frase não está no texto da voz: {t!r}')
    i = I[n]; j = i + len(A)
    if B: j = next((k + len(B) for k in range(j, len(N)) if N[k:k + len(B)] == B), None) or sys.exit(f'fim não está no texto da voz: {b!r}')
    return max(0, W[i][1] - .06), W[j][1] - .04 if j < len(W) else len(v['x']) / SR

def main(nome):
    ep = f'{RAIZ}/episodios/{nome}'; tr = f'{RAIZ}/.trabalho/{nome}'; os.makedirs(tr, exist_ok=True); F = json.load(open(f'{ep}/falas.json')); V = {}
    for q, v in F['vozes'].items():
        x = le(f"{RAIZ}/.trabalho/{v['arq']}"); ouv = json.load(open(f"{RAIZ}/.trabalho/{os.path.splitext(v['arq'])[0]}.json")); W, ruins = alinha(re.sub(r'<[^>]+>', ' ', v['texto']).split(), ouv); r = rms(x); alto = np.percentile(r, 92)
        if ruins: print(f'{q}: palavras sem par exato no áudio:', ruins)
        V[q] = {'x': x * (10 ** (-20 / 20) / alto), 'W': W, 'r': r / alto, 'ganho': 10 ** (v.get('ganho', 0) / 20)}
    linha, cur, pal, trechos = [], F.get('inicio', 0), [], {q: [] for q in V}
    for item in F['linha']:
        if isinstance(item, (int, float)): cur += item; continue
        q, *r = item; o = r.pop() if r and isinstance(r[-1], dict) else {}; v = V[q]; de, ate = (0, len(v['x']) / SR) if not r else trecho(v, r[0], o.get('n', 0)) if isinstance(r[0], str) else r; pmax = o.get('pausa', F.get('pausa', .22)); n0, n1 = int(de * SR), min(int(ate * SR), len(v['x'])); r = v['r'][n0 // 480:n1 // 480 + 1]; quieto = r < .045
        k = len(quieto)  # estalo colado no corte (comecinho da frase seguinte, depois de um silêncio): joga fora
        while k and quieto[k - 1]: k -= 1
        j = k
        while j and not quieto[j - 1]: j -= 1
        if 0 < k - j <= 8 and len(quieto) - k <= 2 and j >= 10 and quieto[j - 10:j].all(): n1 = n0 + j * 480; r, quieto = r[:j], quieto[:j]
        cortes, i = [], 0   # silêncios longos: tira o miolo
        while i < len(quieto):
            if not quieto[i]: i += 1; continue
            j = i
            while j < len(quieto) and quieto[j]: j += 1
            dur = (j - i) * .01; borda = i == 0 or j == len(quieto); lim = .05 if borda else pmax
            if dur > lim + .03:
                if i == 0: cortes.append((n0, n0 + j * 480 - int(.05 * SR)))
                elif j == len(quieto): cortes.append((n0 + i * 480 + int(.12 * SR), n1)) if dur > .15 else None
                else: m = dur - lim; c = n0 + int((i * .01 + lim * .55) * SR); cortes.append((c, c + int(m * SR)))
            i = j
        cortes = [c for c in cortes if c and c[1] > c[0]]; y, mapa, p = [], [], n0
        for a, b in cortes + [(n1, n1)]:
            if a > p: mapa.append((p, a, sum(len(z) for z in y))); y.append(v['x'][p:a].copy())
            p = max(p, b)
        fd = 240
        for z in y:
            k = min(fd, len(z) // 2); z[:k] *= np.linspace(0, 1, k); z[-k:] *= np.linspace(1, 0, k)
        vel = o.get('vel', F['vozes'][q].get('vel', F.get('vel', 1))); y = acelera(np.concatenate(y) * v['ganho'], vel); ini = cur
        def novo(t):
            n = t * SR
            for a, b, o_ in mapa:
                if n <= b: return ini + (o_ + max(0, n - a)) / SR / vel
            return ini + len(y) / SR
        ps = [[w, t] for w, t in v['W'] if de - .05 <= t < ate - .02]; R = rms(y)
        for i, (w, t) in enumerate(ps):
            a = novo(t); b = novo(ps[i + 1][1]) if i + 1 < len(ps) else ini + len(y) / SR
            fala = a + min(b - a, .16 + .075 * len(norma(w)) * (1.5 if re.search(r'\d', w) else 1)); pal.append([w, round(a, 3), round(fala, 3), q])
        trechos[q].append((ini, y)); linha.append([q, round(ini, 3), round(ini + len(y) / SR, 3)]); cur = ini + len(y) / SR + o.get('depois', F.get('entre', .10))
    total = round(cur + F.get('cauda', 2.5), 2); N = int(total * SR) + SR; env = np.zeros(int(total * 30) + 31)
    for q, L in trechos.items():
        z = np.zeros(N, np.float32)
        for t, y in L: a = int(t * SR); z[a:a + len(y)] += y[:N - a]
        sf.write(f'{tr}/voz_{q}.wav', z, SR, subtype='FLOAT'); r = rms(z, SR // 30, SR // 20); env[:len(r)] = np.maximum(env[:len(r)], r[:len(env)])
    alto = np.percentile(env[env > .01], 85); json.dump({'total': total, 'trechos': linha, 'palavras': pal, 'volume': [round(float(min(1, e / alto)), 2) for e in env]}, open(f'{ep}/linha.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('total', total, 's'); print(' '.join(f'{w}@{a:.2f}' for w, a, _, _ in pal))
if __name__ == '__main__': main(sys.argv[1])
