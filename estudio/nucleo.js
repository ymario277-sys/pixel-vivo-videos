// Núcleo: renderizador, luzes, pós-processamento (sombra de contato, brilho, foco) e atalhos de geometria.
import * as THREE from 'three';
export {THREE};

const qs = new URLSearchParams(location.search);
export const W = 1080, H = 1920, SC = +(qs.get('sc') || 1), RW = Math.round(W * SC), RH = Math.round(H * SC);

// ---------- matemática ----------
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const suave = (a, b, x) => { x = clamp((x - a) / ((b - a) || 1e-6)); return x * x * (3 - 2 * x); };
export const sai = x => 1 - (1 - clamp(x)) ** 3;                       // desacelera no fim
export const entra = x => clamp(x) ** 3;                               // acelera
export const mola = x => { x = clamp(x); const c = 1.7; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };  // passa do ponto e volta
export const quica = x => { x = clamp(x); return 1 - Math.abs(Math.cos(x * Math.PI * 2.5)) * (1 - x) ** 2; };
export const G = Math.PI / 180;
export const onda = (t, f = 1, fase = 0) => Math.sin((t * f + fase) * Math.PI * 2);
export function sorte(n) { let s = (Math.abs(Math.floor(n * 7919)) % 2147483645) + 1; for (let i = 0; i < 3; i++) s = s * 16807 % 2147483647; return () => (s = s * 16807 % 2147483647) / 2147483647; }
export const ruido = (t, n = 0) => Math.sin(t * 1.7 + n * 12.9) * .5 + Math.sin(t * 2.9 + n * 7.3 + 1.3) * .3 + Math.sin(t * 5.3 + n * 3.1 + 4.1) * .2;

// ---------- fontes ----------
for (const [n, f, d] of [['Legenda', 'Poppins-ExtraBoldItalic.ttf'], ['Titulo', 'Poppins-Black.ttf'], ['Texto', 'Poppins-SemiBold.ttf'], ['Mao', 'PatrickHand-Regular.ttf'], ['Placa', 'LilitaOne-Regular.ttf'], ['Alta', 'Anton-Regular.ttf']])
  document.fonts.add(await new FontFace(n, `url(/estudio/fontes/${f})`).load());

// ---------- renderizador ----------
export const R = new THREE.WebGLRenderer({antialias: false, preserveDrawingBuffer: true});
R.setSize(RW, RH, false); R.toneMapping = THREE.NoToneMapping; R.outputColorSpace = THREE.LinearSRGBColorSpace;
R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
export const cam = new THREE.PerspectiveCamera(38, W / H, .08, 260);

const alvo = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.round(w), Math.round(h), {type: THREE.HalfFloatType, depthBuffer: false, ...o});
const prof = new THREE.DepthTexture(RW, RH, THREE.UnsignedIntType);
const T0 = alvo(RW, RH, {samples: 4, depthBuffer: true, depthTexture: prof});
const TA = alvo(RW / 2, RH / 2, {type: THREE.UnsignedByteType}), TB = alvo(RW / 2, RH / 2, {type: THREE.UnsignedByteType});
const F1 = alvo(RW / 3, RH / 3), F2 = alvo(RW / 3, RH / 3);
const L = [4, 8, 16].map(k => [alvo(RW / k, RH / k), alvo(RW / k, RH / k)]);
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
const passe = (u, fs) => new THREE.ShaderMaterial({uniforms: Object.fromEntries(Object.entries(u).map(([k, x]) => [k, {value: x}])), vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + fs, depthTest: false, depthWrite: false});
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qc = new THREE.Scene(), qcam = new THREE.Camera(); quad.frustumCulled = false; qc.add(quad);
const roda = (m, t) => { quad.material = m; R.setRenderTarget(t); R.render(qc, qcam); };
const GL_POS = `uniform sampler2D prof; uniform mat4 inv; uniform vec2 px;
vec3 pos(vec2 u){ float d = texture2D(prof, u).r; vec4 p = inv * vec4(vec3(u, d) * 2. - 1., 1.); return p.xyz / p.w; }`;
const mAO = passe({prof, inv: new THREE.Matrix4(), px: new THREE.Vector2(1 / RW, 1 / RH), raio: .42, esc: 1, semear: 0}, `${GL_POS}
uniform float raio, esc;
void main(){
  vec2 c = (floor(gl_FragCoord.xy) * 2. + .5) * px; // centro exato de um ponto da imagem (na divisa, o arredondamento criava listras)
  vec3 p = pos(c); if (p.z < -120.) { gl_FragColor = vec4(1., 1., 1., 1.); return; }
  vec3 r = pos(c + vec2(px.x, 0.)), l = pos(c - vec2(px.x, 0.)), u = pos(c + vec2(0., px.y)), d = pos(c - vec2(0., px.y));
  vec3 dx = abs(r.z - p.z) < abs(p.z - l.z) ? r - p : p - l, dy = abs(u.z - p.z) < abs(p.z - d.z) ? u - p : p - d;
  vec3 n = normalize(cross(dx, dy));
  float R = raio * esc / -p.z, s = 0.; vec2 lad = mod(floor(gl_FragCoord.xy), 4.); float a = (lad.x + lad.y * 4.) / 16. * 6.28318, jr = (mod(lad.y + lad.x * 2. + lad.x * lad.y, 4.) * 4. + lad.x + .5) / 16.; // ladrilho 4x4: a borrada de 4 apaga o ruído por inteiro
  R = min(R, .16);
  for (int i = 0; i < 14; i++) {
    float k = (float(i) + jr) / 14., q = a + float(i) * 2.39996;
    vec2 o = vec2(cos(q), sin(q)) * sqrt(k) * R; o.x *= ${(H / W).toFixed(4)};
    vec3 w = pos(c + o) - p; float dd = dot(w, w);
    s += max(0., dot(w, n) - .012 - .008 * -p.z) / (dd + .012) * smoothstep(raio * raio * 2.2, 0., dd);
  }
  gl_FragColor = vec4(clamp(1. - s * raio * .30, 0., 1.), clamp(-p.z / 40., 0., 1.), 0., 1.);
}`);
const mBlurAO = passe({t: TA.texture, d: new THREE.Vector2(), quatro: 0}, `uniform sampler2D t; uniform vec2 d; uniform float quatro;
void main(){ vec4 c = texture2D(t, v); float s = c.r, w = 1.;
  if (quatro > .5) { s = 0.; w = 0.; for (int i = -2; i <= 1; i++) { vec4 q = texture2D(t, v + d * float(i)); float k = smoothstep(.03, 0., abs(q.g - c.g)) + 1e-4; s += q.r * k; w += k; } gl_FragColor = vec4(s / w, c.g, 0., 1.); return; }
  for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec4 q = texture2D(t, v + d * float(i)); float k = smoothstep(.03, 0., abs(q.g - c.g)) * (1. - abs(float(i)) * .2); s += q.r * k; w += k; }
  gl_FragColor = vec4(s / w, c.g, 0., 1.); }`);
const mClaro = passe({t: T0.texture, lim: 1.25}, `uniform sampler2D t; uniform float lim; void main(){ vec3 c = texture2D(t, v).rgb; float m = max(c.r, max(c.g, c.b)); gl_FragColor = vec4(min(c, vec3(9.)) * smoothstep(lim, lim + .9, m), 1.); }`);
const mBlur = passe({t: null, d: new THREE.Vector2()}, `uniform sampler2D t; uniform vec2 d; void main(){ vec4 s = texture2D(t, v) * .2270270;
  s += (texture2D(t, v + d * 1.3846) + texture2D(t, v - d * 1.3846)) * .3162162; s += (texture2D(t, v + d * 3.2307) + texture2D(t, v - d * 3.2307)) * .0702703; gl_FragColor = s; }`);
const mFoco = passe({t: T0.texture, prof, inv: new THREE.Matrix4(), px: new THREE.Vector2(), foco: 5, faixa: 2}, `${GL_POS} uniform sampler2D t; uniform float foco, faixa;
void main(){ float z = -pos(v).z; float m = smoothstep(foco + faixa * .35, foco + faixa * 1.6, z); gl_FragColor = vec4(min(texture2D(t, v).rgb, vec3(6.)) * m, m); }`);
const mFim = passe({t: T0.texture, ao: TA.texture, b1: L[0][0].texture, b2: L[1][0].texture, b3: L[2][0].texture, bf: F1.texture, prof, inv: new THREE.Matrix4(), px: new THREE.Vector2(),
  foco: 5, faixa: 2, desf: 0, fAO: 1, brilho: .5, expo: 1, sat: 1.12, contr: 1.05, vinheta: .22, tinta: new THREE.Color(1, 1, 1), sombraAO: new THREE.Color(.20, .12, .28), cinza: 0, clarao: new THREE.Vector4(1, 1, 1, 0)}, `${GL_POS}
uniform sampler2D t, ao, b1, b2, b3, bf; uniform float foco, faixa, desf, fAO, brilho, expo, sat, contr, vinheta, cinza; uniform vec3 tinta, sombraAO; uniform vec4 clarao;
vec3 curva(vec3 x){ // clareia sem lavar a cor
  float p = max(x.r, max(x.g, x.b)); if (p < .72) return x; float d = 1. - .72, n = 1. - d * d / (p + d - .72); x *= n / p; float g = 1. - 1. / (.12 * (p - n) + 1.); return mix(x, vec3(n), g); }
void main(){
  vec3 c = texture2D(t, v).rgb; float a = texture2D(ao, v).r; a = mix(1., a, fAO); c *= mix(sombraAO, vec3(1.), a);
  if (desf > 0.) { vec4 f = texture2D(bf, v); float z = -pos(v).z, m = smoothstep(foco + faixa * .35, foco + faixa * 1.6, z) * desf; if (f.a > .003) c = mix(c, f.rgb / f.a, m); }
  c += (texture2D(b1, v).rgb * .5 + texture2D(b2, v).rgb * .35 + texture2D(b3, v).rgb * .3) * brilho;
  c *= expo * tinta; float l = dot(c, vec3(.2126, .7152, .0722)); c = max(vec3(0.), mix(vec3(l), c, sat * (1. - cinza))); c = curva(c);
  c = pow(c, vec3(1. / 2.2)); c = clamp((c - .5) * contr + .5, 0., 1.);
  vec2 q = (v - .5) * vec2(.82, 1.); c *= 1. - vinheta * smoothstep(.22, .72, length(q) * 1.15);
  gl_FragColor = vec4(mix(c, clarao.rgb, clarao.a), 1.);
}`);
// ajustes por cena; cada plano pode mudar
export const visual = {foco: 5, faixa: 3, desfoque: 0, ao: 1, brilho: .4, expo: 1, sat: 1.14, contr: 1.05, vinheta: .22, tinta: [1, 1, 1], cinza: 0, clarao: [1, 1, 1, 0]};
export const visualPadrao = {...visual};
export function renderiza(cena) {
  cam.updateMatrixWorld(); R.setRenderTarget(T0); R.render(cena, cam);
  const inv = cam.projectionMatrixInverse;
  mAO.uniforms.inv.value.copy(inv); mAO.uniforms.esc.value = .5 / Math.tan(cam.fov * G / 2); roda(mAO, TA);
  for (const q of [1, 0]) for (const [d, a, b] of [[[2 / RW, 0], TA, TB], [[0, 2 / RH], TB, TA]]) { mBlurAO.uniforms.quatro.value = q; mBlurAO.uniforms.t.value = a.texture; mBlurAO.uniforms.d.value.set(...d); roda(mBlurAO, b); }
  mClaro.uniforms.t.value = T0.texture; roda(mClaro, L[0][0]);
  L.forEach(([a, b], i) => {
    if (i) { mBlur.uniforms.t.value = L[i - 1][0].texture; mBlur.uniforms.d.value.set(0, 0); roda(mBlur, a); }
    for (let k = 0; k < 2; k++) for (const [d, x, y] of [[[1 / a.width, 0], a, b], [[0, 1 / a.height], b, a]]) { mBlur.uniforms.t.value = x.texture; mBlur.uniforms.d.value.set(...d); roda(mBlur, y); }
  });
  if (visual.desfoque > 0) {
    const u = mFoco.uniforms; u.inv.value.copy(inv); u.foco.value = visual.foco; u.faixa.value = visual.faixa; roda(mFoco, F1);
    for (const k of [1, 2.2]) for (const [d, x, y] of [[[k / F1.width, 0], F1, F2], [[0, k / F1.height], F2, F1]]) { mBlur.uniforms.t.value = x.texture; mBlur.uniforms.d.value.set(...d); roda(mBlur, y); }
  }
  const u = mFim.uniforms; u.inv.value.copy(inv); u.foco.value = visual.foco; u.faixa.value = visual.faixa; u.desf.value = visual.desfoque; u.fAO.value = visual.ao; u.brilho.value = visual.brilho; u.expo.value = visual.expo;
  u.sat.value = visual.sat; u.contr.value = visual.contr; u.vinheta.value = visual.vinheta; u.tinta.value.setRGB(...visual.tinta); u.cinza.value = visual.cinza; u.clarao.value.set(...visual.clarao);
  roda(mFim, null);
}

// ---------- materiais e formas ----------
export const cor = c => new THREE.Color(c);
export const mat = (c, o = {}) => new THREE.MeshStandardMaterial({color: c, roughness: .62, ...o});
export const luzMat = (c, f = 1.6) => new THREE.MeshBasicMaterial({color: cor(c).multiplyScalar(f)});
export function malha(pai, geo, m, x = 0, y = 0, z = 0, sombra = true) { const o = new THREE.Mesh(geo, typeof m === 'string' || typeof m === 'number' ? mat(m) : m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = sombra; pai?.add(o); return o; }
export const grupo = (pai, x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); pai?.add(g); return g; };
export const esf = (r, a = 24, b = 16) => new THREE.SphereGeometry(r, a, b);
export const cil = (a, b, h, s = 24) => new THREE.CylinderGeometry(a, b, h, s);
export const cone = (r, h, s = 24) => new THREE.ConeGeometry(r, h, s);
export const anel = (r, t, arco = Math.PI * 2, a = 10, b = 36) => new THREE.TorusGeometry(r, t, a, b, arco);
export const plano = (w, h, a = 1, b = 1) => new THREE.PlaneGeometry(w, h, a, b);
// caixa de cantos arredondados; as laterais ocupam 4 colunas da textura (frente, direita, costas, esquerda)
const _cx = new Map();
export function caixa(w, h, d, r = .06, o = {}) {
  const {k = 3, ny = 1, atlas = false, junta = null, topo = false} = o, id = [w, h, d, r, k, ny, atlas, junta, topo].join();
  if (_cx.has(id)) return _cx.get(id);
  r = Math.min(r, w / 2.02, h / 2.02, d / 2.02);
  const eixo = (L, n) => { const m = L / 2 - r, a = []; for (let i = k; i >= 0; i--) a.push(-m - r * Math.tan(i / k * Math.PI / 4)); for (let i = 1; i < n; i++) a.push(-m + 2 * m * i / n); for (let i = 0; i <= k; i++) a.push(m + r * Math.tan(i / k * Math.PI / 4)); return a; };
  const ax = eixo(w, 1), ay = eixo(h, ny), az = eixo(d, 1), P = [], N = [], U = [], I = [], SI = [], SW = [], v = new THREE.Vector3(), q = new THREE.Vector3();
  const face = (A, B, f, col) => {
    const b0 = P.length / 3;
    for (const b of B) for (const a of A) {
      v.set(...f(a, b)); q.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r));
      const n = v.clone().sub(q).normalize(); P.push(q.x + n.x * r, q.y + n.y * r - (topo ? h / 2 : 0), q.z + n.z * r); N.push(n.x, n.y, n.z);
      const uu = (a - A[0]) / (A.at(-1) - A[0]), vv = (b - B[0]) / (B.at(-1) - B[0]);
      if (!atlas) U.push(uu, vv); else if (col < 4) U.push((col + .002 + uu * .996) / 4, .002 + vv * .996); else U.push((.02 + uu * .96) / 4, col === 4 ? .995 : .005);
      if (junta != null) { const s = suave(-junta + .13, -junta - .13, q.y + n.y * r - h / 2); SI.push(0, 1, 0, 0); SW.push(1 - s, s, 0, 0); }
    }
    const na = A.length; for (let j = 0; j < B.length - 1; j++) for (let i = 0; i < na - 1; i++) { const p = b0 + j * na + i; I.push(p, p + 1, p + na, p + 1, p + na + 1, p + na); }
  };
  const X = w / 2, Y = h / 2, Z = d / 2, nx = ax.map(x => -x), nz = az.map(x => -x);
  face(ax, ay, (a, b) => [a, b, Z], 0); const nf = I.length; face(nz, ay, (a, b) => [X, b, a], 1); face(nx, ay, (a, b) => [a, b, -Z], 2); face(az, ay, (a, b) => [-X, b, a], 3);
  face(ax, nz, (a, b) => [a, Y, b], 4); face(ax, az, (a, b) => [a, -Y, b], 5);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.addGroup(0, nf, 0); g.addGroup(nf, I.length - nf, 1);  // grupo 0 = frente
  if (junta != null) { g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4)); }
  _cx.set(id, g); return g;
}
export const bloco = (pai, w, h, d, m, x = 0, y = 0, z = 0, r = .04, sombra = true) => malha(pai, caixa(w, h, d, r), m, x, y, z, sombra);

// ---------- texturas de tela ----------
export function tela(w, h, pinta, o = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently: false}); pinta(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (o.rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...o.rep); } t.userData = {g, w, h}; return t;
}
export function escreve(g, s, x, y, tam, preench, o = {}) {
  const {fonte = 'Placa', borda, larg = tam * .22, max, alinha = 'center', gira = 0} = o; g.save(); g.translate(x, y); g.rotate(gira); g.textAlign = alinha; g.textBaseline = 'middle'; g.font = `${tam}px ${fonte}`;
  if (max) { const w = g.measureText(s).width; if (w > max) g.font = `${tam * max / w}px ${fonte}`; }
  if (borda) { g.lineJoin = 'round'; g.lineWidth = larg; g.strokeStyle = borda; g.strokeText(s, 0, 0); } g.fillStyle = preench; g.fillText(s, 0, 0); g.restore();
}
// letreiro em relevo: placa com texto
export function placa(pai, txt, w, h, fundo, letra, x, y, z, o = {}) {
  const t = tela(Math.round(w * 220), Math.round(h * 220), (g, a, b) => { g.fillStyle = fundo; g.fillRect(0, 0, a, b); if (o.moldura) { g.strokeStyle = o.moldura; g.lineWidth = b * .07; g.strokeRect(b * .06, b * .06, a - b * .12, b - b * .12); }
    const ls = [].concat(txt); ls.forEach((s, i) => escreve(g, s, a / 2, b * (i + .54) / ls.length, b / ls.length * (o.tam || .62), Array.isArray(letra) ? letra[i % letra.length] : letra, {max: a * .88, fonte: o.fonte || 'Placa'})); });
  const m = o.luz ? new THREE.MeshBasicMaterial({map: t, color: cor('#ffffff').multiplyScalar(o.luz)}) : mat('#ffffff', {map: t, roughness: .5});
  const b = grupo(pai, x, y, z); bloco(b, w + .06, h + .06, .08, mat(o.borda || fundo), 0, 0, -.045, .03); const p = malha(b, plano(w, h), m, 0, 0, .002, false); p.receiveShadow = !o.luz; b.userData.tex = t; return b;
}

// ---------- cena com luzes padrão ----------
const pm = new THREE.PMREMGenerator(R), _amb = new Map();
function ambiente(ceu, chao, lado) {
  const id = ceu + chao + lado; if (_amb.has(id)) return _amb.get(id);
  const s = new THREE.Scene(), g = new THREE.SphereGeometry(20, 24, 16), C = [], p = g.attributes.position, a = cor(ceu), b = cor(chao), c = cor(lado), k = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 20; k.copy(c).lerp(y > 0 ? a : b, Math.abs(y) ** .7); C.push(k.r, k.g, k.b); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({vertexColors: true, side: THREE.BackSide})));
  for (const [x, y, z, l, e] of [[-9, 11, 9, 6, 7], [10, 7, 4, 4, 3], [0, 14, -8, 7, 3]]) { const q = new THREE.Mesh(new THREE.PlaneGeometry(l, l), new THREE.MeshBasicMaterial({color: new THREE.Color(e, e, e), side: THREE.DoubleSide})); q.position.set(x, y, z); q.lookAt(0, 0, 0); s.add(q); }
  const t = pm.fromScene(s, .03).texture; _amb.set(id, t); return t;
}
export function novaCena(o = {}) {
  const c = new THREE.Scene(), {ceu = '#9fd4ff', chao = '#c9a27c', lado = '#dfe9f5', env = .55, sol = '#fff1d6', fSol = 2.7, posSol = [-5, 10, 7], fHemi = 1.25, hemiC = '#e2f0ff', hemiB = '#c99a7a', contra = '#8ec9ff', fContra = .9, posContra = [6, 5, -6], raio = 9} = o;
  c.environment = ambiente(ceu, chao, lado); c.environmentIntensity = env;
  const h = new THREE.HemisphereLight(hemiC, hemiB, fHemi), s = new THREE.DirectionalLight(sol, fSol), r = new THREE.DirectionalLight(contra, fContra);
  s.position.set(...posSol); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.radius = 2.4; s.shadow.bias = -.0006; s.shadow.normalBias = .03;
  Object.assign(s.shadow.camera, {left: -raio, right: raio, top: raio, bottom: -raio, near: .5, far: 60}); r.position.set(...posContra); c.add(h, s, s.target, r, r.target);
  c.userData = {h, s, r, posSol: new THREE.Vector3(...posSol), posContra: new THREE.Vector3(...posContra), sol0: new THREE.Vector3(...posSol), contra0: new THREE.Vector3(...posContra), f: [fSol, fHemi, fContra, env], raio}; return c;
}
// sombra nítida: a luz principal acompanha o assunto do plano
// a luz principal gira junto com a câmera, para o rosto nunca ficar no escuro
const _Y = new THREE.Vector3(0, 1, 0);
export function giraLuz(c, az) { const u = c.userData; u.posSol.copy(u.sol0).applyAxisAngle(_Y, az); u.posContra.copy(u.contra0).applyAxisAngle(_Y, az); }
export function luzes(c, k = 1) { const u = c.userData, q = typeof k === 'number' ? [k, k, k, k] : k; u.s.intensity = u.f[0] * q[0]; u.h.intensity = u.f[1] * q[1]; u.r.intensity = u.f[2] * q[2]; c.environmentIntensity = u.f[3] * q[3]; }
export function miraLuz(c, x, y, z, raio) { const u = c.userData; u.s.target.position.set(x, y, z); u.s.position.set(x, y, z).add(u.posSol); u.r.target.position.set(x, y, z); u.r.position.set(x, y, z).add(u.posContra); const q = u.s.shadow.camera; if (raio && q.right !== raio) { q.left = q.bottom = -raio; q.right = q.top = raio; q.updateProjectionMatrix(); } }
