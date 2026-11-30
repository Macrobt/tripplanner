// Documents attached to bookings (PDFs, images): saved in IndexedDB on this device,
// so they can be opened offline too. The trip in localStorage keeps only metadata.

const DB_NAME = 'tripplanner-docs';
const STORE = 'docs';
export const MAX_BYTES = 15 * 1024 * 1024;
export const ACCEPT = 'application/pdf,image/*';

let dbPromise = null;
function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (!('indexedDB' in window)) { reject(new Error('indexedDB non disponibile')); return; }
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function tx(mode, fn) {
  return db().then((d) => new Promise((resolve, reject) => {
    const t = d.transaction(STORE, mode);
    const out = fn(t.objectStore(STORE));
    t.oncomplete = () => resolve(out?.result ?? out);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  }));
}

export async function putDoc(file, id = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`) {
  const meta = { id, name: file.name || 'documento', type: file.type || 'application/octet-stream', size: file.size };
  await tx('readwrite', (s) => s.put({ ...meta, blob: file }));
  // Asks the browser not to evict the data when space runs low.
  navigator.storage?.persist?.().catch(() => {});
  return meta;
}

export async function getDoc(id) {
  try {
    const rec = await tx('readonly', (s) => s.get(id));
    return rec?.blob || null;
  } catch { return null; }
}

export async function deleteDocs(ids) {
  if (!ids.length) return;
  await tx('readwrite', (s) => { ids.forEach((id) => s.delete(id)); });
}

export async function allDocIds() {
  try { return await tx('readonly', (s) => s.getAllKeys()); } catch { return []; }
}

export function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} MB`;
}
