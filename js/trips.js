// Trip archive in the browser: an index (order + last opened) and one entry per trip.
// It replaces the old single slot 'tripplanner.trip.v1', which is migrated automatically.

const INDEX_KEY = 'tripplanner.trips.v1';
const LEGACY_KEY = 'tripplanner.trip.v1';
const tripKey = (id) => `tripplanner.viaggio.${id}`;
export const DEFAULT_ID = 'default-portogallo';

const newId = () => `t${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const valid = (t) => t && Array.isArray(t.days) && Array.isArray(t.cities);

function readIndex() {
  try {
    const i = JSON.parse(localStorage.getItem(INDEX_KEY));
    if (i && Array.isArray(i.order)) return i;
  } catch { /* corrupt index: rebuilt below */ }
  return null;
}
function writeIndex(i) { localStorage.setItem(INDEX_KEY, JSON.stringify(i)); }

/* First start on this version: moves the old single trip into the archive, or adds the default one. */
export function initTrips(makeDefault) {
  if (readIndex()) return;
  const index = { order: [], active: null };
  try {
    const raw = localStorage.getItem(LEGACY_KEY);
    const old = raw && JSON.parse(raw);
    if (valid(old) && !old.sample) {
      old.id = old.id || newId();
      localStorage.setItem(tripKey(old.id), JSON.stringify(old));
      index.order.push(old.id);
      localStorage.setItem(`${LEGACY_KEY}.migrato`, raw); // safety copy
      localStorage.removeItem(LEGACY_KEY);
    }
  } catch { /* old data unreadable: starts with the default trip */ }
  if (!index.order.length) {
    const t = makeDefault();
    t.id = DEFAULT_ID;
    localStorage.setItem(tripKey(t.id), JSON.stringify(t));
    index.order.push(t.id);
  }
  index.active = index.order[0];
  writeIndex(index);
}

export function listTrips() {
  const index = readIndex() || { order: [] };
  return index.order.map((id) => {
    try { const t = JSON.parse(localStorage.getItem(tripKey(id))); return valid(t) ? t : null; } catch { return null; }
  }).filter(Boolean);
}

export function getTrip(id) {
  try { const t = JSON.parse(localStorage.getItem(tripKey(id))); return valid(t) ? t : null; } catch { return null; }
}

export function activeTripId() { return readIndex()?.active || null; }
export function setActive(id) { const i = readIndex(); if (i) { i.active = id; writeIndex(i); } }

/* Saves a trip already in the archive. Throws if space is used up. */
export function saveTripData(t) {
  localStorage.setItem(tripKey(t.id), JSON.stringify(t));
}

/* Adds a trip (imported) and returns its new id. */
export function addTrip(t, position = 0) {
  const copy = { ...t, id: newId() };
  delete copy.share; // a new copy gets its own link, it does not inherit someone else's
  localStorage.setItem(tripKey(copy.id), JSON.stringify(copy));
  const i = readIndex() || { order: [], active: null };
  i.order.splice(Math.max(0, Math.min(position, i.order.length)), 0, copy.id);
  writeIndex(i);
  return copy.id;
}

/* Removes a trip; returns what is needed to restore it with restoreTrip. */
export function removeTrip(id) {
  const i = readIndex();
  if (!i) return null;
  const pos = i.order.indexOf(id);
  const t = getTrip(id);
  if (pos < 0 || !t) return null;
  i.order.splice(pos, 1);
  if (i.active === id) i.active = i.order[0] || null;
  writeIndex(i);
  localStorage.removeItem(tripKey(id));
  return { trip: t, pos };
}

export function restoreTrip({ trip, pos }) {
  localStorage.setItem(tripKey(trip.id), JSON.stringify(trip));
  const i = readIndex() || { order: [], active: null };
  if (!i.order.includes(trip.id)) i.order.splice(Math.min(pos, i.order.length), 0, trip.id);
  writeIndex(i);
}

export function hasDefault() { return (readIndex()?.order || []).includes(DEFAULT_ID); }

export function addDefault(makeDefault) {
  const t = makeDefault();
  t.id = DEFAULT_ID;
  localStorage.setItem(tripKey(t.id), JSON.stringify(t));
  const i = readIndex() || { order: [], active: null };
  if (!i.order.includes(DEFAULT_ID)) i.order.unshift(DEFAULT_ID);
  writeIndex(i);
}
