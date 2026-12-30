// MODELO de episódio: copie a pasta para episodios/<nome>/ e troque tudo. Exemplos completos: ../barrado e ../prato.
// Regras: cada quadro é montado do zero (nada de Math.random nem estado guardado); x = lado, y = altura, z = para a câmera; ângulos em graus; 1 personagem tem ~2,6 de altura.
import {THREE, G, clamp, lerp, mola, sai, entra, suave, onda, ruido, sorte, luzes} from '/estudio/nucleo.js';
import {filme} from '/estudio/diretor.js'; import * as C from '/estudio/cenarios.js'; import * as O from '/estudio/objetos.js'; import * as E from '/estudio/efeitos.js';
import {elenco, figurante} from '/estudio/elenco.js'; import {bracos, soma as S, vivo, anda, pula, gestoFala, treme} from '/estudio/atuacao.js';
const F = await filme('_modelo', {cores: {narr: '#ffffff', vo: '#ff9ad5', seg: '#8fe0ff'}}); // cor da legenda por voz
const {T, plano, topo, cena, ator, obj, naMao, alcancaL, camera, vai, reflexo} = F, A = (e, d = e) => bracos(e, d), mudo = {calado: 1};

// ---------- elenco: `quem` liga o personagem à voz do falas.json (a boca mexe sozinha) ----------
const vo = elenco.vo(), seg = elenco.chefe(); vo.quem = 'vo'; seg.quem = 'seg';
// ---------- cenário: `padrao` põe tudo no lugar no começo de cada quadro ----------
const casa = C.casaVo(), chin = O.chinelo(), mala = O.mala('#7a8aa0', '#c9d2dc', null);
casa.padrao = () => { casa.lus.visible = true; casa.cad.forEach((q, i) => q.visible = i > 1); casa.cadeira.visible = true; casa.quadros.visible = false; casa.pratoMais.visible = false; casa.porta.abre(0); casa.porta.position.x = 2.75; casa.rel.hora(3, 0); casa.lamp.intensity = 5; };
const noite = () => { cena(casa); luzes(casa.c, [.6, .7, 1.4, .65]); }, semCad = () => { casa.cad.forEach(q => q.visible = false); casa.cadeira.visible = false; casa.lus.visible = false; };

// ===== planos: plano(início, ({u: s desde o início, k: 0..1, t: tempo total, d: duração}) => {...}, [[atraso, 'som', volume], ...]) =====
// 1. gancho: pergunta escrita já no quadro 0, rosto grande, algo acontecendo
plano(0, ({u, t}) => { noite(); semCad(); ator(vo, S({x: .3, z: .6, ry: 6, cy: 16 * onda(t, .5), ...A('peito')}, vivo(t)), 'desconfiado', mudo); camera(vai(sai(u / 1.6), [.35, 1.9, 5.2], [.35, 1.85, 4.3]), [.35, 1.95, .5], 40, {raio: 4}); }, [[0, 'grave', .6]]);
topo(-.4, T('visita') + .25, ['QUEM BATE', 'ÀS 3 DA MANHÃ?'], {cor: ['#ffffff', '#ffd21f'], y: 330, tam: 128, gira: -2});
// 2. detalhe: corte seco num objeto
plano(T('às três') - .05, ({u, d}) => { noite(); camera(vai(suave(0, 1, u / d), [1.2, 2.75, -.55], [1.35, 2.92, -1.55]), [1.35, 2.92, -3.4], 36, {raio: 3}); F.visual({vinheta: .45}); }, [[0, 'relogio', 1]]);
plano(F.fimDe('da manhã') + .02, ({u, t}) => { noite(); const j = [.02, .24, .42].reduce((a, x) => a + (u > x ? Math.exp(-(u - x) * 16) : 0), 0); casa.porta.position.x = 2.75 + Math.sin(u * 95) * .035 * j; camera([2.5, 1.7, .8], [2.75, 1.55, -3.4], 40, {raio: 3, treme: .05 * j}); }, [[.02, 'toc', 1]]);
topo(F.fimDe('da manhã') + .04, .6, 'TOC TOC!', {cor: '#ffd21f', y: 520, tam: 190, gira: -8});
// 3. fala: gestoFala dá vida, naMao põe objeto na mão
plano(T('quem é') - .05, ({u, t}) => { noite(); semCad(); ator(vo, S({x: .3, z: 1.6, ry: 8, bE: [20, 40, 0, 40]}, gestoFala(t)), 'bravo'); alcancaL(vo, 'D', [-.62, 2.1 + onda(t, 3) * .08, .5], -30); naMao(vo, 'D', chin, [.02, .30, .04], [-30, 0, 8], 1.1); camera([.3, 1.9, 6.4 - u * .25], [.26, 1.92, 1.6], 37, {raio: 4, ys: 1.6}); }, [[0, 'vum', .5]]);
// 4. revelação: porta abre, personagem entra na luz
plano(T('é a segunda') - .15, ({u, t}) => { noite(); semCad(); casa.porta.abre(mola(u / .35)); ator(seg, S({x: 2.75, z: -2.72, ry: -6, ...A('solto')}, vivo(t)), 'semgraca'); naMao(seg, 'D', mala, [-.12, -.64, .14], [0, 10, 0], .85); camera([2.45, 1.72, 2.7], [2.72, 1.60, -2.8], 37, {raio: 3, soco: Math.max(.001, u)}); }, [[0, 'porta', .8], [.12, 'susto', .5]]);
topo(T('segunda-feira'), 1.1, ['A SEGUNDA', '-FEIRA'], {cor: ['#ffffff', '#8fe0ff'], y: 340, tam: 150, gira: -5});
plano(T('posso') - .05, ({u, t}) => { noite(); semCad(); casa.porta.abre(1); ator(seg, S({x: 2.75, z: -2.5, ry: 0, tx: 6, ...A('oferece', 'solto')}, gestoFala(t)), {base: 'sorrindo', suor: 1}); camera([2.72, 1.85, 1.0 - u * .2], [2.74, 1.86, -2.5], 36, {raio: 3, ys: 1.6}); }, [[0, 'pop', .6]]);
// 5. virada: a chinelada
plano(T('e a visita') - .05, ({u, t}) => { noite(); semCad(); casa.porta.abre(1); const h = u > .30, w = u - .30, j = h ? Math.exp(-w * 3) : 0; ator(seg, S({x: 2.75, z: -2.5 - (h ? sai(w / .4) * .5 : 0), tx: -22 * j, cx: -18 * j, ...A(h ? 'vitoria' : 'peito')}), h ? 'nocaute' : 'panico', mudo); const c = [2.75, 2.05, -2.0]; obj(chin, h ? [c[0] - w * 1.6, c[1] + w * 3.2 - w * w * 6, c[2] + w * 1.4] : [lerp(1.2, c[0], u / .3), lerp(2.6, c[1], u / .3), lerp(1.4, c[2], u / .3)], [u * 1500, 30, u * 700], 1.25); camera([2.35, 1.9, 1.5], [2.72, 1.75, -2.6], 38, {raio: 3, treme: h && w < .25 ? .1 : 0, soco: h ? w : 0}); }, [[.05, 'vum', .8], [.30, 'chinelada', 1], [.34, 'grito', .6]]);
topo(T('e a visita') + .25, .7, 'PÁ!', {cor: '#ff3b4a', y: 420, tam: 330, gira: -10, treme: 1});
plano(T('perdeu') - .02, ({u, t}) => { noite(); semCad(); ator(vo, S({x: .3, z: 1.6, ry: 4, ...A('cintura')}, vivo(t)), 'orgulhoso', mudo); camera([.3, 1.7, 6.2 - u * .3], [.3, 1.85, 1.6], 37, {raio: 4, ys: 1.6}); }, [[.02, 'ting', .5]]);
topo(F.total - 1.5, 1.6, ['SEGUE', 'PRA MAIS!'], {cor: ['#ffffff', '#ffd21f'], y: 330, tam: 150, gira: -4});

// ===== música (gravações de verdade: python3 estudio/trilhas.py mostra a lista; ela abaixa sozinha nas falas) e capa =====
F.musica = [{faixa: 'luzes', de: 0, ate: T('é a segunda') - .15, fim: 'corta'}, {faixa: 'malandro', de: T('é a segunda') - .15, ate: F.total, fim: 'longo'}];
F.capa = {t: 0, textos: [{txt: ['VISITA ÀS', '3 DA MANHÃ'], cor: ['#ffffff', '#ffd21f'], y: 500, tam: 200, gira: -4}], monta: () => { noite(); semCad(); ator(vo, {x: .3, z: 1.2, ry: 6, bE: [20, 40, 0, 40]}, 'bravo', {calado: 1, semPisca: 1}); alcancaL(vo, 'D', [-.62, 2.1, .5], -30); naMao(vo, 'D', chin, [.02, .30, .04], [-30, 0, 8], 1.1); camera([.3, 1.7, 8.0], [.3, 2.3, 1.2], 37, {mao: 0}); }};
export const quadro = F.quadro, info = F.info();
