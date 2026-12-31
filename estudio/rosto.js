// Rosto desenhado em 2D: olhos, sobrancelhas, boca e efeitos (lágrima, suor, corado). Coordenadas em 512x512.
import {clamp, lerp, onda} from './nucleo.js';
const PRETO = '#1d1218', LIN = 13, EX = 94, EY = 236, BY = 356;

// expressões prontas: olho, boca, sobrancelha [altura, ângulo], extras
export const EXPR = {
  neutro: {olho: 'normal', boca: 'leve', sobr: [0, 0]},
  serio: {olho: 'meia', boca: 'reta', sobr: [14, 6]},
  feliz: {olho: 'normal', boca: 'aberta', sobr: [-12, -4], corado: .6},
  sorrindo: {olho: 'normal', boca: 'sorriso', sobr: [-8, -4], corado: .5},
  rindo: {olho: 'arco', boca: 'aberta', sobr: [-14, -4], corado: .8},
  gargalhada: {olho: 'aperto', boca: 'gargalhada', sobr: [-10, 8], corado: .8},
  orgulhoso: {olho: 'fechado', boca: 'sorriso', sobr: [-14, -4], corado: .5},
  triste: {olho: 'triste', boca: 'triste', sobr: [-4, -20]},
  emocionado: {olho: 'lacrimoso', boca: 'beicinho', sobr: [-12, -22], gota: 1},
  choro: {olho: 'lacrimoso', boca: 'tremida', sobr: [-10, -24], lagrima: 1, corado: .6},
  chorao: {olho: 'apertochoro', boca: 'choro', sobr: [-6, -26], lagrima: 1, corado: .9},
  chorofeliz: {olho: 'arco', boca: 'aberta', sobr: [-16, -20], lagrima: 1, corado: .9},
  bravo: {olho: 'bravo', boca: 'triste', sobr: [16, 22]},
  furioso: {olho: 'bravo', boca: 'dentes', sobr: [20, 28], corado: 1, veia: 1},
  susto: {olho: 'arregalado', boca: 'grito', sobr: [-34, -8]},
  espanto: {olho: 'arregalado', boca: 'o', sobr: [-34, -8]},
  panico: {olho: 'arregalado', boca: 'ondulada', sobr: [-26, -20], suor: 1, sombra: .8},
  desconfiado: {olho: 'meia', boca: 'torta', sobr: [2, 4], assim: 1},
  semgraca: {olho: 'normal', boca: 'dentes', sobr: [-14, -18], suor: 1, corado: .7},
  apaixonado: {olho: 'coracao', boca: 'aberta', sobr: [-14, -4], corado: 1},
  brilho: {olho: 'estrela', boca: 'aberta', sobr: [-18, -4], corado: .6},
  dinheiro: {olho: 'cifrao', boca: 'aberta', sobr: [-14, 0]},
  tonto: {olho: 'espiral', boca: 'ondulada', sobr: [-10, -8]},
  nocaute: {olho: 'xis', boca: 'o', sobr: [-4, -10]},
  dormindo: {olho: 'fechado', boca: 'leve', sobr: [0, 0]},
  cansado: {olho: 'meia', boca: 'triste', sobr: [4, -14], olheira: 1},
  sereno: {olho: 'fechado', boca: 'leve', sobr: [-8, -10], corado: .4},
  deboche: {olho: 'meia', boca: 'torta', sobr: [-10, -2], assim: 1},
  ternura: {olho: 'normal', boca: 'sorriso', sobr: [-12, -16], corado: .7}
};

const el = (g, x, y, a, b, r = 0) => { g.beginPath(); g.ellipse(x, y, Math.max(.5, a), Math.max(.5, b), r, 0, 7); };
const traco = (g, c = PRETO, l = LIN) => { g.strokeStyle = c; g.lineWidth = l; g.lineCap = g.lineJoin = 'round'; g.stroke(); };

function olho(g, tipo, s, e, p, t) { // s = -1 lado esquerdo da tela, 1 direito
  const k = p.olhoEsc || 1, fecha = clamp(Math.max(e.pisca || 0, e.piscadela && s > 0 ? e.piscadela : 0)), ox = (e.ox || 0) * 26, oy = (e.oy || 0) * 18;
  g.save(); g.translate(256 + s * EX + ox, EY + oy); g.scale(k, k); const rx = 29, ry = 49;
  const bola = (a, b) => { el(g, 0, 0, a, b); g.fillStyle = p.olho || PRETO; g.fill(); g.fillStyle = '#fff'; el(g, -a * .28, -b * .4, a * .36, b * .25); g.fill(); g.globalAlpha = .75; el(g, a * .3, b * .42, a * .17, b * .12); g.fill(); g.globalAlpha = 1; };
  const palpebra = (y0, y1) => { g.beginPath(); g.moveTo(-60, -90); g.lineTo(60, -90); g.lineTo(60, s > 0 ? y1 : y0); g.lineTo(-60, s > 0 ? y0 : y1); g.closePath(); g.fillStyle = p.pele; g.fill(); g.beginPath(); g.moveTo(-36, lerp(s > 0 ? y0 : y1, s > 0 ? y1 : y0, .2)); g.lineTo(36, lerp(s > 0 ? y0 : y1, s > 0 ? y1 : y0, .8)); traco(g, PRETO, 11); };
  if (fecha > .6 && !['arco', 'fechado', 'aperto', 'apertochoro', 'xis', 'espiral', 'coracao', 'estrela', 'cifrao'].includes(tipo)) { g.beginPath(); g.moveTo(-34, 2); g.quadraticCurveTo(0, 18, 34, 2); traco(g, PRETO, 12); g.restore(); return; }
  const fy = 1 - fecha * .8;
  if (tipo === 'normal') bola(rx, ry * fy);
  else if (tipo === 'triste') { bola(rx * 1.04, ry * fy); palpebra(-38, -8); }
  else if (tipo === 'bravo') { bola(rx * 1.04, ry * fy); palpebra(-2, -40); }
  else if (tipo === 'meia') { bola(rx * 1.05, ry * fy); palpebra(-6, -6); }
  else if (tipo === 'arco') { g.beginPath(); g.moveTo(-36, 16); g.quadraticCurveTo(0, -42, 36, 16); traco(g, PRETO, 15); }
  else if (tipo === 'fechado') { g.beginPath(); g.moveTo(-36, -4); g.quadraticCurveTo(0, 30, 36, -4); traco(g, PRETO, 14); }
  else if (tipo === 'aperto' || tipo === 'apertochoro') { const q = s; g.beginPath(); g.moveTo(q * 34, -32); g.lineTo(-q * 28, 0); g.lineTo(q * 34, 32); traco(g, PRETO, 14); }
  else if (tipo === 'arregalado') { el(g, 0, 0, 52, 56 * fy); g.fillStyle = '#fff'; g.fill(); traco(g, PRETO, 11); const j = onda(t, 9, s * .1) * 1.6; el(g, (e.ox || 0) * 16 + j, (e.oy || 0) * 16, 14, 15); g.fillStyle = PRETO; g.fill(); }
  else if (tipo === 'lacrimoso') { const w = onda(t, 1.6, s * .13); el(g, 0, 0, 42, 53 * fy); g.fillStyle = p.olho || PRETO; g.fill(); g.save(); el(g, 0, 0, 42, 53 * fy); g.clip(); el(g, 0, 60 + w * 3, 46, 36); g.fillStyle = 'rgba(120,205,255,.8)'; g.fill(); g.restore(); g.fillStyle = '#fff'; el(g, -13 + w * 1.5, -20, 15, 16); g.fill(); el(g, 15 - w * 1.5, 6, 8, 8.5); g.fill(); el(g, -12, 20 + w, 5, 5); g.fill(); }
  else if (tipo === 'estrela') { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2 + onda(t, 1) * .12, r = i % 2 ? 24 : 54; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = '#ffd21f'; g.fill(); traco(g, PRETO, 9); }
  else if (tipo === 'coracao') { const q = 1 + .1 * onda(t, 2); g.scale(q, q); g.beginPath(); g.moveTo(0, 46); g.bezierCurveTo(-78, -8, -44, -62, 0, -26); g.bezierCurveTo(44, -62, 78, -8, 0, 46); g.fillStyle = '#ff2b4e'; g.fill(); traco(g, PRETO, 9); }
  else if (tipo === 'cifrao') { g.font = '110px Titulo'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 14; g.strokeStyle = PRETO; g.lineJoin = 'round'; g.strokeText('$', 0, 4); g.fillStyle = '#35e06a'; g.fillText('$', 0, 4); }
  else if (tipo === 'xis') { g.beginPath(); g.moveTo(-28, -28); g.lineTo(28, 28); g.moveTo(28, -28); g.lineTo(-28, 28); traco(g, PRETO, 15); }
  else if (tipo === 'espiral') { g.beginPath(); for (let i = 0; i < 60; i++) { const a = i * .3 + t * 9 * s, r = i * .72; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } traco(g, PRETO, 8); }
  if (p.cilios && !['aperto', 'apertochoro', 'xis', 'espiral', 'coracao', 'estrela', 'cifrao'].includes(tipo)) { const y = tipo === 'arco' ? 10 : tipo === 'fechado' ? 4 : -ry * fy * .55, x = tipo === 'arregalado' ? 46 : 27; g.beginPath(); for (const [a, b, c, d] of [[0, 0, 24, -14], [-7, -17, 13, -33]]) { g.moveTo(s * (x + a), y + b); g.lineTo(s * (x + c), y + d); } traco(g, PRETO, 9); }
  g.restore();
}

function abertaBoca(g, w, sobe, desce, canto, o = {}) { // cantos em (±w, -canto)
  const p = new Path2D(); p.moveTo(-w, -canto); p.bezierCurveTo(-w * .5, -canto - sobe * 1.25, w * .5, -canto - sobe * 1.25, w, -canto); p.bezierCurveTo(w * 1.04, desce * .72 - canto, w * .56, desce * 1.12, 0, desce * 1.12); p.bezierCurveTo(-w * .56, desce * 1.12, -w * 1.04, desce * .72 - canto, -w, -canto); p.closePath();
  g.fillStyle = '#5b0c1b'; g.fill(p); g.save(); g.clip(p);
  if (o.lingua) { g.fillStyle = '#ff5468'; el(g, 0, desce * 1.05, w * .62, desce * .55); g.fill(); g.fillStyle = 'rgba(255,255,255,.22)'; el(g, -w * .18, desce * .78, w * .16, desce * .1); g.fill(); }
  if (o.dentes) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-w, -canto - sobe * 1.4); g.lineTo(w, -canto - sobe * 1.4); g.lineTo(w * .96, -canto + o.dentes * .5); g.quadraticCurveTo(0, -sobe * .55 + o.dentes, -w * .96, -canto + o.dentes * .5); g.closePath(); g.fill(); }
  g.restore(); g.strokeStyle = PRETO; g.lineWidth = 12; g.lineJoin = 'round'; g.stroke(p);
}
const FALA = { // formas de fala: largura, sobe, desce, dentes, língua
  A: [56, 16, 62, 16, 1], E: [64, 10, 34, 15, 1], I: [62, 6, 20, 14, 0], O: [36, 22, 46, 0, 1], U: [24, 14, 26, 0, 0], M: null, F: [44, 5, 10, 9, 0], S: [52, 6, 14, 12, 0]
};
function boca(g, e, p, t) {
  const h = e.humor || 0; let tipo = e.boca; g.save(); g.translate(256 + (e.ox || 0) * 16, BY + (e.oy || 0) * 10);
  if (e.fala) {
    const f = FALA[e.fala];
    if (!f) { g.beginPath(); g.moveTo(-40, -h * 10); g.quadraticCurveTo(0, h * 14, 40, -h * 10); traco(g); }
    else { const k = e.forca ?? 1; abertaBoca(g, f[0] * (1 + .08 * h), f[1] * k, 8 + f[2] * k, h * 14, {dentes: f[3], lingua: f[4]}); }
  } else if (tipo === 'leve') { g.beginPath(); g.moveTo(-46, -5); g.quadraticCurveTo(0, 26, 46, -5); traco(g); }
  else if (tipo === 'sorriso') { g.beginPath(); g.moveTo(-74, -20); g.quadraticCurveTo(0, 62, 74, -20); traco(g, PRETO, 14); }
  else if (tipo === 'reta') { g.beginPath(); g.moveTo(-42, 0); g.lineTo(42, 0); traco(g, PRETO, 14); }
  else if (tipo === 'triste') { g.beginPath(); g.moveTo(-48, 18); g.quadraticCurveTo(0, -30, 48, 18); traco(g, PRETO, 14); }
  else if (tipo === 'beicinho') { const w = onda(t, 5) * 2.2; g.beginPath(); g.moveTo(-34, 14 + w); g.quadraticCurveTo(0, -20 - w, 34, 14 - w); traco(g, PRETO, 14); g.beginPath(); g.moveTo(-13, 32); g.lineTo(13, 32); traco(g, PRETO, 9); }
  else if (tipo === 'ondulada' || tipo === 'tremida') { g.beginPath(); for (let i = -56; i <= 56; i += 4) g.lineTo(i, Math.sin(i * .13 + (tipo === 'tremida' ? onda(t, 3) * 1.5 : 0)) * 9 + (tipo === 'tremida' ? Math.abs(i) * .22 : 0)); traco(g, PRETO, 14); }
  else if (tipo === 'torta') { g.beginPath(); g.moveTo(-48, 12); g.quadraticCurveTo(14, 20, 58, -22); traco(g, PRETO, 14); }
  else if (tipo === 'aberta') abertaBoca(g, 80, -2, 78, 20, {dentes: 18, lingua: 1});
  else if (tipo === 'gargalhada') abertaBoca(g, 100, 0, 104 + onda(t, 5) * 8, 26, {dentes: 22, lingua: 1});
  else if (tipo === 'choro') { g.scale(1, 1 + onda(t, 5) * .06); abertaBoca(g, 72, 44, 40, -26, {dentes: 0, lingua: 1}); }
  else if (tipo === 'grito') abertaBoca(g, 50, 50, 84, 0, {lingua: 1});
  else if (tipo === 'o') abertaBoca(g, 27, 24, 34, 0, {});
  else if (tipo === 'bico') { el(g, 0, 4, 13, 15); g.fillStyle = '#5b0c1b'; g.fill(); traco(g, PRETO, 11); }
  else if (tipo === 'dentes') { g.beginPath(); g.roundRect(-74, -26, 148, 54, 26); g.fillStyle = '#fff'; g.fill(); g.save(); g.clip(); g.beginPath(); g.moveTo(-80, 1); g.lineTo(80, 1); for (const x of [-46, -16, 16, 46]) { g.moveTo(x, -30); g.lineTo(x, 34); } traco(g, 'rgba(29,18,24,.75)', 6); g.restore(); g.beginPath(); g.roundRect(-74, -26, 148, 54, 26); traco(g, PRETO, 12); }
  g.restore();
}

export function desenhaRosto(g, S, e, p, t = 0) {
  g.setTransform(S / 512, 0, 0, S / 512, 0, 0); g.globalAlpha = 1; g.fillStyle = p.pele; g.fillRect(0, 0, 512, 512);
  if (p.fundo) p.fundo(g, e, t); // manchas do pelo, por baixo dos olhos
  const cora = Math.max(e.corado || 0, p.blush || 0);
  if (cora) for (const s of [-1, 1]) { const q = g.createRadialGradient(256 + s * 158, 322, 4, 256 + s * 158, 322, 58); q.addColorStop(0, `rgba(255,70,90,${.42 * cora})`); q.addColorStop(1, 'rgba(255,70,90,0)'); g.fillStyle = q; g.fillRect(256 + s * 158 - 70, 250, 140, 140); }
  if (p.sarda) { g.fillStyle = 'rgba(140,60,20,.45)'; for (const s of [-1, 1]) for (const [x, y] of [[132, 306], [154, 298], [174, 312], [146, 322], [166, 328]]) { el(g, 256 + s * x, y, 5, 5); g.fill(); } }
  if (e.olheira || p.olheira) for (const s of [-1, 1]) { g.beginPath(); g.ellipse(256 + s * EX, EY + 34, 38, 24, 0, .3, Math.PI - .3); traco(g, 'rgba(90,40,90,.38)', 13); }
  if (p.ruga) { for (const s of [-1, 1]) { g.beginPath(); g.moveTo(256 + s * 88, 312); g.quadraticCurveTo(256 + s * 112, 344, 256 + s * 98, 376); g.moveTo(256 + s * 150, 226); g.lineTo(256 + s * 178, 214); g.moveTo(256 + s * 150, 244); g.lineTo(256 + s * 180, 246); traco(g, 'rgba(90,40,30,.40)', 7); } g.beginPath(); g.moveTo(196, 112); g.quadraticCurveTo(256, 100, 316, 112); g.moveTo(208, 88); g.quadraticCurveTo(256, 78, 304, 88); traco(g, 'rgba(90,40,30,.28)', 6); }
  if (p.barbaRala) { g.fillStyle = p.barbaRala; const f = g.createLinearGradient(0, 290, 0, 400); g.globalAlpha = .28; g.beginPath(); g.moveTo(40, 512); g.lineTo(40, 330); g.quadraticCurveTo(110, 300, 170, 322); g.quadraticCurveTo(256, 290, 342, 322); g.quadraticCurveTo(402, 300, 472, 330); g.lineTo(472, 512); g.fill(); g.globalAlpha = 1; }
  if (e.sombra) { const q = g.createLinearGradient(0, 0, 0, 300); q.addColorStop(0, `rgba(40,30,140,${.55 * e.sombra})`); q.addColorStop(1, 'rgba(40,30,140,0)'); g.fillStyle = q; g.fillRect(0, 0, 512, 300); g.beginPath(); for (let i = 0; i < 6; i++) { g.moveTo(330 + i * 22, 60); g.lineTo(330 + i * 22, 118 + (i % 2) * 26); } traco(g, `rgba(20,16,80,${.5 * e.sombra})`, 5); }
  for (const s of [-1, 1]) olho(g, (e.olhos && e.olhos[s < 0 ? 0 : 1]) || e.olho || 'normal', s, e, p, t);
  if (!p.semSobr) for (const s of [-1, 1]) { const [dy, an] = e.sobr || [0, 0], a = e.assim && s > 0 ? -18 : 0; g.save(); g.translate(256 + s * EX + (e.ox || 0) * 18, 150 + dy + a + (e.oy || 0) * 12); g.rotate(-s * an * Math.PI / 180); g.beginPath(); g.moveTo(-38, 5); g.quadraticCurveTo(0, -9, 38, 5); traco(g, p.sobr || '#2a1712', p.sobrEsp || 15); g.restore(); }
  if (p.nariz) { g.beginPath(); g.moveTo(248, 286); g.quadraticCurveTo(240, 304, 262, 303); traco(g, 'rgba(90,40,30,.55)', 8); }
  if (p.batom && !e.fala && ['leve', 'sorriso', 'reta', 'triste', 'torta'].includes(e.boca)) { g.save(); g.translate(256 + (e.ox || 0) * 16, BY + (e.oy || 0) * 10); g.fillStyle = p.batom; el(g, 0, 6, 34, 15); g.fill(); g.restore(); }
  boca(g, e, p, t);
  if (p.buco) { g.beginPath(); g.moveTo(200, 316); g.quadraticCurveTo(256, 292, 312, 316); traco(g, p.buco, 16); }
  // lágrimas: rio contínuo (lagrima) ou gota única (gota, 0..1 = quanto desceu)
  if (e.lagrima) for (const s of [-1, 1]) { const x = 256 + s * (EX + 4), y0 = EY + 40, L = 250 * clamp(e.lagrima); g.save(); g.beginPath(); g.moveTo(x - 17, y0); g.quadraticCurveTo(x - 24 + s * 6, y0 + L * .5, x - 19 + s * 12, y0 + L); g.lineTo(x + 19 + s * 12, y0 + L); g.quadraticCurveTo(x + 24 + s * 6, y0 + L * .5, x + 17, y0); g.closePath(); g.fillStyle = 'rgba(92,196,255,.88)'; g.fill(); g.clip(); g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 4; i++) { const yy = y0 + ((i / 4 + t * 1.1) % 1) * L; el(g, x - 4 + s * 7, yy, 5, 19); g.fill(); } g.restore(); }
  if (e.gota != null && e.gota > 0) { const s = p.gotaLado || 1, k = clamp(e.gota), y = EY + 46 + k * 150, x = 256 + s * (EX + 10 + k * 14); g.beginPath(); g.moveTo(x, y - 24); g.bezierCurveTo(x + 20, y + 2, x + 15, y + 22, x, y + 22); g.bezierCurveTo(x - 15, y + 22, x - 20, y + 2, x, y - 24); g.fillStyle = '#6fd0ff'; g.fill(); g.fillStyle = '#fff'; el(g, x - 5, y + 7, 4, 7); g.fill(); }
  if (e.suor) for (const [x, y, d] of [[438, 150, 0], [72, 188, .5]]) { const k = (t * .7 + d) % 1, yy = y + k * 60; g.globalAlpha = Math.sin(k * Math.PI) ** .5; g.beginPath(); g.moveTo(x, yy - 24); g.bezierCurveTo(x + 20, yy + 2, x + 15, yy + 20, x, yy + 20); g.bezierCurveTo(x - 15, yy + 20, x - 20, yy + 2, x, yy - 24); g.fillStyle = '#6fd0ff'; g.fill(); traco(g, 'rgba(20,70,130,.65)', 5); g.globalAlpha = 1; }
  if (e.veia) { g.save(); g.translate(410, 108); g.scale(1 + .12 * onda(t, 3), 1 + .12 * onda(t, 3)); g.beginPath(); for (const q of [0, 1, 2, 3]) { g.save(); g.rotate(q * Math.PI / 2); g.moveTo(9, 30); g.quadraticCurveTo(9, 9, 30, 9); g.restore(); } traco(g, '#e3122f', 10); g.restore(); }
  if (p.extra) p.extra(g, e, t);
  g.setTransform(1, 0, 0, 1, 0, 0);
}
export const chaveRosto = e => JSON.stringify(e, (k, v) => typeof v === 'number' ? Math.round(v * 30) / 30 : v);
