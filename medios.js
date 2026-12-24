// Prepara fotos y vídeos en el móvil: reduce las fotos y saca los fotogramas útiles de un vídeo. El vídeo no se sube
const LADO = 2048, LADO_V = 1600, MAX_F = 40;
const jpeg = (c, q = .86) => new Promise((ok, mal) => c.toBlob(b => b ? ok(b) : mal(new Error('No se pudo crear la imagen')), 'image/jpeg', q));
const lienzo = (f, w, h, lado) => { const k = Math.min(1, lado / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d').drawImage(f, 0, 0, c.width, c.height); return c; };

// Al reducir la foto se pierden sus datos: antes se apuntan la fecha y, si vienen, las coordenadas
export function exif(buf) {
  try {
    const d = new DataView(buf); if (d.getUint16(0) !== 0xFFD8) return {};
    let p = 2;
    while (p < d.byteLength - 10) {
      const m = d.getUint16(p), n = d.getUint16(p + 2);
      if (m === 0xFFE1 && d.getUint32(p + 4) === 0x45786966) break;
      if ((m & 0xFF00) !== 0xFF00 || m === 0xFFDA) return {};
      p += 2 + n;
    }
    if (p >= d.byteLength - 10) return {};
    const t = p + 10, le = d.getUint16(t) === 0x4949, u16 = o => d.getUint16(t + o, le), u32 = o => d.getUint32(t + o, le);
    const dir = o => { const r = {}; for (let i = 0, n = u16(o); i < n; i++) r[u16(o + 2 + i * 12)] = o + 2 + i * 12; return r; };
    const txt = e => { const n = u32(e + 4), o = n > 4 ? u32(e + 8) : e + 8; let s = ''; for (let i = 0; i < n - 1; i++) s += String.fromCharCode(d.getUint8(t + o + i)); return s; };
    const gms = e => { const o = u32(e + 8), q = i => u32(o + i * 8) / (u32(o + i * 8 + 4) || 1); return q(0) + q(1) / 60 + q(2) / 3600; };
    const i0 = dir(u32(4)), sal = {};
    if (i0[0x8769]) { const x = dir(u32(i0[0x8769] + 8)); if (x[0x9003]) sal.fecha = txt(x[0x9003]).slice(0, 10).replaceAll(':', '-'); }
    if (i0[0x8825]) { const g = dir(u32(i0[0x8825] + 8)); if (g[2] && g[4]) { const la = gms(g[2]) * (txt(g[1]) === 'S' ? -1 : 1), lo = gms(g[4]) * (txt(g[3]) === 'W' ? -1 : 1); if (la || lo) sal.gps = [+la.toFixed(6), +lo.toFixed(6)]; } }
    return sal;
  } catch { return {}; }
}

export async function foto(f) {
  const datos = exif(await f.slice(0, 262144).arrayBuffer());
  let im;
  try { im = await createImageBitmap(f); }
  catch { if (f.size > 20e6) throw new Error('El móvil no puede abrir esta foto'); return [{ blob: f, ext: (f.name?.match(/\.(\w{2,5})$/)?.[1] || 'heic').toLowerCase(), datos }]; }
  const c = lienzo(im, im.width, im.height, LADO); im.close();
  return [{ blob: await jpeg(c), ext: 'jpg', datos }];
}

const gris = c => { const p = document.createElement('canvas'); p.width = 96; p.height = 96; const x = p.getContext('2d', { willReadFrequently: true }); x.drawImage(c, 0, 0, 96, 96); const d = x.getImageData(0, 0, 96, 96).data, g = new Float32Array(9216); for (let i = 0; i < 9216; i++) g[i] = d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11; return g; };
const nitidez = g => { let s = 0; for (let y = 1; y < 95; y++) for (let x = 1; x < 95; x++) { const i = y * 96 + x, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - 96] - g[i + 96]; s += l * l; } return s; };
const distinto = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };

// Un trozo de vídeo por fotograma: de cada trozo se queda con el más nítido, y se salta los que repiten la imagen anterior
export async function video(f, avisa = () => {}) {
  const v = document.createElement('video'), u = URL.createObjectURL(f);
  v.muted = true; v.playsInline = true; v.preload = 'auto';
  const espera = (ev, ms = 20000) => new Promise((ok, mal) => { const t = setTimeout(() => mal(new Error('El móvil no puede abrir este vídeo')), ms); v.addEventListener(ev, () => { clearTimeout(t); ok(); }, { once: true }); v.addEventListener('error', () => { clearTimeout(t); mal(new Error('El móvil no puede abrir este vídeo')); }, { once: true }); });
  try {
    const listo = espera('loadeddata'); v.src = u; await listo;
    let dur = v.duration;
    if (!isFinite(dur)) { const e = espera('seeked'); v.currentTime = 1e7; await e; dur = v.currentTime; }   // grabaciones de pantalla sin duración
    // Grabación de la pantalla del móvil (muy alta y estrecha): más fotogramas y más resolución, para que se lean los textos de Instagram
    const pantalla = v.videoHeight / v.videoWidth > 1.9, lado = pantalla ? 2400 : LADO_V, cal = pantalla ? .85 : .82;
    const n = Math.max(4, Math.min(pantalla ? 60 : MAX_F, Math.ceil(dur / (pantalla ? 1 : 1.5)))), sal = []; let ant;
    for (let i = 0; i < n; i++) {
      let mejor;
      for (const k of [.3, .7]) {
        const e = espera('seeked'); v.currentTime = Math.min(dur - .02, dur * (i + k) / n); await e;
        const c = lienzo(v, v.videoWidth, v.videoHeight, lado), g = gris(c), z = nitidez(g);
        if (!mejor || z > mejor.z) mejor = { c, g, z, t: v.currentTime };
      }
      if (!ant || distinto(ant, mejor.g) > 5) { sal.push({ blob: await jpeg(mejor.c, cal), ext: 'jpg', datos: { segundo: +mejor.t.toFixed(1) } }); ant = mejor.g; }
      avisa((i + 1) / n);
    }
    return sal;
  } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(u); }
}
export const esVideo = f => /^video\//.test(f.type) || /\.(mp4|mov|webm|mkv|3gp)$/i.test(f.name || '');
