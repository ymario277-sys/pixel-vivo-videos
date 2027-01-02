#!/usr/bin/env python3
"""Dublagem grátis e liberada para uso comercial (Supertonic 3, modelo OpenRAIL-M: exige avisar que a voz é de IA; roda no processador).
Uso: python3 estudio/voz_livre.py <nome> [so=quem1,quem2]   lê episodios/<nome>/falas.json e grava .trabalho/<arq> + .json (tempo das palavras)
Cada voz com a chave "livre": {"voz": "F1".."F5" | "M1".."M5", "vel": 1.12, "tom": 0}
  "diz": {"coxinha": "cochinha"} troca a escrita só na hora de falar, quando a pronúncia sai errada (a legenda continua certa).
  tom em semitons muda altura e corpo da voz juntos: +4..+7 criança, +2 jovem, -2..-4 grandão, -5 monstro. O texto aceita <laugh>, <sigh>, <breath>.
Cada frase é ouvida de volta pelo transcritor; se sair errada, é refeita (até 5 vezes) e fica a melhor.
Teste rápido: python3 estudio/voz_livre.py - F1 "frase" saida.wav [tom=0] [vel=1.1]"""
import json, os, re, subprocess, sys, unicodedata, difflib, functools
import numpy as np, soundfile as sf
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, f'{R}/estudio'); N = 'sherpa-onnx-supertonic-3-tts-int8-2026-05-11'; D = os.environ.get('MODELO_VOZ', f'{R}/.modelos/{N}'); SR = 44100
VOZES = {f'{g}{i + 1}': b + i for g, b in (('F', 0), ('M', 5)) for i in range(5)}
norma = lambda s: re.sub(r'[^a-z0-9 ]', '', unicodedata.normalize('NFD', re.sub(r'<[^>]+>', ' ', s).lower().replace('-', ' ')).encode('ascii', 'ignore').decode()).split()
def baixa():
    if os.path.exists(f'{D}/voice.bin'): return
    os.makedirs(f'{R}/.modelos', exist_ok=True); print('baixando as vozes livres...'); a = f'{R}/.modelos/v.tar.bz2'; subprocess.run(['curl', '-sSL', '--retry', '4', '-o', a, f'https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/{N}.tar.bz2'], check=True); subprocess.run(['tar', '-xjf', a, '-C', f'{R}/.modelos'], check=True); os.remove(a)
@functools.lru_cache(1)
def motor():
    import sherpa_onnx as s; baixa(); f = lambda n: f'{D}/{n}'
    return s.OfflineTts(s.OfflineTtsConfig(model=s.OfflineTtsModelConfig(supertonic=s.OfflineTtsSupertonicModelConfig(duration_predictor=f('duration_predictor.int8.onnx'), text_encoder=f('text_encoder.int8.onnx'), vector_estimator=f('vector_estimator.int8.onnx'), vocoder=f('vocoder.int8.onnx'), tts_json=f('tts.json'), unicode_indexer=f('unicode_indexer.bin'), voice_style=f('voice.bin')), num_threads=4, provider='cpu')))
def gera(txt, voz='F1', vel=1.1, tom=0, passos=12):
    """devolve o áudio (44,1 kHz) de um trecho curto; tom = semitons (altura e corpo juntos, sem mudar a velocidade)"""
    import sherpa_onnx as s; from scipy.signal import resample_poly
    k = 2 ** (tom / 12); c = s.GenerationConfig(); c.sid = VOZES[voz]; c.speed = vel / k; c.num_steps = passos; c.extra = {'lang': 'pt'}; x = np.array(motor().generate(txt, c).samples, dtype=np.float32)
    return x if not tom else resample_poly(x, 1000, round(1000 * k)).astype(np.float32)
def confere(x, txt):
    import ouve, tempfile
    with tempfile.NamedTemporaryFile(suffix='.wav') as f: sf.write(f.name, x, SR); t = ouve.ouve(f.name)[0]
    a, b = ''.join(norma(txt)), ''.join(norma(t)); return difflib.SequenceMatcher(None, a, b, autojunk=False).ratio(), t
NUM = {'1977': 'mil novecentos e setenta e sete', '2027': 'dois mil e vinte e sete', '2026': 'dois mil e vinte e seis', '2025': 'dois mil e vinte e cinco', '2020': 'dois mil e vinte'}
def frase(txt, voz, vel, tom, diz=None):
    fala = re.sub(r'\d+', lambda m: NUM.get(m[0], m[0]), txt); bom = (-1, None, '')
    for a, b in (diz or {}).items(): fala = fala.replace(a, b)
    for i in range(5):
        x = gera(fala, voz, vel * (1, .97, 1.04, .94, 1.08)[i], tom); q, t = confere(x, txt)
        if q > bom[0]: bom = (q, x, t)
        if q >= .93 or len(norma(txt)) < 2: break
    return bom
def main(nome, so=None):
    F = json.load(open(f'{R}/episodios/{nome}/falas.json')); import ouve
    for q, v in F['vozes'].items():
        o = v.get('livre')
        if not o or (so and q not in so): continue
        P = [p.strip() for p in re.split(r'(?<=[.!?…])\s+', v['texto']) if p.strip()]; Y = []
        for p in P:
            c, x, t = frase(p, o.get('voz', 'F1'), o.get('vel', 1.12), o.get('tom', 0), o.get('diz')); print(f'{q} {c:.2f} {"" if c >= .93 else "CONFERIR -> ouviu: " + t} | {p}'); Y += [x, np.zeros(int(.22 * SR), np.float32)]
        a = f"{R}/.trabalho/{v['arq']}"; os.makedirs(os.path.dirname(a), exist_ok=True); y = np.concatenate(Y); sf.write(a, y / max(1e-6, np.abs(y).max()) * .9, SR); json.dump(ouve.ouve(a)[1], open(os.path.splitext(a)[0] + '.json', 'w'), ensure_ascii=False); print(q, '->', a, f'{len(y) / SR:.1f} s')
if __name__ == '__main__':
    A = [a for a in sys.argv[1:] if '=' not in a]; op = dict(a.split('=') for a in sys.argv[1:] if '=' in a)
    if A[0] == '-': x = gera(A[2], A[1], float(op.get('vel', 1.1)), float(op.get('tom', 0))); sf.write(A[3], x / np.abs(x).max() * .9, SR); print(confere(x, A[2]))
    else: main(A[0], set(op['so'].split(',')) if 'so' in op else None)
