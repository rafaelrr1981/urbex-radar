// Recorre la app con un GitHub de mentira en memoria. Los lugares son inventados
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), crypto = require('crypto'), cp = require('child_process');
const raiz = path.resolve(__dirname, '../..'), sal = process.argv[2] || '/tmp/urbex-capturas'; fs.mkdirSync(sal, { recursive: true });
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
const web = http.createServer((q, r) => { let p = path.join(raiz, decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html'; fs.readFile(p, (e, b) => { r.writeHead(e ? 404 : 200, { 'content-type': mime[path.extname(p)] || 'application/octet-stream' }); r.end(b); }); });
const blobs = new Map(), arboles = new Map(), commits = new Map(), sha = b => crypto.createHash('sha1').update(b).digest('hex');
const st = { privado: true, cab: null, choque: 0, cae: false, commits: 0 };
const mete = b => { const s = sha(b); blobs.set(s, b); return s; }, arbol = m => { const s = sha(JSON.stringify([...m])); arboles.set(s, m); return s; };
const commit = t => { const s = sha(t + Math.random()); commits.set(s, t); st.commits++; return s; };
const actual = () => st.cab ? arboles.get(commits.get(st.cab)) : new Map(), escribe = (r, o) => { const m = new Map(actual()); m.set(r, mete(Buffer.isBuffer(o) ? o : Buffer.from(JSON.stringify(o)))); st.cab = commit(arbol(m)); };
const leeR = r => JSON.parse(blobs.get(actual().get(r)));
async function github(ruta) {
  const q = ruta.request(), u = new URL(q.url()), p = u.pathname, b = q.postDataJSON?.() || {}, H = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };
  const da = (s, o) => ruta.fulfill({ status: s, headers: { ...H, 'content-type': 'application/json' }, body: JSON.stringify(o) });
  if (st.cae) return ruta.abort();
  if (q.method() === 'OPTIONS') return ruta.fulfill({ status: 204, headers: H });
  if (q.headers().authorization !== 'Bearer buena') return da(401, { message: 'Bad credentials' });
  if (p === '/user') return da(200, { login: 'prueba' });
  const R = '/repos/prueba/urbex-radar-datos', x = p.slice(R.length);
  if (!p.startsWith(R)) return da(404, {});
  if (!x) return da(200, { private: st.privado, default_branch: 'main', permissions: { push: true } });
  if (x.startsWith('/git/trees/')) return st.cab ? da(200, { tree: [...actual()].map(([path, sha]) => ({ path, sha, type: 'blob' })) }) : da(409, { message: 'Git Repository is empty.' });
  if (x === '/contents/README.md') { escribe('README.md', Buffer.from(b.content, 'base64')); return da(201, {}); }
  if (x === '/git/blobs') return da(201, { sha: mete(Buffer.from(b.content, 'base64')) });
  if (x.startsWith('/git/blobs/')) return ruta.fulfill({ status: 200, headers: { ...H, 'content-type': 'application/vnd.github.raw+json' }, body: blobs.get(x.slice(11)) });
  if (x === '/git/ref/heads/main') return da(200, { object: { sha: st.cab } });
  if (x === '/git/trees') { const m = new Map(arboles.get(b.base_tree)); b.tree.forEach(t => m.set(t.path, t.sha)); return da(201, { sha: arbol(m) }); }
  if (x === '/git/commits') return da(201, { sha: Object.assign(commit(b.tree)) });
  if (x.startsWith('/git/commits/')) return da(200, { tree: { sha: commits.get(x.slice(13)) } });
  if (x === '/git/refs/heads/main') { if (st.choque-- > 0) { escribe('otro.json', { otro: st.choque }); return da(422, { message: 'Update is not a fast forward' }); } st.cab = b.sha; return da(200, {}); }
  return da(404, { message: 'ruta ' + x });
}
let mal = 0; const ok = (n, c) => { console.log((c ? '✓ ' : '✗ ') + n); if (!c) mal++; };
(async () => {
  await new Promise(r => web.listen(8123, r));
  const nav = await chromium.launch(), ctx = await nav.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'es-ES' }), pg = await ctx.newPage(), err = [];
  pg.on('pageerror', e => err.push(e.message)); pg.on('console', m => /Content Security|Uncaught/.test(m.text()) && err.push(m.text()));
  await ctx.route('https://api.github.com/**', github); await ctx.route('https://tile.openstreetmap.org/**', r => r.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#cfd8cf" stroke="#aab"/></svg>' }));
  const foto = n => pg.screenshot({ path: `${sal}/${n}.png` }), hasta = async (f, t = 15000) => { const a = Date.now(); while (Date.now() - a < t) { if (await f()) return true; await new Promise(r => setTimeout(r, 80)); } return false; };
  await pg.goto('http://localhost:8123/'); await pg.waitForSelector('#clave'); await foto('1-conectar');
  await pg.fill('#clave', 'mala'); await pg.click('#fclave .b'); ok('clave mala: lo dice', await pg.waitForSelector('text=no acepta la clave').then(() => 1, () => 0));
  st.privado = false; await pg.fill('#clave', 'buena'); await pg.click('#fclave .b'); ok('repositorio público: se niega', await pg.waitForSelector('text=es público').then(() => 1, () => 0));
  st.privado = true; await pg.fill('#clave', 'buena'); await pg.click('#fclave .b'); await pg.waitForSelector('#nav:not([hidden])'); ok('repositorio vacío: entra', await pg.waitForSelector('text=Nada que revisar').then(() => 1, () => 0)); await foto('2-vacio');

  await pg.click('nav [data-v=buz]'); await pg.fill('[name=enlace]', 'https://www.instagram.com/perfil.inventado/?hl=es'); await pg.click('#enviar .b.p'); await pg.waitForSelector('#conf'); await foto('3-confirmar'); await pg.fill('#conf textarea', 'nota "rara" <b>'); await pg.click('#conf .b.p');
  ok('perfil: llega como envío y como fuente', await hasta(() => [...actual().keys()].some(k => k.startsWith('envios/')) && [...actual().keys()].some(k => k.startsWith('fuentes/'))));
  const e1 = leeR([...actual().keys()].find(k => k.startsWith('envios/'))); ok('tipo perfil y nota intacta', e1.tipo === 'perfil' && e1.nota === 'nota "rara" <b>');

  cp.execSync(`ffmpeg -v error -y -f lavfi -i "testsrc2=s=640x360:r=25:d=6" -vf "hue=H=t" -c:v libvpx -b:v 1M /tmp/ux.webm && ffmpeg -v error -y -f lavfi -i "mandelbrot=s=3000x2000" -frames:v 1 /tmp/ux.jpg`);
  st.choque = 2; await pg.setInputFiles('#arch', ['/tmp/ux.jpg', '/tmp/ux.webm']); await pg.waitForSelector('#conf'); await pg.click('#conf .b.p');
  ok('foto y vídeo: suben, con otro escribiendo a la vez', await hasta(() => [...actual().keys()].filter(k => k.startsWith('material/')).length > 3, 40000));
  const e2 = [...actual().keys()].filter(k => k.startsWith('envios/')).map(leeR).find(e => e.archivos.length); ok('fotogramas con su segundo, y no se pisa lo del otro', e2?.archivos.some(a => a.segundo > 0) && actual().has('otro.json'));
  console.log('  archivos:', e2?.archivos.length, 'KB:', e2?.archivos.map(a => Math.round(blobs.get(actual().get(a.archivo)).length / 1024)).join(' '));

  await pg.waitForFunction(() => navigator.serviceWorker.controller || navigator.serviceWorker.ready.then(() => true)); await pg.reload(); await pg.waitForSelector('nav button');
  await pg.evaluate(() => { const f = document.createElement('form'); f.method = 'POST'; f.enctype = 'multipart/form-data'; f.action = './compartir'; const t = document.createElement('textarea'); t.name = 'texto'; t.value = 'Mira esto https://www.instagram.com/p/ABC123/?igsh=1'; const i = document.createElement('input'); i.type = 'file'; i.name = 'archivos'; const d = new DataTransfer(); d.items.add(new File([new Uint8Array([1, 2, 3])], 'roto.jpg', { type: 'image/jpeg' })); i.files = d.files; f.append(t, i); document.body.append(f); f.submit(); });
  ok('Compartir: abre la confirmación con el enlace', await pg.waitForSelector('#conf >> text=instagram.com/p/ABC123').then(() => 1, () => 0)); st.cae = true; await pg.click('#conf .b.p');
  ok('sin conexión: queda en el móvil', await pg.waitForSelector('text=Sin conexión').then(() => 1, () => 0)); await foto('4-sin-conexion');
  st.cae = false; await pg.click('[data-a=act]'); ok('al volver, se sube solo', await hasta(() => [...actual().keys()].filter(k => k.startsWith('envios/')).map(leeR).some(e => e.enlace.includes('ABC123') && e.tipo === 'enlace')));

  const im = n => { cp.execSync(`ffmpeg -v error -y -f lavfi -i "gradients=s=1200x900:c0=0x5b3a2a:c1=0xc9b38a:x0=${n * 100}:seed=${n}" -frames:v 1 /tmp/ux${n}.jpg`); escribe(`material/demo/0${n}.jpg`, fs.readFileSync(`/tmp/ux${n}.jpg`)); };
  [1, 2, 3].forEach(im);
  const L = (id, mas) => escribe(`lugares/${id}.json`, { id, nombre: 'Lugar inventado ' + id, alias: ['La casa <i>de prueba</i>'], pais: 'FR', tipo: 'mansion', zona: 'Creuse', resumen: 'Mansión inventada para probar la app. Comedor puesto, biblioteca llena y dormitorios con ropa de cama.', grado: 'casi', interior: [{ estancia: 'Biblioteca', objetos: ['libros', 'escritorio', 'globo terráqueo'] }], danos: [{ tipo: 'Humedad', nivel: 'leve en el techo', prueba: 'p1' }], ubicacion: { nivel: 'zona', lat: 46.1, lon: 2.0, radio_km: 25, pistas: [{ a_favor: true, texto: 'El tejado de pizarra encaja con la zona', prueba: 'p1' }, { a_favor: false, texto: 'El autor suele publicar de otra región' }] }, vigencia: { fecha: '2025-09-14', estado: 'Aparentemente abandonado' }, historia: 'Historia inventada.', propiedad: { texto: 'Privada' }, pruebas: [{ id: 'p1', url: 'https://example.com/x', titulo: 'Reportaje inventado', autor: 'Autor', fecha: '2025-09' }, { id: 'p2', url: 'javascript:alert(1)', titulo: 'malo' }], fotos: [1, 2, 3].map(n => ({ archivo: `material/demo/0${n}.jpg`, pie: 'Estancia ' + n })), dudas: ['Las fotos de la planta alta no tienen fecha'], creado: '2026-01-0' + id, actualizado: '2026-01-01T00:00:00Z', ...mas });
  L('1'); L('2', { pais: 'PT', tipo: 'palacio', zona: 'Sintra', grado: 'intacto', ubicacion: { nivel: 'confirmada', lat: 38.8, lon: -9.4 } }); L('3', { grado: 'descartado' });
  escribe(`respuestas/${e1.id}.json`, { envio: e1.id, estado: 'falta', texto: 'No puedo leer el perfil. Manda capturas de tres publicaciones.' });
  await pg.click('[data-a=act]'); await pg.click('nav [data-v=rev]'); await pg.waitForSelector('.juicio'); await pg.waitForFunction(() => document.querySelector('.fotos img')?.naturalWidth); await foto('5-revisar');
  await pg.click('[data-ficha="1"]'); await pg.waitForSelector('#ficha[open]'); ok('ficha: enlace peligroso y etiquetas neutralizados', !(await pg.innerHTML('#ficha')).includes('javascript:') && !(await pg.$('#ficha .cuerpo i'))); await pg.evaluate(() => document.querySelector('#ficha').scrollTop = 420); await foto('6-ficha'); await pg.click('#ficha .x');
  await pg.click('.juicio [data-j=si]'); await pg.waitForSelector('.chips'); await foto('7-motivo'); await pg.click('.chips button'); ok('decisión guardada', await hasta(() => actual().has('decisiones/1.json') && leeR('decisiones/1.json').decision === 'si'));
  await pg.click('.juicio [data-j=falta]'); await pg.fill('#hoja [name=nota]', 'más fotos'); await pg.press('#hoja [name=nota]', 'Enter'); ok('Intro en la nota no elige motivo', await hasta(() => actual().has('decisiones/2.json') && leeR('decisiones/2.json').motivo === '' && leeR('decisiones/2.json').nota === 'más fotos'));
  await pg.waitForSelector('text=Nada que revisar'); L('2', { nombre: 'Palacio inventado', actualizado: '2099-01-01T00:00:00Z' }); await pg.click('[data-a=act]'); ok('vuelve a revisar al llegar material', await pg.waitForSelector('text=Palacio inventado').then(() => 1, () => 0));
  // Un lugar en su propia carpeta (lugares/<id>/), con porcentaje, posibles ubicaciones, textos y capturas
  [1, 2, 3].forEach(n => escribe(`lugares/4/0${n}.jpg`, fs.readFileSync(`/tmp/ux${n}.jpg`)));
  escribe('lugares/4/ficha.json', { id: '4', nombre: 'Quinta en carpeta', pais: 'PT', tipo: 'mansion', zona: 'Minho', resumen: 'Quinta inventada con su carpeta.', grado: 'casi', ubicacion: { nivel: 'probable', certeza: 72, lat: 41.7, lon: -8.4, radio_km: 8, pistas: [], posibles: [{ texto: 'Quinta de prueba, Ponte de Lima', certeza: 72, enlace: 'https://example.com/q' }, { texto: 'Otra quinta cercana', certeza: 15 }] }, textos: [{ texto: 'Esta noite não vamos dormir', donde: 'texto del reel' }], fotos: [1, 2, 3].map(n => ({ archivo: `lugares/4/0${n}.jpg`, tipo: n === 1 ? 'exterior' : 'interior', pie: 'Captura ' + n })), pruebas: [], dudas: [], creado: '2026-02-01', actualizado: '2026-02-01T00:00:00Z' });
  escribe('ia/coincidencias.json', [{ grupo_a: 'lugar:1', grupo_b: 'lugar:4', veredicto: 'misma_habitacion', firmes: 212, sim: 0.83, foto_a: 'material/demo/01.jpg', foto_b: 'lugares/4/02.jpg', desde: '2026-12-24' }]);
  escribe('decisiones/4.json', { lugar: '4', decision: 'si', motivo: '', nota: '', fecha: '2026-02-02T00:00:00Z' });
  await pg.click('nav [data-v=cat]'); await pg.click('[data-a=act]'); await pg.waitForSelector('.reja >> text=72 %'); await pg.waitForFunction(() => document.querySelectorAll('.reja img[src]').length > 1);
  ok('índice: los que se investigan, el más seguro primero', await pg.locator('.reja button').count() === 3 && (await pg.locator('.reja button').first().innerText()).includes('72 %'));
  await pg.selectOption('[data-fi=ver]', 'todo'); ok('índice: con descartados, los cuatro', await pg.locator('.reja button').count() === 4); await foto('8-indice');
  await pg.click('.reja [data-ficha="4"]'); await pg.waitForSelector('#ficha[open]'); await pg.evaluate(() => document.querySelector('#ficha .capt').scrollIntoView()); await pg.waitForFunction(() => document.querySelectorAll('#ficha .capt img[src]').length === 3);
  const fi = await pg.innerText('#ficha'); ok('ficha: porcentaje, posibles, textos, capturas y carpeta', fi.includes('72 %') && fi.includes('Ponte de Lima') && fi.includes('Esta noite') && fi.includes('Capturas (3)') && (await pg.getAttribute('#ficha a[href*="/tree/"]', 'href')).endsWith('/lugares/4'));
  ok('ficha: coincidencia de la IA con sus dos fotos y la otra casa', fi.includes('Misma habitación · 212') && fi.includes('Lugar inventado 1') && await pg.locator('#ficha .coin img').count() === 2);
  await pg.evaluate(() => document.querySelector('#ficha .coin').scrollIntoView()); await pg.waitForFunction(() => document.querySelectorAll('#ficha .coin img[src]').length === 2); await foto('8c-ficha-ia');
  await pg.evaluate(() => document.querySelector('#ficha').scrollTop = 99999); await foto('8b-ficha-carpeta'); await pg.click('#ficha .x');
  await pg.click('nav [data-v=map]'); await pg.waitForTimeout(500); ok('mapa con marcas', await pg.locator('#mapa path').count() === 3); await foto('9-mapa');
  await pg.click('nav [data-v=fue]');
  // Una publicación concreta en Fuentes: enlace limpio, fuente de tipo publicación y envío para analizar
  await pg.fill('#nfuente [name=enlace]', 'https://www.instagram.com/autor.inventado/p/XYZ789/?igsh=abc&utm_source=ig'); await pg.click('#nfuente .b');
  ok('publicación en Fuentes: se guarda limpia y se manda a analizar', await hasta(() => { const k = [...actual().keys()].filter(k => k.startsWith('fuentes/')).map(leeR).find(f => f.tipo === 'publicacion'); return k && k.enlace === 'https://www.instagram.com/p/XYZ789/' && actual().has(`envios/${k.envio}.json`) && leeR(`envios/${k.envio}.json`).origen === 'fuente'; }));
  await pg.fill('#nfuente [name=enlace]', 'instagram.com/p/XYZ789/?igsh=otro'); await pg.click('#nfuente .b'); ok('la misma publicación no entra dos veces', await pg.waitForSelector('text=Ya está en tus fuentes').then(() => 1, () => 0));
  await pg.fill('#nfuente [name=enlace]', 'https://www.facebook.com/grupo.urbex/posts/123456?mibextid=xyz'); await pg.click('#nfuente .b'); await pg.waitForSelector('text=Publicación añadida');
  await pg.waitForFunction(() => !document.querySelector('#nfuente .b').disabled); await pg.fill('#nfuente [name=enlace]', 'https://www.youtube.com/@canal.inventado'); await pg.click('#nfuente .b');
  ok('Facebook: publicación; YouTube @canal: perfil', await hasta(() => { const fs = [...actual().keys()].filter(k => k.startsWith('fuentes/')).map(leeR); return fs.some(f => f.tipo === 'publicacion' && f.enlace === 'https://www.facebook.com/grupo.urbex/posts/123456') && fs.some(f => f.tipo === 'perfil' && f.nombre === 'canal.inventado'); }));
  const pubIg = [...actual().keys()].filter(k => k.startsWith('fuentes/')).map(leeR).find(f => f.enlace === 'https://www.instagram.com/p/XYZ789/');
  escribe(`respuestas/${pubIg.envio}.json`, { envio: pubIg.envio, estado: 'listo', texto: 'Es la misma casa que la Quinta en carpeta.', lugar: '4' }); await pg.click('[data-a=act]');
  ok('la publicación dice cómo va y lleva a su casa', await pg.waitForSelector('#pag >> text=Ver Quinta en carpeta').then(() => 1, () => 0)); await foto('10-fuentes');
  await pg.click('nav [data-v=buz]'); await foto('11-buzon');
  st.cae = true; await pg.reload(); ok('sin conexión: abre con lo guardado', await pg.waitForSelector('nav button').then(() => 1, () => 0) && await pg.click('nav [data-v=cat]').then(() => 1) && await pg.locator('.reja button').count() > 0); st.cae = false;
  ok('nada se sale por los lados', await pg.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await pg.goto('about:blank'); web.closeAllConnections(); await new Promise(r => web.close(r)); ok('sin errores de página: ' + err.join(' | '), !err.length); await nav.close(); console.log(mal ? mal + ' fallos' : 'Todo bien'); process.exit(mal ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
