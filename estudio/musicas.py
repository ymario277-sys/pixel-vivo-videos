"""Trilhas originais do estúdio (MIDI -> fluidsynth + bateria sintetizada). musicas.tema(nome, dur, sem) devolve um array estéreo float32 em 48 kHz."""
import os, re, subprocess, tempfile, numpy as np, soundfile as sf, mido
from scipy.signal import butter, sosfilt
SR = 48000; SF2 = '/usr/share/sounds/sf2/FluidR3_GM.sf2'
PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
QL = {'': [0, 4, 7], 'm': [0, 3, 7], '7': [0, 4, 7, 10], 'm7': [0, 3, 7, 10], 'M7': [0, 4, 7, 11], 'sus': [0, 5, 7], 'add9': [0, 4, 7, 14], 'dim': [0, 3, 6], 'm7b5': [0, 3, 6, 10], '6': [0, 4, 7, 9], 'm6': [0, 3, 7, 9], '9': [0, 4, 7, 10, 14], 'm9': [0, 3, 7, 10, 14]}
def filtro(x, tipo, f, ordem=2): return sosfilt(butter(ordem, np.array(f) / (SR / 2), tipo, output='sos'), x, axis=0)
def altura(s): m = re.match(r'([A-G])([#b]?)(-?\d)$', s); return PC[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]] + 12 * (int(m[3]) + 1)
def raiz(c): m = re.match(r'([A-G])([#b]?)([^/]*)(?:/([A-G][#b]?))?$', c); r = PC[m[1]] + {'#': 1, 'b': -1, '': 0}[m[2]]; b = r if not m[4] else PC[m[4][0]] + {'#': 1, 'b': -1}.get(m[4][1:], 0); return r % 12, m[3], b % 12
def baixo(c, base=36): p = raiz(c)[2]; return base + (p - base) % 12
def acorde(c, centro=60): r, q, _ = raiz(c); L = sorted({centro - 6 + (r + i - centro + 6) % 12 for i in QL[q]}); return L

class Partitura:
    def __init__(s, bpm, tom=0, sem=1): s.b = 60 / bpm; s.tom = tom; s.ev = []; s.can = {}; s.r = np.random.default_rng(sem); s.bat = []
    def inst(s, ch, prog, vol=100, pan=64, rev=40, oit=0): s.can[ch] = (prog, vol, pan, rev, oit); return ch
    def n(s, ch, p, t, d, v=90, solto=.006):
        for q in (p if isinstance(p, (list, tuple)) else [p]):
            q = altura(q) if isinstance(q, str) else q; o = 0 if ch == 9 else s.tom + 12 * s.can[ch][4]; j = s.r.normal(0, solto); s.ev.append((max(0, t * s.b + j), q + o, max(.03, d * s.b), int(np.clip(v + s.r.normal(0, 4), 1, 127)), ch))
    def linha(s, ch, txt, t=0, v=90, leg=.92):
        """'E5:.5 G5:1 -:.5' = nota:tempos ('-' pausa, '+' junta notas: C4+E4:1, '!' acento)"""
        for x in txt.split():
            f = '!' in x; a, d = x.replace('!', '').split(':'); d = float(d)
            if a != '-': s.n(ch, a.split('+'), t, d * leg, v + 18 * f)
            t += d
        return t
    def b_(s, som, t, v=1.0): s.bat.append((t * s.b, som, v))
    def grade(s, som, txt, t0, passo=.25, v=1.0):
        """batida em passos: 'x' normal, 'X' forte, 'o' fraca, '.' nada"""
        for i, c in enumerate(txt):
            if c in 'xXo':
                f = v * {'x': .75, 'X': 1., 'o': .42}[c]
                if isinstance(som, int): s.n(9, som, t0 + i * passo, .2, int(110 * f), .003)
                else: s.b_(som, t0 + i * passo, f)
    def render(s, dur, cauda=1.5, reverb=.35):
        m = mido.MidiFile(ticks_per_beat=480); tr = mido.MidiTrack(); m.tracks.append(tr); tr.append(mido.MetaMessage('set_tempo', tempo=500000)); k = 960; L = []
        for ch, (p, vol, pan, rev, _) in s.can.items():
            if ch != 9: L.append((0, 0, mido.Message('program_change', channel=ch, program=p)))
            for c, x in ((7, vol), (10, pan), (91, rev), (93, 8)): L.append((0, 1, mido.Message('control_change', channel=ch, control=c, value=x)))
        for t, p, d, v, ch in s.ev:
            if t < dur + .05 and 0 <= p < 128: L += [(int(t * k), 3, mido.Message('note_on', channel=ch, note=int(p), velocity=v)), (int((t + d) * k), 2, mido.Message('note_off', channel=ch, note=int(p)))]
        L.sort(key=lambda x: (x[0], x[1])); a = 0
        for t, _, g in L: tr.append(g.copy(time=t - a)); a = t
        tr.append(mido.MetaMessage('end_of_track', time=int(cauda * k)))
        with tempfile.TemporaryDirectory() as D:
            m.save(f'{D}/a.mid'); subprocess.run(['fluidsynth', '-ni', '-q', '-g', '.7', '-r', str(SR), '-O', 'float', '-T', 'wav', '-o', f'synth.reverb.level={reverb}', '-F', f'{D}/a.wav', SF2, f'{D}/a.mid'], check=True, capture_output=True); x = sf.read(f'{D}/a.wav', dtype='float32', always_2d=True)[0]
        n = int((dur + cauda) * SR); y = np.zeros((n, 2), np.float32); y[:min(n, len(x))] = x[:n]
        for t, som, v in s.bat:
            q = BAT[som](); i = int(t * SR)
            if i < n and t < dur: e = min(n, i + len(q)); y[i:e] += q[:e - i] * v
        return y

# ---------- bateria sintetizada ----------
_c = {}
def memo(f):
    def g():
        if f not in _c: x = f().astype(np.float32); _c[f] = np.stack([x, x], 1) if x.ndim == 1 else x
        return _c[f]
    return g
def T(d): return np.arange(int(d * SR)) / SR
def ru(d, k): return np.random.default_rng(k).standard_normal(int(d * SR))
@memo
def bumbo(): t = T(.34); f = 48 + 120 * np.exp(-t * 34); return .95 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9) * np.minimum(1, t * 900) + .12 * ru(.34, 1) * np.exp(-t * 320)
@memo
def surdo(): t = T(.75); f = 62 + 26 * np.exp(-t * 26); return .85 * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 4.6) * np.minimum(1, t * 500) + .05 * filtro(ru(.75, 2), 'low', 900) * np.exp(-t * 60)
@memo
def palma(): t = T(.28); e = sum(np.where(t >= a, np.exp(-(t - a) * k), 0) * g for a, k, g in ((0, 210, .7), (.011, 210, .8), (.022, 30, 1))); x = np.stack([filtro(ru(.28, 3 + i), 'band', (900, 4200)) for i in (0, 1)], 1); return .30 * x * e[:, None]
@memo
def chimbal(): t = T(.07); return .12 * filtro(ru(.07, 6), 'high', 7500) * np.exp(-t * 85)
@memo
def aberto(): t = T(.32); return .11 * filtro(ru(.32, 7), 'high', 6500) * np.exp(-t * 14)
@memo
def ganza(): t = T(.09); return .10 * filtro(ru(.09, 8), 'band', (4500, 11000)) * np.sin(np.pi * np.minimum(1, t / .075)) ** 2
@memo
def caixa(): t = T(.2); return .30 * filtro(ru(.2, 9), 'band', (1100, 8000)) * np.exp(-t * 26) + .32 * np.sin(2 * np.pi * (185 + 90 * np.exp(-t * 60)) * t) * np.exp(-t * 34)
@memo
def tamborim(): t = T(.11); return .30 * np.sin(2 * np.pi * (760 + 240 * np.exp(-t * 90)) * t) * np.exp(-t * 48) + .10 * filtro(ru(.11, 10), 'high', 2500) * np.exp(-t * 95)
@memo
def prato(): t = T(2.2); x = np.stack([filtro(ru(2.2, 11 + i), 'high', 3800) for i in (0, 1)], 1); return .16 * x * (np.exp(-t * 2.3) * np.minimum(1, t * 400))[:, None]
@memo
def subida(): t = T(1.6); x = np.stack([filtro(ru(1.6, 13 + i), 'high', 2500) for i in (0, 1)], 1); return .13 * x * ((t / 1.6) ** 2.6)[:, None]
@memo
def estalo(): t = T(.09); return .34 * filtro(ru(.09, 15), 'band', (1500, 3400)) * np.exp(-t * 70) + .16 * np.sin(2 * np.pi * 2100 * t) * np.exp(-t * 110)
@memo
def coracao(): t = T(.5); g = lambda a: np.where(t >= a, np.sin(2 * np.pi * (46 + 24 * np.exp(-np.maximum(0, t - a) * 30)) * (t - a)) * np.exp(-np.maximum(0, t - a) * 13), 0); return .95 * g(0) + .62 * g(.17)
BAT = {k: globals()[k] for k in 'bumbo surdo palma chimbal aberto ganza caixa tamborim prato subida estalo coracao'.split()}

# ---------- temas ----------
def festa(dur, sem=1, tom=0):
    p = Partitura(138, tom, sem); p.inst(0, 61, 100, 50, 45); p.inst(1, 56, 92, 74, 45); p.inst(2, 57, 84, 58, 40, -1); p.inst(3, 58, 104, 64, 20); p.inst(4, 24, 92, 88, 30); p.inst(5, 25, 74, 38, 30); p.inst(9, 0, 92, 64, 25); p.inst(6, 9, 70, 84, 50, 1)
    A = ['C', 'C', 'Dm', 'G7', 'C', 'A7', 'Dm', 'G7']; mel = ['-:.5 E5:.5! G5:.5 E5:.5 C5:1 E5:1', 'G5:1.5! A5:.5 G5:1 E5:1', 'F5:.5 -:.5 A5:.5! F5:.5 D5:1 F5:1', 'G5:1.5! F5:.5 D5:1 B4:1', 'E5:.5! -:.5 G5:.5 E5:.5 C5:1 E5:1', 'A5:1.5! G5:.5 G5:.5 F5:.5 E5:1', 'D5:.5 -:.5 F5:.5 A5:.5! G5:1 B4:.5 D5:.5', 'C5:1! C5:.5 D5:.5 E5:1! G5:1']
    for k in range(int(dur / (4 * p.b)) + 1):
        t = k * 4; c = A[k % 8]; m = mel[k % 8]; p.linha(0, m, t, 96); p.linha(1, m, t, 88); p.linha(2, m, t, 78); b = baixo(c, 33); p.n(3, b + 12 if b < 36 else b, t, .8, 104); p.n(3, b + 7, t + 2, .8, 96); p.n(3, b + 12 if b < 36 else b, t + 3.5, .4, 78)
        for i in range(8):
            if i % 2: p.n(4, acorde(c, 64), t + i * .5, .28, 86); p.n(5, acorde(c, 71), t + i * .5 + .01, .2, 74)
            else: p.n(4, acorde(c, 64), t + i * .5 + .25, .15, 52)
        p.grade('bumbo', 'X...X...X...X...', t, v=.62); p.grade('surdo', '....X.......X..o', t, v=.75); p.grade('ganza', 'XoxoXoxoXoxoXoxo', t, v=.9); p.grade('tamborim', 'x.x.xx.x.x.xx.x.', t, v=.55); p.grade('caixa', '....X..o....X.oo' if k % 4 < 3 else '....X..oXoXoXXXX', t, v=.55); p.grade(67, 'X..x....X..x....', t, v=.5); p.grade(68, '.....xx......xx.', t, v=.5); p.grade('palma', '....X.......X...', t, v=.7)
        if k % 8 == 0: p.b_('prato', t, .9)
        if k % 2 == 1: p.linha(6, 'G5:.25 A5:.25 B5:.25 C6:.25', t + 3, 60)
    return p.render(dur) * .62
def conga(dur, sem=1, tom=0):
    p = Partitura(126, tom, sem); p.inst(0, 61, 104, 58, 40); p.inst(1, 56, 88, 74, 40); p.inst(2, 33, 108, 64, 10); p.inst(3, 0, 76, 40, 30); p.inst(4, 57, 88, 46, 30, -1); p.inst(9, 0, 112, 64, 20); A = ['Am', 'Dm', 'E7', 'Am']
    R = ['A4:.5 C5:.5 E5:.5 -:.5 D5:.5 C5:.5 -:.5 E5:.5!', 'D5:.5 F5:.5 A5:.5 -:.5 G5:.5 F5:.5 -:.5 D5:.5!', 'E5:.5 G#4:.5 B4:.5 -:.5 D5:.5 B4:.5 -:.5 E5:.5!', 'A5:.5 E5:.5 C5:.5 -:.5 A4:1 -:.5 A5:.5!']
    for k in range(int(dur / (4 * p.b)) + 1):
        t = k * 4; c = A[k % 4]; p.linha(0, R[k % 4], t, 98); p.linha(1, R[k % 4], t, 84); p.linha(4, R[k % 4], t, 82); b = baixo(c, 33); p.n(2, b, t, .5, 100); p.n(2, b + 7, t + 1.5, .45, 96); p.n(2, b + 12, t + 3, .8, 98)
        for i, x in enumerate('x.xx.xx.'):
            if x == 'x': p.n(3, [q for q in acorde(c, 67)] + [baixo(c, 60)], t + i * .5, .35, 78)
        p.grade(63, '..x...xx..x...xx', t, v=.95); p.grade(62, 'x...x...x...x...', t, v=.7); p.grade(64, '......X.......XX', t, v=.95); p.grade(56, 'X...X...X...X...', t, v=.55); p.grade('bumbo', 'X...X...X...X...', t, v=.62); p.grade('ganza', 'xoxoxoxoxoxoxoxo', t, v=1); p.grade('palma', '..............X.', t, v=1); p.grade('caixa', '..............X.', t, v=.6); p.grade(65, '............x.xx' if k % 2 else '................', t, v=.7)
    return p.render(dur) * .62
def suspense(dur, sem=1, tom=0):
    p = Partitura(112, tom, sem); p.inst(0, 45, 112, 50, 35); p.inst(1, 70, 98, 70, 35); p.inst(2, 58, 88, 60, 25); p.inst(3, 13, 78, 84, 45); p.inst(4, 71, 84, 80, 40); p.inst(9, 0, 88, 64, 30); p.inst(5, 45, 92, 78, 35)
    A = ['Cm', 'Cm', 'Fm', 'Cm', 'Ab', 'G7', 'Cm', 'G7']; F1 = ['C3:.5 -:.5 Eb3:.5 F3:.5 F#3:1! F3:.5 Eb3:.5', 'C3:.5 -:.5 Bb2:.5 C3:.5 -:2', 'F3:.5 -:.5 Ab3:.5 Bb3:.5 B3:1! Bb3:.5 Ab3:.5', 'G3:.5 F#3:.5 F3:.5 Eb3:.5 C3:1! -:1', 'Ab3:.5 -:.5 C4:.5 -:.5 Eb4:.5 D4:.5 C4:.5 Ab3:.5', 'G3:.5 -:.5 B3:.5 -:.5 D4:.5 F4:.5 -:1', 'Eb4:.5 D4:.5 C4:.5 B3:.5 C4:1! -:1', 'G2:.5 G2:.5 A2:.5 B2:.5 -:2']
    for k in range(int(dur / (4 * p.b)) + 1):
        t = k * 4; c = A[k % 8]; p.linha(1 if k % 16 < 8 else 4, F1[k % 8], t, 92, .55); b = baixo(c, 36)
        for i in range(4): p.n(0, b if i % 2 == 0 else b - 5, t + i, .3, 98); p.n(5, acorde(c, 63), t + i + .5, .2, 70)
        if k % 4 == 3: p.n(2, b - 12 if b > 40 else b, t, .5, 96); p.n(2, b - 5, t + 1, .5, 90)
        if k % 2: p.linha(3, '-:2 G5:.25 C6:.25 -:.5 Eb6:.25 -:.75', t, 72)
        p.grade(76, 'x...x..x..x.x...', t, v=.5); p.grade(77, '..x...x.......x.', t, v=.42); p.grade('chimbal', '..x...x...x...x.', t, v=.9); p.grade('estalo', '....X.......X...', t, v=.55); p.grade('bumbo', 'X.......X.......', t, v=.38)
        if k % 8 == 7: p.n(9, 81, t + 3, 1, 70)
    return p.render(dur) * .80
def vazio(dur, sem=1, tom=0):
    p = Partitura(60, tom, sem); p.inst(0, 0, 96, 60, 110); p.inst(1, 89, 62, 64, 90); p.inst(2, 48, 46, 64, 90); p.n(1, ['A2', 'E3', 'B3'], 0, dur + 1, 58); p.n(2, ['A1', 'E2'], .5, dur + 1, 46); L = [('E5', .4), ('B4', 1.6), ('C5', 2.9), ('A4', 4.4), ('E5', 6.0), ('G5', 6.8), ('B4', 7.9), ('A4', 9.4), ('E4', 11)]
    for a, t in L:
        if t < dur: p.n(0, a, t, 2.2, 58)
    return p.render(dur, 2.5, .8) * .9
def piano(dur, sem=1, tom=0, cresce=1):
    nb = max(2, round(dur / 3.35)); p = Partitura(nb * 4 * 60 / dur, tom, sem); p.inst(0, 0, 108, 60, 80); p.inst(1, 48, 78, 50, 80); p.inst(2, 48, 72, 80, 80); p.inst(3, 42, 84, 64, 70); p.inst(4, 10, 62, 84, 90); p.inst(5, 52, 60, 64, 90); p.inst(9, 0, 60, 64, 60); H = ['F', 'C/E', 'Dm7', 'Am', 'F', 'G', 'Am', 'F', 'C/G', 'G']; H = H[:nb - 1] + ['Gsus'] if nb <= 10 else (H * 3)[:nb]
    M_ = ['-:1 A4:.5 C5:.5 E5:1 D5:1', 'E5:1.5 D5:.5 C5:1 G4:1', '-:.5 F4:.5 A4:.5 C5:.5 F5:1 E5:1', 'E5:2 C5:1 B4:1', 'A4:.5 C5:.5 F5:.5 G5:.5 A5:1 G5:1', 'G5:1.5 F5:.5 D5:1 B4:1', 'C5:1 E5:1 A5:1.5 G5:.5', 'F5:1 E5:.5 D5:.5 C5:2', 'E5:1 G5:1 C6:2', 'B5:2 D6:2']
    for k in range(nb):
        t = k * 4; c = H[k]; u = k / max(1, nb - 1); L = acorde(c, 57); b = baixo(c, 36); p.n(0, [b, b + 12] if u > .45 else b, t, 3.8, 66 + 26 * u * cresce)
        for i, j in enumerate([0, 1, 2, 1, 0, 1, 2, 1] if u < .6 else [0, 2, 1, 2, 0, 2, 1, 2]): p.n(0, L[j % len(L)], t + i * .5, .9, 46 + 22 * u * cresce + (6 if i % 4 == 0 else 0), .012)
        p.linha(0, M_[k % 10], t, 78 + int(20 * u * cresce), .98)
        if u > .3: p.n(1, acorde(c, 60), t, 4, 40 + 52 * (u - .3) * cresce); p.n(3, b + 12, t, 4, 46 + 44 * (u - .3) * cresce)
        if u > .58: p.linha(2, M_[k % 10], t, 58 + int(34 * u), 1.0); p.n(5, acorde(c, 67), t, 4, 40 + 40 * (u - .5))
        if .28 < u < .62: p.linha(4, M_[k % 10], t, 44, .8)
        if u > .8: p.n(9, 47, t, 1, 60); p.b_('subida', t + 4 - 1.6 / p.b, .9)
    return p.render(dur, 2.6, .7) * .92
def tensao(dur, sem=1, tom=0):
    p = Partitura(60, tom, sem); p.inst(0, 44, 96, 50, 60); p.inst(1, 44, 84, 80, 60); p.inst(2, 47, 112, 64, 60); p.inst(3, 43, 100, 64, 50); n = int(dur / .25) + 1
    for i in range(n): u = i / n; p.n(0, ['C3', 'G3'] if i % 8 < 4 else ['Db3', 'Ab3'], i * .25, .26, int(44 + 66 * u)); p.n(1, 'C5' if i % 8 < 4 else 'B4', i * .25, .26, int(30 + 62 * u))
    for i in range(int(dur / .93) + 1): p.b_('coracao', i * .93, .62 + .06 * i); p.n(3, 'C2', i * .93, .5, 88)
    for i in range(12): p.n(2, 'C2', dur - 1.2 + i * .1, .1, 50 + i * 6)
    y = p.render(dur, .3); t = np.arange(len(y)) / SR; y += (np.stack([filtro(ru(len(y) / SR + .01, 21 + i)[:len(y)], 'band', (500, 5000)) for i in (0, 1)], 1) * (.05 * np.clip(t / dur, 0, 1) ** 2)[:, None]).astype(np.float32); return y * .95
def malandra(dur, sem=1, tom=0):
    p = Partitura(104, tom, sem); p.inst(0, 32, 118, 60, 25); p.inst(1, 26, 74, 84, 45); p.inst(2, 66, 90, 58, 60); p.inst(9, 0, 74, 64, 30); W = ['G2 Bb2 C3 C#3', 'D3 C3 Bb2 F#2', 'G2 B2 C3 D3', 'Eb3 D3 A2 F#2']; A = ['Gm7', 'D7', 'Gm7', 'D7']
    for k in range(int(dur / (4 * p.b)) + 1):
        t = k * 4
        for i, a in enumerate(W[k % 4].split()): p.n(0, a, t + i, .8, 104)
        p.n(1, acorde(A[k % 4], 62), t + .66, .3, 66); p.n(1, acorde(A[k % 4], 62), t + 2.66, .3, 62); p.grade('estalo', '....X.......X...', t, v=.8); p.grade(42, 'x..xx..xx..xx..x', t, v=.35)
    return p.render(dur) * .92
def casa(dur, sem=1, tom=0):
    """interior: violão, sanfona e triângulo, em passo leve"""
    p = Partitura(104, tom, sem); p.inst(0, 24, 108, 50, 35); p.inst(1, 21, 78, 78, 45); p.inst(2, 32, 100, 64, 15); p.inst(3, 73, 70, 84, 55); p.inst(9, 0, 74, 64, 25); A = ['G', 'Em', 'C', 'D7', 'G', 'E7', 'Am', 'D7']
    M_ = ['D5:.5 B4:.5 D5:.5 E5:.5 D5:1 B4:1', 'G4:.5 B4:.5 E5:1 D5:.5 B4:.5 -:1', 'C5:.5 E5:.5 G5:1 E5:.5 C5:.5 -:1', 'A4:.5 C5:.5 F#5:1! E5:.5 D5:.5 -:1', 'B4:.5 D5:.5 G5:1 F#5:.5 E5:.5 D5:1', 'E5:.5 G#4:.5 B4:.5 D5:.5 C#5:.5 B4:.5 -:1', 'C5:.5 E5:.5 A5:1 G5:.5 E5:.5 C5:1', 'D5:.5 C5:.5 A4:.5 F#4:.5 G4:1 -:1']
    for k in range(int(dur / (4 * p.b)) + 1):
        t = k * 4; c = A[k % 8]; L = acorde(c, 62); b = baixo(c, 40); p.n(2, b if b < 48 else b - 12, t, .9, 92); p.n(2, (b + 7) if b + 7 < 50 else b - 5, t + 2, .9, 86)
        for i, x in enumerate([0, 1, 2, 1, 2, 1, 0, 2]): p.n(0, L[x % len(L)], t + i * .5, .6, 84 if i % 2 == 0 else 66, .010)
        p.n(0, b + 12 if b < 45 else b, t, 1, 86)
        if k % 16 >= 0: p.linha(1 if (k // 8) % 2 == 0 else 3, M_[k % 8], t, 78, .85)
        p.grade(81, 'x.o.x.o.x.o.x.o.', t, v=.30); p.grade('ganza', 'xoxoxoxoxoxoxoxo', t, v=.55); p.grade('surdo', 'X.....x.X.......', t, v=.32)
    return p.render(dur) * .95
def misterio(dur, sem=1, tom=0):
    p = Partitura(92, tom, sem); p.inst(0, 8, 92, 70, 80); p.inst(1, 45, 100, 50, 45); p.inst(2, 49, 60, 64, 80); p.inst(3, 71, 74, 60, 60); p.inst(9, 0, 62, 64, 50); A = ['Em', 'C', 'Am', 'B7']
    M_ = ['E5:.5 G5:.5 B5:1 A5:.5 G5:.5 -:1', 'E5:.5 G5:.5 C6:1 B5:.5 G5:.5 -:1', 'A5:.5 C6:.5 E6:1 D6:.5 C6:.5 -:1', 'B5:.5 A5:.5 F#5:.5 D#5:.5 B4:1 -:1']
    for k in range(int(dur / (4 * p.b)) + 1):
        t = k * 4; c = A[k % 4]; p.linha(0, M_[k % 4], t, 72, .9); p.n(2, acorde(c, 57), t, 4, 48); b = baixo(c, 40)
        for i in range(4): p.n(1, [b, acorde(c, 59)[1], acorde(c, 59)[2], acorde(c, 59)[1]][i], t + i, .3, 80)
        p.grade(76, '..x...x...x.x...', t, v=.25); p.grade(81, 'x...............', t, v=.35)
    return p.render(dur, 2) * 1.0
def saudade(dur, sem=1, tom=0): return (piano(dur, sem, tom, .8) * .8 + _violao(dur, sem, tom) * .55)
def _violao(dur, sem, tom):
    nb = max(2, round(dur / 3.35)); p = Partitura(nb * 4 * 60 / dur, tom, sem + 5); p.inst(0, 24, 104, 40, 70); H = ['F', 'C/E', 'Dm7', 'Am', 'F', 'G', 'Am', 'F', 'C/G', 'G']; H = H[:nb - 1] + ['Gsus'] if nb <= 10 else (H * 3)[:nb]
    for k in range(nb):
        L = acorde(H[k], 60)
        for i, j in enumerate([0, 1, 2, 1, 2, 1, 2, 1]): p.n(0, L[j % len(L)], k * 4 + i * .5 + .25, .8, 58, .012)
    return p.render(dur, 2.6, .7)
def nada(dur, sem=1, tom=0): return np.zeros((int((dur + .5) * SR), 2), np.float32)
def funk(dur, sem=1, tom=0):
    """batidão carioca instrumental: tambor sincopado, baixo e assobio"""
    p = Partitura(130, tom, sem); p.inst(0, 38, 116, 64, 10); p.inst(1, 78, 86, 72, 45); p.inst(2, 12, 90, 48, 35); p.inst(3, 81, 58, 84, 30); p.inst(9, 0, 104, 64, 15); A = ['Am', 'Am', 'F', 'E7']
    M_ = ['A5:.5 -:.25 C6:.25 -:.25 B5:.25 A5:.5 E5:1 -:1', 'A5:.5 -:.25 C6:.25 -:.25 D6:.25 C6:.5 B5:.5 A5:.5 -:1', 'F5:.5 -:.25 A5:.25 -:.25 G5:.25 F5:.5 C5:1 -:1', 'E5:.5 -:.25 G#5:.25 -:.25 B5:.25 D6:.5 B5:.5 G#5:.5 -:1']
    for k in range(int(dur / (4 * p.b)) + 1):
        t = k * 4; c = A[k % 4]; b = baixo(c, 33)
        for i in (0, .75, 1.5, 2.5, 3): p.n(0, b + (12 if i == 2.5 else 0), t + i, .35, 104)
        if k % 8 >= 4: p.linha(1, M_[k % 4], t, 84, .8)
        for i in (.5, 1.25, 2, 2.75, 3.5): p.n(2, acorde(c, 69)[int(i * 4) % 3], t + i, .2, 72)
        if k % 8 >= 6: p.n(3, acorde(c, 69), t + 3, .5, 60)
        p.grade('bumbo', 'X..X....X..X..x.', t, v=.95); p.grade(63, '...X..X...X.X...', t, v=.95); p.grade(64, 'x.......x.....XX', t, v=.8); p.grade('caixa', '....X.......X...' if k % 4 < 3 else '....X.......XxXX', t, v=.55); p.grade('chimbal', 'x.x.x.x.x.x.x.x.', t, v=.9); p.grade('palma', '......X.....X...', t, v=.6)
    return p.render(dur) * .74
def samba(dur, sem=1, tom=0):
    """roda de samba leve: cavaquinho, sete cordas, surdo, pandeiro e tamborim"""
    p = Partitura(100, tom, sem); p.inst(0, 25, 92, 78, 30); p.inst(1, 24, 104, 46, 30); p.inst(2, 73, 80, 64, 50); p.inst(9, 0, 88, 64, 20); A = ['C', 'A7', 'Dm7', 'G7', 'C', 'C7', 'F', 'G7']
    M_ = ['-:.5 E5:.25 G5:.25 A5:.5 G5:.25 E5:.75 C5:.5 -:1', 'C#5:.5 E5:.25 G5:.75 E5:.5 C#5:.5 A4:.5 -:1', 'D5:.5 F5:.25 A5:.75 G5:.25 F5:.5 D5:.75 -:1', 'B4:.5 D5:.25 F5:.75 E5:.25 D5:.5 B4:.75 -:1', 'C5:.5 E5:.25 G5:.75 A5:.5 G5:.5 E5:.5 -:1', 'Bb4:.5 C5:.25 E5:.75 G5:.5 E5:.5 C5:.5 -:1', 'A4:.5 C5:.25 F5:.75 A5:.5 G5:.5 F5:.5 -:1', 'G5:.25 F5:.25 D5:.5 B4:.5 G4:.5 -:.5 G4:.25 A4:.25 B4:1']
    for k in range(int(dur / (4 * p.b)) + 1):
        t = k * 4; c = A[k % 8]; L = acorde(c, 72); b = baixo(c, 40)
        for i, x in enumerate('x.xx.x.xx.x.xx.x'):
            if x == 'x': p.n(0, L, t + i * .25, .14, 74 if i % 4 else 88, .004)
        for q, i in ((b, 0), (b + 7, 1.5), (b + 12, 2), (b + 7, 3), (b + 4, 3.5)): p.n(1, q, t + i, .45, 90)
        if k % 16 < 12: p.linha(2, M_[k % 8], t, 80, .85)
        p.grade('surdo', 'o.......X.....x.', t, v=.95); p.grade('ganza', 'XooxXooxXooxXoox', t, v=.95); p.grade('tamborim', 'x.x.xx.x.x.xx.x.', t, v=.62); p.grade(79, 'x..x..x...x.x...', t, v=.35)
    return p.render(dur) * .86
def romance(dur, sem=1, tom=0):
    """amor e fofura: piano, cordas e celesta"""
    p = Partitura(76, tom, sem); p.inst(0, 0, 100, 58, 75); p.inst(1, 48, 74, 70, 80); p.inst(2, 8, 80, 84, 85); p.inst(3, 73, 72, 48, 80); p.inst(4, 32, 84, 64, 20); A = ['CM7', 'Am7', 'Dm7', 'G7', 'Em7', 'Am7', 'FM7', 'G7']
    M_ = ['G5:1.5 E5:.5 B5:1 G5:1', 'A5:1.5 G5:.5 E5:2', 'F5:1.5 E5:.5 A5:1 F5:1', 'D5:1.5 F5:.5 B5:2', 'B5:1.5 A5:.5 G5:1 E5:1', 'C6:1.5 B5:.5 A5:2', 'A5:1 G5:.5 F5:.5 E5:1 C5:1', 'D5:1 G5:1 B4:2']
    for k in range(int(dur / (4 * p.b)) + 1):
        t = k * 4; c = A[k % 8]; L = acorde(c, 60); p.n(1, acorde(c, 62), t, 4, 50); p.n(4, baixo(c, 40), t, 1.8, 78); p.n(4, baixo(c, 40), t + 2.5, 1.3, 66)
        for i in range(8): p.n(0, L[[0, 2, 1, 3, 2, 1, 2, 1][i] % len(L)], t + i * .5, .9, 58, .012)
        p.linha(3 if k % 16 < 8 else 0, M_[k % 8], t, 76, .95)
        if k % 2: p.linha(2, '-:2 G6:.25 E6:.25 C6:.25 G5:.25 -:1', t, 48)
        p.grade('estalo', '....x.......x...', t, v=.25)
    return p.render(dur, 2.2, .6) * .95
def correria(dur, sem=1, tom=0):
    """perseguição boba: sax, banjo e xilofone a galope"""
    p = Partitura(168, tom, sem); p.inst(0, 65, 92, 60, 30); p.inst(1, 105, 82, 84, 25); p.inst(2, 13, 80, 44, 35); p.inst(3, 58, 100, 64, 15); p.inst(9, 0, 92, 64, 20); A = ['F', 'F', 'C7', 'F', 'Bb', 'F', 'G7', 'C7']
    M_ = ['F5:.5 A5:.5 C6:.5 A5:.5 F5:.5 G5:.5 A5:.5 F5:.5', 'C6:.5! C6:.5 A5:.5 F5:.5 A5:1 -:1', 'G5:.5 Bb5:.5 C6:.5 Bb5:.5 G5:.5 A5:.5 Bb5:.5 G5:.5', 'A5:.5! G5:.5 F5:.5 E5:.5 F5:1 -:1', 'D6:.5 Bb5:.5 F5:.5 Bb5:.5 D6:.5 C6:.5 Bb5:.5 D6:.5', 'C6:.5! A5:.5 F5:.5 A5:.5 C6:1 -:1', 'B5:.5 D6:.5 G5:.5 B5:.5 D6:.5 C6:.5 B5:.5 A5:.5', 'G5:.5 E5:.5 G5:.5 Bb5:.5 C6:1! C6:1!']
    for k in range(int(dur / (4 * p.b)) + 1):
        t = k * 4; c = A[k % 8]; L = acorde(c, 67); b = baixo(c, 36); p.linha(0, M_[k % 8], t, 90, .7)
        for i in range(4): p.n(3, b if i % 2 == 0 else b - 5, t + i, .4, 94); p.n(1, L, t + i + .5, .2, 76); p.n(1, L[i % 3], t + i + .25, .15, 56)
        if k % 4 == 3: p.linha(2, 'F6:.25 E6:.25 D6:.25 C6:.25 Bb5:.25 A5:.25 G5:.25 F5:.25 -:2', t, 74)
        p.grade('caixa', '..x...x...x...x.', t, v=.5); p.grade('bumbo', 'X...X...X...X...', t, v=.5); p.grade(76, 'x.xxx.xxx.xxx.xx', t, v=.45); p.grade('chimbal', '..x...x...x...x.', t, v=.8)
        if k % 8 == 7: p.n(9, 49, t + 3.9, 1, 74)
    return p.render(dur) * .76
def novela(dur, sem=1, tom=0):
    """traição e segredo: cordas nervosas, tímpano e pancadas de orquestra"""
    p = Partitura(88, tom, sem); p.inst(0, 48, 100, 50, 60); p.inst(1, 44, 80, 80, 60); p.inst(2, 47, 108, 64, 55); p.inst(3, 55, 84, 64, 50); p.inst(4, 0, 88, 58, 60); p.inst(5, 43, 100, 70, 40); A = ['Dm', 'Bb', 'Gm', 'A7', 'Dm', 'F', 'Gm', 'A7']
    M_ = ['D5:1.5 E5:.5 F5:1 A5:1', 'F5:1.5 E5:.5 D5:2', 'G5:1.5 A5:.5 Bb5:1 G5:1', 'A5:1 G5:.5 F5:.5 E5:2', 'D6:1.5 C6:.5 A5:1 F5:1', 'C6:1.5 Bb5:.5 A5:2', 'Bb5:1 A5:1 G5:1 D5:1', 'C#5:1 E5:1 A5:2']
    for k in range(int(dur / (4 * p.b)) + 1):
        t = k * 4; c = A[k % 8]; L = acorde(c, 60); b = baixo(c, 36); p.n(5, b, t, 3.6, 88)
        for i in range(16): p.n(1, L[i % 3] if i % 4 else L[0], t + i * .25, .24, 52 + (18 if i % 4 == 0 else 0))
        p.linha(0, M_[k % 8], t, 84, .98)
        for i in range(8): p.n(4, L[[0, 1, 2, 1][i % 4]] + 12 * (i % 4 == 2), t + i * .5, .5, 58)
        p.n(2, b, t, .6, 96); p.n(2, b, t + 2.5, .3, 70); p.n(2, b, t + 3, .6, 82)
        if k % 4 == 0: p.n(3, [b + 24, *[q for q in L]], t, .5, 92)
        if k % 4 == 3: p.b_('subida', t + 4 - 1.6 / p.b, .7)
    return p.render(dur, 1.8, .5) * .82
def heroi(dur, sem=1, tom=0):
    """vitória e virada por cima: metais, marcha e cordas"""
    p = Partitura(118, tom, sem); p.inst(0, 56, 96, 60, 50); p.inst(1, 60, 92, 78, 50); p.inst(2, 48, 88, 50, 60); p.inst(3, 58, 104, 64, 30); p.inst(4, 47, 96, 64, 45); p.inst(9, 0, 84, 64, 35); A = ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'G']
    M_ = ['C5:.75 C5:.25 G5:2 E5:1', 'D5:.75 D5:.25 B5:2 G5:1', 'C6:1 B5:.5 A5:.5 E5:2', 'F5:.75 G5:.25 A5:1 C6:2', 'E6:1.5! D6:.5 C6:1 G5:1', 'D6:1.5 C6:.5 B5:1 G5:1', 'A5:.5 B5:.5 C6:1 A5:1 F5:1', 'G5:1 A5:.5 B5:.5 D6:2!']
    for k in range(int(dur / (4 * p.b)) + 1):
        t = k * 4; c = A[k % 8]; L = acorde(c, 64); b = baixo(c, 36); p.linha(0, M_[k % 8], t, 94, .95); p.n(1, L, t, 1.8, 72); p.n(1, L, t + 2, 1.8, 70); p.n(3, b, t, .9, 98); p.n(3, b + 7, t + 2, .9, 90); p.n(4, b, t, .5, 90)
        for i in range(8): p.n(2, L[i % len(L)], t + i * .5, .48, 60)
        p.grade('caixa', 'x..xx.xxx..xx.xx', t, v=.42); p.grade('bumbo', 'X.......X.......', t, v=.75)
        if k % 4 == 0: p.b_('prato', t, .8)
    return p.render(dur, 1.6, .45) * .72
def fofo(dur, sem=1, tom=0):
    """dia bom: ukulele, assobio, palmas"""
    p = Partitura(112, tom, sem); p.inst(0, 24, 100, 74, 35, 1); p.inst(1, 78, 84, 56, 50); p.inst(2, 32, 100, 64, 15); p.inst(3, 11, 74, 44, 45); p.inst(9, 0, 74, 64, 25); A = ['C', 'G', 'Am', 'F', 'C', 'G', 'F', 'C']
    M_ = ['G5:.5 E5:.5 G5:.5 C6:.5 -:.5 B5:.5 A5:.5 G5:.5', 'D5:.5 G5:.5 B5:1 A5:.5 G5:.5 -:1', 'C6:.5 A5:.5 E5:.5 A5:.5 -:.5 G5:.5 E5:1', 'F5:.5 A5:.5 C6:1 A5:.5 F5:.5 -:1', 'E5:.5 G5:.5 C6:.5 D6:.5 E6:1 C6:1', 'D6:.5 B5:.5 G5:.5 B5:.5 D6:1 -:1', 'C6:.5 A5:.5 F5:.5 A5:.5 G5:.5 F5:.5 D5:1', 'E5:.5 G5:.5 C6:1 -:2']
    for k in range(int(dur / (4 * p.b)) + 1):
        t = k * 4; c = A[k % 8]; L = acorde(c, 62); b = baixo(c, 40)
        for i, x in enumerate('x.xx.xx.'):
            if x == 'x': p.n(0, L, t + i * .5, .3, 82 if i in (0, 3) else 66, .012)
        p.n(2, b, t, .9, 92); p.n(2, b + 7 if b < 45 else b - 5, t + 2, .9, 84)
        if k % 16 >= 2: p.linha(1, M_[k % 8], t, 78, .85)
        if k % 2: p.linha(3, '-:3 G5:.25 C6:.25 E6:.5', t, 60)
        p.grade('palma', '....X.......X...', t, v=.45); p.grade('ganza', 'x.xox.xox.xox.xo', t, v=.7); p.grade('bumbo', 'X.....x.X.......', t, v=.4)
    return p.render(dur) * .92
TEMAS = {f.__name__: f for f in (festa, conga, suspense, vazio, piano, tensao, malandra, casa, misterio, saudade, nada, funk, samba, romance, correria, novela, heroi, fofo)}
def tema(nome, dur, sem=1, tom=0): return TEMAS[nome](dur, sem, tom)
if __name__ == '__main__':
    import sys, time
    for n in sys.argv[1:] or TEMAS: a = time.time(); y = tema(n, 10.0); r = np.sqrt((y[:SR * 10] ** 2).mean()); print(f'{n:10s} pico {abs(y).max():.2f} rms {20 * np.log10(r + 1e-9):6.1f} dB  {time.time() - a:.1f}s')
