// Bichos de quatro patas (cachorro, filhote, velhinho, gato): corpo macio, pernas que dobram, focinho que fala, orelhas e rabo.
// Funciona no `ator` igual aos bonecos: ator(bicho, pose, 'bravo'). A cabeça tem o tamanho da dos bonecos, então os acessórios de cabeça servem.
import {THREE, G, clamp, lerp, mat, malha, bloco, grupo, caixa, cil, esf, anel, cone, tela, escreve, onda, ruido, plano} from './nucleo.js';
import {desenhaRosto, chaveRosto, EXPR} from './rosto.js';
import {CAB} from './cabelo.js';
import {ACESS} from './boneco.js';

// pose: x y z rx ry rz = corpo todo; alt = sobe o corpo; tx = frente para baixo (+) ou para cima (-); tz = tomba; cx cy cz = cabeça (medida no mundo, não acompanha tx); cu/cf = cabeça sobe / vai para a frente
// FE FD TE TD = pernas [frente, abre, dobra] (F = da frente, T = de trás; medidas no mundo); orE orD = orelhas [abre, para trás]; rabo = altura em graus; abana = lado; boca 0..1; lingua 0..1; vento = capa voando
export const PB = {x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, alt: 0, tx: 0, ty: 0, tz: 0, cx: 0, cy: 0, cz: 0, cu: 0, cf: 0, FE: [0, 0, 0], FD: [0, 0, 0], TE: [0, 0, 0], TD: [0, 0, 0], orE: [0, 0], orD: [0, 0], rabo: 35, abana: 0, boca: 0, lingua: 0, sq: 1, esc: 1, vento: .25, sopro: 0};
const HC = .68, pelo = {roughness: .86};

function perna(pai, w, h, d, c1, c2, x, y, z, meia) { // perna com uma dobra e patinha
  const t = tela(32, 128, (g, a, b) => { g.fillStyle = c1; g.fillRect(0, 0, a, b); g.fillStyle = c2; g.fillRect(0, b * (1 - meia), a, b); }), g = grupo(pai, x, y, z); g.rotation.order = 'XZY';
  const o = new THREE.SkinnedMesh(caixa(w, h, d, .09, {atlas: true, ny: 10, junta: h * .5, topo: true}), new THREE.MeshStandardMaterial({map: t, ...pelo})), a = new THREE.Bone(), b = new THREE.Bone(); a.add(b); b.position.y = -h * .5; o.add(a); o.bind(new THREE.Skeleton([a, b])); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.position.y = .05; g.add(o);
  const p = grupo(b, 0, -h * .5, 0); bloco(p, w * 1.16, .17, d * 1.36, mat(c2, pelo), 0, .075, .055, .075); for (const s of [-1, 1]) bloco(p, .016, .07, .02, mat('#8a5a34'), s * w * .19, .05, .055 + d * .68, .006, false); return {g, b, p};
}
export class Bicho {
  constructor(c = {}) {
    this.c = c = {pelo: '#dc8a35', orelha: '#a85f24', claro: '#ffe6c0', nariz: '#2a1613', focinho: '#ffe6c0', coleira: '#e2262f', placa: 'P', meia: .30, ...c}; this.n = Bicho.conta = (Bicho.conta || 40) + 1; this.at = 1;
    this.raiz = new THREE.Group(); this.corpo = grupo(this.raiz); this.tronco = grupo(this.corpo, 0, HC, 0); const m = mat(c.pelo, pelo), k = mat(c.claro, pelo), gato = c.tipo === 'gato', L = c.larg || 1;
    malha(this.tronco, caixa(.76 * L, .64, 1.14, .24, {k: 5}), m); malha(this.tronco, caixa(.50 * L, .52, .22, .11, {k: 4}), k, 0, -.05, .485); malha(this.tronco, caixa(.60 * L, .16, .92, .08), k, 0, -.265, 0);
    if (!gato) for (const [x, y, r] of [[0, .02, 0], [-.12, .08, .35], [.12, .08, -.35]]) { const q = malha(this.tronco, cone(.09, .24, 8), k, x * L, y - .02, .60); q.rotation.set(Math.PI - .55, 0, r); }
    // pernas
    for (const [n, s, z] of [['FE', 1, .36], ['FD', -1, .36], ['TE', 1, -.38], ['TD', -1, -.38]]) this[n] = perna(this.tronco, .25, .57, .28, c.pelo, c.claro, s * .235 * L, -.16, z, c.meia);
    for (const s of [-1, 1]) malha(this.tronco, caixa(.20, .42, .42, .09), m, s * .31 * L, -.06, -.33); // coxas
    // rabo
    this.rab = []; let p = this.tronco; const nr = gato ? 6 : 4, rr = gato ? .055 : .10; for (let i = 0; i < nr; i++) { const g = grupo(p, 0, i ? .165 : .17, i ? 0 : -.52); malha(g, new THREE.CapsuleGeometry(rr * (1 - i * .10), .17, 6, 14), i === nr - 1 ? k : m, 0, .085, 0); this.rab.push(g); p = g; }
    // pescoço, coleira e cabeça
    this.pescoco = grupo(this.tronco, 0, .14, .40); this.pesc = malha(this.pescoco, caixa(.46, .50, .44, .17), m, 0, .10, .02); this.pesc.rotation.x = .35;
    if (c.coleira) { const q = this.col = grupo(this.pescoco, 0, .02, .0); q.rotation.x = .42; const a = malha(q, anel(.262, .055, Math.PI * 2, 10, 40), mat(c.coleira, {roughness: .5}), 0, 0, 0); a.rotation.x = Math.PI / 2; a.scale.set(1, .96, 1); this.tag = grupo(this.pescoco, 0, -.17, .29); const o = mat('#ffc53a', {metalness: .7, roughness: .25}); malha(this.tag, cil(.105, .105, .03, 28), o).rotation.x = Math.PI / 2; const t = tela(96, 96, g => { g.fillStyle = '#ffd257'; g.fillRect(0, 0, 96, 96); escreve(g, c.placa, 48, 52, 74, '#7a3a08'); }); malha(this.tag, new THREE.CircleGeometry(.085, 28), mat('#ffffff', {map: t, metalness: .3, roughness: .3}), 0, 0, .018, false); }
    this.cabeca = grupo(this.pescoco, 0, .16, .13); this.cabeca.scale.setScalar(.86 * (c.cab || 1)); this.cabCentro = grupo(this.cabeca, 0, CAB.h / 2, .10); const F = this.F = 512;
    this.p = {pele: c.pelo, sobr: c.sobr || '#6a3210', olhoEsc: 1.14, sobrEsp: 17, fundo: (g, e) => this.manchas(g, e), ...c.rosto}; this.cv = tela(F, F, () => {}); if (!gato) this.cv.offset.y = -.062; this.cranio = malha(this.cabCentro, caixa(CAB.w, CAB.h, CAB.d, CAB.r, {k: 5}), [new THREE.MeshStandardMaterial({map: this.cv, ...pelo}), m]);
    const f = this.foc = grupo(this.cabCentro, 0, 0, 0), kf = mat(c.focinho, pelo), dn = mat(c.nariz, {roughness: .16, envMapIntensity: 1.8});
    if (gato) { for (const s of [-1, 1]) malha(f, caixa(.22, .17, .14, .07), kf, s * .095, -.16, .49); malha(f, caixa(.11, .075, .06, .03), mat('#ff8aa8', {roughness: .3}), 0, -.075, .555); this.jaw = grupo(f, 0, -.23, .42); malha(this.jaw, caixa(.22, .08, .13, .035), kf, 0, -.01, .06); bloco(f, .2, .1, .08, mat('#5b0c1b'), 0, -.24, .43, .02, false); for (const s of [-1, 1]) for (const a of [-.16, 0, .16]) { const q = malha(f, cil(.006, .006, .42, 5), mat('#ffffff'), s * .33, -.15 + a * .35, .52, false); q.rotation.z = Math.PI / 2 + s * a; } }
    else { malha(f, caixa(.52, .27, .40, .125, {k: 5}), kf, 0, -.185, .565); malha(f, caixa(.225, .14, .13, .058, {k: 4}), dn, 0, -.075, .755); bloco(f, .022, .10, .02, dn, 0, -.195, .766, .008, false); bloco(f, .40, .14, .28, mat('#5b0c1b', {roughness: .7}), 0, -.29, .53, .04, false); for (const s of [-1, 1]) { const q = malha(f, cone(.042, .085, 10), mat('#ffffff', {roughness: .2}), s * .165, -.315, .695); q.rotation.x = Math.PI; } this.jaw = grupo(f, 0, -.300, .39); malha(this.jaw, caixa(.44, .115, .345, .055, {k: 4}), mat(c.queixo || c.focinho, pelo), 0, -.03, .17); this.ling = grupo(this.jaw, 0, .03, .08); const l = malha(this.ling, caixa(.25, .045, .34, .021), mat('#ff5f7d', {roughness: .35}), 0, 0, .15); }
    // orelhas
    const go = caixa(.36, .54, .12, .058).clone(), q = go.attributes.position; for (let i = 0; i < q.count; i++) { const v = .5 - q.getY(i) / .54; q.setX(i, q.getX(i) * lerp(.78, 1.02, Math.sin(v * Math.PI * .72))); } go.computeVertexNormals(); this.or = {};
    for (const [n, s] of [['E', 1], ['D', -1]]) { const g = grupo(this.cabCentro, s * (gato ? .29 : .40), gato ? .38 : .335, gato ? 0 : .05); g.rotation.order = 'ZXY'; if (gato) { const a = malha(g, cone(.20, .36, 4), m, 0, .15, 0); a.rotation.y = Math.PI / 4; a.scale.z = .55; const b = malha(g, cone(.12, .24, 4), mat('#ff9ab8'), 0, .12, .05); b.rotation.y = Math.PI / 4; b.scale.z = .5; } else { malha(g, go, mat(c.orelha, pelo), s * .10, -.21, 0); } this.or[n] = g; }
    if (!gato && !c.semTopete) for (const [x, z, a, b] of [[0, .22, -.5, 0], [-.11, .16, -.35, .4], [.11, .16, -.35, -.4]]) { const t = malha(this.cabCentro, cone(.075, .22, 8), m, x, CAB.h / 2 + .05, z); t.rotation.set(-a, 0, b); }
    for (const a of [].concat(c.acess || [])) this.acessorio(a); this.rosto('neutro'); this.pose({});
  }
  manchas(g, e) { // pelo claro no meio da testa e nas bochechas; canto da boca
    const c = this.c, gato = c.tipo === 'gato'; g.fillStyle = c.claro; if (!gato) { g.beginPath(); g.moveTo(256, 28); g.bezierCurveTo(286, 90, 272, 200, 330, 330); g.lineTo(182, 330); g.bezierCurveTo(240, 200, 226, 90, 256, 28); g.fill(); } for (const s of [-1, 1]) { g.beginPath(); g.ellipse(256 + s * 96, 452, 122, 96, s * .15, 0, 7); g.fill(); } g.fillRect(130, 350, 252, 162);
    if (c.velho) { g.fillStyle = 'rgba(255,255,255,.85)'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(256 + s * 94, 150, 62, 26, -s * .12, 0, 7); g.fill(); g.beginPath(); g.ellipse(256 + s * 100, 306, 66, 26, s * .2, 0, 7); g.fill(); } }
    if (gato && c.listra) { g.strokeStyle = c.listra; g.lineWidth = 17; g.lineCap = 'round'; for (const x of [-52, 0, 52]) { g.beginPath(); g.moveTo(256 + x, 26); g.lineTo(256 + x * .7, 96); g.stroke(); } }
    if (!gato) { const b = e.boca, h = {aberta: 1, sorriso: 1, gargalhada: 1, leve: .35, torta: .5, triste: -1, beicinho: -1, choro: -1, grito: 0, ondulada: -.6, tremida: -.8}[b] ?? 0; g.strokeStyle = '#4a2415'; g.lineWidth = 11; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(256 + s * 126, 474); g.quadraticCurveTo(256 + s * 160, 474 - h * 4, 256 + s * 174, 474 - h * 38); g.stroke(); } }
  }
  acessorio(a) { const [n, ...arg] = [].concat(a), f = EXTRA[n] || ACESS[n]; if (!f) throw Error('acessório desconhecido: ' + n); const o = f(this, ...arg); (this.ac ||= {})[n] = o; return o; }
  rosto(e, t = 0) {
    if (typeof e === 'string') e = EXPR[e]; else if (e.base) e = {...EXPR[e.base], ...e}; if (!e) throw Error('expressão desconhecida'); const {fala, forca = 1, ...q} = e, P = this.P || PB;
    const A = {A: 1, E: .62, I: .36, O: .74, U: .46, M: 0, F: .14, S: .26}, B = {aberta: .55, gargalhada: 1, grito: 1, choro: .85, o: .42, dentes: .16, ondulada: .10 + .05 * onda(t, 9), tremida: .10 + .06 * onda(t, 8)}; const k = Math.max(P.boca || 0, fala ? (A[fala] ?? .3) * forca : B[e.boca] || 0);
    this.jaw.rotation.x = k * (this.c.tipo === 'gato' ? 38 : 34) * G; if (this.ling) { const l = Math.max(P.lingua || 0, ['aberta', 'gargalhada'].includes(e.boca) && !fala ? .5 : 0); this.ling.position.z = .02 + l * .20; this.ling.rotation.x = l * 14 * G; }
    const vivo = e.lagrima || e.suor || /lacrimoso|espiral|arregalado|estrela|coracao/.test(e.olho), c = chaveRosto(q) + (vivo ? Math.round(t * 15) : ''); if (c === this.k) return; this.k = c; desenhaRosto(this.cv.userData.g, this.F, {...q, boca: '-', b0: 0}, {...this.p, fundo: g => this.manchas(g, e)}, t); this.cv.needsUpdate = true;
  }
  pose(p) {
    const P = this.P = {...PB, ...p}, c = this.c; this.raiz.position.set(P.x, P.y, P.z); this.raiz.rotation.set(P.rx * G, P.ry * G, P.rz * G, 'YXZ'); this.raiz.scale.setScalar(P.esc * (c.esc || 1)); const q = 1 / Math.sqrt(P.sq); this.corpo.scale.set(q, P.sq, q);
    this.tronco.position.y = HC + P.alt; this.tronco.rotation.set(P.tx * G, P.ty * G, P.tz * G, 'YXZ'); for (const [n, s] of [['FE', 1], ['FD', -1], ['TE', 1], ['TD', -1]]) { const [f, a, k] = P[n]; this[n].g.rotation.set((-f - P.tx) * G, 0, s * a * G); this[n].b.rotation.x = k * G; }
    this.pescoco.rotation.set((P.cx - P.tx) * G, (P.cy - P.ty) * G, (P.cz - P.tz) * G, 'YXZ'); this.pescoco.position.set(0, .14 + P.cu, .40 + P.cf); this.pesc.position.y = .10 - P.cu * .5;
    for (const [n, s] of [['E', 1], ['D', -1]]) { const [a, b] = P['or' + n]; this.or[n].rotation.set(-b * G, 0, s * (c.tipo === 'gato' ? -a * .5 + 6 : a + 16) * G); }
    const gt = c.tipo === 'gato'; this.rab.forEach((g, i) => g.rotation.set(i ? (gt ? 10 : 20) * G : (P.rabo - 90) * G - P.tx * G, 0, P.abana * (i ? .45 : 1) * G)); this.ac?.capa?.t(P); return this;
  }
}
// acessórios só de bicho
export const EXTRA = {
  capa(b, c = '#e2262f', c2 = '#ffffff') { // toalha de mesa xadrez amarrada no pescoço
    const t = tela(256, 256, (g, w) => { g.fillStyle = c2; g.fillRect(0, 0, w, w); g.globalAlpha = .55; g.fillStyle = c; for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 32, w); g.fillRect(0, i * 64, w, 32); } g.globalAlpha = 1; g.strokeStyle = c; g.lineWidth = 18; g.strokeRect(0, 0, w, w); }), geo = new THREE.PlaneGeometry(1, 1, 10, 14), p = geo.attributes.position, uv = geo.attributes.uv, g = grupo(b.tronco); const m = malha(g, geo, new THREE.MeshStandardMaterial({map: t, side: THREE.DoubleSide, roughness: .8})); m.frustumCulled = false; const no = grupo(b.pescoco, 0, -.02, .28); bloco(no, .20, .13, .12, mat(c, {roughness: .8}), 0, 0, 0, .05); for (const s of [-1, 1]) { const q = bloco(no, .11, .24, .04, mat(c, {roughness: .8}), s * .10, -.13, .01, .015); q.rotation.z = s * .55; } let vis = true; Object.defineProperty(g, 'visible', {get: () => vis, set: v => { vis = v; no.visible = v; if (b.tag) b.tag.visible = !v; }}); g.visible = true;
    g.t = P => { const v = P.vento, t0 = P.sopro || 0; for (let i = 0; i < p.count; i++) { const u = uv.getX(i) * 2 - 1, s = 1 - uv.getY(i), L = 1.42, borda = Math.max(0, s - .62), cai = (1 - v); const x = u * (.30 + .26 * s + .08 * v * s), y = .37 - u * u * (.20 * cai + .06) * (1 - s * .2) + s * s * v * .36 - borda * cai * 1.25 + Math.sin(s * 6.2 - t0 * 11 + u * 1.3) * .085 * s * (v + .06) + Math.sin(u * 3 + t0 * 7) * .03 * s * v, z = .34 - s * L * (1 - .12 * v * s) + borda * cai * .95; p.setXYZ(i, x, y, z); } p.needsUpdate = true; geo.computeVertexNormals(); }; g.t(PB); return g; },
  manta(b, c = '#8a6bff', c2 = '#ffd21f') { const t = tela(256, 256, (g, w) => { g.fillStyle = c; g.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) escreve(g, '★', i * 64 + 32 + (j % 2) * 16 - 8, j * 64 + 34, 38, c2); }); const g = grupo(b.tronco, 0, .06, -.10); malha(g, caixa(.92, .66, 1.12, .25, {k: 4}), new THREE.MeshStandardMaterial({map: t, roughness: .95})); return g; },
  cracha(b, l1 = 'PUDIM', l2 = 'PLANTÃO') { const g = grupo(b.tronco, 0, -.10, .69), t = tela(300, 220, (q, w, h) => { q.fillStyle = '#ffffff'; q.fillRect(0, 0, w, h); q.fillStyle = '#1d6bff'; q.fillRect(0, 0, w, 62); escreve(q, l1, w / 2, 122, 78, '#17131c', {fonte: 'Titulo', max: 280}); escreve(q, l2, w / 2, 186, 42, '#e2262f', {fonte: 'Titulo', max: 270}); }); bloco(g, .46, .34, .025, mat('#17131c'), 0, 0, 0, .012); malha(g, plano(.43, .315), mat('#ffffff', {map: t}), 0, 0, .016, false); return g; }
};

// ---------- poses e movimentos (use com S(...)) ----------
export const PATAS = {
  empe: {}, heroi: {tx: -8, cx: -8, cu: .05, FE: [5, 5, 0], FD: [5, 5, 0], TE: [-14, 7, 0], TD: [-14, 7, 0], orE: [8, 0], orD: [8, 0], rabo: 72},
  senta: {tx: -38, alt: -.215, FE: [2, 4, 0], FD: [2, 4, 0], TE: [84, 17, 0], TD: [84, 17, 0], rabo: 6}, deita: {alt: -.365, FE: [84, 8, 0], FD: [84, 8, 0], TE: [86, 20, 0], TD: [86, 20, 0], cu: -.06, cf: .04, rabo: 4},
  encolhe: {alt: -.375, tx: 3, FE: [82, 3, 0], FD: [82, 3, 0], TE: [86, 14, 0], TD: [86, 14, 0], cu: -.27, cf: .10, cx: 4, orE: [-12, 34], orD: [-12, 34], rabo: -55}, dorme: {alt: -.375, FE: [84, 10, 0], FD: [84, 10, 0], TE: [86, 22, 0], TD: [86, 22, 0], cu: -.30, cf: .12, cx: 3, cz: 7, orE: [-6, 0], orD: [4, 0], rabo: -4},
  bote: {tx: 13, alt: -.10, cx: -4, cu: -.05, FE: [34, 9, -8], FD: [34, 9, -8], TE: [-6, 8, 0], TD: [-6, 8, 0], orE: [-6, 26], orD: [-6, 26], rabo: 62}
};
export const respira = (t, n = 0, f = 1) => ({cx: ruido(t * .9, n + 1) * 2.4 * f, cy: ruido(t * .55, n + 2) * 5 * f, cz: ruido(t * .7, n + 3) * 3 * f, sq: 1 + onda(t, .5, n * .37) * .012 * f, abana: onda(t, 1.1, n * .2) * 9 * f, orE: [ruido(t * .8, n + 5) * 3 * f, 0], orD: [ruido(t * .8, n + 6) * 3 * f, 0]});
export const abanaRabo = (t, f = 3.4, a = 30) => ({abana: onda(t, f) * a, tz: onda(t, f, .25) * 2.2, rabo: 22});
export function trota(t, f = 1.9, am = 1) { const s = onda(t, f / 2), c = Math.cos(t * f * Math.PI), a = 30 * am, d = k => clamp(k, 0, 1) * 46 * am; return {alt: Math.abs(c) * .05 * am, FE: [s * a, 0, d(-c)], TD: [s * a, 0, d(-c)], FD: [-s * a, 0, d(c)], TE: [-s * a, 0, d(c)], cx: Math.abs(c) * 3, tz: s * 3 * am, abana: s * 14}; }
export function galopa(t, f = 2.7) { const w = t * f * Math.PI * 2, s = Math.sin(w), h = Math.sin(w + 2.1), c = Math.cos(w), k = Math.cos(w + 2.1); return {alt: .06 + Math.max(0, Math.sin(w + 1)) * .24, tx: Math.sin(w + .4) * 11, cx: -4 + Math.sin(w) * 4, FE: [s * 62 + 6, 3, clamp(-c) * 60], FD: [Math.sin(w - .45) * 62 + 6, 3, clamp(-Math.cos(w - .45)) * 60], TE: [h * 58 - 4, 4, clamp(-k) * 58], TD: [Math.sin(w + 1.7) * 58 - 4, 4, clamp(-Math.cos(w + 1.7)) * 58], orE: [34 + s * 16, 38], orD: [34 + s * 16, 38], rabo: 26 + s * 12}; }
export const latindo = (t, L, f = 1) => { let a = 0; for (const x of L) if (t >= x) a = Math.max(a, Math.exp(-(t - x) * 11)) * (t - x < 2 ? 1 : 0); return {boca: Math.min(1, a * 1.25), cx: -13 * a * f, tx: -5 * a * f, alt: .05 * a * f, cf: .05 * a, orE: [18 * a, 0], orD: [18 * a, 0]}; };
export const tremeB = (t, f = 1) => ({x: Math.sin(t * 71) * .010 * f, cz: Math.sin(t * 63) * 1.8 * f, tz: Math.sin(t * 57 + 1) * 1.1 * f, orE: [Math.sin(t * 60) * 2 * f, 0], orD: [Math.sin(t * 60 + 1) * 2 * f, 0]});

export const pudim = {
  adulto: (o = {}) => new Bicho({esc: .74, acess: ['capacete', 'capa'], ...o}),
  velho: (o = {}) => new Bicho({esc: .74, velho: 1, pelo: '#d3904a', orelha: '#a8703c', claro: '#fbf3e6', focinho: '#ffffff', queixo: '#f1ede8', sobr: '#fffdf8', acess: ['capacete', 'capa'], rosto: {olheira: 1, sobrEsp: 21}, ...o}),
  filhote: (o = {}) => new Bicho({esc: .40, cab: 1.34, semTopete: 0, rosto: {olhoEsc: 1.28, blush: .35}, ...o}),
  gato: (o = {}) => new Bicho({tipo: 'gato', esc: .52, larg: .84, cab: 1.04, pelo: '#7a7f9c', claro: '#eef0fa', focinho: '#ffffff', listra: '#4d5270', coleira: '#19c3c0', placa: 'G', sobr: '#3a3f5c', rosto: {olho: '#16a06a', olhoEsc: 1.1}, ...o})
};
