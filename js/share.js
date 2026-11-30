// Read-only link for travel companions.
//
// The trip (with the chosen documents) is encrypted in the browser with AES-GCM 256 and
// published as shared/<id>.json on the site (GitHub Pages). The key travels only in the
// link fragment (#k=...), which browsers never send to the server: whoever finds the
// file without the link sees unreadable data.

import { getDoc } from './docs.js';

export const SHARE_DIR = 'shared';
export const MAX_BUNDLE_BYTES = 40 * 1024 * 1024;
const PUBLISH_KEY = 'tripplanner.publish.v1';

/* ---------- base64 ---------- */

function bytesToB64(bytes) {
  let s = '';
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CHUNK));
  return btoa(s);
}
function b64ToBytes(b64) {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
const toUrl = (b64) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromUrl = (u) => { const b = u.replace(/-/g, '+').replace(/_/g, '/'); return b + '='.repeat((4 - (b.length % 4)) % 4); };

/* ---------- Identity and key ---------- */

export function newShareId() {
  return toUrl(bytesToB64(crypto.getRandomValues(new Uint8Array(9))));
}

export async function newShareKey() {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  return toUrl(bytesToB64(new Uint8Array(await crypto.subtle.exportKey('raw', key))));
}

const importKey = (k, usage) => crypto.subtle.importKey('raw', b64ToBytes(fromUrl(k)), 'AES-GCM', false, [usage]);

export function shareLink(siteUrl, id, key) {
  const base = siteUrl.endsWith('/') ? siteUrl : `${siteUrl}/`;
  return `${base}?v=${encodeURIComponent(id)}#k=${key}`;
}

/* Reads id and key from the current address (companion side). */
export function sharedFromLocation(loc = location) {
  const id = new URLSearchParams(loc.search).get('v');
  if (!id) return null;
  const key = new URLSearchParams(loc.hash.slice(1)).get('k');
  return { id, key };
}

/* ---------- Package ---------- */

/* Copy of the trip for the companions: only the chosen documents, no publishing settings. */
export async function buildBundle(trip, docIds) {
  const chosen = new Set(docIds);
  const t = structuredClone(trip);
  delete t.share;
  const docs = [];
  for (const d of t.days) {
    for (const s of d.stops) {
      if (!s.booking?.docs) continue;
      s.booking.docs = s.booking.docs.filter((x) => chosen.has(x.id));
      for (const meta of s.booking.docs) {
        const blob = await getDoc(meta.id);
        if (!blob) throw Object.assign(new Error(`Documento non trovato su questo dispositivo: ${meta.name}`), { code: 'missing-doc' });
        docs.push({ ...meta, data: bytesToB64(new Uint8Array(await blob.arrayBuffer())) });
      }
      if (!s.booking.docs.length) delete s.booking.docs;
    }
  }
  return { format: 'tripplanner-shared', version: 1, publishedAt: new Date().toISOString(), trip: t, docs };
}

export async function encryptBundle(bundle, key) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const plain = new TextEncoder().encode(JSON.stringify(bundle));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await importKey(key, 'encrypt'), plain));
  return JSON.stringify({ format: 'tripplanner-encrypted', version: 1, alg: 'AES-GCM-256', iv: bytesToB64(iv), data: bytesToB64(ct) });
}

export async function decryptBundle(text, key) {
  const env = JSON.parse(text);
  if (env.format !== 'tripplanner-encrypted') throw Object.assign(new Error('format'), { code: 'format' });
  let plain;
  try {
    plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(env.iv) }, await importKey(key, 'decrypt'), b64ToBytes(env.data));
  } catch { throw Object.assign(new Error('key'), { code: 'key' }); }
  return JSON.parse(new TextDecoder().decode(plain));
}

export function docFromBundle(d) {
  return new File([b64ToBytes(d.data)], d.name, { type: d.type });
}

/* ---------- Publishing settings (organizer device only) ---------- */

export function loadPublishSettings() {
  try { return JSON.parse(localStorage.getItem(PUBLISH_KEY)) || null; } catch { return null; }
}
export function savePublishSettings(s) {
  if (s) localStorage.setItem(PUBLISH_KEY, JSON.stringify(s)); else localStorage.removeItem(PUBLISH_KEY);
}

/* ---------- GitHub (Contents API) ---------- */

function ghError(status, fallback) {
  const msg = {
    401: 'Token non valido o scaduto.',
    403: 'Il token non ha il permesso di scrivere nel repository (serve “Contents: Read and write”).',
    404: 'Repository o branch non trovato. Controlla il nome “utente/repository” e il branch.',
    409: 'Conflitto sul repository: riprova tra qualche secondo.',
    422: 'GitHub ha rifiutato il file. Riprova; se persiste, il file potrebbe essere troppo grande.',
  }[status];
  return Object.assign(new Error(msg || fallback), { code: `gh-${status}` });
}

async function gh(settings, path, init = {}) {
  let res;
  try {
    res = await fetch(`https://api.github.com/repos/${settings.repo}/contents/${path}`, {
      ...init,
      headers: { Accept: 'application/vnd.github+json', Authorization: `Bearer ${settings.token}`, 'X-GitHub-Api-Version': '2022-11-28', ...(init.headers || {}) },
    });
  } catch {
    throw Object.assign(new Error('Nessuna connessione: per pubblicare serve la rete.'), { code: 'offline' });
  }
  return res;
}

async function currentSha(settings, path) {
  const res = await gh(settings, `${path}?ref=${encodeURIComponent(settings.branch)}`);
  if (res.status === 404) return null;
  if (!res.ok) throw ghError(res.status, `Errore di GitHub (${res.status}).`);
  return (await res.json()).sha;
}

export async function publishToGitHub(settings, id, fileText) {
  const path = `${SHARE_DIR}/${id}.json`;
  const sha = await currentSha(settings, path);
  const res = await gh(settings, path, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message: `TripPlanner: aggiorna viaggio condiviso ${id}`,
      content: bytesToB64(new TextEncoder().encode(fileText)),
      branch: settings.branch,
      ...(sha ? { sha } : {}),
    }),
  });
  if (!res.ok) throw ghError(res.status, `Errore di GitHub (${res.status}).`);
}

export async function unpublishFromGitHub(settings, id) {
  const path = `${SHARE_DIR}/${id}.json`;
  const sha = await currentSha(settings, path);
  if (!sha) return;
  const res = await gh(settings, path, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: `TripPlanner: ritira viaggio condiviso ${id}`, sha, branch: settings.branch }),
  });
  if (!res.ok && res.status !== 404) throw ghError(res.status, `Errore di GitHub (${res.status}).`);
}

/* ---------- Companion side ---------- */

export async function fetchShared(id) {
  let res;
  try {
    res = await fetch(`${SHARE_DIR}/${encodeURIComponent(id)}.json`, { cache: 'no-cache' });
  } catch {
    throw Object.assign(new Error('offline'), { code: 'offline' });
  }
  if (res.status === 404) throw Object.assign(new Error('not-found'), { code: 'not-found' });
  if (!res.ok) throw Object.assign(new Error(`http-${res.status}`), { code: 'http' });
  return res.text();
}
