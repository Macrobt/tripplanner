// Routes along real roads (OSRM of the OpenStreetMap community, FOSSGIS service, no API key).
// Each leg is computed once, saved in the browser (also works offline) and reused.
// Only the coordinates of the places are sent, and only for legs that are not cached yet.

const CACHE_KEY = 'tripplanner.routes.v1';
const ENDPOINT = { car: 'https://routing.openstreetmap.de/routed-car', foot: 'https://routing.openstreetmap.de/routed-foot' };
const GAP_MS = 1100; // at most about one request per second: the service is free and shared

let cache = {};
try { cache = JSON.parse(localStorage.getItem(CACHE_KEY)) || {}; } catch { cache = {}; }
const failed = new Set(); // legs that failed in this session: not retried in a loop
const queued = new Set();
let running = false;
let lastRequest = 0;
const listeners = new Set();

/* ---------- Polyline (Google format) ---------- */

function decode(str, precision) {
  const f = 10 ** precision;
  const out = [];
  let i = 0, lat = 0, lng = 0;
  while (i < str.length) {
    for (const k of [0, 1]) {
      let b, shift = 0, res = 0;
      do { b = str.charCodeAt(i++) - 63; res |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      const d = res & 1 ? ~(res >> 1) : res >> 1;
      if (k === 0) lat += d; else lng += d;
    }
    out.push([lng / f, lat / f]);
  }
  return out;
}

function encode(coords) { // [[lng, lat]] -> polyline 5 digits
  let out = '', pLat = 0, pLng = 0;
  const enc = (v) => {
    v = v < 0 ? ~(v << 1) : v << 1;
    let s = '';
    while (v >= 0x20) { s += String.fromCharCode((0x20 | (v & 0x1f)) + 63); v >>= 5; }
    return s + String.fromCharCode(v + 63);
  };
  for (const [lng, lat] of coords) {
    const la = Math.round(lat * 1e5), ln = Math.round(lng * 1e5);
    out += enc(la - pLat) + enc(ln - pLng);
    pLat = la; pLng = ln;
  }
  return out;
}

/* ---------- Which leg on which road ---------- */

function km(a, b) {
  const R = 6371, toR = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toR, dLng = (b.lng - a.lng) * toR;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/* foot | car | null (straight line: train, metro, ferry, flight, or too far) */
export function profileFor(a, b) {
  const mode = a.transfer?.mode, label = a.transfer?.label || '';
  if (mode === 'walk') return 'foot';
  if (mode === 'car' || mode === 'bus') return 'car';
  if ((mode === 'train' || mode === 'metro') && /\btram\b|eléctrico|electrico/i.test(label)) return 'car'; // trams run on the streets
  if (mode === 'train' || mode === 'metro' || mode === 'ferry' || mode === 'flight') return null;
  const d = km(a, b);
  if (d < 0.05 || d > 600) return null;
  return d < 1.5 ? 'foot' : 'car';
}

const keyOf = (prof, a, b) => `${prof}:${a.lng.toFixed(5)},${a.lat.toFixed(5)};${b.lng.toFixed(5)},${b.lat.toFixed(5)}`;

/* Leg geometry: the road if already computed, otherwise null. */
export function routeFor(a, b) {
  const prof = profileFor(a, b);
  if (!prof) return null;
  const hit = cache[keyOf(prof, a, b)];
  return hit ? decode(hit, 5) : null;
}

export function onRoutes(fn) { listeners.add(fn); return () => listeners.delete(fn); }

function save() {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); }
  catch {
    // space used up: keep only the most recent half
    const keys = Object.keys(cache);
    keys.slice(0, Math.ceil(keys.length / 2)).forEach((k) => delete cache[k]);
    try { localStorage.setItem(CACHE_KEY, JSON.stringify(cache)); } catch { /* without a cache it only works online */ }
  }
}

/* Requests the missing legs: consecutive legs with the same profile go in a single request. */
export function requestRoutes(legs) {
  if (!navigator.onLine) return;
  const todo = [];
  for (const { a, b } of legs) {
    const prof = profileFor(a, b);
    if (!prof) continue;
    const k = keyOf(prof, a, b);
    if (cache[k] || failed.has(k) || queued.has(k)) continue;
    queued.add(k);
    todo.push({ a, b, prof, k });
  }
  if (!todo.length) return;
  // batch: a chain a->b->c with the same profile, up to 20 places per request
  const batches = [];
  for (const leg of todo) {
    const last = batches[batches.length - 1];
    const prev = last && last.legs[last.legs.length - 1];
    if (last && prev.prof === leg.prof && prev.b === leg.a && last.legs.length < 19) last.legs.push(leg);
    else batches.push({ prof: leg.prof, legs: [leg] });
  }
  queue.push(...batches);
  if (!running) run();
}

const queue = [];
async function run() {
  running = true;
  while (queue.length) {
    const batch = queue.shift();
    const wait = lastRequest + GAP_MS - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastRequest = Date.now();
    const pts = [batch.legs[0].a, ...batch.legs.map((l) => l.b)];
    const coords = pts.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
    try {
      const res = await fetch(`${ENDPOINT[batch.prof]}/route/v1/driving/${coords}?overview=false&steps=true&geometries=polyline6`);
      if (!res.ok) throw new Error(`http ${res.status}`);
      const data = await res.json();
      const legs = data.routes?.[0]?.legs;
      if (data.code !== 'Ok' || !legs || legs.length !== batch.legs.length) throw new Error(data.code || 'no route');
      batch.legs.forEach((l, i) => {
        const line = [];
        for (const st of legs[i].steps) {
          const seg = decode(st.geometry, 6);
          line.push(...(line.length ? seg.slice(1) : seg));
        }
        if (line.length >= 2) cache[l.k] = encode(line); else failed.add(l.k);
        queued.delete(l.k);
      });
      save();
      listeners.forEach((fn) => fn());
    } catch {
      if (!navigator.onLine) {
        // no network: nothing is marked failed, they will be retried on the next connection
        [batch, ...queue].forEach((bt) => bt.legs.forEach((l) => queued.delete(l.k)));
        queue.length = 0;
        break;
      }
      batch.legs.forEach((l) => { failed.add(l.k); queued.delete(l.k); }); // they stay as straight lines
    }
  }
  running = false;
}
