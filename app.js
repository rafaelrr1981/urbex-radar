// Urbex radar: pantallas. Lo que escribe el móvil va en envios/, decisiones/ y fuentes/; lo que escribe Claude, en respuestas/ y lugares/ (ver FORMATO.md)
import { Repo, Fallo, json, DATOS } from './github.js';
import { lee, todo, pon, quita, vacia } from './base.js';
import { foto, video, esVideo } from './medios.js';

const $ = s => document.querySelector(s), pag = $('#pag'), nav = $('#nav'), hoja = $('#hoja'), ficha = $('#ficha');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const web = u => { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : ''; } catch { return ''; } };
const enlace = (u, t) => web(u) ? `<a href="${esc(web(u))}" target="_blank" rel="noopener noreferrer">${esc(t || u)}</a>` : esc(t || u);
const fecha = f => { if (!f) return ''; const s = String(f), d = new Date(s.length <= 10 ? s.padEnd(10, '-01').slice(0, 10) + 'T12:00' : s); return isNaN(d) ? s : d.toLocaleDateString('es', s.length <= 4 ? { year: 'numeric' } : s.length <= 7 ? { month: 'long', year: 'numeric' } : { day: 'numeric', month: 'short', year: 'numeric' }); };
const I = { rev: '<path d="M4 5h16v11H4zM8 20h8"/><path d="m9 10.500 2.200 2.200L15.500 8.500"/>', buz: '<path d="M4 13l2.500-8h11L20 13v6H4zM4 13h5l1 2.500h4l1-2.500h5"/>', cat: '<path d="M4 20V9l8-5 8 5v11zM9.500 20v-6h5v6"/>', map: '<path d="M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.300"/>', fue: '<path d="M5 12a7 7 0 0 1 7-7M5 12a7 7 0 0 0 7 7M12 9a3 3 0 1 0 3 3"/><path d="M12 12l7-7"/>', act: '<path d="M20 11a8 8 0 1 0-1 5M20 5v6h-6"/>', aj: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>', x: '<path d="M6 6l12 12M18 6 6 18"/>', cam: '<path d="M4 8h4l1.500-2.500h5L16 8h4v11H4z"/><circle cx="12" cy="13" r="3.300"/>', ind: '<path d="M9 6h11M9 12h11M9 18h11"/><path d="M4 6h1.500M4 12h1.500M4 18h1.500"/>' };
const ico = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;

const PAIS = { FR: 'Francia', PT: 'Portugal' }, TIPO = { palacio: 'Palacio', mansion: 'Mansión', monasterio: 'Monasterio' };
const GRADO = { intacto: ['Intacto', 'bien'], casi: ['Casi intacto', 'bien'], dudoso: ['Dudoso', 'ambar'], vaciado: ['Vaciado', 'mal'], descartado: ['Descartado', 'mal'] };
const UBI = { confirmada: 'Confirmada', probable: 'Probable', zona: 'Solo la zona', desconocida: 'Desconocida' };
// Certeza de la ubicación, de 1 a 100 (escala en FORMATO.md)
const certeza = l => { const c = Math.round(+l.ubicacion?.certeza); return c >= 1 && c <= 100 ? c : null; };
const CERT = c => c >= 86 ? ['bien', 'Confirmada'] : c >= 61 ? ['bien', 'Edificio probable'] : c >= 36 ? ['ambar', 'Zona o pocos candidatos'] : c >= 16 ? ['ambar', 'Región'] : ['mal', 'Solo pistas'];
const pct = (l, grande) => { const c = certeza(l); return c == null ? `<span class="pct sin">Sin %</span>` : `<span class="pct ${CERT(c)[0]}${grande ? ' g' : ''}" style="--p:${c}%" title="${CERT(c)[1]}"><b>${c} %</b></span>`; };
const RESP = { analizando: ['Analizando', 'ambar'], falta: ['Falta material', 'ambar'], listo: ['Listo', 'bien'], repetido: ['Sumado a su ficha', 'bien'], descartado: ['Descartado', 'mal'] };
const MOT = { si: ['Muchos objetos', 'Arquitectura', 'Muy fotogénico', 'Poco conocido', 'Me encanta todo'], no: ['Grafitis o destrozos', 'Está vacío', 'No es mi estilo', 'Demasiado conocido', 'Está habitado'], falta: ['Más fotos del interior', 'Fotos recientes', 'Dónde está', 'Otra fuente'] };
const DEC = { si: ['Aceptado', 'bien'], no: ['Descartado', 'mal'], falta: ['Falta material', 'ambar'] };

let G = null, sinc = false, subiendo = false, aviso = null, vista = 'rev', mapa = null, avance = {};
const D = { lugares: [], envios: [], respuestas: new Map(), decisiones: new Map(), fuentes: [], cola: [], coin: [] };
const filtro = { ver: 'activos', pais: '', tipo: '', grado: '', orden: 'certeza' };

let tn;
function nota(t) { const n = $('#nota'); n.innerHTML = `<span>${esc(t)}</span>`; try { n.hidePopover(); n.showPopover(); } catch {} clearTimeout(tn); tn = setTimeout(() => { try { n.hidePopover(); } catch {} }, 3600); }
const nuevoId = () => new Date().toISOString().slice(0, 10) + '-' + [...crypto.getRandomValues(new Uint8Array(4))].map(x => x.toString(16).padStart(2, '0')).join('');

/* ---------- datos ---------- */
const porId = l => D.lugares.find(x => x.id === l);
const decide = l => D.decisiones.get(l.id);
// Un lugar vuelve a «Por revisar» si faltaba material y Claude lo ha puesto al día después
const pendiente = l => { const d = decide(l); return l.grado !== 'descartado' && l.grado !== 'vaciado' && (!d || (d.decision === 'falta' && String(l.actualizado) > d.fecha)); };
const estadoDe = l => decide(l)?.decision || (l.grado === 'descartado' || l.grado === 'vaciado' ? 'no' : '');

async function carga() {
  const [l, e, r, d, f] = await Promise.all(['lugares', 'envios', 'respuestas', 'decisiones', 'fuentes'].map(c => G.carpeta(c)));
  D.lugares = l.filter(x => x.id); D.envios = e.filter(x => x.id); D.fuentes = f.filter(x => x.id);
  D.respuestas = new Map(r.map(x => [x.envio, x])); D.decisiones = new Map(d.map(x => [x.lugar, x]));
  // Lo que la IA cree que es la misma casa (ia/coincidencias.json, lo escribe GitHub Actions)
  try { D.coin = G.arbol.has('ia/coincidencias.json') ? JSON.parse(await (await G.blob('ia/coincidencias.json')).text()) : []; } catch { D.coin = []; }
}
async function sincroniza() {
  if (!G || sinc) return;
  sinc = true; giro();
  try { await G.mira(); await carga(); aviso = null; G.limpia().catch(() => {}); }
  catch (e) { aviso = e.message; }
  sinc = false; pinta(); sube();
}
const giro = () => document.querySelectorAll('[data-a=act]').forEach(b => b.classList.toggle('gira', sinc));

async function guarda(archivos, msg) { await G.guarda(archivos, msg); }

/* ---------- cola de envíos: primero en el móvil, después en GitHub ---------- */
async function encola(e) { await pon('cola', e); D.cola = await todo('cola'); pinta(); sube(); }
async function sube() {
  if (!G || subiendo) return;
  subiendo = true;
  try {
    for (const { id } of await todo('cola')) {
      const e = await lee('cola', id); if (!e || e.fallo) continue;
      try {
        if (!e.listos) {
          e.listos = [];
          for (let i = 0; i < e.archivos.length; i++) {
            const f = e.archivos[i], di = p => { avance[id] = [`Preparando ${i + 1} de ${e.archivos.length}`, (i + p) / e.archivos.length * .5]; pintaAvance(id); };
            di(0); e.listos.push(...await (esVideo(f) ? video(f, di) : foto(f)));
          }
          e.archivos = []; await pon('cola', e);
        }
        const dir = `material/${id}/`, arch = [];
        for (let i = 0; i < e.listos.length; i++) {
          const x = e.listos[i];
          avance[id] = [`Subiendo ${i + 1} de ${e.listos.length}`, .5 + i / e.listos.length * .5]; pintaAvance(id);
          if (!x.sha) { x.sha = await G.sube(x.blob); await pon('cola', e); }
          arch.push({ ruta: dir + String(i + 1).padStart(2, '0') + '.' + x.ext, sha: x.sha, datos: x.datos });
        }
        const env = { id, creado: e.creado, tipo: e.tipo, enlace: e.enlace || '', texto: e.texto || '', nota: e.nota || '', archivos: arch.map(a => ({ archivo: a.ruta, ...a.datos })) };
        const todos = [...arch, json(`envios/${id}.json`, env)];
        if (e.tipo === 'perfil' && !D.fuentes.some(f => f.enlace === e.enlace)) { const f = { id, nombre: nombrePerfil(e.enlace), enlace: e.enlace, activa: true, creado: e.creado }; todos.push(json(`fuentes/${id}.json`, f)); D.fuentes.push(f); }
        await guarda(todos, 'Envío ' + id);
        D.envios.push(env); await quita('cola', id); delete avance[id];
      } catch (x) {
        delete avance[id];
        if (x instanceof Fallo && ['red', 'espera', 'clave', 'permiso'].includes(x.cod)) { aviso = x.cod === 'red' ? 'Sin conexión. Lo que has enviado está guardado en el móvil y se subirá solo.' : x.message; break; }
        e.fallo = x.message || 'No se pudo enviar'; await pon('cola', e);
      }
    }
  } catch (x) { aviso = 'El móvil no deja guardar el envío: ' + (x?.message || 'sin espacio'); }
  subiendo = false; D.cola = await todo('cola').catch(() => []); pinta();
}
const pintaAvance = id => { const a = avance[id], n = document.querySelector(`[data-av="${id}"]`); if (n && a) n.innerHTML = `<span class="est ambar">${esc(a[0])}</span><div class="barra"><i style="width:${Math.round(a[1] * 100)}%"></i></div>`; };

/* ---------- enlaces ---------- */
const saca = t => { const m = String(t || '').match(/https?:\/\/[^\s<>"]+/); return m ? m[0].replace(/[).,;!?]+$/, '') : ''; };
// Quita lo que añaden las redes al compartir (igsh, utm, fbclid…), para que el mismo enlace no se cuente dos veces
function limpia(u) {
  try {
    const x = new URL(u), h = x.hostname.replace(/^(www|m|web)\./, '');
    if (['instagram.com', 'facebook.com', 'youtube.com'].includes(h)) x.hostname = 'www.' + h;
    if (h === 'instagram.com') { x.search = ''; x.hash = ''; x.pathname = x.pathname.replace(/^\/[\w.]+\/(p|reel|tv)\//, '/$1/'); }
    else if (h === 'youtube.com' || h === 'youtu.be') { const v = x.searchParams.get('v'); x.search = v ? '?v=' + v : ''; x.hash = ''; }
    else [...x.searchParams.keys()].filter(k => /^(utm_|fbclid|mibextid|igsh|si$|rdid|share_url)/.test(k)).forEach(k => x.searchParams.delete(k));
    return x.href;
  } catch { return u; }
}
// Una publicación concreta (una casa): Instagram /p/ o /reel/, una publicación o foto de Facebook, un vídeo de YouTube
function esPublicacion(u) {
  try {
    const x = new URL(u), h = x.hostname.replace(/^(www|m|web)\./, ''), p = x.pathname.split('/').filter(Boolean);
    if (h === 'instagram.com') return ['p', 'reel', 'tv'].includes(p[0]) || ['p', 'reel', 'tv'].includes(p[1]);
    if (h === 'facebook.com' || h === 'fb.watch') return h === 'fb.watch' || ['posts', 'videos', 'photos', 'reel', 'share', 'watch', 'permalink.php', 'story.php', 'photo.php', 'photo'].some(k => p.includes(k));
    if (h === 'youtube.com') return p[0] === 'watch' || p[0] === 'shorts';
    if (h === 'youtu.be') return p.length === 1;
  } catch {}
  return false;
}
function clase(u) {
  try {
    const x = new URL(u), h = x.hostname.replace(/^(www|m|web)\./, ''), p = x.pathname.split('/').filter(Boolean);
    if (h === 'instagram.com' && p.length === 1 && !['p', 'reel', 'reels', 'explore', 'stories', 'tv', 'share'].includes(p[0])) return 'perfil';
    if (h === 'facebook.com' && (x.pathname === '/profile.php' || (p.length === 1 && !['watch', 'share', 'photo', 'photo.php', 'permalink.php', 'story.php', 'groups'].includes(p[0])))) return 'perfil';
    if (h === 'youtube.com' && p.length === 1 && p[0].startsWith('@')) return 'perfil';
  } catch {}
  return 'enlace';
}
const nombrePerfil = u => { try { const x = new URL(u), p = x.pathname.split('/').filter(Boolean)[0] || ''; return p === 'profile.php' ? 'Facebook ' + x.searchParams.get('id') : p.replace(/^@/, '') || x.hostname; } catch { return u; } };
const sitio = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };

/* ---------- fotos del repositorio privado ---------- */
const urls = new Map();
async function urlDe(r) { const s = G.arbol.get(r); if (!s) return ''; if (!urls.has(s)) urls.set(s, G.blob(r).then(b => URL.createObjectURL(b.type.startsWith('image/') ? b : new Blob([b], { type: /\.png$/i.test(r) ? 'image/png' : /\.webp$/i.test(r) ? 'image/webp' : 'image/jpeg' })), e => { urls.delete(s); throw e; })); return urls.get(s); }
const ojea = new IntersectionObserver(es => es.forEach(async e => { if (!e.isIntersecting) return; ojea.unobserve(e.target); const i = e.target; try { const u = await urlDe(i.dataset.f); if (u) i.src = u; else throw 0; } catch { const s = document.createElement('div'); s.className = 'sin'; s.textContent = 'No se pudo cargar la foto'; i.replaceWith(s); } }), { rootMargin: '300px' });
const mira = n => n.querySelectorAll('img[data-f]:not([src])').forEach(i => ojea.observe(i));
const fotos = l => { const f = l.fotos || []; return `<div class="marca">${f.length > 1 ? `<span class="cta">${f.length} fotos</span>` : ''}<div class="fotos" tabindex="0" aria-label="Fotos">${f.length ? f.map(x => `<figure><img data-f="${esc(x.archivo)}" alt="${esc(x.pie || 'Foto de ' + l.nombre)}">${x.pie ? `<figcaption>${esc(x.pie)}</figcaption>` : ''}</figure>`).join('') : '<figure><div class="sin">Sin fotos guardadas</div></figure>'}</div></div>`; };

/* ---------- pantallas ---------- */
const cab = (t, mas = '') => `<header class="cab"><h1>${t}</h1>${mas}<button class="ic${sinc ? ' gira' : ''}" data-a="act" aria-label="Actualizar">${ico('act')}</button><button class="ic" data-a="ajustes" aria-label="Ajustes">${ico('aj')}</button></header>${aviso ? `<p class="avi mal">${esc(aviso)}</p>` : ''}`;
const donde = l => [l.zona, PAIS[l.pais]].filter(Boolean).join(', ');
const dat = l => `<dl class="datos"><dt>Ubicación</dt><dd>${certeza(l) == null ? 'Sin porcentaje' : `<span class="${CERT(certeza(l))[0]}">${certeza(l)} %</span> · ${CERT(certeza(l))[1]}`}</dd><dt>Interior</dt><dd class="${GRADO[l.grado]?.[1] || ''}">${GRADO[l.grado]?.[0] || 'Sin valorar'}</dd><dt>Última prueba</dt><dd>${esc(fecha(l.vigencia?.fecha)) || 'Sin fecha'}</dd>${l.vigencia?.estado ? `<dt>Hoy</dt><dd>${esc(l.vigencia.estado)}</dd>` : ''}</dl>`;

const V = {
  rev() {
    const p = D.lugares.filter(pendiente).sort((a, b) => String(a.creado || '').localeCompare(String(b.creado || ''))), l = p[0];
    if (!l) return cab('Por revisar') + `<div class="vacio"><h2 style="margin:0">Nada que revisar</h2><p>Manda enlaces, fotos o vídeos al buzón. Los lugares que pasen el filtro aparecen aquí para que decidas.</p><button class="b p" data-v="buz">Enviar material</button></div>`;
    return `${aviso ? `<p class="avi mal" style="margin:12px">${esc(aviso)}</p>` : ''}${fotos(l)}<div class="cuerpo"><small>${p.length === 1 ? 'Queda 1' : 'Quedan ' + p.length} · ${esc(TIPO[l.tipo] || '')} · ${esc(donde(l))}</small><h1>${esc(l.nombre)}</h1>${pct(l, 1)}${dat(l)}<p>${esc(l.resumen)}</p>${l.dudas?.length ? `<h2>Dudas</h2><ul class="l">${l.dudas.map(d => `<li>${esc(d)}</li>`).join('')}</ul>` : ''}<p style="margin-top:16px"><button class="b w" data-ficha="${esc(l.id)}">Ver ficha y pruebas</button></p></div>
    <div class="juicio"><div><button class="b" data-j="no" data-l="${esc(l.id)}">No</button><button class="b" data-j="falta" data-l="${esc(l.id)}">Falta material</button><button class="b p" data-j="si" data-l="${esc(l.id)}">Sí</button></div></div>`;
  },
  buz() {
    const cola = D.cola.map(e => `<div class="fila"><div><strong>${esc(titulo(e))}</strong><div data-av="${e.id}">${e.fallo ? `<span class="est mal">${esc(e.fallo)}</span>` : `<span class="est ambar">En el móvil, por subir</span>`}</div></div>${e.fallo ? `<button class="b" data-rein="${e.id}">Reintentar</button><button class="ic" data-borra="${e.id}" aria-label="Quitar este envío">${ico('x')}</button>` : ''}</div>`).join('');
    const env = [...D.envios].sort((a, b) => b.creado.localeCompare(a.creado)).map(e => { const r = D.respuestas.get(e.id), s = RESP[r?.estado] || ['Recibido, por analizar', '']; return `<button class="fila" data-envio="${esc(e.id)}"><div><strong>${esc(titulo(e))}</strong><span class="est ${s[1]}">${s[0]}</span> <small>${esc(fecha(e.creado))}</small>${r?.texto ? `<br><small>${esc(r.texto)}</small>` : ''}</div></button>`; }).join('');
    return cab('Buzón') + `<form id="enviar" class="pila"><input class="campo" name="enlace" inputmode="url" autocomplete="off" placeholder="Pega un enlace o un perfil" aria-label="Enlace o perfil"><div class="dos"><button type="button" class="b" data-a="elige">${ico('cam')}Fotos o vídeos</button><button class="b p">Enviar</button></div><input type="file" id="arch" accept="image/*,video/*" multiple hidden></form><h2>Tus envíos</h2>${cola + env || '<p class="tenue">Aún no has enviado nada. También puedes usar «Compartir» desde Instagram, la galería o el navegador y elegir Urbex radar.</p>'}`;
  },
  cat() {
    const v = filtro.ver, l = D.lugares.filter(x => (v === 'todo' || (v === 'activos' ? estadoDe(x) !== 'no' : v === 'pend' ? pendiente(x) : estadoDe(x) === v)) && (!filtro.pais || x.pais === filtro.pais) && (!filtro.tipo || x.tipo === filtro.tipo) && (!filtro.grado || x.grado === filtro.grado));
    const porFecha = (a, b) => String(b.vigencia?.fecha || '').localeCompare(String(a.vigencia?.fecha || ''));
    l.sort(filtro.orden === 'nombre' ? (a, b) => a.nombre.localeCompare(b.nombre, 'es') : filtro.orden === 'prueba' ? porFecha : (a, b) => (certeza(b) ?? 0) - (certeza(a) ?? 0) || porFecha(a, b));
    const s = (k, n, o) => `<select data-fi="${k}" aria-label="${n}" class="${filtro[k] && !(k === 'ver' && v === 'activos') && k !== 'orden' ? 'on' : ''}">${o.map(([a, b]) => `<option value="${a}"${filtro[k] === a ? ' selected' : ''}>${b}</option>`).join('')}</select>`;
    return cab('Índice') + `<div class="filt">${s('ver', 'Decisión', [['activos', 'Investigando'], ['si', 'Aceptados'], ['pend', 'Por revisar'], ['falta', 'Falta material'], ['no', 'Descartados'], ['todo', 'Todos']])}${s('pais', 'País', [['', 'Los dos países'], ...Object.entries(PAIS)])}${s('tipo', 'Tipo', [['', 'Todos los tipos'], ...Object.entries(TIPO)])}${s('grado', 'Interior', [['', 'Cualquier interior'], ...Object.entries(GRADO).map(([a, b]) => [a, b[0]])])}${s('orden', 'Orden', [['certeza', 'Más seguros primero'], ['prueba', 'Prueba más reciente'], ['nombre', 'Por nombre']])}</div>` +
      (l.length ? `<div class="reja">${l.map(x => `<button data-ficha="${esc(x.id)}"><div class="im">${x.fotos?.[0] ? `<img data-f="${esc(x.fotos[0].archivo)}" alt="">` : 'Sin fotos'}${pct(x)}</div><strong>${esc(x.nombre)}</strong><small>${esc(donde(x))}${x.fotos?.length ? ` · ${x.fotos.length} ${x.fotos.length === 1 ? 'captura' : 'capturas'}` : ''}</small><br><span class="est ${GRADO[x.grado]?.[1] || ''}">${GRADO[x.grado]?.[0] || ''}</span>${decide(x) ? ` <span class="est ${DEC[decide(x).decision]?.[1]}">· ${DEC[decide(x).decision]?.[0]}</span>` : ''}</button>`).join('')}</div>` : `<p class="tenue">${D.lugares.length ? 'Ningún lugar con estos filtros.' : 'Aquí aparecerá cada lugar que se investigue, con su carpeta y su porcentaje.'}</p>`);
  },
  map: () => `<div id="mapa"></div>`,
  fue() {
    const buenos = f => D.lugares.filter(l => decide(l)?.decision === 'si' && l.fuentes?.includes(f.id)).length;
    const pub = D.fuentes.filter(f => f.tipo === 'publicacion').sort((a, b) => String(b.creado).localeCompare(String(a.creado))), per = D.fuentes.filter(f => f.tipo !== 'publicacion');
    const estPub = f => { const r = D.respuestas.get(f.envio), s = RESP[r?.estado] || ['Por analizar', 'ambar'], l = r?.lugar && porId(r.lugar); return `<span class="est ${s[1]}">${s[0]}</span>${r?.texto ? `<br><small>${esc(r.texto)}</small>` : ''}${l ? `<br><button class="b" data-ficha="${esc(l.id)}" style="margin-top:6px">Ver ${esc(l.nombre)}</button>` : ''}`; };
    return cab('Fuentes') + `<form id="nfuente" class="pila"><input class="campo" name="enlace" inputmode="url" autocomplete="off" placeholder="Perfil o publicación de Instagram, Facebook, YouTube, o una web" aria-label="Enlace de la fuente"><button class="b p">Añadir fuente</button></form><p class="tenue" style="margin-top:6px">Un perfil se revisa cada 12 horas. Una publicación (una casa concreta) se analiza en la siguiente pasada.</p>` +
      `<h2>Publicaciones</h2>` + (pub.map(f => `<div class="fila"><div><strong>${esc(f.nombre)}</strong><small>${enlace(f.enlace, f.enlace.replace(/^https?:\/\/(www\.)?/, '').slice(0, 48))}</small><br>${estPub(f)}</div></div>`).join('') || '<p class="tenue">Ninguna todavía. Pega aquí el enlace de una publicación que enseñe una casa.</p>') +
      `<h2>Perfiles y webs que sigues</h2>` + ([...per].sort((a, b) => buenos(b) - buenos(a)).map(f => `<div class="fila"><div><strong>${esc(f.nombre)}</strong><small>${enlace(f.enlace, sitio(f.enlace))} · ${buenos(f) === 1 ? '1 lugar bueno' : buenos(f) + ' lugares buenos'}</small></div><button class="b" data-pausa="${esc(f.id)}">${f.activa ? 'Pausar' : 'Seguir'}</button></div>`).join('') || '<p class="tenue">Ninguno todavía.</p>');
  },
};
const titulo = e => e.enlace ? (e.tipo === 'perfil' ? 'Perfil ' + nombrePerfil(e.enlace) : e.enlace.replace(/^https?:\/\/(www\.)?/, '')) : e.nota || (e.n || e.archivos?.length || 0) + ' archivos';

function pinta() {
  if (!G) return conecta();
  const f = document.activeElement, escribe = pag.contains(f) && /INPUT|TEXTAREA/.test(f.tagName) ? [f.name, f.value, f.selectionStart] : null;   // no se borra lo que estás escribiendo
  const pe = D.lugares.filter(pendiente).length;
  nav.hidden = false;
  nav.innerHTML = [['rev', 'Revisar', pe], ['buz', 'Buzón', D.cola.length], ['cat', 'Índice', 0, 'ind'], ['map', 'Mapa'], ['fue', 'Fuentes']].map(([v, t, n, ic]) => `<button data-v="${v}"${v === vista ? ' aria-current="page"' : ''}>${ico(ic || v)}${t}${n ? `<b aria-label="${n} pendientes">${n}</b>` : ''}</button>`).join('');
  pag.classList.toggle('rev', vista === 'rev' && pe > 0);
  const h = V[vista]();
  if (h === puesto && vista !== 'map' && pag.childElementCount) { Object.keys(avance).forEach(pintaAvance); return; }   // nada nuevo: la foto que miras no se mueve
  if (mapa) { mapa.remove(); mapa = null; }
  pag.innerHTML = puesto = h;
  if (vista === 'map') dibujaMapa();
  if (escribe) { const n = pag.querySelector(`[name="${escribe[0]}"]`); if (n) { n.value = escribe[1]; n.focus(); n.setSelectionRange?.(escribe[2], escribe[2]); } }
  mira(pag); Object.keys(avance).forEach(pintaAvance);
}
let puesto = '';
const ve = v => { vista = v; pinta(); pag.scrollTop = 0; };

let vistaMapa = null;
function dibujaMapa() {
  mapa = L.map('mapa', { zoomControl: false });
  mapa.attributionControl.setPrefix('');
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, referrerPolicy: 'origin', attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' }).addTo(mapa);
  const con = D.lugares.filter(l => estadoDe(l) !== 'no' && Number.isFinite(l.ubicacion?.lat) && Number.isFinite(l.ubicacion?.lon)), pts = [];
  for (const l of con) {
    const u = l.ubicacion, p = [u.lat, u.lon], c = decide(l)?.decision === 'si' ? '#e39a7c' : '#e0bd72', km = u.nivel === 'confirmada' ? 1 : u.radio_km || 10; pts.push(L.latLng(p).toBounds(km * 2000));
    // Lo que no está confirmado se dibuja como un área: un punto daría una precisión que no hay
    const m = u.nivel === 'confirmada' ? L.circleMarker(p, { radius: 9, color: '#1d1712', weight: 2, fillColor: c, fillOpacity: 1 }) : L.circle(p, { radius: km * 1000, color: c, weight: 2, dashArray: '5 6', fillOpacity: .18 });
    const n = document.createElement('div'); n.innerHTML = `<strong>${esc(l.nombre)}</strong><br><small>${esc(UBI[u.nivel] || '')}${certeza(l) != null ? ' · ' + certeza(l) + ' %' : ''}</small><br><button class="b" data-ficha="${esc(l.id)}" style="margin-top:8px">Ver ficha</button>`;
    m.bindPopup(n).addTo(mapa);
  }
  if (vistaMapa) mapa.setView(...vistaMapa); else if (pts.length) mapa.fitBounds(pts.reduce((a, b) => a.extend(b), L.latLngBounds(pts[0].getSouthWest(), pts[0].getNorthEast())), { padding: [30, 30], maxZoom: 13 }); else mapa.setView([44, -1.5], 5);
  mapa.on('moveend', () => { vistaMapa = [mapa.getCenter(), mapa.getZoom()]; });
  if (!con.length) pag.insertAdjacentHTML('beforeend', '<p class="avi sobre">Aún no hay lugares con zona conocida.</p>');
}

// Coincidencias de la IA para un lugar: con qué otra casa, publicación o envío, y las dos fotos que se parecen
const grupoNom = g => { const [t, id] = g.split(':'); if (t === 'lugar') { const o = porId(id); return o ? `<button class="b" data-ficha="${esc(o.id)}">${esc(o.nombre)}</button>` : esc(id); } if (t === 'entrada') return enlace(`https://www.instagram.com/p/${id}/`, 'Publicación ' + id); return 'Tu envío del ' + esc(fecha(id.slice(0, 10))); };
const coinDe = l => { const g = 'lugar:' + l.id, cs = D.coin.filter(c => c.grupo_a === g || c.grupo_b === g); return cs.length ? cs.map(c => { const yo = c.grupo_a === g, otro = yo ? c.grupo_b : c.grupo_a, fa = yo ? c.foto_a : c.foto_b, fb = yo ? c.foto_b : c.foto_a; return `<div class="coin"><p><span class="est ${c.veredicto === 'misma_habitacion' ? 'bien' : 'ambar'}">${c.veredicto === 'misma_habitacion' ? `Misma habitación · ${c.firmes} puntos que coinciden` : 'Muy parecida, por revisar'}</span><br>${grupoNom(otro)}</p><div class="dos"><img data-f="${esc(fa)}" alt="Foto de esta casa"><img data-f="${esc(fb)}" alt="Foto que se le parece"></div></div>`; }).join('') : ''; };
// La carpeta del lugar: lugares/<id>/ si su ficha vive ahí
const carpeta = l => [...(G?.arbol?.keys() || [])].some(r => r === `lugares/${l.id}/ficha.json`) ? `lugares/${l.id}` : '';
function abreFicha(id) {
  const l = porId(id); if (!l) return;
  const d = decide(l), u = l.ubicacion || {}, pr = l.pruebas || [], sec = (t, h) => h ? `<h2>${t}</h2>${h}` : '', li = a => a?.length ? `<ul class="l">${a.map(x => `<li>${x}</li>`).join('')}</ul>` : '';
  const ref = n => { const p = pr.find(x => x.id === n); return p ? ` <small>${p.url ? enlace(p.url, 'ver prueba') : esc(p.titulo)}</small>` : ''; };
  ficha.innerHTML = `<button class="ic x" data-a="cierra" aria-label="Cerrar">${ico('x')}</button>${fotos(l)}<div class="cuerpo"><small>${esc(TIPO[l.tipo] || '')} · ${esc(donde(l))}</small><h1>${esc(l.nombre)}</h1>${l.alias?.length ? `<small>También: ${esc(l.alias.join(', '))}</small>` : ''}${pct(l, 1)}${dat(l)}<p>${esc(l.resumen)}</p>` +
    sec('Tu decisión', `<p>${d ? `<span class="est ${DEC[d.decision]?.[1]}">${DEC[d.decision]?.[0]}</span> ${esc([d.motivo, d.nota].filter(Boolean).join('. '))}` : 'Sin decidir'}</p><div class="dos" style="grid-template-columns:repeat(3,1fr);margin-top:10px">${[['no', 'No'], ['falta', 'Falta'], ['si', 'Sí']].map(([k, t]) => `<button class="b${d?.decision === k ? ' p' : ''}" data-j="${k}" data-l="${esc(l.id)}">${t}</button>`).join('')}</div>`) +
    sec('Interior', li((l.interior || []).map(x => `<b>${esc(x.estancia)}</b>: ${esc((x.objetos || []).join(', '))}`))) +
    sec('Daños', li((l.danos || []).map(x => `${esc(x.tipo)}${x.nivel ? ': ' + esc(x.nivel) : ''}${ref(x.prueba)}`)) || '<p>No se ven daños en las pruebas guardadas.</p>') +
    sec('Ubicación', `<p>${UBI[u.nivel] || UBI.desconocida}${u.nivel !== 'confirmada' && u.radio_km ? `, en unos ${esc(u.radio_km)} km alrededor` : ''}</p>` + li((u.pistas || []).map(x => `<span class="${x.a_favor === false ? 'mal' : 'bien'}">${x.a_favor === false ? 'En contra' : 'A favor'}</span> ${esc(x.texto)}${ref(x.prueba)}`)) + (u.nivel === 'confirmada' && Number.isFinite(u.lat) ? `<p>${enlace(`https://www.openstreetmap.org/?mlat=${u.lat}&mlon=${u.lon}#map=16/${u.lat}/${u.lon}`, 'Abrir en OpenStreetMap')}</p>` : '')) +
    sec('Publicada por', (() => { const a = [...new Set(pr.map(x => x.autor).filter(Boolean))]; return a.length ? `<p>${esc(a.join(', '))} <small>(${a.length === 1 ? '1 persona' : a.length + ' personas distintas'})</small></p>` : ''; })()) +
    sec('La IA cree que es la misma casa', coinDe(l)) +
    sec('Posibles ubicaciones', li((u.posibles || []).map(x => `${Number.isFinite(+x.certeza) ? `<b>${Math.round(x.certeza)} %</b> ` : ''}${esc(x.texto)}${x.enlace ? ` <small>${enlace(x.enlace, 'ver')}</small>` : ''}${ref(x.prueba)}`))) +
    sec('Textos encontrados', li((l.textos || []).map(x => `«${esc(x.texto)}»${x.donde ? ` <small>${esc(x.donde)}</small>` : ''}${ref(x.prueba)}`))) +
    sec(`Capturas (${(l.fotos || []).length})`, (l.fotos || []).length ? `<div class="capt">${l.fotos.map(x => `<figure><img data-f="${esc(x.archivo)}" alt="${esc(x.pie || '')}" loading="lazy">${x.pie || x.tipo ? `<figcaption>${esc([x.tipo, x.pie].filter(Boolean).join(' · '))}</figcaption>` : ''}</figure>`).join('')}</div>` : '') +
    sec('Historia', l.historia ? `<p>${esc(l.historia)}</p>` : '') + sec('Propiedad y permiso', l.propiedad ? `<p>${esc(l.propiedad.texto)}</p>${l.propiedad.contacto ? `<p>${esc(l.propiedad.contacto)}</p>` : ''}` : '<p class="tenue">Propietario sin averiguar.</p>') + sec('Dudas', li((l.dudas || []).map(esc))) +
    sec('Pruebas y enlaces', li(pr.map(x => `${x.url ? enlace(x.url, x.titulo || x.url) : esc(x.titulo)}<br><small>${esc([x.autor, fecha(x.fecha)].filter(Boolean).join(' · '))}</small>`))) +
    (carpeta(l) ? `<p style="margin-top:18px">${enlace(`https://github.com/${G.nombre}/tree/${encodeURIComponent(G.rama)}/${carpeta(l)}`, 'Abrir la carpeta en GitHub')}</p>` : '') + `</div>`;
  if (!ficha.open) ficha.showModal(); ficha.scrollTop = 0; mira(ficha);
}

function abreEnvio(id) {
  const e = D.envios.find(x => x.id === id); if (!e) return; const r = D.respuestas.get(id), l = r?.lugar && porId(r.lugar);
  hoja.innerHTML = `<div class="pila"><h1>${esc(RESP[r?.estado]?.[0] || 'Recibido, por analizar')}</h1>${r?.texto ? `<p>${esc(r.texto)}</p>` : ''}${e.enlace ? `<p>${enlace(e.enlace)}</p>` : ''}${e.nota ? `<p class="tenue">${esc(e.nota)}</p>` : ''}${e.archivos?.length ? `<div class="mini">${e.archivos.map(a => `<img data-f="${esc(a.archivo)}" alt="">`).join('')}</div>` : ''}${l ? `<button class="b p" data-ficha="${esc(l.id)}">Ver ${esc(l.nombre)}</button>` : ''}<button class="b" data-a="cierra">Cerrar</button></div>`;
  hoja.showModal(); mira(hoja);
}

/* ---------- decidir ---------- */
function motivo(l, j) {
  hoja.innerHTML = `<form method="dialog" class="pila" data-jui="${j}" data-l="${esc(l.id)}"><h1>${{ si: '¿Qué te gusta?', no: '¿Por qué no?', falta: '¿Qué falta?' }[j]}</h1><div class="chips">${MOT[j].map(m => `<button value="${esc(m)}">${esc(m)}</button>`).join('')}</div><input class="campo" name="nota" placeholder="Nota (si quieres)" aria-label="Nota" autocomplete="off"><button class="b" value="">Guardar sin motivo</button></form>`;
  hoja.showModal(); hoja.querySelector('.chips button').focus();
}
async function juzga(id, decision, mot, nt) {
  const d = { lugar: id, decision, motivo: mot || '', nota: nt || '', fecha: new Date().toISOString() }, antes = D.decisiones.get(id);
  D.decisiones.set(id, d); pinta(); pag.scrollTop = 0; if (ficha.open) abreFicha(id);
  try { await guarda([json(`decisiones/${id}.json`, d)], `Decisión: ${decision}`); nota(DEC[decision][0]); }
  catch (e) { antes ? D.decisiones.set(id, antes) : D.decisiones.delete(id); pinta(); if (ficha.open) abreFicha(id); nota('No se guardó. ' + e.message); }
}

/* ---------- enviar ---------- */
let prep = null;
function confirma(p) {
  prep = p; const n = p.archivos.length;
  hoja.innerHTML = `<form id="conf" class="pila"><h1>Enviar al buzón</h1>${p.enlace ? `<p style="overflow-wrap:anywhere">${p.tipo === 'perfil' ? 'Perfil: ' : ''}${esc(p.enlace)}</p>` : ''}${n ? `<div class="mini">${p.archivos.slice(0, 12).map((f, i) => esVideo(f) ? '<span>Vídeo</span>' : `<img data-i="${i}" alt="">`).join('')}${n > 12 ? `<span>+${n - 12}</span>` : ''}</div>` : ''}${p.archivos.some(esVideo) ? '<small>Del vídeo se suben solo los fotogramas.</small>' : ''}<textarea class="campo" name="nota" placeholder="Nota (si quieres): «creo que es Normandía»" aria-label="Nota">${esc(p.nota || '')}</textarea><div class="dos"><button type="button" class="b" data-a="cierra">Cancelar</button><button class="b p">Enviar</button></div></form>`;
  hoja.querySelectorAll('img[data-i]').forEach(i => { const u = URL.createObjectURL(p.archivos[i.dataset.i]); i.onload = i.onerror = () => URL.revokeObjectURL(u); i.src = u; });
  if (!hoja.open) hoja.showModal();
}
async function envia(p, nt) {
  const e = { id: nuevoId(), creado: new Date().toISOString(), tipo: p.enlace ? p.tipo : p.archivos.some(esVideo) ? 'video' : 'fotos', enlace: p.enlace, texto: p.texto, nota: nt, archivos: p.archivos, n: p.archivos.length };
  try { vista = 'buz'; await encola(e); if (p.quita) await p.quita(); nota('Guardado. Se está subiendo.'); }
  catch (x) { nota('El móvil no pudo guardarlo: ' + (x?.message || 'sin espacio')); }
}
async function compartido() {
  const q = new URLSearchParams(location.search).get('compartido'); if (!q) return;
  history.replaceState(null, '', './index.html');
  if (q === 'error') return nota('Android no entregó el archivo. Prueba a subirlo desde el buzón.');
  const c = await caches.open('urbex-radar-compartido'), k = `./compartido/${q}/`, r = await c.match(k + 'datos'); if (!r) return;
  const d = await r.json(), arch = [];
  for (let i = 0; i < d.n; i++) { const x = await c.match(k + i); if (x) { const b = await x.blob(); arch.push(new File([b], decodeURIComponent(x.headers.get('x-nombre') || ''), { type: x.headers.get('content-type') })); } }
  const u0 = web(d.url) || saca(d.texto) || saca(d.titulo), u = u0 && limpia(u0), t = [d.titulo, d.texto].filter(Boolean).join('\n').replace(u0, '').trim();
  vista = 'buz'; pinta();
  confirma({ enlace: u, tipo: u && clase(u), texto: t, archivos: arch, quita: async () => { for (const x of await c.keys()) if (x.url.includes(`/compartido/${q}/`)) await c.delete(x); } });
}

/* ---------- conectar ---------- */
function conecta(mal = '') {
  nav.hidden = true; puesto = ''; pag.classList.remove('rev');
  if (!mal && $('#clave')) return;
  pag.innerHTML = `<h1 style="margin-top:6vh">Urbex radar</h1><p class="tenue" style="margin-top:8px">Tus lugares se guardan en un repositorio privado de tu cuenta. Conéctalo una vez.</p>
  <ol class="pasos"><li>Crea el repositorio privado <b>${DATOS}</b>, si aún no lo tienes.<br><a class="b" target="_blank" rel="noopener" href="https://github.com/new?name=${DATOS}&visibility=private">Crear repositorio</a></li>
  <li>Crea la clave. En «Repository access» elige «Only select repositories» y marca solo <b>${DATOS}</b>.<br><a class="b" target="_blank" rel="noopener" href="https://github.com/settings/personal-access-tokens/new?name=Urbex+radar&description=App+Urbex+radar&contents=write&expires_in=366">Crear clave</a></li>
  <li>Pega aquí la clave. Se queda en este móvil.<form id="fclave" class="pila" style="margin-top:9px"><input id="clave" class="campo" name="clave" type="password" autocomplete="off" placeholder="github_pat_…" aria-label="Clave de GitHub" required><button class="b p">Conectar</button></form></li></ol>${mal ? `<p class="avi mal" role="alert">${esc(mal)}</p>` : ''}`;
}
async function entra(clave) {
  const b = $('#fclave button'); if (b) { b.disabled = true; b.textContent = 'Comprobando'; }
  try { G = await Repo.conecta(clave.trim()); await pon('varios', { clave: G.clave, nombre: G.nombre, rama: G.rama }, 'sesion'); navigator.storage?.persist?.(); pinta(); await sincroniza(); compartido(); }
  catch (e) { G = null; conecta(e.message); }
}
function ajustes() {
  hoja.innerHTML = `<div class="pila"><h1>Ajustes</h1><p>Conectado a ${enlace('https://github.com/' + G.nombre, G.nombre)}</p>${instala ? '<button class="b p" data-a="instala">Instalar en el móvil</button>' : ''}<button class="b" data-a="sal">Quitar la clave de este móvil</button><button class="b" data-a="cierra">Cerrar</button></div>`;
  hoja.showModal();
}
let instala = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); instala = e; });

/* ---------- toques ---------- */
document.addEventListener('click', async ev => {
  const b = ev.target.closest('button'); if (!b) return; const s = b.dataset;
  if (s.v) ve(s.v);
  else if (s.ficha) { hoja.open && hoja.close(); abreFicha(s.ficha); }
  else if (s.envio) abreEnvio(s.envio);
  else if (s.j) motivo(porId(s.l), s.j);
  else if (s.rein) { const e = await lee('cola', s.rein); delete e.fallo; await pon('cola', e); D.cola = await todo('cola'); pinta(); sube(); }
  else if (s.borra) { await quita('cola', s.borra); D.cola = await todo('cola'); pinta(); }
  else if (s.pausa) { const f = D.fuentes.find(x => x.id === s.pausa); f.activa = !f.activa; pinta(); try { await guarda([json(`fuentes/${f.id}.json`, f)], 'Fuente ' + f.nombre); } catch (e) { f.activa = !f.activa; pinta(); nota('No se guardó. ' + e.message); } }
  else if (s.a === 'act') sincroniza();
  else if (s.a === 'elige') $('#arch').click();
  else if (s.a === 'ajustes') ajustes();
  else if (s.a === 'cierra') b.closest('dialog').close();
  else if (s.a === 'instala') { hoja.close(); instala.prompt(); instala = null; }
  else if (s.a === 'sal') { if (D.cola.length) return nota('Espera a que se suban tus envíos.'); await vacia('varios'); await vacia('blobs'); location.reload(); }
});
document.addEventListener('change', e => {
  if (e.target.id === 'arch' && e.target.files.length) { const c = pag.querySelector('[name=enlace]'), u = saca(c.value); confirma({ enlace: u, tipo: u && clase(u), archivos: [...e.target.files] }); }
  if (e.target.dataset.fi) { filtro[e.target.dataset.fi] = e.target.value; pinta(); }
});
document.addEventListener('submit', async e => {
  const f = e.target, q = new FormData(f);
  if (f.dataset.jui) { const { l, jui } = f.dataset; juzga(l, jui, e.submitter?.value, q.get('nota').trim()); return; }
  e.preventDefault();
  if (f.id === 'fclave') entra(q.get('clave'));
  if (f.id === 'enviar') { let u = q.get('enlace').trim(); if (u && !saca(u) && /^[\w-]+(\.[\w-]+)+(\/|$)/.test(u)) u = 'https://' + u; u = saca(u); if (!u) return nota('Pega un enlace o elige fotos.'); u = limpia(u); confirma({ enlace: u, tipo: clase(u), archivos: [] }); }
  if (f.id === 'conf') { const p = prep, n = q.get('nota').trim(); prep = null; hoja.close(); const c = pag.querySelector('#enviar [name=enlace]'); if (c) c.value = ''; if (p) envia(p, n); }
  if (f.id === 'nfuente') {
    let u = q.get('enlace').trim(); u = saca(u) || u; if (u && !/^https?:/.test(u)) u = 'https://' + u; u = web(u); if (!u) return nota('Pega un enlace.'); u = limpia(u);
    if (D.fuentes.some(x => x.enlace === u)) return nota('Ya está en tus fuentes.');
    const ahora = new Date().toISOString(), pu = esPublicacion(u), id = nuevoId();
    const x = { id, tipo: pu ? 'publicacion' : clase(u) === 'perfil' ? 'perfil' : 'web', nombre: pu ? 'Publicación de ' + sitio(u) : clase(u) === 'perfil' ? nombrePerfil(u) : sitio(u), enlace: u, activa: true, creado: ahora };
    if (pu) x.envio = id;
    const arch = [json(`fuentes/${id}.json`, x)];
    if (pu) { arch.push(json(`envios/${id}.json`, { id, creado: ahora, tipo: 'enlace', enlace: u, texto: '', nota: 'Añadida desde Fuentes', origen: 'fuente', archivos: [] })); }
    try { f.querySelector('.b').disabled = true; await guarda(arch, (pu ? 'Publicación ' : 'Fuente ') + x.nombre); D.fuentes.push(x); if (pu) D.envios.push({ id, creado: ahora, tipo: 'enlace', enlace: u, archivos: [] }); f.reset(); pinta(); nota(pu ? 'Publicación añadida: se analizará en la siguiente pasada' : 'Añadida'); } catch (y) { f.querySelector('.b').disabled = false; nota('No se guardó. ' + y.message); }
  }
});
// En el motivo, Intro en la nota guarda sin motivo en vez de pulsar el primero
hoja.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.name === 'nota' && e.target.form?.dataset.jui) { e.preventDefault(); e.target.form.requestSubmit(e.target.form.querySelector('.b')); } });
addEventListener('online', () => sincroniza());
document.addEventListener('visibilitychange', () => { if (!document.hidden && !hoja.open && !ficha.open && !D.cola.length) sincroniza(); });

(async () => {
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
  const s = await lee('varios', 'sesion').catch(() => null);
  if (!s) return conecta();
  G = new Repo(s.clave, s.nombre); G.rama = s.rama; await G.recuerda(); D.cola = await todo('cola');
  if (G.arbol.size) await carga().catch(() => {});
  pinta(); await compartido(); sincroniza();
})();
