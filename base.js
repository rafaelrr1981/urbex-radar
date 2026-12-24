// Almacén del móvil (IndexedDB): la cola de envíos y las copias de lo ya bajado
let db;
const abre = () => db ||= new Promise((ok, mal) => {
  const r = indexedDB.open('urbex-radar', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('cola', { keyPath: 'id' }); r.result.createObjectStore('blobs'); r.result.createObjectStore('varios'); };
  r.onsuccess = () => ok(r.result);
  r.onerror = () => { db = null; mal(r.error); };
});
const pide = async (alm, modo, f) => {
  const d = await abre();
  return new Promise((ok, mal) => {
    const t = d.transaction(alm, modo), r = f(t.objectStore(alm));
    t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => mal(t.error);
  });
};
export const lee = (a, k) => pide(a, 'readonly', s => s.get(k));
export const todo = a => pide(a, 'readonly', s => s.getAll());
export const claves = a => pide(a, 'readonly', s => s.getAllKeys());
export const pon = (a, v, k) => pide(a, 'readwrite', s => k === undefined ? s.put(v) : s.put(v, k));
export const quita = (a, k) => pide(a, 'readwrite', s => s.delete(k));
export const vacia = a => pide(a, 'readwrite', s => s.clear());
