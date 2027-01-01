// Diretor: linha do tempo, planos, câmera, atores, legendas e textos de efeito.
// Cada quadro é montado do zero (nada fica guardado de um quadro para o outro), então pode ser renderizado em qualquer ordem.
import {THREE, G, W, H, SC, RW, RH, R, cam, visual, visualPadrao, renderiza, miraLuz, giraLuz, luzes, clamp, lerp, mola, sai, suave, onda, ruido, escreve} from './nucleo.js';
import {bocaFala, pisca} from './atuacao.js';
import {EXPR} from './rosto.js';

const norma = w => w.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
const L3 = (a, b, k) => a.map((x, i) => lerp(x, b[i], k));
const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), m1 = new THREE.Matrix4();

export async function filme(nome, o = {}) {
  const LT = await (await fetch(`/episodios/${nome}/linha.json`)).json(), planos = [], topos = [], sons = [], usados = new Set(), cores = o.cores || {}, F = {LT, total: LT.total, planos, topos, sons};
  const porQuem = {}; for (const [w, a, b, q] of LT.palavras) (porQuem[q] ||= []).push([w, a, b]);
  const P = LT.palavras.map(p => [norma(p[0]), ...p]);
  // instante em que uma palavra começa (n = qual ocorrência; negativo conta do fim)
  // aceita uma palavra ou um trecho da fala: T('ele puxa o seu')
  const acha = (w, n) => { const ws = String(w).split(/\s+/).map(norma).filter(Boolean), busca = igual => { const L = []; for (let i = 0; i + ws.length <= P.length; i++) if (ws.every((s, j) => j < ws.length - 1 || igual ? P[i + j][0] === s : P[i + j][0].startsWith(s))) L.push(i); return L.at(n); }, x = busca(true) ?? busca(false); if (x == null) throw Error('trecho não está na fala: ' + w + ' #' + n); return [x, x + ws.length - 1]; };
  F.T = (w, n = 0) => P[acha(w, n)[0]][2];
  F.fimDe = (w, n = 0) => P[acha(w, n)[1]][3];
  F.volume = t => { const i = t * 30, a = Math.floor(i); return lerp(LT.volume[a] || 0, LT.volume[a + 1] || 0, i - a); };
  // sons soltos e textos de cima
  F.som = (t, n, v = 1, x = {}) => sons.push({t: +t.toFixed(3), n, v, ...x});
  F.topo = (t0, dura, txt, x = {}) => topos.push({t0, t1: t0 + dura, txt, ...x});
  // plano: começa em t0 e vai até o próximo. fn({u, k, t, d}) monta o quadro
  F.plano = (t0, fn, ss = []) => { planos.push([t0, fn]); for (const [dt, ...s] of ss) F.som(t0 + dt, ...s); return t0; };
  let C, tt = 0, sobre = [];
  // ---------- montagem do quadro ----------
  F.cena = (r, t = tt) => { C = r.c || r; luzes(C, 1); r.padrao?.(); r.t?.(t); return r; };
  const entra = (o, pai) => { if (o.parent !== pai) pai.add(o); o.visible = true; usados.add(o); };
  F.usa = o => { o.visible = true; usados.add(o); return o; }; // efeito já preso no cenário: aparece só neste quadro
  F.obj = (o, p = [0, 0, 0], rr = [0, 0, 0], s = 1, pai = C) => { const x = o.raiz || o; entra(x, pai); x.position.set(...p); x.rotation.set(rr[0] * G, rr[1] * G, rr[2] * G, 'YXZ'); typeof s === 'number' ? x.scale.setScalar(Math.max(s, 1e-4)) : x.scale.set(...s); return o; };
  F.ator = (b, pose, rosto = 'neutro', x = {}) => {
    entra(b.raiz, C); b.pose(pose); const e = typeof rosto === 'string' ? {...EXPR[rosto]} : rosto.base ? {...EXPR[rosto.base], ...Object.fromEntries(Object.entries(rosto).filter(x => x[1] !== undefined))} : {...rosto}; if (!e.olho) throw Error('expressão? ' + rosto);
    e.pisca ??= x.semPisca ? 0 : pisca(tt, b.n || 1); const q = x.fala ?? b.quem; if (q && !x.calado) { const f = bocaFala(porQuem[q] || [], tt); if (f && (!x.de || tt >= x.de) && (!x.ate || tt <= x.ate)) { const v = F.volume(tt); e.fala = v < .10 ? 'M' : f.fala; e.forca = clamp(.45 + v * .65, 0, 1.1); } }
    b.rosto(e, tt); for (const n in b.ac || {}) if (b.ac[n]?.isObject3D) b.ac[n].visible = !(x.sem || []).includes(n); if (b.ac?.escuros) { const k = x.oculos ?? 0; b.ac.escuros.position.y = .04 + k * .30; b.ac.escuros.rotation.x = -k * .5; if (x.semOculos) b.ac.escuros.visible = false; } return b;
  };
  // leva a mão até um ponto do mundo. torce muda para onde o cotovelo aponta
  F.alcanca = (b, lado, alvo, torce = 0) => {
    const s = lado === 'E' ? 1 : -1, g = b['b' + lado], mb = b['mb' + lado], L1 = b.bh * .47 - .13, L2 = b.bh - .13 - L1; b.raiz.updateWorldMatrix(true, true); const a = Array.isArray(alvo) ? v1.set(...alvo) : v1.copy(alvo); b.tronco.worldToLocal(a).sub(g.position); const D = clamp(a.length(), .12, L1 + L2 - .004); a.setLength(D);
    const d = Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1)), py = -L1 - L2 * Math.cos(d), pz = L2 * Math.sin(d), f = -s * torce * G, x = Math.sin(f) * pz, z = Math.cos(f) * pz, r = Math.hypot(x, py), dl = Math.atan2(py, x), ac = Math.acos(clamp(a.x / r, -1, 1)); let B = -ac - dl, B2 = ac - dl; const n = q => Math.atan2(Math.sin(q), Math.cos(q)); B = n(B); B2 = n(B2); if (Math.abs(B2) < Math.abs(B)) B = B2;
    const qy = Math.sin(B) * x + Math.cos(B) * py, A = Math.atan2(a.z, a.y) - Math.atan2(z, qy); g.rotation.set(A, f, B, 'XZY'); mb.b.rotation.x = -d; g.updateWorldMatrix(false, true); return b;
  };
  F.alcancaL = (b, lado, p, torce = 0) => { b.raiz.updateWorldMatrix(true, true); return F.alcanca(b, lado, b.raiz.localToWorld(new THREE.Vector3(...p)), torce); }; // ponto medido no corpo do personagem
  F.ponto = (b, onde = 'maoD', d = [0, 0, 0]) => { b.raiz.updateWorldMatrix(true, true); return b[onde].localToWorld(new THREE.Vector3(...d)); };
  // coloca um objeto na mão; posição e giro são relativos ao corpo do personagem
  F.naMao = (b, lado, o, d = [0, 0, 0], rr = [0, 0, 0], s = 1) => { const x = o.raiz || o, p = F.ponto(b, 'mao' + lado); entra(x, C); b.raiz.getWorldQuaternion(q1); const e = b.raiz.scale.x; x.position.copy(p).add(v2.set(...d).multiplyScalar(e).applyQuaternion(q1)); x.quaternion.copy(q1).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(rr[0] * G, rr[1] * G, rr[2] * G, 'YXZ'))); x.scale.setScalar(s); return x; };
  // câmera: posição, alvo, lente; `mao` = tremor leve de mão, `treme` = impacto
  F.camera = (p, a, fov = 38, x = {}) => {
    const m = (x.mao ?? 1) * .012, T = x.treme || 0, t = tt; cam.fov = fov * (1 + (x.soco ? .10 * Math.exp(-(x.soco) * 9) : 0)); cam.aspect = W / H; cam.position.set(p[0] + ruido(t * .7, 1) * m + Math.sin(t * 83) * T, p[1] + ruido(t * .8, 2) * m + Math.sin(t * 97 + 1) * T, p[2] + ruido(t * .6, 3) * m); cam.up.set(0, 1, 0); cam.lookAt(a[0] + Math.sin(t * 89 + 2) * T * .6, a[1] + Math.cos(t * 101) * T * .6, a[2]); if (x.rola) cam.rotateZ(x.rola * G); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const d = v1.set(...p).distanceTo(v2.set(...a)); if (x.desf) { visual.desfoque = x.desf === true ? 1 : x.desf; visual.foco = x.foco ?? d; visual.faixa = x.faixa ?? Math.max(1.2, d * .45); } C.userData.mira?.(p, a); if (x.luz !== false) giraLuz(C, x.luz ?? Math.atan2(p[0] - a[0], p[2] - a[2])); miraLuz(C, a[0], x.ys ?? 1, a[2], x.raio ?? clamp(d * .95, 3.2, 10)); };
  F.vai = (k, A, B) => L3(A, B, k);
  F.sobre = f => sobre.push(f);
  // estrela de brilho desenhada sobre um ponto do mundo
  F.reflexo = (p, u, tam = 150, c = '#ffffff') => { if (u < 0 || u > .5) return; const v = new THREE.Vector3(...(Array.isArray(p) ? p : p.toArray())).project(cam), x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H, k = Math.sin(clamp(u / .5) * Math.PI); sobre.push(g => { g.save(); g.translate(x, y); g.rotate(u * 1.6); g.globalCompositeOperation = 'lighter'; g.fillStyle = c; for (let i = 0; i < 4; i++) { g.rotate(Math.PI / 2); g.beginPath(); g.moveTo(-tam * .07 * k, 0); g.lineTo(0, -tam * k); g.lineTo(tam * .07 * k, 0); g.fill(); } const q = g.createRadialGradient(0, 0, 0, 0, 0, tam * .6 * k + 1); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.beginPath(); g.arc(0, 0, tam * .6 * k + 1, 0, 7); g.fill(); g.restore(); }); };
  F.clarao = (k, c = [1, 1, 1]) => { visual.clarao = [...c, clamp(k)]; };
  F.visual = v => Object.assign(visual, v);

  // ---------- legendas: 1 a 3 palavras curtas ----------
  const grupos = []; { let g = null; LT.palavras.forEach(([w, a, b, q], i) => { const limpo = w.replace(/[.,:;_]+$/g, '').replace(/…/g, ''), n = g ? g.txt.length + 1 + limpo.length : 0, cabe = g && g.q === q && !g.fecha && n <= (o.maxLeg || 13) && a - g.b < .35 && !(/^(e|que|mas|porque|quando|escrito)$/i.test(limpo) && g.txt.length > 3) && (g.n < 2 || (limpo.length <= 3 && g.n < 3)); if (cabe) { g.txt += ' ' + limpo; g.b = b; g.n++; } else { g = {txt: limpo, a, b, q, n: 1}; grupos.push(g); } g.fecha = /[.,:;!?_]$/.test(w); });
    for (let i = 0; i < grupos.length - 1; i++) { const x = grupos[i], y = grupos[i + 1]; if (/^(a|o|e|de|da|do|em|um|uma|que|seu|sua|te|na|no|os|as|pra|com|era|me)$/.test(x.txt.split(' ').at(-1).toLowerCase()) && x.n > 1 && y.q === x.q && !x.fecha && (x.txt.split(' ').at(-1) + ' ' + y.txt).length <= 16) { const ps = x.txt.split(' '), u = ps.pop(); x.txt = ps.join(' '); const pal = LT.palavras.find(z => z[1] > x.a && z[1] < y.a + .001 && norma(z[0]) === norma(u) && z[1] >= (y.a - 1.2)); if (pal) { y.a = pal[1]; y.txt = u + ' ' + y.txt; } else x.txt += ' ' + u; } }
    grupos.forEach((g, i) => { const y = grupos[i + 1]; g.fim = Math.min(g.b + .45, y ? y.a : 1e9); }); }
  F.grupos = grupos;
  const cv = document.createElement('canvas'); cv.width = RW; cv.height = RH; const g2 = cv.getContext('2d', {alpha: false});
  function legenda(t) { const g = grupos.find(x => t >= x.a - .02 && t < x.fim - .001); if (!g || (o.semLegenda || []).some(([a, b]) => t >= a && t < b)) return; const u = t - g.a + .02, s = lerp(.72, 1, mola(u / .13)), y = (o.yLeg || 1352), txt = o.maiuscula ? g.txt.toUpperCase() : g.txt.toLowerCase(); g2.save(); g2.translate(W / 2, y); g2.scale(s, s); g2.font = '96px Legenda'; g2.textAlign = 'center'; g2.textBaseline = 'middle'; const w = g2.measureText(txt).width, e = Math.min(1, 900 / w); g2.scale(e, e); g2.lineJoin = 'round'; g2.shadowColor = 'rgba(0,0,0,.55)'; g2.shadowBlur = 14 * SC; g2.shadowOffsetY = 7 * SC; g2.lineWidth = 25; g2.strokeStyle = '#0c0810'; g2.strokeText(txt, 0, 0); g2.shadowColor = 'transparent'; g2.fillStyle = cores[g.q] || '#ffffff'; g2.fillText(txt, 0, 0); g2.restore(); }
  function escreveTopo(x, t) { const u = t - x.t0, s0 = x.t1 - t; if (u < 0 || s0 <= 0) return; const {cor = '#ffe11f', y = 400, px = W / 2, tam = 170, gira = -5, estilo = 'gibi', pulsa = 0} = x, s = lerp(estilo === 'carimbo' ? 2.6 : .3, 1, estilo === 'carimbo' ? sai(u / .11) : mola(u / .2)) * lerp(.0, 1, clamp(s0 / .08)) * (1 + pulsa * onda(t, 3) * .04), ls = [].concat(x.txt); g2.save(); g2.globalAlpha = estilo === 'carimbo' ? clamp(u / .08) : 1; g2.translate(px + (x.treme ? Math.sin(t * 90) * 7 : 0), y); g2.rotate((gira + (x.treme ? Math.sin(t * 70) * 1.5 : onda(t, .8) * 1.2)) * G); g2.scale(s, s); g2.textAlign = 'center'; g2.textBaseline = 'middle'; g2.lineJoin = 'round'; const fonte = x.fonte || (estilo === 'carimbo' ? 'Alta' : 'Placa');
    g2.font = `${tam}px ${fonte}`; const w = Math.max(...ls.map(l => g2.measureText(l).width)), e = Math.min(1, (x.max || 940) / w); g2.scale(e, e); const al = tam * .98, y0 = -(ls.length - 1) * al / 2;
    if (estilo === 'carimbo') { const bw = w + tam * .5, bh = ls.length * al + tam * .28; g2.fillStyle = 'rgba(255,255,255,.93)'; g2.beginPath(); g2.roundRect(-bw / 2, -bh / 2, bw, bh, tam * .12); g2.fill(); g2.strokeStyle = cor; g2.lineWidth = tam * .085; g2.beginPath(); g2.roundRect(-bw / 2 + tam * .08, -bh / 2 + tam * .08, bw - tam * .16, bh - tam * .16, tam * .08); g2.stroke(); g2.fillStyle = cor; ls.forEach((l, i) => g2.fillText(l, 0, y0 + i * al + tam * .04)); }
    else { g2.shadowColor = 'rgba(0,0,0,.5)'; g2.shadowBlur = 16 * SC; g2.shadowOffsetY = 9 * SC; g2.lineWidth = tam * .27; g2.strokeStyle = '#120a16'; ls.forEach((l, i) => g2.strokeText(l, 0, y0 + i * al)); g2.shadowColor = 'transparent'; if (x.branco !== false) { g2.lineWidth = tam * .10; g2.strokeStyle = '#ffffff'; ls.forEach((l, i) => { if ([].concat(cor)[i % [].concat(cor).length] !== '#ffffff') g2.strokeText(l, 0, y0 + i * al); }); } ls.forEach((l, i) => { g2.fillStyle = Array.isArray(cor) ? cor[i % cor.length] : cor; g2.fillText(l, 0, y0 + i * al); }); }
    g2.restore(); }
  const ultimo = {t: -1}; let ordenado = false;
  // F.capa = {t, textos: [{txt, cor, y, tam, px, gira}], monta(F)?}: quadro limpo com título grande (o perfil mostra só o miolo: y entre 330 e 1590)
  F.quadro = (t, q = .92, so) => {
    if (!ordenado) { planos.sort((a, b) => a[0] - b[0]); ordenado = true; } tt = t; let i = planos.length - 1; while (i > 0 && planos[i][0] > t + 1e-4) i--; const [t0, fn] = planos[i], d = (planos[i + 1]?.[0] ?? F.total) - t0, u = t - t0;
    for (const x of usados) x.visible = false; Object.assign(visual, visualPadrao); visual.clarao = [1, 1, 1, 0]; sobre = []; C = null; (so === 'capa' && F.capa.monta || fn)({u, k: clamp(u / d), t, d}); if (!C) throw Error('plano sem cena em ' + t);
    renderiza(C); g2.setTransform(1, 0, 0, 1, 0, 0); g2.drawImage(R.domElement, 0, 0, RW, RH); g2.setTransform(SC, 0, 0, SC, 0, 0); for (const f of sobre) f(g2, W, H); if (so === 'capa') for (const x of F.capa.textos) escreveTopo({tam: 230, max: 980, ...x, t0: t - 1, t1: t + 9}, t); else { for (const x of topos) escreveTopo(x, t); legenda(t); } return cv.toDataURL('image/jpeg', q);
  };
  F.info = () => { planos.sort((a, b) => a[0] - b[0]); return {total: F.total, planos: planos.map(p => +p[0].toFixed(3)), sons: sons.sort((a, b) => a.t - b.t), musica: F.musica || [], trechos: LT.trechos, capa: F.capa && {t: F.capa.t}}; };
  return F;
}
