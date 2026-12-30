#!/usr/bin/env python3
"""Junta imagem e som e confere tudo: python3 estudio/monta.py <nome> [so=confere] -> .trabalho/<nome>/<nome>.mp4 e folha_final.jpg
Confere: duração (60 s ou mais), tamanho, quadros, tela preta, imagem parada, volume e se as falas continuam entendíveis (transcrição contra o roteiro)."""
import json, sys, os, re, glob, subprocess, difflib, unicodedata
from concurrent.futures import ThreadPoolExecutor
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, f'{R}/estudio')
norma = lambda s: [w for w in re.sub(r'[^a-z0-9 ]', ' ', unicodedata.normalize('NFD', s.lower()).encode('ascii', 'ignore').decode()).split()]
def ff(*a): return subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *a], capture_output=True, text=True)
def main(nome, op):
    P = f'{R}/.trabalho/{nome}'; out = f'{P}/{nome}.mp4'; I = json.load(open(f'{P}/info.json')); nq = len(glob.glob(f'{P}/f/*.jpg')); esperado = int(I['total'] * 30)
    if op.get('so') != 'confere':
        if nq < esperado: sys.exit(f'faltam quadros: {nq} de {esperado}')
        r = ff('-y', '-framerate', '30', '-i', f'{P}/f/%05d.jpg', '-i', f'{P}/mix.wav', '-vf', 'scale=1080:1920:out_range=tv:out_color_matrix=bt709,format=yuv420p', '-c:v', 'libx264', '-preset', 'medium', '-crf', '18', '-maxrate', '16M', '-bufsize', '24M', '-profile:v', 'high', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-c:a', 'aac', '-b:a', '256k', '-ar', '48000', '-movflags', '+faststart', '-shortest', out)
        if r.returncode: sys.exit(r.stderr[-900:])
    def dados(): j = json.loads(subprocess.run(['ffprobe', '-v', 'error', '-show_streams', '-show_format', '-of', 'json', out], capture_output=True, text=True).stdout); v = next(s for s in j['streams'] if s['codec_type'] == 'video'); a = next(s for s in j['streams'] if s['codec_type'] == 'audio'); return float(j['format']['duration']), v['width'], v['height'], v['r_frame_rate'], int(j['format']['size']) / 1e6, a['codec_name']
    def imagem(): t = ff('-i', out, '-vf', 'scale=270:-2,blackdetect=d=0.12:pix_th=0.06,freezedetect=n=-58dB:d=1.0', '-an', '-f', 'null', '-').stderr; return re.findall(r'black_start:([\d.]+)', t), re.findall(r'freeze_start: ([\d.]+)', t)
    def som(): import som as s; return s.lufs(out)
    def fala():
        try: import ouve; ouviu = ouve.ouve(out)[0]
        except Exception as e: return None, f'sem transcrição ({e})'
        A = norma(' '.join(w for w, *_ in json.load(open(f'{R}/episodios/{nome}/linha.json'))['palavras'])); B = norma(ouviu); m = sum(b.size for b in difflib.SequenceMatcher(None, A, B, autojunk=False).get_matching_blocks()); return m / len(A), ouviu
    def folha(): d = I['total']; return ff('-y', '-i', out, '-vf', f'fps=1,scale=150:-2,tile=14x{-(-int(d + 1) // 14)}', '-frames:v', '1', f'{P}/folha_final.jpg').returncode
    with ThreadPoolExecutor(5) as ex: a, b, c, d, e = [f.result() for f in [ex.submit(x) for x in (dados, imagem, som, fala, folha)]]
    ruim = []
    if a[0] < 60: ruim.append(f'dura só {a[0]:.1f} s')
    if a[1:3] != (1080, 1920): ruim.append('tamanho errado')
    if b[0]: ruim.append(f'tela preta em {b[0]}')
    if b[1]: ruim.append(f'imagem parada em {b[1]}')
    if abs(c[0] + 14) > 1: ruim.append(f'volume {c[0]} LUFS')
    if c[2] > -.8: ruim.append(f'pico {c[2]} dB')
    if d[0] is not None and d[0] < .88: ruim.append(f'fala pouco clara: {d[0]:.0%}')
    print(f'{out}\n{a[0]:.2f} s, {a[1]}x{a[2]}, {a[3]} fps, {a[4]:.1f} MB, {a[5]} | {c[0]} LUFS, pico {c[2]} dBTP | palavras entendidas: {"-" if d[0] is None else f"{d[0]:.0%}"}'); print('OUVIU:', d[1]); print('PROBLEMAS: ' + '; '.join(ruim) if ruim else 'TUDO CERTO'); return 1 if ruim else 0
if __name__ == '__main__': sys.exit(main(sys.argv[1], dict(x.split('=') for x in sys.argv[2:])))
