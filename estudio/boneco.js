// Boneco de bloco: corpo com cantos macios, joelhos e cotovelos que dobram, rosto desenhado e acessórios.
import {THREE, G, clamp, lerp, mat, malha, bloco, grupo, caixa, cil, esf, anel, cone, tela, escreve, onda, cor, plano} from './nucleo.js';
import {desenhaRosto, chaveRosto, EXPR} from './rosto.js';
import {cabelo, CAB} from './cabelo.js';
import {pintaTronco, pintaBraco, pintaPerna, clareia} from './roupa.js';

export const TAM = {perna: .80, tronco: .95, larg: .98, prof: .52, braco: .92};
const LISO = {solto: [0, 7, 0, 8]};
export const BASE = {x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, tx: 0, ty: 0, tz: 0, desce: 0, cx: 0, cy: 0, cz: 0, cabY: 0, bE: LISO.solto, bD: LISO.solto, pE: [0, 2, 0], pD: [0, 2, 0], sq: 1, esc: 1};
const pele = {roughness: .58}, pano = {roughness: .82};

function membro(pai, w, h, d, junta, tex, lado, opc = {}) { // braço ou perna com uma dobra
  const o = new THREE.SkinnedMesh(caixa(w, h, d, .085, {atlas: true, ny: 10, junta, topo: true}), new THREE.MeshStandardMaterial({map: tex, ...pano, ...opc}));
  const a = new THREE.Bone(), b = new THREE.Bone(); a.add(b); b.position.y = -junta; o.add(a); o.bind(new THREE.Skeleton([a, b])); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; pai.add(o);
  const ponta = grupo(b, 0, -(h - junta), 0); return {o, a, b, ponta};
}
export class Boneco {
  constructor(c = {}) {
    this.c = c = {pele: '#f2b48c', cor: '#ffb800', tecido: 'malha', gola: 'redonda', manga: .42, Q: 256, ...c}; const Q = c.Q, F = this.F = Q >= 256 ? 512 : 256;
    this.n = Boneco.conta = (Boneco.conta || 0) + 1; this.raiz = new THREE.Group(); this.corpo = grupo(this.raiz); this.quadril = grupo(this.corpo, 0, TAM.perna, 0); this.tronco = grupo(this.quadril);
    const l = c.larg || 1, pr = c.prof || 1, at = c.altTronco || 1, ap = c.altPerna || 1; this.ap = ap; this.at = at;
    const TW = TAM.larg * l, TH = TAM.tronco * at, TD = TAM.prof * pr;
    this.torso = malha(this.tronco, caixa(TW, TH, TD, c.redondo || .10, {atlas: true, ny: 4}), new THREE.MeshStandardMaterial({map: pintaTronco(c, Q), ...pano}), 0, TH / 2 - .02, 0);
    if (c.barriga) { const b = malha(this.tronco, esf(.5, 24, 18), new THREE.MeshStandardMaterial({color: c.barrigaCor || c.cor, ...pano}), 0, TH * .36, TD * .30); b.scale.set(TW * .86, TH * .74, c.barriga); }
    // cabeça
    this.pescoco = grupo(this.tronco, 0, TH - .03, 0); this.cabeca = grupo(this.pescoco); const cs = c.cab || 1; this.cabeca.scale.setScalar(cs); this.cabCentro = grupo(this.cabeca, 0, CAB.h / 2, 0);
    this.p = {pele: c.pele, sobr: c.sobr || c.cabeloCor || '#2a1712', ...c.rosto}; this.cv = tela(F, F, () => {}); this.mRosto = new THREE.MeshStandardMaterial({map: this.cv, ...pele}); this.mPele = new THREE.MeshStandardMaterial({color: c.pele, ...pele});
    this.cranio = malha(this.cabCentro, caixa(CAB.w, CAB.h, CAB.d, CAB.r, {k: 5}), [this.mRosto, this.mPele]);
    if (c.orelha !== false) for (const s of [-1, 1]) { const o = malha(this.cabCentro, caixa(.09, .17, .13, .045), this.mPele, s * (CAB.w / 2 + .02), -.03, .02); o.rotation.y = s * .2; }
    if (c.cabelo) this.cabCentro.add(this.cab = cabelo(c.cabelo, c.cabeloCor || '#3a2216', {sem: c.sem})); for (const b of [].concat(c.barba || [])) this.cabCentro.add(cabelo(b, c.barbaCor || c.cabeloCor || '#3a2216'));
    // braços
    const bw = .37 * (c.grosso || 1), bh = TAM.braco * (c.altBraco || 1), tb = pintaBraco(c, Q / 2); this.bh = bh;
    for (const [n, s] of [['E', 1], ['D', -1]]) { const g = grupo(this.tronco, s * (TW / 2 + bw / 2 + .005), TH - .16, 0); g.rotation.order = 'XZY'; const m = membro(g, bw, bh, .41 * (c.grosso || 1), bh * .47, tb); m.o.position.y = .13; this['b' + n] = g; this['mb' + n] = m; this['mao' + n] = m.ponta; }
    // pernas e sapatos
    const pw = TW * .478, ph = TAM.perna * ap, tp = pintaPerna(c, Q / 2), sp = c.sapato || {cor: '#ffffff', sola: '#e8e8ee'}; this.ph = ph;
    for (const [n, s] of [['E', 1], ['D', -1]]) { const g = grupo(this.quadril, s * TW * .25, 0, 0), m = membro(g, pw, ph, .49 * pr, ph * .50, tp); this['p' + n] = g; this['mp' + n] = m; this['pe' + n] = m.ponta;
      if (sp !== 'descalco') { bloco(m.ponta, pw + .035, .15, .66 * pr, mat(sp.cor, {roughness: .5}), 0, .10, .07, .07); bloco(m.ponta, pw + .055, .072, .69 * pr, mat(sp.sola || '#f4f4f4', {roughness: .7}), 0, .024, .07, .028); if (sp.cadarco) for (const z of [.20, .29]) bloco(m.ponta, pw * .5, .025, .035, mat(sp.cadarco), 0, .18 - (z - .2) * .3, z, .01, false); }
      else malha(m.ponta, caixa(pw, .12, .60, .06), this.mPele, 0, .06, .05); }
    this.quadril.position.y = ph;
    if (c.saia) { const h = c.saia.comp || .5, q = caixa(TW + .02, h, TD + .02, .10, {atlas: true, ny: 6}).clone(), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const k = .5 - p.getY(i) / h; p.setX(i, p.getX(i) * (1 + (c.saia.abre ?? .3) * k)); p.setZ(i, p.getZ(i) * (1 + (c.saia.abre ?? .3) * 1.7 * k)); } q.computeVertexNormals(); malha(this.quadril, q, new THREE.MeshStandardMaterial({map: pintaTronco({...c, gola: null, camisa: null, texto: null, avental: null, faixa: null, cor: c.saia.cor || c.cor, estampa: c.saia.cor ? c.saia.estampa : c.estampa}, Q), ...pano}), 0, -h / 2 + .07, 0); if (c.avental) { const a = malha(this.quadril, caixa(TW * .86, h * .86, .03, .012), mat(c.avental, pano), 0, -h * .40, TD / 2 * (1 + (c.saia.abre ?? .3) * .85) + .035); a.rotation.x = -.16; } }
    if (c.gola === 'capuz') { const q = malha(this.tronco, anel(.27, .115, Math.PI * 1.25, 12, 26), new THREE.MeshStandardMaterial({color: clareia(c.cor, -.06), ...pano}), 0, TH - .03, -.06); q.rotation.set(Math.PI / 2, 0, Math.PI * .875 - Math.PI / 2 + Math.PI / 4 + Math.PI * .0); q.rotation.z = Math.PI - Math.PI * .125; q.scale.set(1, .86, .8); }
    for (const a of [].concat(c.acess || [])) this.acessorio(a);
    this.e = {}; this.rosto('neutro'); this.pose({});
  }
  acessorio(a) { const [n, ...arg] = [].concat(a), f = ACESS[n]; if (!f) throw Error('acessório desconhecido: ' + n); const o = f(this, ...arg); (this.ac ||= {})[n] = o; return o; }
  rosto(e, t = 0) { // nome de expressão ou objeto com ajustes
    if (typeof e === 'string') e = EXPR[e]; else if (e.base) e = {...EXPR[e.base], ...e}; if (!e) throw Error('expressão desconhecida');
    const vivo = e.lagrima || e.suor || /lacrimoso|espiral|arregalado|estrela|coracao/.test(e.olho) || /beicinho|tremida|gargalhada|choro/.test(e.boca), k = chaveRosto(e) + (vivo ? Math.round(t * 15) : ''); if (k === this.k) return; this.k = k; this.e = e;
    desenhaRosto(this.cv.userData.g, this.F, e, this.p, t); this.cv.needsUpdate = true;
  }
  pose(p) {
    const P = this.P = {...BASE, ...p}; this.raiz.position.set(P.x, P.y, P.z); this.raiz.rotation.set(P.rx * G, P.ry * G, P.rz * G, 'YXZ'); const e = P.esc * (this.c.esc || 1), q = 1 / Math.sqrt(P.sq); this.raiz.scale.setScalar(e); this.corpo.scale.set(q, P.sq, q);
    this.quadril.position.y = this.ph - P.desce; this.tronco.rotation.set(P.tx * G, P.ty * G, P.tz * G); this.pescoco.rotation.set(P.cx * G, P.cy * G, P.cz * G); this.pescoco.position.y = TAM.tronco * this.at - .03 + P.cabY;
    for (const [n, s] of [['E', 1], ['D', -1]]) { const [f, a, tw, d] = P['b' + n]; this['b' + n].rotation.set(-f * G, -s * tw * G, s * a * G, 'XZY'); this['mb' + n].b.rotation.x = -d * G; const [pf, pa, k] = P['p' + n]; this['p' + n].rotation.set(-pf * G, 0, s * pa * G); this['mp' + n].b.rotation.x = k * G; }
    return this;
  }
  em(pai) { pai.add(this.raiz); return this; }
  ve(v) { this.raiz.visible = v; return this; }
}

// ---------- acessórios ----------
const preto = () => mat('#17131c', {roughness: .3}), ouro = () => mat('#ffc53a', {roughness: .28, metalness: .75});
export const ACESS = {
  oculos(b, c = '#d3262f') { const g = grupo(b.cabCentro, 0, .04, CAB.d / 2 + .035), m = mat(c, {roughness: .3}); for (const s of [-1, 1]) { malha(g, anel(.135, .018, 7, 10, 30), m, s * .176, 0, 0); const h = bloco(g, .022, .028, .46, m, s * .475, .03, -.24, .01); h.rotation.y = s * .02; bloco(g, .16, .024, .024, m, s * .39, .035, -.012, .01); } bloco(g, .09, .024, .024, m, 0, .03, 0, .01); return g; },
  escuros(b, c = '#17131c') { const g = grupo(b.cabCentro, 0, .04, CAB.d / 2 + .05), m = new THREE.MeshStandardMaterial({color: c, roughness: .08, metalness: .2, envMapIntensity: 2.2}); for (const s of [-1, 1]) { const l = bloco(g, .335, .205, .045, m, s * .19, 0, 0, .06); l.rotation.z = -s * .05; bloco(g, .024, .035, .50, m, s * .485, .045, -.25, .01); } bloco(g, .12, .035, .035, m, 0, .055, 0, .012); return g; },
  chapeuFesta(b, c = '#ff3d8b', c2 = '#ffe13a') { const g = grupo(b.cabCentro, .12, CAB.h / 2 + .10, 0); g.rotation.z = -.2; const t = tela(128, 128, (q, w, h) => { q.fillStyle = c; q.fillRect(0, 0, w, h); q.fillStyle = c2; for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { q.beginPath(); q.arc(i * 22 + (j % 2) * 11, j * 32 + 12, 6.5, 0, 7); q.fill(); } }); malha(g, cone(.19, .42, 28), new THREE.MeshStandardMaterial({map: t, roughness: .5}), 0, .19, 0); malha(g, esf(.065), mat(c2), 0, .42, 0); return g; },
  gravataCabeca(b, c = '#d3262f') { const g = grupo(b.cabCentro, 0, .17, 0), m = mat(c, {roughness: .6}); const t = malha(g, caixa(CAB.w + .10, .085, CAB.d + .10, .04), m); t.rotation.z = -.08; const p = grupo(g, CAB.w / 2 + .05, -.03, .10); bloco(p, .06, .10, .10, m, 0, 0, 0, .03); const q = bloco(p, .03, .38, .13, m, .04, -.2, 0, .012); q.rotation.z = .16; return g; },
  bone(b, c = '#e2262f') { const g = grupo(b.cabCentro, 0, .27, 0), m = mat(c, {roughness: .6}); const t = malha(g, new THREE.SphereGeometry(.56, 28, 14, 0, 7, 0, Math.PI / 2), m); t.scale.set(1, .72, .95); const a = malha(g, cil(.36, .36, .035, 28), m, 0, .01, .47); a.scale.set(1, 1, .92); malha(g, esf(.045), m, 0, .41, 0); return g; },
  brincos(b, c) { const m = c ? mat(c) : ouro(); for (const s of [-1, 1]) malha(b.cabCentro, anel(.06, .016), m, s * (CAB.w / 2 + .075), -.17, .03).rotation.y = Math.PI / 2; },
  laco(b, c = '#ff3d8b') { const g = grupo(b.cabCentro, .22, CAB.h / 2 + .10, .16), m = mat(c); g.rotation.z = -.25; for (const s of [-1, 1]) { const q = malha(g, cone(.12, .19, 4), m, s * .11, 0, 0); q.rotation.z = s * Math.PI / 2; } malha(g, esf(.055), m); return g; },
  boina(b, c = '#7a5230') { const g = grupo(b.cabCentro, 0, CAB.h / 2 + .02, 0), m = mat(c, {roughness: .9}); const t = malha(g, esf(.56, 28, 14), m, 0, .03, -.02); t.scale.set(1.02, .27, 1); const a = malha(g, cil(.34, .34, .04, 28), m, 0, -.03, .42); a.scale.z = .7; return g; },
  chapeu(b, c = '#5b4632', f = '#c23b3b') { const g = grupo(b.cabCentro, 0, CAB.h / 2 + .01, 0), m = mat(c, {roughness: .9}); malha(g, cil(.72, .72, .045, 36), m); malha(g, cil(.38, .46, .34, 30), m, 0, .19, 0); malha(g, cil(.465, .47, .075, 30), mat(f), 0, .06, 0); return g; },
  touca(b, c = '#ff9ed2') { const g = grupo(b.cabCentro, 0, .20, 0), m = mat(c, {roughness: .35}); const t = malha(g, esf(.60, 28, 18), m, 0, .12, 0); t.scale.set(1, .74, .96); const e = malha(g, anel(.545, .05, 7, 8, 40), mat('#ffffff'), 0, -.02, 0); e.rotation.x = Math.PI / 2; e.scale.set(1, .96, 1); return g; },
  mascara(b, c = '#9fdcf5') { const g = grupo(b.cabCentro, 0, -.20, CAB.d / 2 + .03); bloco(g, .56, .30, .05, mat(c, {roughness: .8}), 0, 0, 0, .05); for (const y of [-.06, 0, .06]) bloco(g, .52, .012, .06, mat('#7cc4e4'), 0, y, 0, .004, false); for (const s of [-1, 1]) bloco(g, .02, .03, .45, mat('#ffffff'), s * .49, .06, -.24, .008); return g; },
  fone(b, c = '#17131c') { const g = grupo(b.cabCentro), m = mat(c, {roughness: .35}); const a = malha(g, anel(.56, .035, Math.PI), m, 0, .04, 0); for (const s of [-1, 1]) malha(g, cil(.13, .13, .10), m, s * .55, -.03, 0).rotation.z = Math.PI / 2; return g; },
  esparadrapo(b) { for (const [x, y, r] of [[.27, .30, .5], [-.30, -.12, -.35]]) for (const s of [-1, 1]) { const q = bloco(b.cabCentro, .20, .06, .012, mat('#f6d9b8', {roughness: .8}), x, y, CAB.d / 2 + .008, .005, false); q.rotation.z = r + s * .7; } },
  curativo(b) { const m = mat('#fbfbf7', {roughness: .9}); const a = malha(b.cabCentro, caixa(CAB.w + .06, .15, CAB.d + .06, .07), m, 0, .25, 0); a.rotation.z = .10; bloco(b.cabCentro, .1, .1, .02, mat('#e2262f'), .22, .265, CAB.d / 2 + .04, .02, false); },
  colarOuro(b) { const q = malha(b.tronco, anel(.25, .022, 7, 8, 32), ouro(), 0, TAM.tronco * b.at - .10, .10); q.rotation.x = 1.15; q.scale.set(1, 1.1, 1); },
  xale(b, c = '#8d6bd6') { const q = malha(b.tronco, caixa(TAM.larg + .12, .30, TAM.prof + .12, .12), mat(c, {roughness: .95}), 0, TAM.tronco - .14, 0); return q; },
  cachorro(b, c = '#d8903c', c2 = '#fff1dc') { const m = mat(c, {roughness: .85}), k = mat(c2, {roughness: .85}), f = grupo(b.cabCentro, 0, -.16, CAB.d / 2 + .10); bloco(f, .46, .30, .30, k, 0, 0, 0, .11); bloco(f, .17, .12, .09, preto(), 0, .11, .15, .045); for (const s of [-1, 1]) { const o = bloco(b.cabCentro, .13, .44, .30, mat('#a9652a', {roughness: .9}), s * (CAB.w / 2 + .05), .16, .02, .06); o.rotation.z = s * .22; } const r = grupo(b.tronco, 0, .12, -TAM.prof / 2); const q = malha(r, new THREE.CapsuleGeometry(.075, .42, 6, 12), m, 0, .22, -.16); q.rotation.x = -.7; bloco(b.tronco, .52, .66, .03, k, 0, .44, TAM.prof / 2 + .008, .012); b.rabo = r; return f; },
  faixa(b, txt = '2026', c = '#ffc21f', ct = '#7a1020') { // faixa de miss com o ano, atravessada no peito
    const L = TAM.larg * (b.c.larg || 1), P = TAM.prof * (b.c.prof || 1), g = grupo(b.tronco, 0, TAM.tronco * (b.at || 1) * .50, 0), m = mat(c, {roughness: .45}); g.rotation.z = -.72; bloco(g, 1.34 * L, .27, P + .09, m, 0, 0, 0, .05);
    const t = tela(640, 128, (q, w, h) => { q.fillStyle = c; q.fillRect(0, 0, w, h); q.fillStyle = 'rgba(255,255,255,.75)'; q.fillRect(0, 8, w, 7); q.fillRect(0, h - 15, w, 7); escreve(q, txt, w / 2, h * .54, 104, ct); }); malha(g, plano(1.16 * L, .235), new THREE.MeshStandardMaterial({map: t, roughness: .45, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .22}), 0, 0, P / 2 + .052, false); return g; },
  coroa(b, c = '#ffc53a') { const g = grupo(b.cabCentro, 0, CAB.h / 2 + .06, 0), m = mat(c, {roughness: .28, metalness: .75, side: THREE.DoubleSide}); g.rotation.z = -.06; malha(g, new THREE.CylinderGeometry(.44, .42, .17, 36, 1, true), m, 0, .06, 0); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; malha(g, cone(.095, .23, 4), m, Math.sin(a) * .42, .25, Math.cos(a) * .42); malha(g, esf(.038), mat(['#ff2d6f', '#2fa8ff', '#38d27a', '#a24bff'][i % 4], {roughness: .15}), Math.sin(a) * .45, .06, Math.cos(a) * .45); } return g; },
  quepe(b, c = '#1c3a8a', c2 = '#ffc53a') { const g = grupo(b.cabCentro, 0, CAB.h / 2 + .02, 0), m = mat(c, {roughness: .6}); const t = malha(g, cil(.60, .47, .20, 34), m, 0, .20, -.01); t.rotation.x = -.10; malha(g, cil(.475, .475, .13, 34), mat('#17131c', {roughness: .3}), 0, .05, 0); const a = malha(g, cil(.40, .40, .035, 28), mat('#17131c', {roughness: .15}), 0, -.01, .30); a.scale.set(1, 1, .75); a.rotation.x = .18; malha(g, esf(.075), mat(c2, {metalness: .7, roughness: .3}), 0, .19, .53).scale.z = .4; return g; },
  aureola(b) { const g = grupo(b.cabCentro, 0, CAB.h / 2 + .38, 0), a = malha(g, anel(.36, .045, Math.PI * 2, 10, 44), new THREE.MeshBasicMaterial({color: new THREE.Color('#ffe07a').multiplyScalar(1.7)}), 0, 0, 0, false); a.rotation.x = Math.PI / 2 - .14; return g; },
  chifres(b, c = '#e2262f') { const g = grupo(b.cabCentro, 0, CAB.h / 2 - .02, .12), m = mat(c, {roughness: .3}); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) { const q = malha(g, cil(.085 - i * .022, .105 - i * .022, .11, 14), m, s * (.27 + i * .035 - i * i * .012), .06 + i * .09, 0); q.rotation.z = -s * (.35 - i * .22); } return g; },
  antena(b, c = '#ff3d5a') { const g = grupo(b.cabCentro, 0, CAB.h / 2, 0); malha(g, cil(.12, .16, .08, 20), mat('#5b6480', {metalness: .6, roughness: .3}), 0, .03, 0); malha(g, cil(.018, .018, .34, 8), mat('#c8d0de', {metalness: .7, roughness: .25}), 0, .22, 0); g.luz = malha(g, esf(.075), new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(1.6)}), 0, .42, 0, false); for (const s of [-1, 1]) malha(g, cil(.12, .12, .09, 20), mat('#5b6480', {metalness: .6, roughness: .3}), s * (CAB.w / 2 + .04), -CAB.h / 2, 0).rotation.z = Math.PI / 2; return g; },
  mochila(b, c = '#ff8a1f', c2 = '#2f63d9') { const D = TAM.prof * (b.c.prof || 1), g = grupo(b.tronco, 0, .46, -D / 2 - .16); bloco(g, .74, .80, .30, mat(c, {roughness: .8}), 0, 0, 0, .12); bloco(g, .54, .32, .12, mat(c2, {roughness: .8}), 0, -.14, -.18, .05); for (const s of [-1, 1]) bloco(g, .12, .84, .05, mat(c2, {roughness: .8}), s * .27, .06, D + .19, .02); return g; },
  estetoscopio(b) { const g = grupo(b.tronco, 0, TAM.tronco * b.at - .06, TAM.prof * (b.c.prof || 1) / 2 + .035), m = mat('#17131c', {roughness: .35}); const q = malha(g, anel(.20, .022, Math.PI, 7, 26), m, 0, -.02, 0); q.rotation.z = Math.PI; bloco(g, .04, .26, .04, m, 0, -.34, 0, .015); malha(g, cil(.075, .075, .035, 22), mat('#d5dbe6', {metalness: .7, roughness: .2}), 0, -.50, .01).rotation.x = Math.PI / 2; return g; },
  gravatinha(b, c = '#e2262f') { const g = grupo(b.tronco, 0, TAM.tronco - .08, TAM.prof / 2 + .05), m = mat(c); for (const s of [-1, 1]) malha(g, cone(.10, .17, 4), m, s * .10, 0, 0).rotation.z = s * Math.PI / 2; malha(g, esf(.045), m); return g; },
  ponto(b) { const g = grupo(b.cabCentro, -CAB.w / 2 - .06, 0, .06); malha(g, esf(.05), preto()); const m = malha(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [-.03, -.1, 0], [.0, -.2, -.05], [-.02, -.32, -.04], [.04, -.45, -.05]].map(p => new THREE.Vector3(...p))), 24, .013, 6), mat('#e8e8f0', {roughness: .4})); return g; },
  cracha(b, nome, l2, c = '#1d6bff') { const g = grupo(b.tronco, 0, .50, TAM.prof * (b.c.prof || 1) / 2 + .03); const t = tela(320, 230, (q, w, h) => { q.fillStyle = '#fff'; q.fillRect(0, 0, w, h); q.fillStyle = c; q.fillRect(0, 0, w, 56); q.fillStyle = '#fff'; q.beginPath(); q.roundRect(w / 2 - 34, 16, 68, 20, 10); q.fill(); escreve(q, nome, w / 2, l2 ? 108 : 140, 66, '#17131c', {fonte: 'Titulo', max: 290}); if (l2) { q.fillStyle = c; q.beginPath(); q.roundRect(60, 154, 200, 58, 29); q.fill(); escreve(q, l2, w / 2, 185, 44, '#fff', {fonte: 'Titulo', max: 180}); } }); bloco(g, .43, .31, .02, mat('#17131c'), 0, 0, -.012, .01); malha(g, plano(.405, .29), mat('#ffffff', {map: t, roughness: .45}), 0, 0, .002, false); for (const s of [-1, 1]) { const f = malha(g, cil(.012, .012, .36, 6), mat(c), s * .11, .32, -.02, false); f.rotation.z = -s * .22; } g.userData.tex = t; return g; }
};
