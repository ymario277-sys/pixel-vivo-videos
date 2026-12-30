// Foto de perfil do canal: node estudio/render.cjs /episodios/_perfil/cenas.js .trabalho/_perfil/x t=1 capa=.trabalho/_perfil/1.jpg (t = 1 a vó do chinelo, 2 o protagonista; depois recorte o quadrado do meio)
import {THREE, sorte, novaCena, malha, bloco, mat, luzes, plano as chapa, tela} from '/estudio/nucleo.js';
import {filme} from '/estudio/diretor.js'; import * as O from '/estudio/objetos.js'; import {elenco} from '/estudio/elenco.js'; import {bracos, soma as S} from '/estudio/atuacao.js';
const F = await filme('_modelo'), {plano, cena, ator, naMao, alcancaL, camera} = F, quieto = {calado: 1, semPisca: 1};
function fundo(a, b, raio, cubos) { // raios coloridos + cubinhos soltos ("pixels")
  const c = novaCena(), t = tela(1400, 1400, (g, w, h) => { const q = g.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w * .55); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; g.fillRect(0, 0, w, h); g.globalAlpha = .30; g.fillStyle = raio; for (let i = 0; i < 14; i++) { const x = i / 14 * Math.PI * 2; g.beginPath(); g.moveTo(w / 2, h / 2); g.arc(w / 2, h / 2, w, x, x + Math.PI / 14); g.fill(); } });
  malha(c, chapa(15, 15), new THREE.MeshBasicMaterial({map: t}), 0, 2.3, -4.2, false); const r = sorte(23);
  cubos.forEach(([x, y, z, s, k]) => { const m = bloco(c, s, s, s, mat(k, {roughness: .35, emissive: k, emissiveIntensity: .25}), x, y, z, s * .16); m.rotation.set(r() * 1.2, r() * 1.4, r() * 1.2); }); return {c, padrao() {}};
}
const roxo = fundo('#ff5fc4', '#5a18d6', '#ffd21f', [[-.74, 3.02, -.5, .20, '#ffd21f'], [.80, 2.94, -.6, .18, '#2fe0ff'], [-.92, 2.52, -.5, .13, '#38e07a'], [.96, 2.40, -.4, .13, '#ff8a1f'], [.42, 3.22, -.7, .12, '#38e07a']]);
const amarelo = fundo('#fff06a', '#ff8a00', '#ffffff', [[.98, 2.86, -.7, .19, '#ff2d6f'], [.62, 3.22, -.8, .14, '#a24bff'], [1.16, 2.40, -.6, .13, '#2fa8ff'], [-.22, 3.24, -.8, .13, '#38e07a']]);
const voce = elenco.voce({texto: null}), vo = elenco.vo(), chin = O.chinelo(); chin.traverse(q => { q.castShadow = false; });
const V = {
  1() { cena(amarelo); luzes(amarelo.c, [.8, 1.25, 1, 1.1]); ator(vo, S({x: .22, z: .4, ry: 6, cy: 2, cz: -5, bE: [20, 40, 0, 40]}), 'deboche', quieto); alcancaL(vo, 'D', [-1.0, 2.32, .30], -16); naMao(vo, 'D', chin, [.02, .25, .05], [-30, 180, -8], 1.3); camera([.02, 2.24, 6.7], [.02, 2.24, .4], 34, {mao: 0}); },
  2() { cena(roxo); luzes(roxo.c, [.85, 1.2, 1, 1.1]); ator(voce, S({x: 0, z: .4, ry: 8, cy: 4, cz: -6, cx: -4}), 'brilho', quieto); camera([0, 2.40, 6.4], [0, 2.38, .4], 34, {mao: 0}); }
};
plano(0, ({t}) => V[1]()); F.capa = {t: 1, textos: [], monta: ({t}) => V[Math.round(t)]()};
export const quadro = F.quadro, info = F.info();
