// Atuação: poses prontas, ciclos de movimento, fala com boca sincronizada.
import {onda, lerp, clamp, suave, mola, sai, ruido} from './nucleo.js';
import {BASE} from './boneco.js';
// braço: [frente, abre, torce p/ dentro, cotovelo] em graus
export const BRACO = {solto: [0, 7, 0, 8], cima: [172, 14, 0, 12], vitoria: [165, 34, 0, 18], frente: [86, 0, 0, 4], lado: [0, 88, 0, 4], cintura: [-8, 42, 78, 96], cruzaE: [44, 4, 74, 92], cruzaD: [36, 4, 70, 98], cabeca: [150, 30, 34, 82], rosto: [84, 4, 26, 92], ombros: [14, 26, -52, 96], segura: [48, 0, 10, 42], colo: [38, 2, 26, 60], peito: [52, 2, 62, 96], tras: [-34, 8, 0, 10], oferece: [66, 4, 4, 18], aceno: [168, 24, 0, 26], abraco: [82, 30, 30, 40], volante: [70, 4, 12, 30], sinal: [92, 4, 0, 6], mesa: [44, 6, 14, 62], queixo: [60, 0, 34, 124]};
const mix1 = (a, b, k) => typeof a === 'number' ? lerp(a, b, k) : a.map((x, i) => lerp(x, b[i], k));
export const mistura = (a, b, k) => { a = {...BASE, ...a}; b = {...BASE, ...b}; const r = {}; for (const c in b) r[c] = mix1(a[c] ?? b[c], b[c], k); for (const c in a) if (!(c in r)) r[c] = a[c]; return r; };
export const soma = (a, ...L) => { const r = {...BASE, ...a}; for (const b of L) for (const c in b || {}) { const x = r[c] ?? (c === 'sq' || c === 'esc' ? 1 : 0), y = b[c]; r[c] = typeof y === 'number' ? (c === 'sq' || c === 'esc' ? x * y : x + y) : Array.isArray(x) ? x.map((v, i) => v + y[i]) : [...y]; } return r; };
// sequência de poses: [[tempo, pose, duração da passagem?], ...]
export function sequencia(t, S) { let p = {...BASE, ...S[0][1]}; for (let i = 1; i < S.length; i++) { const [t0, q, d = .22, f = mola] = S[i]; if (t < t0) break; p = mistura(p, {...p, ...q}, f((t - t0) / d)); } return p; }
export const braco = n => typeof n === 'string' ? BRACO[n] : n;
export const bracos = (e, d = e) => ({bE: braco(e), bD: braco(d)});

// ciclos: devolvem ajustes para somar à pose
export const vivo = (t, n = 0, f = 1) => ({tz: ruido(t * .8, n) * 1.6 * f, ty: ruido(t * .6, n + 4) * 3 * f, cx: ruido(t * .9, n + 1) * 2.4 * f, cy: ruido(t * .55, n + 2) * 5 * f, cz: ruido(t * .7, n + 3) * 2.4 * f, sq: 1 + onda(t, .42, n * .37) * .010 * f, bE: [ruido(t, n + 5) * 3 * f, 1.5 + ruido(t * .8, n + 6) * 1.5 * f, 0, ruido(t, n + 7) * 3 * f], bD: [ruido(t, n + 8) * 3 * f, 1.5 + ruido(t * .8, n + 9) * 1.5 * f, 0, ruido(t, n + 10) * 3 * f]});
export function anda(t, f = 1.9, am = 1) { const s = onda(t, f / 2), c = Math.cos(t * f * Math.PI), a = 34 * am; return {y: Math.abs(c) * .045 * am, pE: [s * a, 0, clamp(-c * 1.1, 0, 1) * 44 * am], pD: [-s * a, 0, clamp(c * 1.1, 0, 1) * 44 * am], bE: [-s * 30 * am, 2, 0, 14 + 10 * am], bD: [s * 30 * am, 2, 0, 14 + 10 * am], ty: s * 7 * am, tx: 3 * am, cz: s * 2.4, cy: -s * 5}; }
export function corre(t, f = 3.3) { const s = onda(t, f / 2), c = Math.cos(t * f * Math.PI); return {y: Math.abs(c) * .15, pE: [s * 58, 0, 18 + clamp(-c, 0, 1) * 76], pD: [-s * 58, 0, 18 + clamp(c, 0, 1) * 76], bE: [-s * 62, 6, 0, 78], bD: [s * 62, 6, 0, 78], ty: s * 13, tx: 13, cx: -8, sq: 1 + Math.abs(c) * .05 - .02}; }
export function pula(t, f = 1.7, h = .42, n = 0) { const k = ((t * f + n) % 1 + 1) % 1, a = Math.sin(clamp((k - .18) / .72) * Math.PI), c = k < .18 ? k / .18 : k > .9 ? (1 - k) / .1 : 0; return {y: a * h, sq: 1 + a * .07 - c * .12, pE: [a * 10, 4 * a, a * 26], pD: [a * -6, 4 * a, a * 26], cx: -a * 7}; }
export function danca(t, est = 0, n = 0) {
  const b = t * 2.1 + n * .5, s = Math.sin(b * Math.PI), c = Math.abs(Math.cos(b * Math.PI)); est %= 5;
  if (est === 0) return {y: c * .05, tz: s * 9, qx: s * .06, cz: -s * 9, bE: [130 + s * 38, 22, 0, 46], bD: [130 - s * 38, 22, 0, 46], pE: [clamp(s) * 16, 6, clamp(s) * 30], pD: [clamp(-s) * 16, 6, clamp(-s) * 30]};
  if (est === 1) return {y: c * .09, ty: s * 24, cz: s * 7, bE: [70 + s * 42, 14, 20, 82], bD: [70 - s * 42, 14, 20, 82], pE: [s * 18, 5, 14 + c * 12], pD: [-s * 18, 5, 14 + c * 12]};
  if (est === 2) return {y: c * .13, bE: [172 + s * 9, 20 + s * 14, 0, 12], bD: [172 - s * 9, 20 - s * 14, 0, 12], tz: s * 7, cz: s * 10, pE: [0, 4, c * 20], pD: [0, 4, c * 20]};
  if (est === 3) return {y: c * .06, tz: s * 5, cy: s * 24, bE: [s > 0 ? 168 : 22, 26, 0, 14], bD: [s > 0 ? 22 : 168, 26, 0, 14], pE: [s * 22, 4, 10], pD: [-s * 22, 4, 10]};
  return {y: c * .05, ty: s * 14, tx: 6, cx: s * 9, bE: [34 + c * 26, 30, 54, 96], bD: [34 + c * 26, 30, 54, 96], pE: [clamp(s) * 34, 4, clamp(s) * 60], pD: [clamp(-s) * 34, 4, clamp(-s) * 60]};
}
export const treme = (t, f = 1) => ({x: Math.sin(t * 71) * .012 * f, cz: Math.sin(t * 63) * 1.6 * f, tz: Math.sin(t * 57 + 1) * 1.0 * f});
export const nega = (t, f = 1.5, a = 24) => ({cy: onda(t, f) * a});
export const afirma = (t, f = 1.6, a = 11) => ({cx: Math.abs(onda(t, f)) * a});
export const soluca = t => { const k = (t * 1.9) % 1, a = Math.exp(-k * 5); return {cabY: a * .02, sq: 1 + a * .02, tx: a * -2.5, bE: [a * 4, 0, 0, 0], bD: [a * 4, 0, 0, 0]}; };
export const gestoFala = (t, n = 0) => ({cx: ruido(t * 2.6, n) * 5, cy: ruido(t * 1.4, n + 1) * 7, cz: ruido(t * 1.9, n + 2) * 5, ty: ruido(t * 1.2, n + 3) * 5, bE: [ruido(t * 2.2, n + 4) * 14, ruido(t * 1.8, n + 5) * 7, 0, ruido(t * 2.4, n + 6) * 20], bD: [ruido(t * 2.1, n + 7) * 14, ruido(t * 1.7, n + 8) * 7, 0, ruido(t * 2.3, n + 9) * 20]});
export const sentado = (o = {}) => ({desce: o.desce ?? .30, pE: [88, 4, 84], pD: [88, 4, 84], ...o});
export const pisca = (t, n = 0) => { const c = 2.6 + (n % 5) * .37, k = ((t + n * 1.13) % c + c) % c; return k < .16 ? Math.sin(k / .16 * Math.PI) : 0; };

// ---------- fala ----------
const LETRA = {a: 'A', á: 'A', à: 'A', â: 'A', ã: 'A', e: 'E', é: 'E', ê: 'E', i: 'I', í: 'I', y: 'I', o: 'O', ó: 'O', ô: 'O', õ: 'O', u: 'U', ú: 'U', w: 'U', m: 'M', b: 'M', p: 'M', f: 'F', v: 'F'};
const NUM = {2027: 'dois mil e vinte e sete', 2026: 'dois mil e vinte e seis', 2017: 'dois mil e dezessete', 2020: 'dois mil e vinte', 31: 'trinta e um', 52: 'cinquenta e duas', 10: 'dez', 1: 'primeiro', 5: 'cinco', 1159: 'onzecinquentaenove'};
// palavras: [[texto, início, fim], ...]; devolve a forma da boca no instante t (ou null se em silêncio)
export function bocaFala(P, t) {
  for (const [w, a, b] of P) { if (t < a - .03 || t > b + .05) continue; const s = (NUM[w.replace(/\D/g, '')] || w).toLowerCase().replace(/[^a-záàâãéêíóôõúç]/g, ''), L = []; for (const c of s) { const v = LETRA[c] || 'S'; if (v !== 'S' || !L.length || L.at(-1) !== 'S') L.push(v); } if (!L.length) return null; const k = clamp((t - a) / Math.max(.06, b - a)) * L.length, i = Math.min(L.length - 1, Math.floor(k)); return {fala: L[i], forca: .72 + .28 * Math.sin(clamp(k - i) * Math.PI)}; }
  return null;
}
