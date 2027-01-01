"""Efeitos sonoros do estúdio. sons.som(nome, k) devolve um array estéreo float32 48 kHz; k (ocorrência) varia o som repetido.
Fontes: síntese própria, instrumentos do FluidR3 (MIT) e amostras da Kenney (CC0) em estudio/sons/kenney; gritos feitos com vozes sintéticas livres."""
import os, sys, functools, numpy as np, soundfile as sf
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scipy.signal import fftconvolve, sosfilt, butter
from musicas import SR, Partitura, filtro, T, ru
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'sons'); S = {}
def s_(f): S[f.__name__.rstrip('_')] = f; return f
def est(x): return x if x.ndim == 2 else np.stack([x, x], 1)
@functools.lru_cache(400)
def _le(n):
    x, sr = sf.read(f'{D}/{n}.ogg', dtype='float32', always_2d=True); x = x if x.shape[1] == 2 else np.repeat(x[:, :1], 2, 1)
    if sr != SR: k = int(len(x) * SR / sr); i = np.linspace(0, len(x) - 1, k); x = np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
    return x.astype(np.float32)
def am(n, semi=0, v=1.0, pico=True):
    x = _le(n); 
    if semi: k = max(2, int(len(x) * 2 ** (-semi / 12))); i = np.linspace(0, len(x) - 1, k); x = np.stack([np.interp(i, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
    m = abs(x).max() if pico else 1; return x / (m + 1e-9) * v
def ke(n, k=0, tot=5, semi=0, v=1.0): return am(f'kenney/{n}_{k % tot:03d}', semi, v)
def junta(*L, dur=None):
    """junta (som, instante, volume, lado -1..1)"""
    L = [(est(x), t, v, p) for x, t, v, p in ((*l, *(0, 1, 0)[len(l) - 1:]) for l in L)]; n = int(dur * SR) if dur else max(int(t * SR) + len(x) for x, t, _, _ in L); y = np.zeros((n, 2), np.float32)
    for x, t, v, p in L: a = int(t * SR); b = min(n, a + len(x)); y[a:b] += (x[:b - a] * v * np.array([min(1, 1 - p), min(1, 1 + p)])).astype(np.float32) if b > a else 0
    return y
def eco(x, d=1.0, m=.25, f=6000, sem=1):
    x = est(x); n = int(d * SR); t = T(d)[:n]; h = np.stack([filtro(ru(d, sem + i)[:n], 'low', f) for i in (0, 1)], 1) * np.exp(-t * 6.5 / d)[:, None]; h /= np.sqrt((h ** 2).sum(0)); y = np.concatenate([x, np.zeros((n, 2), x.dtype)]); w = np.stack([fftconvolve(x[:, i], h[:, i]) for i in (0, 1)], 1); y[:len(w)] = y[:len(w)] * (1 - m) + w[:len(y)] * m; return y.astype(np.float32)
def varre(f0, f1, d, curva=1.0, vib=0, fv=6): t = T(d); f = f0 * (f1 / f0) ** ((t / d) ** curva) * (1 + vib * np.sin(2 * np.pi * fv * t)); return np.cumsum(f) * 2 * np.pi / SR
def bate(d, k): return np.exp(-T(d) * k)
def sino(f, d=1.2, v=1.0, q=4.0): t = T(d); return v * sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t * q * g) for r, a, g in ((1, 1, 1), (2.76, .5, 1.7), (5.4, .25, 2.8), (8.93, .10, 4)))
def corpo(x, a=.004, r=.02): n = len(x); e = np.ones(n); A, R = int(a * SR), int(r * SR); e[:A] = np.linspace(0, 1, A); e[-R:] *= np.linspace(1, 0, R); return x * (e if x.ndim == 1 else e[:, None])
def midi(prog, notas, dur, rev=60, cauda=.8, bpm=60, tom=0, oit=0): p = Partitura(bpm, tom, 3); p.inst(0, prog, 118, 64, rev, oit); [p.n(0, a, t, d, v, 0) for a, t, d, v in notas]; return p.render(dur, cauda, .5)
def faixa_(d, f0, f1, larg, sem=1, curva=1.0):
    """ruído com o tom andando de f0 a f1 (sopro)"""
    x = ru(d, sem); t = T(d); fs = np.geomspace(min(f0, f1) * .7, max(f0, f1) * 1.4, 9); c = f0 * (f1 / f0) ** ((t / d) ** curva); return sum(filtro(x, 'band', (f / larg, min(f * larg, 22000)), 1) * np.exp(-(np.log(c / f) / np.log(1.35)) ** 2) for f in fs)
def estalidos(d, n, q, sem=1, f=(2500, 12000)):
    r = np.random.default_rng(sem); y = np.zeros(int(d * SR) + 800)
    for _ in range(n): a = int(r.beta(1, q) * d * SR); m = int(r.uniform(60, 420)); y[a:a + m] += r.standard_normal(m) * np.exp(-np.arange(m) / (m * .25)) * r.uniform(.2, 1)
    return filtro(y, 'band', f)

# ----- festa -----
@s_
def bum(k): t = T(1.5); r = 1 + .12 * np.sin(k * 2.3); x = .95 * np.sin(varre(105 * r, 34, 1.5, .35)) * np.exp(-t * 4.6) + .55 * filtro(ru(1.5, 30 + k), 'low', 1500 * r) * np.exp(-t * 11) + .10 * filtro(ru(1.5, 60 + k), 'high', 2500) * np.exp(-t * 22); return eco(junta((x, 0, 1, .25 * np.sin(k * 1.7)), (estalidos(.9, 46, 2.5, 80 + k), .16, .10, -.3 * np.sin(k * 1.7))), 1.5, .34, 3800)
@s_
def estalos(k): return eco(junta((estalidos(1.3, 170, 1.5, 3), 0, .5, -.3), (estalidos(1.3, 150, 1.6, 4), .05, .5, .3)), .9, .25)
@s_
def fiu(k): d = .74; t = T(d); return eco((np.sin(varre(760, 2850, d, .8, .012, 23)) * .5 + .22 * faixa_(d, 1200, 4200, 1.3, 5)) * np.sin(np.pi * np.minimum(1, t / d * 1.02)) ** .5, .5, .2)
@s_
def pof(k): t = T(.4); return eco(.8 * filtro(ru(.4, 7), 'low', 900) * np.exp(-t * 17) * np.minimum(1, t * 160) + .5 * np.sin(varre(150, 62, .4, .5)) * np.exp(-t * 15), .4, .18, 2500)
@s_
def pavio(k): d = 1.05; t = T(d); return corpo(junta((filtro(ru(d, 8), 'high', 5200) * (.35 + .3 * abs(filtro(ru(d, 9), 'low', 30)) * 14).clip(0, 1) * .16, 0, 1, .2), (estalidos(d, 60, 1.0, 10), 0, .30, .2)), .05, .1)
@s_
def grito(k): return am(['grito1', 'anonovo', 'grito1', 'grito1'][k % 4], [0, 0, 1.2, -1][k % 4])
@s_
def anonovo(k): return am('anonovo')
@s_
def ei(k): return am('ei', k % 3)
@s_
def nao(k): return am('nao')
@s_
def aplauso(k): return corpo(midi(126, [('C4', 0, 2.2, 110), ('E4', .02, 2.2, 100), ('G4', .05, 2.2, 90)], 2.2), .02, .5)
@s_
def virada(k): return junta((bum(9), 0, 1), (am('grito1'), .02, .55), (corneta(0), .10, .35, -.4), (eco(filtro(ru(2.0, 12), 'high', 3600) * bate(2.0, 2.2), .8, .2), 0, .30), (estalidos(1.2, 90, 1.6, 14), .2, .18, .4))
@s_
def estouro(k): t = T(.22); return eco(junta((filtro(ru(.22, 15), 'band', (500, 7000)) * np.exp(-t * 42), 0, 1), (np.sin(varre(420, 90, .22, .4)) * np.exp(-t * 26), 0, .8), (folhas(1), .08, .25)), .5, .2)
@s_
def corneta(k): d = .62; t = T(d); f = varre(352, 415, d, .5, .012, 30); x = np.tanh(3 * (np.sin(f) + .6 * np.sin(2 * f) + .45 * np.sin(3 * f) + .3 * np.sin(4 * f))) * (.8 + .2 * np.sin(2 * np.pi * 31 * t)); return eco(corpo(filtro(x, 'band', (500, 4200)), .03, .12) * .7, .5, .2)
# ----- movimento -----
@s_
def vum(k): d = .34 + .05 * (k % 3); t = T(d); a, b = [(420, 2600), (2400, 520), (600, 3300)][k % 3]; x = faixa_(d, a, b, 1.5, 20 + k) * np.sin(np.pi * t / d) ** 1.6; p = np.linspace(-.55, .55, len(x)) * (1 if k % 2 else -1); return np.stack([x * np.minimum(1, 1 - p), x * np.minimum(1, 1 + p)], 1)
@s_
def passos(k): r = np.random.default_rng(40 + k); return junta(*[(ke(['footstep_concrete', 'footstep_carpet'][i % 2], int(r.integers(5)), 5, r.uniform(-2, 3)), i * .088 + r.uniform(0, .03), r.uniform(.5, 1), r.uniform(-.6, .6)) for i in range(12)])
@s_
def passo(k): return ke('footstep_wood', k, 5, 0)
@s_
def patas(k): return junta(*[(ke('footstep_wood', i, 5, 9), i * .105 + .02 * (i % 2), .8, (i % 2 - .5) * .5) for i in range(8)])
@s_
def pulo(k): d = .19; return corpo(np.sin(varre(250 + 25 * (k % 3), 640 + 50 * (k % 3), d, .7)) * .7 * np.sin(np.pi * T(d) / d) ** .5, .004, .04)
@s_
def boing(k): d = .62; t = T(d); return (np.sin(varre(190, 330, d, .5) + 5.5 * np.exp(-t * 5) * np.sin(2 * np.pi * 21 * t)) * np.exp(-t * 5) * .8).astype(np.float32)
@s_
def escorrega(k): d = .62; return eco(corpo(np.sin(varre(1500, 300, d, 1.0, .02, 11)) * .6, .02, .08), .4, .15)
@s_
def freada(k): d = .46; t = T(d); f = varre(1180, 760, d, .8, .02, 37); return corpo(junta((filtro(np.tanh(2.5 * np.sin(f) + 1.2 * np.sin(1.51 * f)), 'band', (800, 5200)), 0, .55), (faixa_(d, 2600, 1300, 1.4, 21), 0, .5)), .008, .12)
@s_
def tum(k): t = T(.8); return eco(junta((np.sin(varre(88, 36, .8, .5)) * np.exp(-t * 6), 0, 1), (ke('impactSoft_heavy', 1, 5, -5), 0, .9), (ke('impactPlate_heavy', 2, 5, -9), .01, .25)), .7, .2, 2200)
@s_
def grave(k): t = T(1.3); return np.tanh(1.8 * np.sin(varre(82, 27, 1.3, .7)) * np.exp(-t * 2.6)) * .9
@s_
def tremor(k): d = .85; return corpo(junta(*[(ke('impactWood_light', i, 5, 7 + (i % 2) * 2), i * .062, .55 + .2 * (i % 2), (i % 2 - .5) * .4) for i in range(13)], dur=d), .02, .15)
# ----- pancadas e objetos -----
@s_
def tapa(k): t = T(.16); return junta((ke('impactPunch_medium', k, 5, 2), 0, 1), (filtro(ru(.16, 22 + k), 'band', (1300, 6500)) * np.exp(-t * 48), 0, .75))
@s_
def chinelada(k): t = T(.2); return eco(junta((filtro(ru(.2, 25 + k), 'band', (900, 7500)) * np.exp(-t * 40), 0, 1.1), (ke('impactPunch_heavy', k, 5, 5), 0, .9), (np.sin(varre(520, 210, .2, .4)) * np.exp(-t * 34), 0, .5)), .45, .2)
@s_
def tapinha(k): return ke('impactSoft_medium', k, 5, 2)
@s_
def ombro(k): return ke('impactSoft_medium', 3, 5, -1)
@s_
def abraco(k): return junta((ke('impactSoft_heavy', 2, 5, -2), 0, 1), (papel(3), .05, .18), (np.sin(varre(230, 340, .22, 1)) * np.sin(np.pi * T(.22) / .22) ** 2, .05, .16))
@s_
def quebra(k): return eco(junta((ke('impactWood_heavy', 1), 0, 1), (ke('impactPlate_heavy', 0, 5, -3), .01, .5), (ke('impactMetal_light', 2, 5, 3), .07, .3)), .5, .16)
@s_
def carimbo(k): t = T(.3); return eco(junta((ke('impactWood_heavy', 3, 5, -3), 0, 1), (ke('impactPunch_heavy', 1, 5, -2), 0, 1), (np.sin(varre(120, 45, .3, .5)) * np.exp(-t * 14), 0, .8), (papel(5), .02, .2)), .55, .18, 3500)
@s_
def clunk(k): return eco(junta((ke('impactMetal_heavy', k, 5, -7), 0, 1), (ke('impactPlate_heavy', k + 1, 5, -8), .015, .7)), 1.4, .34, 2600)
@s_
def clic(k): return junta((ke('switch', 1 + k % 5, 7), 0, 1), (ke('click', k % 4 + 1, 6, 3), .055, .7))
@s_
def cai(k): return junta(*[(ke('impactWood_light', i + k, 5, 2 + k), t, v, .2) for i, (t, v) in enumerate(((0, 1), (.17, .55), (.27, .32), (.33, .18)))])
@s_
def chacoalho(k): r = np.random.default_rng(50); L = ['impactWood_light', 'impactTin_medium', 'impactPlate_light', 'impactGeneric_light', 'impactWood_medium']; return junta(*[(ke(L[int(r.integers(5))], int(r.integers(5)), 5, r.uniform(-1, 5)), i * .078 + r.uniform(0, .03), r.uniform(.35, .9), r.uniform(-.5, .5)) for i in range(11)])
@s_
def prato_(k): return junta((ke('impactPlate_light', k, 5, 4), 0, .9), (ke('impactGlass_light', k + 1, 5, 2), .01, .4))
S['prato'] = prato_
@s_
def colher(k): return junta(*[(ke('impactGlass_light', i, 5, 7), i * .13, .7 - .1 * i, .2) for i in range(3)])
@s_
def cadeira(k): d = .42; return junta((corpo(filtro(np.tanh(3 * np.sin(varre(150, 210, d, 1, .06, 27))), 'band', (250, 2600)), .03, .1), 0, .35), (faixa_(d, 500, 900, 1.6, 27) * np.sin(np.pi * T(d) / d), 0, .5), (ke('impactWood_medium', 2, 5, -2), d - .04, .7))
@s_
def toc(k): return eco(junta(*[(ke('impactWood_medium', i, 5, -4), t, v) for i, (t, v) in enumerate(((0, 1), (.21, .85), (.42, .95)))]), .8, .24, 3000)
@s_
def toctoc(k): return eco(junta(*[(ke('impactWood_medium', i + 1, 5, -4), t, v) for i, (t, v) in enumerate(((0, .95), (.17, 1.0)))]), .8, .24, 3000)
@s_
def range_(k): d = .9; t = T(d); f = varre(210, 340, d, 1, .05, 7); x = filtro(np.tanh(4 * np.sin(f + 2 * np.sin(2 * np.pi * 33 * t))), 'band', (350, 3200)) * (.4 + .6 * abs(np.sin(2 * np.pi * 3.1 * t))); return eco(corpo(x, .06, .2) * .4, .6, .2)
S['porta'] = range_
@s_
def pote(k): return junta((ke('open', 1, 4), 0, .8), (np.sin(varre(300, 900, .07, 1)) * np.hanning(int(.07 * SR)), .03, .6))
@s_
def chuva(k): d = 2.0; return corpo(np.stack([filtro(ru(d, 70 + i), 'band', (900, 9000)) for i in (0, 1)], 1) * .30, .15, .4)
@s_
def bolha(k): return junta(*[(corpo(np.sin(varre(320 + 90 * (i % 3), 900 + 160 * (i % 4), .08, 1)), .004, .03), i * .09 + .02 * (i % 2), .6, (i % 3 - 1) * .5) for i in range(6)])
@s_
def engole(k): return junta((corpo(np.sin(varre(420, 170, .12, 1)), .01, .04), 0, .9), (corpo(np.sin(varre(200, 330, .10, 1)), .01, .04), .13, .7))
# ----- papel -----
@s_
def papel(k): d = .32; r = np.random.default_rng(90 + k); a = np.interp(np.linspace(0, 14, int(d * SR)), np.arange(15), r.uniform(.05, 1, 15) ** 2); return corpo(np.stack([filtro(ru(d, 91 + k + i * 7), 'band', (1800, 9500)) for i in (0, 1)], 1) * a[:, None] * .8, .01, .08)
@s_
def virapapel(k): d = .30; t = T(d); return junta((faixa_(d, 1500, 5200, 1.5, 95) * np.sin(np.pi * t / d) ** 1.4, 0, .7), (filtro(ru(.05, 96), 'high', 2500) * bate(.05, 90), d - .06, .7))
@s_
def folhas(k): r = np.random.default_rng(97 + k); return junta(*[(virapapel(0) if i % 3 == 0 else papel(i), r.uniform(0, .85), r.uniform(.35, .9), r.uniform(-.8, .8)) for i in range(13)])
@s_
def lapis(k): d = .62; t = T(d); return corpo(filtro(ru(d, 101 + k), 'band', (1500, 6500)) * abs(np.sin(2 * np.pi * 4.6 * t + .7 * np.sin(2 * np.pi * 1.7 * t))) ** 1.5 * .55, .02, .06)
# ----- celular e máquina -----
@s_
def teclas(k): return junta(*[(ke('click', 1 + (i * 2 + k) % 5, 6, 5 + (i * 3) % 4), t, .8, .1) for i, t in enumerate((0, .09, .16, .27, .34, .45))])
@s_
def notif(k): return eco(junta((corpo(np.sin(2 * np.pi * 880 * T(.10)) + .3 * np.sin(2 * np.pi * 1760 * T(.10)), .004, .05), 0, .6), (np.sin(2 * np.pi * 1318 * T(.35)) * bate(.35, 13), .09, .75)), .4, .15)
@s_
def pop(k): d = .085; return corpo(np.sin(varre(380 + 40 * (k % 3), 1150, d, .8)) * bate(d, 16), .003, .02)
@s_
def erro(k): t = T(.48); x = np.tanh(2 * (np.sign(np.sin(2 * np.pi * 146 * t)) * .5 + np.sign(np.sin(2 * np.pi * 155 * t)) * .5)); return corpo(filtro(x, 'low', 2400) * .6, .006, .05)
@s_
def caixa(k): return eco(junta((ke('impactMetal_light', 1, 5, 4), 0, .7), (ke('switch', 3, 7), .05, .8), (sino(2637, 1.1, .5, 4.5), .13, 1, -.2), (sino(3520, 1.1, .42, 5), .16, 1, .2), (ke('impactTin_medium', 2, 5, 3), .13, .35)), .6, .16)
@s_
def camera_(k): return junta((ke('switch', 5, 7, 2), 0, .9), (filtro(ru(.05, 111), 'band', (2000, 9000)) * bate(.05, 70), .02, .6), (ke('switch', 2, 7), .10, .8))
S['camera'] = camera_
@s_
def desliga(k): d = .95; t = T(d); f = varre(330, 32, d, .7); return corpo(filtro(np.tanh(2 * np.sin(f) + np.sin(2 * f)), 'low', 1500) * (1 - t / d) ** .7 * .7, .01, .1)
@s_
def relogio(k): return junta(*[(ke('tick', 1 + i % 2, 3, -3 * (i % 2)), i * .5, .9, 0) for i in range(4)])
# ----- brilho, magia, drama -----
@s_
def ting(k): f = [2093, 2349, 2637, 3136][k % 4]; return eco(junta((sino(f, 1.0, .7, 4.2), 0, 1), (sino(f * 1.5, .8, .35, 6), .035, 1, .3)), .8, .25, 9000)
@s_
def magia(k): r = [0, 4, 7, 12, 16, 19, 24]; b = 1046 * 2 ** (((k * 5) % 7) / 12); return eco(junta(*[(sino(b * 2 ** (x / 12), .8, .34, 6.5), i * .055, 1, (i / 6 - .5) * 1.2) for i, x in enumerate(r)]), .9, .3, 9000)
@s_
def badalada(k): return eco(junta((ke('impactBell_heavy', k, 5, -5), 0, 1), (sino(392, 3.0, .55, 1.3), 0, 1), (sino(196, 3.0, .4, 1.0), 0, 1)), 2.0, .35, 4500)
@s_
def gritofora(k): x = am('grito1' if k % 2 == 0 else 'anonovo'); return eco(filtro(filtro(x, 'low', 850), 'high', 140) * 1.6, 1.0, .3, 1200)
@s_
def sonho(k): L = [60, 64, 67, 71, 74, 76, 79, 83, 86, 88, 91, 95]; return junta((midi(46, [(n, i * .055, 1.2, 74 + i * 3) for i, n in enumerate(L)], 1.6, 90, 1.0), 0, 1.6), (magia(2), .45, .35))
@s_
def glamour(k): L = [67, 71, 74, 78, 79, 83, 86, 90, 91]; return junta((midi(46, [(n, i * .045, .9, 92) for i, n in enumerate(L)], 1.2, 80, .8), 0, 1.5), (ting(2), .42, .6))
@s_
def portal(k): d = 1.5; t = T(d); return junta((faixa_(d, 300, 5200, 1.6, 121) * (t / d) ** 1.5 * np.minimum(1, (d - t) * 6), 0, .55), (corpo(midi(52, [(n, 0, 1.7, 96) for n in (60, 64, 67, 72)], 1.6, 100, .8), .4, .5), 0, 1.8), (magia(1), .75, .5))
@s_
def desmancha(k): return eco(junta(*[(sino(1200 * 2 ** (((i * 5) % 24) / 12), .7, .22, 7), i * .07, 1 - i * .035, np.sin(i * 1.9) * .8) for i in range(20)], (faixa_(1.7, 2600, 8000, 1.5, 125) * np.sin(np.pi * T(1.7) / 1.7) ** 2, 0, .16)), 1.4, .4, 9000)
@s_
def susto(k): return junta((midi(55, [('C4', 0, .6, 127), ('F#4', 0, .6, 120)], .7, 70), 0, 1.5), (midi(48, [(84, 0, .55, 110), (85, 0, .55, 110), (90, 0, .55, 100)], .6, 70), 0, .8), (tum(0), 0, .6))
@s_
def revela(k): return junta((midi(57, [('C2', 0, 1.1, 122), ('C3', 0, 1.1, 124), ('G3', 0, 1.1, 116), ('C#4', .0, 1.1, 104)], 1.2, 80), 0, 1.3), (midi(47, [('C2', 0, .9, 127), ('C2', .12, .9, 110)], 1.0, 80), 0, 1.4), (midi(55, [('C3', 0, .7, 127)], .8, 70), 0, 1.0), (eco(filtro(ru(1.4, 131), 'high', 3500) * bate(1.4, 3.0), .8, .2), 0, .22))
@s_
def tensao(k): d = 1.9; t = T(d); return junta((midi(44, [(n, 0, 1.9, 90) for n in (48, 49, 55)], 1.9, 80), 0, 1.0), (faixa_(d, 250, 2600, 1.5, 133) * (t / d) ** 2, 0, .28))
@s_
def tensao2(k): return junta((midi(47, [('C2', i * .062, .1, 40 + i * 6) for i in range(14)], 1.0, 70), 0, 1.3), (midi(44, [(n, 0, 1.0, 100) for n in (60, 61, 66)], 1.0, 80), 0, .9))
@s_
def tuba(k): return midi(58, [('Bb2', 0, .20, 112), ('A2', .24, .20, 106), ('Ab2', .48, .20, 106), ('G2', .72, .7, 118)], 1.4, 40) * 1.4
@s_
def sax(k): return midi(66, [('D4', 0, .10, 96), ('F4', .10, .16, 104), ('G4', .27, .12, 108), ('G#4', .39, .08, 104), ('A4', .47, .30, 118), ('C5', .78, .14, 108), ('A4', .93, .5, 104)], 1.4, 80) * 1.5
@s_
def piano(k): return midi(0, [('F2', 0, 2, 78), ('C4', .02, 2, 70), ('F4', .04, 2, 72), ('A4', .06, 2, 78)], 1.8, 90, 1.2) * 1.4
@s_
def conga(k): p = Partitura(60, 0, 4); p.inst(9, 0, 120, 64, 25); [p.n(9, n, t, .1, v, 0) for n, t, v in ((63, 0, 104), (62, .10, 90), (63, .20, 112), (64, .32, 118), (64, .42, 120), (56, .42, 90))]; return p.render(.8, .5) * 1.4
@s_
def chocalho(k): return junta(*[(filtro(ru(.10, 140 + i), 'high', 4500) * np.sin(np.pi * T(.10) / .10) ** 2, i * .085, .4 + .1 * (i % 2), (i % 2 - .5) * .4) for i in range(6)])
@s_
def aranha(k): return midi(45, [(76 + i % 3, i * .085, .06, 92 - i * 4) for i in range(8)], .9, 40) * 1.5
@s_
def corda(k): d = .75; return junta((corpo(np.sin(varre(1900, 620, d, .9, .01, 14)) * .28, .02, .1), 0, 1), (chocalho(0), .0, .25))
@s_
def puxa(k): d = .26; return junta((corpo(np.sin(varre(330 + 40 * (k % 3), 1250, d, 1.2)) * .5, .01, .03), 0, 1), (faixa_(d, 700, 3600, 1.5, 145) * np.sin(np.pi * T(d) / d), 0, .6), (pop(k), d - .02, 1.0))
@s_
def oculos(k): return junta((vum(1), 0, .35), (ke('click', 2, 6, 4), .30, .7), (ke('click', 4, 6, 2), .36, .5))
# ----- gente e bichos -----
@s_
def crianca(k): return am('crianca')
@s_
def choroi(k): return am('bua')
@s_
def fungada(k): g = lambda d, q: corpo(faixa_(d, 900, 2600, 1.6, q, .7) * (T(d) / d) ** .6, .02, .03); return junta((g(.20, 151 + k), 0, .8), (g(.15, 153 + k), .26, .65))
@s_
def beijo(k): return junta((corpo(filtro(ru(.09, 161), 'band', (900, 3000)), .06, .02), 0, .30), (corpo(np.sin(varre(620, 2100, .055, .8)), .002, .02), .09, 1), (filtro(ru(.03, 162), 'band', (1500, 7000)) * bate(.03, 130), .10, .7))
@s_
def latido(k):
    def au(f, sem): d = .17; t = T(d); q = varre(f * 1.25, f * .72, d, .9, .015, 60); x = np.tanh(2.6 * sum(np.sin(q * n) / n for n in range(1, 12))) + .35 * ru(d, sem); return sum(filtro(x, 'band', (a / 1.22, a * 1.22)) * g for a, g in ((620, 1), (1250, .9), (2700, .4))) * np.sin(np.pi * np.minimum(1, t / d)) ** .6
    return eco(junta((au(430, 171), 0, .8), (au(455, 172), .25, 1)), .35, .12)
@s_
def vento(k): d = 3.0; r = np.random.default_rng(181); a = np.interp(np.linspace(0, 6, int(d * SR)), np.arange(7), r.uniform(.35, 1, 7)); return corpo(np.stack([faixa_(d, 380, 760, 1.35, 182 + i) for i in (0, 1)], 1) * a[:, None] * .9, .5, .9)
@s_
def grilo(k): t = T(.022); p = np.sin(2 * np.pi * 4350 * t) * np.sin(np.pi * t / .022); return eco(junta(*[(p, c * .46 + i * .036, .5, .5) for c in range(4) for i in range(3)]), .5, .2, 9000)
@s_
def balao(k): return junta((estouro(0), 0, .9))
# ----- gravações de verdade, livres (CC0): bicho, monstro, fogos e casa (estudio/sons/livres) -----
def li(n, semi=0, v=1.0): return am(f'livres/{n}', semi, v)
def sobe(x, d): x = est(x).copy(); n = int(d * SR); x[:n] *= np.linspace(0, 1, n)[:, None] ** 1.5; return x
@s_
def latidao(k): return eco(li(f'latido{1 + k % 4}', [0, -1.2, .8, -.6, .4][k % 5]), .5, .12, 4500)
@s_
def latidinho(k): return li(f'latido{1 + k % 4}', 7.5 + (k % 3) * .7)
@s_
def chorocao(k): return li(f'choro{1 + k % 3}', [0, 1.5, 0][k % 3])
@s_
def rosna(k): return li(f'rosna{1 + k % 2}', -2)
@s_
def rugido(k): t = T(1.9); return eco(junta((li('rugido5', -6.5), 0, 1), (li('rugido2', -8), .05, .8, -.3), (li('rugido4', -5), .12, .7, .3), (np.tanh(2.2 * np.sin(varre(74 + 6 * (k % 3), 38, 1.9, .8, .06, 23))) * np.sin(np.pi * np.minimum(1, t / 1.9)) ** .6, 0, .55), (fogo(k), .02, .6)), 1.6, .28, 3200)
@s_
def rugidinho(k): return junta((li('rugido6', 6 + k % 2), 0, .9), (li('rugido1', 8), .42, .6))
@s_
def fogo(k): L = ['b01', 'f01', 'b06', 'f04', 'b03', 'f02', 'b09', 'f05', 'b07', 'f03', 'f06']; return li('fogo_' + L[k % 11], [0, -2, 1][k % 3])
@s_
def fogosreal(k): return corpo(li('fogos_gente'), .05, .6)
@s_
def viva(k): return li('viva', [0, 1, -1][k % 3])
@s_
def grilos(k): return corpo(li('grilos'), .3, .5)
@s_
def nenem(k): return li('bebe', [0, 1.5, -1][k % 3])
@s_
def aspirador(k): return corpo(li('aspirador'), .05, .3)
@s_
def ligaasp(k): # motor pega e sobe até o tom cheio
    x = li('aspirador')[:int(2.4 * SR)]; n = int(2.4 * SR); f = np.interp(np.arange(n) / SR, [0, .10, .75, 2.4], [.18, .35, 1.0, 1.0]); p = np.minimum(np.cumsum(f), len(x) - 1); y = np.stack([np.interp(p, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1); return junta((clic(1), 0, .9), (corpo(sobe(y, .5), .01, .25), .04, 1))
NIVEL = {'vum': .42, 'papel': .5, 'folhas': .6, 'ting': .5, 'magia': .5, 'grilo': .35, 'vento': .6, 'teclas': .55, 'fungada': .5, 'passos': .6, 'patas': .5, 'pavio': .7, 'lapis': .6, 'clic': .6, 'pulo': .5, 'tremor': .5, 'chocalho': .5, 'caixa': .75, 'erro': .55, 'notif': .6, 'aranha': .6, 'corda': .5, 'latido': .6, 'crianca': .55, 'chuva': .45, 'desmancha': .55, 'portal': .8, 'relogio': .6, 'latidao': .85, 'latidinho': .6, 'chorocao': .5, 'rosna': .6, 'rugido': 1.0, 'rugidinho': .55, 'fogo': .9, 'fogosreal': .5, 'viva': .6, 'grilos': .3, 'nenem': .5, 'aspirador': .42, 'ligaasp': .5}
@functools.lru_cache(600)
# ----- telefone -----
def campainha(d, tom=1.0, v=20, cauda=.5):
    """duas sinetas de telefone antigo batidas por um martelinho"""
    n = int((d + cauda) * SR); y = np.zeros(n); B = [sino(f * tom, .5, .5, 6.5) for f in (1010, 1290)]; i = 0
    while i / (2 * v) < d: a = int(i / (2 * v) * SR); b = B[i % 2]; m = min(n - a, len(b)); y[a:a + m] += b[:m]; i += 1
    return (np.tanh(y * .55) * .8).astype(np.float32)
@s_
def telefone(k): return eco(campainha(.55, [1, 1.12, .90, 1.24, 1.05][k % 5]), .4, .10, 7000)
@s_
def trim(k): return eco(campainha(.20, [1.1, 1.24, 1.0, 1.32][k % 4], 22, .35), .4, .12, 8000)
@s_
def telefonao(k): return eco(junta((campainha(.95, .84, 19, .8), 0, 1), (campainha(.95, .845, 19, .8), .004, .5, .4)), 1.3, .26, 5200)
@s_
def ocupado(k): return corpo(junta(*[(corpo(np.sin(2 * np.pi * 425 * T(.25)) + .12 * np.sin(2 * np.pi * 1275 * T(.25)), .006, .012) * .5, i * .5, 1) for i in range(6)]), .002, .02)
@s_
def gancho(k): return junta((ke('impactPlate_light', k, 5, -3), 0, .7), (ke('switch', 2, 7), .03, .8), (ke('impactWood_light', 2, 5, 2), .05, .6))
@s_
def marola(k): d = 1.7; t = T(d); e = np.minimum(1, t / .10) * np.exp(-np.maximum(0, t - .12) * 2.6); return junta((np.stack([(filtro(ru(d, 201 + i), 'band', (130, 1100)) * 1.9 + filtro(ru(d, 205 + i), 'high', 2600) * .11) * e for i in (0, 1)], 1).astype(np.float32), 0, .9), (tum(0), .02, .5), (bolha(0), .45, .4))
@s_
def tirolesa(k): d = 2.4; t = T(d); f = varre(150, 470, d, .7, .015, 9); x = filtro(np.tanh(2.2 * np.sin(f) + .8 * np.sin(2.02 * f)), 'band', (300, 4200)) * (.72 + .28 * np.sin(2 * np.pi * 26 * t)); return corpo(junta((x, 0, .34), (faixa_(d, 500, 3400, 1.5, 211), 0, .7)), .06, .25)
@s_
def correria(k): r = np.random.default_rng(220 + k); return junta(*[(ke(['footstep_concrete', 'footstep_wood', 'footstep_carpet'][i % 3], int(r.integers(5)), 5, r.uniform(-3, 4)), r.uniform(0, 1.25), r.uniform(.4, .95), r.uniform(-.8, .8)) for i in range(38)])
# ----- cozinha, sono e gosma -----
@s_
def ronco(k): # puxa o ar tremendo e solta assobiando
    d = 1.35; t = T(d); a = np.where(t < .72, np.sin(np.pi * np.clip(t / .72, 0, 1)) ** .7, 0); f = varre(34 + 3 * (k % 3), 47 + 3 * (k % 3), d, 1, .06, 5); x = filtro((np.sign(np.sin(f)) * .5 + .5 * np.sin(2 * f)) * (1 + .5 * ru(d, 301 + k)), 'band', (90, 900)) * a * 1.5
    w = np.where(t > .84, np.sin(np.pi * np.clip((t - .84) / .46, 0, 1)), 0); return eco(corpo(x + (np.sin(varre(1150, 760, d, 1, .02, 7)) * .14 + filtro(ru(d, 311), 'band', (700, 3000)) * .22) * w, .02, .05), .35, .10, 3000)
@s_
def torneira(k): d = 2.6; t = T(d); m = 1 + .25 * np.sin(2 * np.pi * 7.3 * t) * np.sin(2 * np.pi * 1.9 * t); return corpo(junta((np.stack([(filtro(ru(d, 321 + i), 'band', (900, 5200)) * .8 + filtro(ru(d, 325 + i), 'band', (220, 700)) * .5) * m for i in (0, 1)], 1).astype(np.float32), 0, 1), (bolha(1), .2, .16), (bolha(2), 1.2, .14)), .08, .25)
@s_
def esfrega(k): d = .13; return junta(*[(filtro(ru(d, 331 + i + k), 'band', (1400 if i % 2 else 2100, 7000)) * np.sin(np.pi * T(d) / d) ** 1.3, i * .125, .8, (i % 2 - .5) * .4) for i in range(6)])
@s_
def gosma(k): d = .34; t = T(d); return junta((filtro(ru(.12, 341 + k), 'low', 1200) * np.exp(-T(.12) * 30), 0, .9), (np.sin(varre(150, 520 + 60 * (k % 3), d, 1.6, .05, 18)) * .5 * np.sin(np.pi * t / d), .03, .8), (corpo(np.sin(varre(300, 950, .07, 1)), .004, .03), .20, .5, .3), (corpo(np.sin(varre(420, 1300, .06, 1)), .004, .03), .28, .4, -.3))
@s_
def pintinho(k): return junta(*[(corpo(np.sin(varre(3100 + 150 * (i % 2), 4300, .07, .6, .02, 40)) * .5, .006, .03), i * .15, 1, .2) for i in range(3)])
@s_
def panelaco(k): return junta(*[(ke('impactMetal_heavy', i + k, 5, 3 + i % 2), i * .19, 1, (i % 2 - .5) * .4) for i in range(4)])
@s_
def sinao(k): return eco(junta((ke('impactBell_heavy', 1, 5, -9), 0, 1), (sino(233, 4.0, .6, .9), 0, 1), (sino(116.5, 4.0, .5, .7), 0, 1), (sino(349, 3.0, .28, 1.5), .01, 1)), 2.6, .38, 4200) # o BLÉM do meio-dia
NIVEL.update({'torneira': .45, 'esfrega': .5, 'gosma': .75, 'pintinho': .4, 'ronco': .8, 'panelaco': .6, 'sinao': 1.0})
@functools.lru_cache(600)
def som(nome, k=0):
    """'nome' | 'nome:2.5' (só esses segundos, repetindo se faltar, com saída suave) | 'arq:voz/coro.wav' (arquivo de .trabalho)"""
    b, _, d = nome.partition(':')
    if b == 'arq': x, sr = sf.read(os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '.trabalho', d), dtype='float32', always_2d=True); assert sr == SR, f'{d}: use 48 kHz'; x = x if x.shape[1] == 2 else np.repeat(x[:, :1], 2, 1)
    else: x = est(np.asarray(S[b](k), np.float32))
    if d and b != 'arq':
        n = int(float(d) * SR); q = int(.12 * SR)
        while len(x) < n: y = x[:].copy(); w = np.linspace(0, 1, q)[:, None]; m = x[-q:] * (1 - w) + y[:q] * w; x = np.concatenate([x[:-q], m, y[q:]])
        x = corpo(x[:n].copy(), .004, min(.3, float(d) * .25))
    p = np.percentile(abs(x), 99.95); return (x / (p + 1e-9) * .5 * NIVEL.get(b, 1.0)).astype(np.float32)
if __name__ == '__main__':
    import time
    for n in sys.argv[1:] or sorted(S): a = time.time(); x = som(n); r = np.sqrt((x ** 2).mean()); X = abs(np.fft.rfft(x.mean(1))); f = np.fft.rfftfreq(len(x), 1 / SR); print(f'{n:10s} {len(x) / SR:4.2f}s pico {abs(x).max():.2f} rms {20 * np.log10(r):6.1f}  centro {int((X * f).sum() / X.sum()):5d} Hz  {time.time() - a:.2f}s')
