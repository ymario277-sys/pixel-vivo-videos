#!/usr/bin/env python3
"""Transcreve áudio em português com o tempo de cada palavra (Parakeet v3, roda no processador).
Uso: python3 estudio/ouve.py voz1.mp3 voz2.mp3   -> grava voz1.json, voz2.json: [[palavra, início em s], ...]
O modelo (~460 MB) é baixado sozinho para .modelos/ na primeira vez."""
import json, os, subprocess, sys, tempfile, urllib.request, functools
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); N = 'sherpa-onnx-nemo-parakeet-tdt-0.6b-v3-int8'; D = os.environ.get('MODELO_OUVE', f'{R}/.modelos/{N}')
def baixa():
    if os.path.exists(f'{D}/tokens.txt'): return
    os.makedirs(f'{R}/.modelos', exist_ok=True); print('baixando o modelo de transcrição...'); a = f'{R}/.modelos/m.tar.bz2'; subprocess.run(['curl', '-sSL', '--retry', '4', '-o', a, f'https://github.com/k2-fsa/sherpa-onnx/releases/download/asr-models/{N}.tar.bz2'], check=True); subprocess.run(['tar', '-xjf', a, '-C', f'{R}/.modelos'], check=True); os.remove(a)
@functools.lru_cache(1)
def modelo(): import sherpa_onnx; baixa(); return sherpa_onnx.OfflineRecognizer.from_transducer(encoder=f'{D}/encoder.int8.onnx', decoder=f'{D}/decoder.int8.onnx', joiner=f'{D}/joiner.int8.onnx', tokens=f'{D}/tokens.txt', model_type='nemo_transducer', num_threads=4)
def ouve(arq):
    """devolve (texto, [[palavra, início]])"""
    import numpy as np; b = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', arq, '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], capture_output=True, check=True).stdout; x = np.frombuffer(b, np.float32)
    m = modelo(); s = m.create_stream(); s.accept_waveform(16000, x); m.decode_stream(s); q = s.result; W = []
    for t, a in zip(q.tokens, q.timestamps):
        if t.startswith((' ', '▁')) or not W: W.append([t.strip(' ▁'), round(a, 2)])
        else: W[-1][0] += t
    return q.text, W
if __name__ == '__main__':
    for f in sys.argv[1:]: _, W = ouve(f); json.dump(W, open(os.path.splitext(f)[0] + '.json', 'w'), ensure_ascii=False); print('##', f); print(' '.join(f'{w}@{a}' for w, a in W))
