// El repositorio privado de datos, a través de la API de GitHub. No hay servidor: el móvil habla directamente con GitHub
import { lee, pon, quita, claves } from './base.js';
const API = 'https://api.github.com';
export const DATOS = 'urbex-radar-datos';
export class Fallo extends Error { constructor(cod, msg) { super(msg); this.cod = cod; } }

const a64 = async b => { const u = await new Promise((ok, mal) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => mal(r.error); r.readAsDataURL(b); }); return u.slice(u.indexOf(',') + 1); };

export class Repo {
  constructor(clave, nombre) { this.clave = clave; this.nombre = nombre; this.arbol = new Map(); this.rama = 'main'; }

  async api(ruta, op = {}) {
    let r;
    try {
      r = await fetch(API + ruta, { method: op.method || 'GET', cache: 'no-store', body: op.body && JSON.stringify(op.body),
        headers: { Authorization: 'Bearer ' + this.clave, Accept: op.crudo ? 'application/vnd.github.raw+json' : 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28' } });
    } catch { throw new Fallo('red', 'Sin conexión'); }
    if (r.ok) return op.crudo ? r.blob() : r.json();
    const m = (await r.json().catch(() => ({}))).message || '';
    if (r.status === 401) throw new Fallo('clave', 'GitHub no acepta la clave. Puede estar caducada o mal copiada.');
    if ((r.status === 403 || r.status === 429) && /rate limit/i.test(m)) throw new Fallo('espera', 'GitHub pide esperar un poco.');
    if (r.status === 403) throw new Fallo('permiso', 'La clave no tiene permiso para escribir (Contents: Read and write).');
    throw new Fallo(r.status, m || 'GitHub respondió ' + r.status);
  }

  // Comprueba la clave y se niega a trabajar si el repositorio fuera público
  static async conecta(clave, nombre) {
    const g = new Repo(clave, nombre);
    if (!nombre) g.nombre = (await g.api('/user')).login + '/' + DATOS;
    let r;
    try { r = await g.api('/repos/' + g.nombre); }
    catch (e) { if (e.cod === 404) throw new Fallo(404, `La clave no llega a ${g.nombre}. Crea el repositorio y elígelo al crear la clave.`); throw e; }
    if (!r.private) throw new Fallo('publico', `${g.nombre} es público. Hazlo privado antes de seguir.`);
    if (r.permissions && !r.permissions.push) throw new Fallo('permiso', 'La clave no tiene permiso para escribir (Contents: Read and write).');
    g.rama = r.default_branch || 'main';
    return g;
  }

  async mira() {
    let t;
    try { t = await this.api(`/repos/${this.nombre}/git/trees/${this.rama}?recursive=1`); }
    catch (e) { if (e.cod === 409 || e.cod === 404) t = { tree: [] }; else throw e; }   // recién creado y vacío
    if (t.truncated) throw new Fallo('grande', 'El repositorio tiene demasiados archivos para leerlo de una vez.');
    this.arbol = new Map(t.tree.filter(x => x.type === 'blob').map(x => [x.path, x.sha]));
    await pon('varios', [...this.arbol], 'arbol');
  }
  async recuerda() { this.arbol = new Map(await lee('varios', 'arbol') || []); }

  // El contenido de un sha no cambia nunca: una vez bajado, se queda en el móvil
  async blob(ruta) {
    const sha = this.arbol.get(ruta); if (!sha) return null;
    const g = await lee('blobs', sha); if (g) return g;
    const b = await this.api(`/repos/${this.nombre}/git/blobs/${sha}`, { crudo: true });
    pon('blobs', b, sha).catch(() => {});
    return b;
  }
  async carpeta(dir) {
    const rs = [...this.arbol.keys()].filter(r => r.startsWith(dir + '/') && r.endsWith('.json')), sal = []; let i = 0, fallo;
    await Promise.all(Array.from({ length: 6 }, async () => {
      while (i < rs.length) { const r = rs[i++]; try { sal.push(JSON.parse(await (await this.blob(r)).text())); } catch (e) { if (e instanceof Fallo) fallo = e; else console.warn('Archivo ilegible', r); } }
    }));
    if (fallo && !sal.length) throw fallo;
    return sal;
  }
  async limpia() { const v = new Set(this.arbol.values()); for (const k of await claves('blobs')) if (!v.has(k)) await quita('blobs', k); }

  async sube(b) { return (await this.api(`/repos/${this.nombre}/git/blobs`, { method: 'POST', body: { content: await a64(b), encoding: 'base64' } })).sha; }

  // Todos los archivos en un solo commit. Si otro ha escrito mientras tanto, se repite encima de lo suyo
  async guarda(archivos, mensaje) {
    const R = '/repos/' + this.nombre + '/git/';
    if (!this.arbol.size) await this.estrena();
    const tree = [];
    for (const a of archivos) tree.push({ path: a.ruta, mode: '100644', type: 'blob', sha: a.sha || await this.sube(a.blob) });
    for (let n = 0; ; n++) {
      const cab = (await this.api(`${R}ref/heads/${this.rama}`)).object.sha;
      const base = (await this.api(`${R}commits/${cab}`)).tree.sha;
      const t = await this.api(`${R}trees`, { method: 'POST', body: { base_tree: base, tree } });
      const c = await this.api(`${R}commits`, { method: 'POST', body: { message: mensaje, tree: t.sha, parents: [cab] } });
      try { await this.api(`${R}refs/heads/${this.rama}`, { method: 'PATCH', body: { sha: c.sha } }); break; }
      catch (e) { if (n >= 4 || ![409, 422].includes(e.cod)) throw e; await new Promise(r => setTimeout(r, 300 * 2 ** n)); }
    }
    for (const t of tree) this.arbol.set(t.path, t.sha);
    await pon('varios', [...this.arbol], 'arbol');
  }
  async estrena() {
    await this.mira(); if (this.arbol.size) return;
    await this.api(`/repos/${this.nombre}/contents/README.md`, { method: 'PUT', body: { message: 'Empieza el archivo', content: btoa('# Urbex radar\n\nDatos privados de la app.\n') } });
  }
}
export const json = (ruta, o) => ({ ruta, blob: new Blob([JSON.stringify(o, null, 1)], { type: 'application/json' }) });
