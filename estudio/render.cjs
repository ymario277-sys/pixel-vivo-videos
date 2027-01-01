// Renderiza quadros: node render.cjs <módulo> <saída> (tempos=1,2,3 | de=0 ate=10 fps=30) [n=4] [sc=1] [q=.92] [info=arquivo.json grava só os dados] [capa=arquivo.jpg faz só a capa] [pula=1 aproveita os quadros prontos] [seco=1 ensaio geral: só procura erros]
const {chromium} = require('playwright'), fs = require('fs'), http = require('http'), path = require('path');
const raiz = path.join(__dirname, '..'), [mod, saida, ...resto] = process.argv.slice(2), o = Object.fromEntries(resto.map(x => x.split('='))); if (o.seco) { o.sc ??= '.1'; o.fps ??= '10'; }
const tipos = {'.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg'};
const srv = http.createServer((q, r) => { const f = path.normalize(path.join(raiz, decodeURIComponent(q.url.split('?')[0]))); if (!f.startsWith(raiz) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', tipos[path.extname(f)] || 'application/octet-stream'); r.end(fs.readFileSync(f)); });
srv.listen(0, '127.0.0.1', async () => {
  const abre = async () => { const b = await chromium.launch({args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']}), p = await b.newPage(); p.on('pageerror', e => console.log('ERRO', e.message)); p.on('console', m => { if (['error', 'warning'].includes(m.type()) && !/GPU stall|ReadPixels/.test(m.text())) console.log(m.type().toUpperCase(), m.text().slice(0, 700)); }); await p.goto(`http://127.0.0.1:${srv.address().port}/estudio/pagina.html?m=${encodeURIComponent(mod)}&sc=${o.sc || 1}`); await p.waitForFunction('window.pronto || window.erro', null, {timeout: 180000}); if (await p.evaluate('window.erro')) throw Error(await p.evaluate('window.erro')); return [b, p]; };
  const foto = async (p, t, n) => fs.writeFileSync(n, Buffer.from((await p.evaluate(([t, q]) => window.quadro(t, q), [t, +(o.q || .92)])).split(',')[1], 'base64'));
  let falhou = 0;
  try {
    fs.mkdirSync(saida, {recursive: true}); const [b0, p0] = await abre(), info = await p0.evaluate('window.info'), fps = +(o.fps || 30);
    if (o.info) { fs.writeFileSync(o.info, JSON.stringify(info)); if (o.info && !o.tempos && !o.ate) { console.log('info gravada'); await b0.close(); srv.close(); return process.exit(0); } }
    if (o.capa) { fs.writeFileSync(o.capa, Buffer.from((await p0.evaluate(t => window.quadro(t, .95, 'capa'), +(o.t || info.capa.t))).split(',')[1], 'base64')); console.log('capa gravada'); await b0.close(); srv.close(); return process.exit(0); }
    if (o.seco) { // ensaio geral: passa por todos os instantes em miniatura, sem gravar, e lista cada erro uma vez
      const V = Array.from({length: Math.floor((+(o.ate || info.total) - +(o.de || 0)) * fps)}, (_, i) => +(o.de || 0) + i / fps), ruins = new Map(); let i = 0; const t0 = Date.now();
      await Promise.all([...Array(+(o.n || 4)).keys()].map(async w => { const [b, p] = w ? await abre() : [b0, p0]; while (i < V.length) { const t = V[i++]; try { await p.evaluate(t => window.quadro(t, .3), t); } catch (e) { const m = e.message.split('\n').filter((x, k) => !k || !/eval|Utility/.test(x)).slice(0, 5).join(' ').slice(0, 420); if (!ruins.has(m)) ruins.set(m, t); } } await b.close(); }));
      for (const [m, t] of ruins) console.log('ERRO em', t.toFixed(2) + 's:', m); console.log(ruins.size ? `ENSAIO COM ${ruins.size} ERRO(S)` : 'ENSAIO OK', V.length, 'instantes em', ((Date.now() - t0) / 1000).toFixed(0), 's'); srv.close(); return process.exit(ruins.size ? 1 : 0);
    }
    const T = o.tempos ? o.tempos.split(',').map(Number) : Array.from({length: Math.floor(((+(o.ate || info.total)) - +(o.de || 0)) * fps)}, (_, i) => +(o.de || 0) + i / fps), base = o.tempos ? 0 : Math.round(+(o.de || 0) * fps), N = Math.min(+(o.n || 4), T.length); let feito = 0; const t0 = Date.now();
    // blocos vizinhos por processo: cenas repetidas ficam no mesmo navegador
    const fila = []; const B = o.tempos ? 1 : 15; for (let i = 0; i < T.length; i += B) fila.push([i, Math.min(T.length, i + B)]);
    await Promise.all([...Array(N).keys()].map(async w => { const [b, p] = w ? await abre() : [b0, p0]; while (fila.length) { const [a, z] = fila.shift(); for (let i = a; i < z; i++) { const n = path.join(saida, String(base + i).padStart(5, '0') + '.jpg'); if (!o.pula || !fs.existsSync(n)) await foto(p, T[i], n); if (++feito % 300 === 0) console.log(feito, '/', T.length, ((Date.now() - t0) / 1000 / feito).toFixed(3), 's/quadro'); } } await b.close(); }));
    console.log('FIM', T.length, 'quadros', ((Date.now() - t0) / 1000 / T.length).toFixed(3), 's/quadro');
  } catch (e) { console.log('FALHA', e.message); process.exitCode = 1; }
  srv.close(); setTimeout(() => process.exit(process.exitCode || 0), 500);
});
