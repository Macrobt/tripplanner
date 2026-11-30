import { defaultTrip } from './default-trip.js';
import { initTrips, listTrips, getTrip, activeTripId, setActive, saveTripData, addTrip, removeTrip, restoreTrip, hasDefault, addDefault } from './trips.js';
import { icon, MODE_LABEL, KIND_LABEL } from './icons.js';
import {
  todayIn, nowMinutesIn, toMinutes, duration, utcOffsetLabel, tzCity,
  longDate, shortWeekday, dayNumber, dayMonth, daysBetween,
} from './time.js';
import { createDayMap, WIDE_QUERY } from './map.js';
import { putDoc, getDoc, deleteDocs, allDocIds, formatSize, MAX_BYTES, ACCEPT } from './docs.js';
import {
  sharedFromLocation, fetchShared, decryptBundle, docFromBundle, buildBundle, encryptBundle,
  newShareId, newShareKey, shareLink, loadPublishSettings, savePublishSettings,
  publishToGitHub, unpublishFromGitHub, MAX_BUNDLE_BYTES, SHARE_DIR,
} from './share.js';

const APP_VERSION = '2026.11.30-17'; // update on every release: it is shown in Altro
const params = new URLSearchParams(location.search);
// Companion link: ?v=<id>#k=<key>. The trip arrives encrypted from shared/<id>.json.
const SHARED = sharedFromLocation();
const SHARED_KEY = SHARED ? `tripplanner.shared.${SHARED.id}` : null;
const READ_ONLY = params.get('vista') === 'condivisa' || !!SHARED;
const TODAY_OVERRIDE = /^\d{4}-\d{2}-\d{2}$/.test(params.get('oggi') || '') ? params.get('oggi') : null;

const $ = (sel, el = document) => el.querySelector(sel);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/* ---------- Data ---------- */

function loadSharedCache() {
  try {
    const c = JSON.parse(localStorage.getItem(SHARED_KEY));
    if (c && Array.isArray(c.trip?.days)) return c;
  } catch { /* corrupt cache: download again */ }
  return null;
}

function loadTrip() {
  if (SHARED) return loadSharedCache()?.trip || { title: 'Viaggio condiviso', cities: [], days: [] };
  try {
    initTrips(defaultTrip);
    const t = getTrip(activeTripId()) || listTrips()[0];
    if (t) return t;
  } catch { /* storage not available: the default trip in memory only */ }
  return defaultTrip();
}

function saveTrip({ touch = true } = {}) {
  if (SHARED) return; // the companion's copy is never edited
  state.trip.edited = true;
  if (touch) state.trip.updatedAt = new Date().toISOString();
  if (!state.trip.id) return; // no archive available (storage disabled)
  try { saveTripData(state.trip); }
  catch { toast('Impossibile salvare: spazio del browser esaurito'); }
}

const cityOf = (day) => state.trip.cities.find((c) => c.id === day.city) || { name: '—', tz: 'UTC' };
const todayFor = (day) => TODAY_OVERRIDE || todayIn(cityOf(day).tz);

function tripPhase() {
  const days = state.trip.days;
  if (!days.length) return { phase: 'empty', index: 0 };
  const idx = days.findIndex((d) => d.date === todayFor(d));
  if (idx >= 0) return { phase: 'during', index: idx };
  const first = days[0], last = days[days.length - 1];
  if (todayFor(first) < first.date) return { phase: 'before', index: 0, daysTo: daysBetween(todayFor(first), first.date) };
  if (todayFor(last) > last.date) return { phase: 'after', index: days.length - 1 };
  return { phase: 'gap', index: 0 };
}

/* ---------- State ---------- */

const VIEWS = ['oggi', 'panoramica', 'mappa', 'prenotazioni', 'altro'];
const hashView = location.hash.slice(1);

const state = {
  trip: loadTrip(),
  dayIndex: 0,
  view: VIEWS.includes(hashView) ? hashView : 'oggi',
  editing: false,
  openBookings: new Set(),
  activeStop: null,
  // Companion: { status: 'loading' | 'ok' | 'stale' | 'error', publishedAt, message }
  shared: SHARED ? { status: 'loading', publishedAt: loadSharedCache()?.publishedAt || null } : null,
  // Organizer: outcome of the last publish { kind: 'busy' | 'ok' | 'error', msg }
  shareStatus: null,
  picking: null, // id of the stop being placed on the map
  ovFocus: null, // overview: 'stage:N' or 'day:N' framed on the map
  // 'trips' = panel with the list of trips; 'trip' = the open trip. Companions see the trip only.
  screen: (READ_ONLY || VIEWS.includes(location.hash.slice(1)) || location.hash === '#modifica' || params.get('giorno')) ? 'trip' : 'trips',
  flashTrip: null, // trip just imported, highlighted in the panel
  creating: false, // panel: form for a new trip open
  formError: null, // error message of the open form
  draft: {}, // values of the open form, kept when it is redrawn
  newCityFor: null, // Modifica: index of the day where a new city is being added
};
state.dayIndex = tripPhase().index;
{ // ?giorno=N opens directly on day N (1-based)
  const g = Number(params.get('giorno'));
  if (Number.isInteger(g) && g >= 1 && g <= state.trip.days.length) state.dayIndex = g - 1;
}
if (hashView === 'modifica' && !READ_ONLY) state.editing = true;
if (!VIEWS.includes(hashView) && !params.get('giorno') && tripPhase().phase !== 'during') state.view = 'panoramica';

/* ---------- Bookings: vocabulary ---------- */

const BK_TYPES = ['Volo', 'Treno', 'Hotel', 'Ryokan', 'Appartamento', 'Biglietti', 'Ristorante', 'Auto a noleggio', 'Traghetto', 'Tour', 'Assicurazione'];
const BK_KEYS = ['Check-in', 'Check-out', 'Notti', 'Camere', 'Volo', 'Posti', 'Terminal', 'Gate', 'Bagaglio', 'Treno', 'Carrozza', 'Arrivo', 'Ingresso', 'Persone', 'Tavolo', 'Contatto', 'Telefono', 'Pagato', 'Da pagare', 'Cancellazione gratuita entro'];
const DEFAULT_BK_TYPE = { hotel: 'Hotel', flight: 'Volo', train: 'Treno', food: 'Ristorante', place: 'Biglietti' };

/* ---------- Shell ---------- */

const app = $('#app');
app.innerHTML = `
  <section class="map-area" aria-label="Mappa"><div id="map"></div><button type="button" class="map-expand" data-action="map-expand"></button><div class="pick-banner" role="status" hidden></div></section>
  <aside class="sidebar">
    <div class="trip-bar"></div>
    <nav class="tabbar" aria-label="Sezioni">
      ${[['panoramica', 'route', 'Panoramica'], ['oggi', 'today', 'Itinerario'], ['prenotazioni', 'ticket', 'Prenotazioni'], ['altro', 'more', 'Altro']]
        .map(([v, i, l]) => `<button type="button" data-view="${v}" class="tab tab-${v}">${icon(i)}<span>${l}</span></button>`).join('')}
    </nav>
    <section class="pane">
      <nav class="day-picker" aria-label="Giorni del viaggio"></nav>
      <div id="view" tabindex="-1"></div>
    </section>
  </aside>
  <div class="toast" role="status" aria-live="polite"></div>
  <input type="file" id="import-input" accept=".json,application/json" hidden>
  <div class="drop-overlay" hidden><p>Rilascia il file per importare il viaggio</p></div>
  <datalist id="bk-types">${BK_TYPES.map((t) => `<option value="${t}">`).join('')}</datalist>
  <datalist id="bk-keys">${BK_KEYS.map((t) => `<option value="${t}">`).join('')}</datalist>`;

const dayMap = createDayMap($('#map'), { onSelect: (id) => (state.view === 'panoramica' ? openStopFromOverview(id) : selectStop(id)) });

/* ---------- Render ---------- */

function render() {
  app.dataset.screen = state.screen;
  if (state.screen === 'trips') { renderTripsScreen(); return; }
  app.dataset.view = state.view;
  app.classList.toggle('is-editing', state.editing);
  app.classList.toggle('is-blank', !!SHARED && !state.trip.days.length);
  renderTripBar();
  renderDayPicker();
  renderView();
  document.querySelectorAll('.tab').forEach((t) => t.setAttribute('aria-current', t.dataset.view === state.view || (state.view === 'mappa' && t.dataset.view === 'oggi') ? 'page' : 'false'));
  const pb = $('.pick-banner');
  const pickStop = state.picking && state.trip.days[state.dayIndex]?.stops.find((x) => x.id === state.picking);
  pb.hidden = !pickStop;
  pb.innerHTML = pickStop ? `${icon('place')}<span>Tocca la mappa dove si trova “${esc(pickStop.name || 'la tappa')}”</span><button type="button" class="link-btn" data-action="pick-cancel">Annulla</button>` : '';
  const ex = $('.map-expand');
  const big = state.view === 'mappa';
  ex.innerHTML = icon(big ? 'shrink' : 'expand');
  ex.setAttribute('aria-label', big ? 'Riduci la mappa' : 'Ingrandisci la mappa');
  ex.setAttribute('aria-pressed', String(big));
  if (state.view === 'panoramica') {
    const ov = overviewModel();
    dayMap.setOverview(ov.points, ov.legs);
    if (state.ovFocus) dayMap.focus(ov.focusIds(state.ovFocus));
  } else {
    const day = state.trip.days[state.dayIndex];
    dayMap.setStops(day ? annotate(day).stops : [], day ? cityCenter(day.city) : null);
    if (state.activeStop) dayMap.setActive(state.activeStop);
  }
  hydrateDocs();
}

/* ---------- Overview: the whole trip by stages ---------- */

// Categorical palette (dataviz reference, fixed order, validated on the map ground #F8F9FA:
// adjacent CVD ΔE ≥ 11.8, normal vision ≥ 20.5). Identity is never only color: numbers and legend.
const STAGE_COLORS = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];

// Number ink on the pin: dark on light hues, white on dark ones (the higher contrast).
function inkFor(hex) {
  const lum = (h) => {
    const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const L = lum(hex);
  return (1.05 / (L + 0.05)) >= ((L + 0.05) / (lum('#111827') + 0.05)) ? '#FFFFFF' : '#111827';
}

/* Stages = runs of consecutive days in the same city (as in the day picker).
   Progressive numbers only for places with a position, in trip order. */
function overviewModel() {
  const t = state.trip;
  const stages = [];
  t.days.forEach((d, i) => {
    const last = stages[stages.length - 1];
    if (last && last.city === d.city) last.days.push(i);
    else stages.push({ city: d.city, days: [i] });
  });
  const points = [];
  const byDay = new Map();
  stages.forEach((st, si) => {
    st.color = STAGE_COLORS[si % STAGE_COLORS.length];
    st.alt = si >= STAGE_COLORS.length; // beyond 8 stages: same hue, ringed pin (second encoding)
    st.name = t.cities.find((c) => c.id === st.city)?.name || '—';
    st.ids = [];
    st.days.forEach((di) => {
      const ids = [];
      t.days[di].stops.forEach((s) => {
        if (typeof s.lat !== 'number' || typeof s.lng !== 'number') return;
        const pt = { id: s.id, name: s.name || 'Tappa senza nome', lat: s.lat, lng: s.lng, transfer: s.transfer, n: points.length + 1, color: st.color, ink: inkFor(st.color), alt: st.alt, day: di };
        points.push(pt); ids.push(s.id); st.ids.push(s.id);
      });
      byDay.set(di, ids);
    });
  });
  const legs = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i], b = points[i + 1];
    legs.push({ a, b, color: b.color, dash: a.day !== b.day });
  }
  const range = (ids) => {
    const ns = ids.map((id) => points.find((p) => p.id === id).n);
    return ns.length ? (ns.length === 1 ? `luogo ${ns[0]}` : `luoghi ${ns[0]}–${ns[ns.length - 1]}`) : 'nessun luogo';
  };
  const focusIds = (key) => {
    const [kind, idx] = key.split(':');
    return kind === 'stage' ? stages[Number(idx)]?.ids || [] : byDay.get(Number(idx)) || [];
  };
  return { stages, points, legs, byDay, range, focusIds };
}

function viewOverview() {
  const t = state.trip;
  if (!t.days.length) return `<div class="empty"><h2>Nessun giorno</h2><p>Il viaggio non ha ancora giorni.</p></div>`;
  const ov = overviewModel();
  const f = state.ovFocus;
  return `
    <header class="day-head">
      <h1>Panoramica</h1>
      <p class="day-meta">${t.days.length} giorni · ${ov.stages.length} ${ov.stages.length === 1 ? 'tappa' : 'tappe'} · ${ov.points.length} luoghi sulla mappa</p>
      <p class="day-summary ov-key"><span class="ov-key-item"><svg class="ov-key-line" viewBox="0 0 22 6" aria-hidden="true"><line x1="2" y1="3" x2="20" y2="3" stroke-width="4" stroke-linecap="round"/></svg>spostamenti del giorno</span><span class="ov-key-item"><svg class="ov-key-line" viewBox="0 0 22 6" aria-hidden="true"><line x1="1" y1="3" x2="21" y2="3" stroke-width="3" stroke-dasharray="4 3"/></svg>da un giorno al successivo</span></p>
    </header>
    <ol class="ov-list">${ov.stages.map((st, si) => `
      <li class="ov-stage${st.alt ? ' is-alt' : ''}" style="--stage:${st.color};--stage-ink:${inkFor(st.color)}">
        <button type="button" class="ov-stage-head" data-action="ov-focus" data-key="stage:${si}" aria-pressed="${f === `stage:${si}`}">
          <span class="ov-swatch" aria-hidden="true"></span>
          <span class="ov-stage-name">${esc(st.name)}</span>
          <span class="ov-stage-meta">${st.days.length === 1 ? `giorno ${st.days[0] + 1}` : `giorni ${st.days[0] + 1}–${st.days[st.days.length - 1] + 1}`} · ${esc(ov.range(st.ids))}</span>
        </button>
        <ul class="ov-days">${st.days.map((di) => {
          const d = t.days[di];
          return `<li class="ov-day">
            <button type="button" class="ov-day-focus" data-action="ov-focus" data-key="day:${di}" aria-pressed="${f === `day:${di}`}">
              <span class="ov-day-line"><span class="ov-day-name">Giorno ${di + 1}</span><span class="ov-day-date">${esc(shortWeekday(d.date))} ${esc(dayMonth(d.date))}</span></span>
              <span class="ov-day-range">${esc(ov.range(ov.byDay.get(di)))}</span>
            </button>
            <button type="button" class="link-btn" data-action="ov-open" data-day="${di}" aria-label="Apri il giorno ${di + 1}">Apri ${icon('chevron')}</button>
          </li>`;
        }).join('')}</ul>
      </li>`).join('')}
    </ol>
    ${f ? `<button type="button" class="link-btn ov-all" data-action="ov-focus" data-key="">${icon('route')}<span>Mostra tutto il viaggio</span></button>` : ''}`;
}

function openStopFromOverview(id) {
  const di = state.trip.days.findIndex((d) => d.stops.some((s) => s.id === id));
  if (di < 0) return;
  state.dayIndex = di; state.view = 'oggi'; state.ovFocus = null; state.openBookings.clear();
  if (!SHARED) history.replaceState(null, '', '#oggi');
  render();
  selectStop(id);
}

/* Documents: object URLs created from IndexedDB after every render. */
let docUrls = [], hydrateRun = 0;
async function hydrateDocs() {
  const run = ++hydrateRun;
  docUrls.forEach((u) => URL.revokeObjectURL(u)); docUrls = [];
  for (const a of document.querySelectorAll('a.doc[data-doc]')) {
    const blob = await getDoc(a.dataset.doc);
    if (run !== hydrateRun) return;
    if (blob) {
      const u = URL.createObjectURL(blob); docUrls.push(u);
      a.href = u; a.removeAttribute('aria-disabled');
    } else {
      a.classList.add('is-missing');
      a.querySelector('.doc-meta').textContent = 'non presente su questo dispositivo';
    }
  }
}

function detailsList(b) {
  const rows = (b.details || []).filter(([k, v]) => String(k || '').trim() || String(v || '').trim());
  return rows.length ? `<dl class="booking-details">${rows.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : '';
}

function docLink(d) {
  return `<a class="doc" data-doc="${esc(d.id)}" target="_blank" rel="noopener" aria-disabled="true">${icon(String(d.type).startsWith('image/') ? 'image' : 'file')}<span class="doc-name">${esc(d.name)}</span><span class="doc-meta">${esc(formatSize(d.size))}</span></a>`;
}

function docsList(b) {
  const docs = b.docs || [];
  return docs.length ? `<ul class="doc-list">${docs.map((d) => `<li>${docLink(d)}</li>`).join('')}</ul>` : '';
}

// Center of the city computed from the stops of all its days (for days without a position).
function cityCenter(cityId) {
  const pts = state.trip.days.filter((d) => d.city === cityId)
    .flatMap((d) => d.stops).filter((s) => typeof s.lat === 'number' && !s.arrive);
  if (!pts.length) {
    const c = state.trip.cities.find((x) => x.id === cityId);
    return c && typeof c.lat === 'number' ? [c.lat, c.lng] : null; // position of the city looked up by name
  }
  return [pts.reduce((a, s) => a + s.lat, 0) / pts.length, pts.reduce((a, s) => a + s.lng, 0) / pts.length];
}

/* Position of a new city by name (OpenStreetMap), only as the starting center of the map. */
async function locateCity(tripId, cityId) {
  const t = tripId === state.trip.id ? state.trip : getTrip(tripId);
  const c = t?.cities.find((x) => x.id === cityId);
  if (!c || typeof c.lat === 'number' || !navigator.onLine) return;
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=it&q=${encodeURIComponent(c.name)}`, { headers: { Accept: 'application/json' } });
    const [hit] = res.ok ? await res.json() : [];
    if (!hit) return;
    c.lat = Number(Number(hit.lat).toFixed(5)); c.lng = Number(Number(hit.lon).toFixed(5));
    if (state.trip.id === tripId) { saveTrip({ touch: false }); if (state.screen === 'trip') render(); }
    else saveTripData(t);
  } catch { /* the map simply stays on the default view */ }
}

function renderTripBar() {
  const t = state.trip;
  const day = t.days[state.dayIndex];
  const where = day ? `${cityOf(day).name} · giorno ${state.dayIndex + 1}` : '';
  $('.trip-bar').innerHTML = `
    ${READ_ONLY ? '' : `<button type="button" class="icon-btn trip-back" data-action="go-trips" aria-label="I tuoi viaggi">${icon('chevronLeft')}</button>`}
    <div class="trip-id">
      <p class="trip-title">${esc(t.title)}</p>
      <p class="trip-range">${day ? `${esc(where)}${t.sample && !t.edited ? ' · <span class="sample-tag">esempio</span>' : ` di ${t.days.length}`}` : 'Itinerario in sola lettura'}</p>
    </div>
    ${READ_ONLY ? '<span class="ro-tag">Sola lettura</span>' : state.editing
      ? `<button type="button" class="btn btn-primary" data-action="edit-done">${icon('check')}<span>Fine</span></button>`
      : `<button type="button" class="btn btn-ghost" data-action="edit-start">${icon('edit')}<span>Modifica</span></button>`}`;
}

function renderDayPicker() {
  const { phase, index: todayIdx } = tripPhase();
  const groups = [];
  state.trip.days.forEach((d, i) => {
    const last = groups[groups.length - 1];
    if (last && last.city === d.city) last.days.push(i);
    else groups.push({ city: d.city, days: [i] });
  });
  const showToday = phase === 'during' && state.dayIndex !== todayIdx;
  $('.day-picker').innerHTML = `
    ${showToday ? `<button type="button" class="today-jump" data-action="go-today">${icon('today')}<span>Oggi</span></button>` : ''}
    <div class="day-scroll">
      ${groups.map((g) => {
        const c = state.trip.cities.find((x) => x.id === g.city);
        const a = g.days[0] + 1, b = g.days[g.days.length - 1] + 1;
        return `<div class="city-group" role="group" aria-label="${esc(c?.name)}, giorni ${a}–${b}">
          <p class="city-label"><span class="city-name">${esc(c?.name)}</span></p>
          <div class="chips">${g.days.map((i) => {
            const d = state.trip.days[i];
            const isToday = phase === 'during' && i === todayIdx;
            return `<button type="button" class="chip${i === state.dayIndex ? ' is-on' : ''}${isToday ? ' is-today' : ''}" data-day="${i}"
              aria-pressed="${i === state.dayIndex}" aria-label="${esc(longDate(d.date))}, giorno ${i + 1}${isToday ? ', oggi' : ''}">
              <span class="chip-wd">${esc(isToday ? 'oggi' : shortWeekday(d.date))}</span><span class="chip-n">${dayNumber(d.date)}</span></button>`;
          }).join('')}</div></div>`;
      }).join('')}
    </div>`;
  const on = $('.chip.is-on');
  if (on) on.scrollIntoView({ block: 'nearest', inline: 'center' });
}

/* Annotates the stops: number, now/next/done state for today. */
function annotate(day) {
  const city = cityOf(day);
  const isToday = day.date === todayFor(day);
  const now = isToday ? (params.get('ora') ? toMinutes(params.get('ora')) : nowMinutesIn(city.tz)) : null;
  let currentIdx = -1;
  if (isToday) day.stops.forEach((s, i) => { if (toMinutes(s.time) <= now) currentIdx = i; });
  const stops = day.stops.map((s, i) => {
    let st = '';
    if (isToday) {
      if (i < currentIdx) st = 'done';
      else if (i === currentIdx) st = 'now';
      else if (i === currentIdx + 1) st = 'next';
    }
    return { ...s, n: i + 1, st, done: st === 'done' };
  });
  return { city, isToday, now, stops };
}

function renderView() {
  const v = $('#view');
  if (SHARED && !state.trip.days.length) v.innerHTML = viewSharedStatus();
  else if (state.view === 'prenotazioni') v.innerHTML = viewBookings();
  else if (state.view === 'altro') v.innerHTML = viewMore();
  else if (state.view === 'panoramica') v.innerHTML = viewOverview();
  else v.innerHTML = viewDay();
}

function viewDay() {
  const day = state.trip.days[state.dayIndex];
  if (!day) return `<div class="empty"><h2>Nessun giorno</h2><p>Il viaggio non ha ancora giorni.</p></div>`;
  const { city, stops } = annotate(day);
  const phase = tripPhase();
  const offset = utcOffsetLabel(city.tz, day.date);
  const bookings = stops.filter((s) => s.booking).length;
  let banner = '';
  if (phase.phase === 'before') banner = `<p class="banner">${icon('today')}<span>${phase.daysTo === 1 ? 'Si parte domani' : `Si parte tra ${phase.daysTo} giorni`}</span></p>`;
  if (phase.phase === 'after') banner = `<p class="banner banner-quiet">${icon('check')}<span>Viaggio concluso. Qui sotto l’ultimo giorno.</span></p>`;
  if (SHARED && state.shared.status === 'stale') banner += `<p class="banner banner-quiet">${icon('offline')}<span>${esc(state.shared.message)}</span></p>`;

  const summary = stops.length
    ? `${stops.length} ${stops.length === 1 ? 'tappa' : 'tappe'}${bookings ? ` · ${bookings} ${bookings === 1 ? 'prenotazione' : 'prenotazioni'}` : ''} · dalle ${stops[0].time}`
    : 'Giornata libera';

  const editBar = state.editing ? `<p class="edit-note">${icon('edit')}<span>Stai modificando. Le modifiche si salvano su questo dispositivo.</span></p>` : '';

  let list;
  if (!stops.length) {
    list = `<div class="empty">
      <h3>Nessuna tappa in programma</h3>
      <p>${READ_ONLY ? 'Giornata libera: niente orari da rispettare.' : 'Una giornata libera, oppure ancora da organizzare.'}</p>
      ${READ_ONLY ? '' : `<button type="button" class="btn btn-primary" data-action="add-stop">${icon('plus')}<span>Aggiungi una tappa</span></button>`}
    </div>`;
  } else {
    list = `<ol class="stops">${stops.map((s, i) => (state.editing ? stopEditor(s, i, stops.length) : stopCard(s, city))
      + (!state.editing && s.transfer && i < stops.length - 1 && s.st !== 'done' ? transferRow(s.transfer) : '')).join('')}</ol>
      ${state.editing ? `<button type="button" class="btn btn-add" data-action="add-stop">${icon('plus')}<span>Aggiungi tappa</span></button>` : ''}`;
  }

  return `
    ${banner}
    <header class="day-head">
      <h1>${esc(longDate(day.date))}</h1>
      <p class="day-meta"><strong>${esc(city.name)}</strong> · giorno ${state.dayIndex + 1} di ${state.trip.days.length} · ora locale ${esc(offset)}</p>
      <p class="day-summary">${esc(summary)}</p>
    </header>
    ${editBar}
    ${state.editing ? dayEditor(day) : ''}
    ${list}`;
}

function mapsHref(s) {
  const q = typeof s.lat === 'number' ? `${s.lat},${s.lng}` : `${s.name}, ${s.address || ''}`;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}

function stopCard(s, city) {
  // Stops already done today: one compact line, so "now" and "next" rise toward the top.
  if (s.st === 'done') {
    return `
    <li class="stop stop-done" id="stop-${s.id}" data-id="${s.id}" data-state="done"${state.activeStop === s.id ? ' data-active' : ''}>
      <span class="stop-num" aria-hidden="true">${s.n}</span>
      <p class="stop-done-row"><time class="num">${esc(s.time)}</time>
        <button type="button" class="stop-focus" data-action="focus-stop" data-id="${s.id}">${esc(s.name || 'Tappa senza nome')}</button>
        ${s.booking?.code ? `<button type="button" class="icon-btn" data-action="copy" data-code="${esc(s.booking.code)}" aria-label="Copia il codice ${esc(s.booking.code)}">${icon('copy')}</button>` : ''}
      </p>
    </li>`;
  }
  const stateLabel = { now: 'Adesso', next: 'Prossima', done: '' }[s.st] || '';
  const open = state.openBookings.has(s.id);
  const depTz = s.tz && s.tz !== city.tz ? `<span class="tz">ora di ${esc(tzCity(s.tz))} ${esc(utcOffsetLabel(s.tz))}</span>` : '';
  const arrive = s.arrive ? `<p class="stop-arrive">${icon('flight')}<span>Arrivo <strong class="num">${esc(s.arrive.time)}</strong>${s.arrive.dayOffset ? ` <span class="plus">+${s.arrive.dayOffset} g</span>` : ''} · ${esc(s.arrive.place || '')} <span class="tz">ora di ${esc(tzCity(s.arrive.tz))} ${esc(utcOffsetLabel(s.arrive.tz))}</span></span></p>` : '';
  const booking = s.booking ? bookingBlock(s, open) : '';
  return `
    <li class="stop" id="stop-${s.id}" data-id="${s.id}" ${s.st ? `data-state="${s.st}"` : ''}${state.activeStop === s.id ? ' data-active' : ''}>
      <span class="stop-num" aria-hidden="true">${s.n}</span>
      <div class="stop-body">
        <p class="stop-time"><time class="num">${esc(s.time)}</time>${depTz}${stateLabel ? `<span class="pill pill-${s.st}">${stateLabel}</span>` : ''}</p>
        <h3 class="stop-name"><button type="button" class="stop-focus" data-action="focus-stop" data-id="${s.id}">${esc(s.name || 'Tappa senza nome')}</button></h3>
        ${s.address ? `<p class="stop-addr">${icon(s.kind || 'place')}<span>${esc(s.address)}</span></p>` : ''}
        ${arrive}
        ${s.note ? `<p class="stop-note">${icon('note')}<span>${esc(s.note)}</span></p>` : ''}
        ${booking}
        ${s.kind === 'hotel' && !s.booking && !READ_ONLY ? `<button type="button" class="btn btn-ghost btn-s add-lodging" data-action="edit-stop" data-id="${s.id}">${icon('hotel')}<span>Aggiungi alloggio</span></button>` : ''}
        <a class="maps-link" href="${mapsHref(s)}" target="_blank" rel="noopener">${icon('maps')}<span>Apri in Maps</span></a>
      </div>
    </li>`;
}

/* Link to the listing: readable label for the known sites. */
const safeUrl = (u) => (/^https?:\/\/\S+$/i.test(String(u || '').trim()) ? String(u).trim() : '');
function linkLabel(url) {
  try {
    const h = new URL(url).hostname.replace(/^www\./, '');
    if (/(^|\.)booking\./.test(h)) return 'Apri su Booking.com';
    if (/(^|\.)airbnb\./.test(h)) return 'Apri su Airbnb';
    if (/(^|\.)(vrbo|homeaway)\./.test(h)) return 'Apri su Vrbo';
    if (/(^|\.)hostelworld\./.test(h)) return 'Apri su Hostelworld';
    if (/(^|\.)(expedia|hotels)\./.test(h)) return 'Apri su Expedia';
    return `Apri su ${h}`;
  } catch { return 'Apri il link'; }
}

/* Position from a Google Maps link or from "lat, lng" coordinates. */
function parsePosition(text) {
  let t = String(text || '').trim();
  try { t = decodeURIComponent(t); } catch { /* keep the text as it is */ }
  const pats = [
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,                         // exact place in Google links
    /[?&](?:q|query|ll|destination|center)=(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/,
    /@(-?\d{1,2}\.\d+),\s*(-?\d{1,3}\.\d+)/,                         // map view
    /^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/,      // plain coordinates
  ];
  for (const p of pats) {
    const m = t.match(p);
    if (m) {
      const lat = Number(m[1]), lng = Number(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
  }
  return null;
}

function bookingBlock(s, open) {
  const b = s.booking;
  const more = detailsList(b) + docsList(b);
  const nDocs = (b.docs || []).length;
  const head = `${icon('ticket')}<span class="booking-type">${esc(b.type || 'Prenotazione')}</span>${b.code ? `<code class="code">${esc(b.code)}</code>` : ''}${nDocs ? `<span class="booking-docs" aria-label="${nDocs} ${nDocs === 1 ? 'documento' : 'documenti'}">${icon('clip')}${nDocs}</span>` : ''}`;
  return `
    <div class="booking${open && more ? ' is-open' : ''}">
      <div class="booking-row">
        ${more
          ? `<button type="button" class="booking-toggle" data-action="toggle-booking" data-id="${s.id}" aria-expanded="${open}" aria-controls="bk-${s.id}">${head}${icon('chevronDown', 'caret')}</button>`
          : `<p class="booking-toggle">${head}</p>`}
        ${b.code ? `<button type="button" class="icon-btn" data-action="copy" data-code="${esc(b.code)}" aria-label="Copia il codice ${esc(b.code)}">${icon('copy')}</button>` : ''}
      </div>
      ${more ? `<div class="booking-more" id="bk-${s.id}" ${open ? '' : 'hidden'}>${more}</div>` : ''}
      ${safeUrl(b.link) ? `<a class="booking-open" href="${esc(safeUrl(b.link))}" target="_blank" rel="noopener">${icon('maps')}<span>${esc(linkLabel(b.link))}</span></a>` : ''}
    </div>`;
}

function bookingEditor(s, dayi) {
  const attrs = `data-id="${s.id}" data-dayi="${dayi}"`;
  if (!s.booking) {
    return `<button type="button" class="btn btn-add" data-action="add-booking" ${attrs}>${icon('ticket')}<span>Aggiungi prenotazione</span></button>`;
  }
  const b = s.booking;
  const rows = b.details || [];
  const docs = b.docs || [];
  return `
    <fieldset class="bk-edit" ${attrs}>
      <legend>Prenotazione</legend>
      <div class="row row-2">
        <label class="field"><span>Tipo</span><input name="bkType" value="${esc(b.type)}" list="bk-types" placeholder="Hotel, Volo…" autocomplete="off"></label>
        <label class="field"><span>Codice</span><input name="bkCode" class="code-input" value="${esc(b.code)}" placeholder="es. 4821-KY" autocomplete="off" spellcheck="false" autocapitalize="characters"></label>
      </div>
      <label class="field"><span>Link all’annuncio o alla prenotazione</span><input name="bkLink" type="url" inputmode="url" value="${esc(b.link || '')}" placeholder="https://www.booking.com/… o https://www.airbnb.it/…" autocomplete="off" spellcheck="false"></label>
      <div class="bk-sec">
        <p class="bk-sec-head">Dettagli</p>
        ${rows.length ? `<div class="detail-rows">${rows.map(([k, v], i) => `
          <div class="detail-row">
            <input name="dk" value="${esc(k)}" list="bk-keys" placeholder="Voce" aria-label="Voce del dettaglio ${i + 1}" autocomplete="off">
            <input name="dv" value="${esc(v)}" placeholder="Valore" aria-label="Valore del dettaglio ${i + 1}" autocomplete="off">
            <button type="button" class="icon-btn" data-action="remove-detail" data-i="${i}" aria-label="Rimuovi il dettaglio ${i + 1}">${icon('close')}</button>
          </div>`).join('')}</div>` : '<p class="bk-sec-hint">Check-in, posti, numero del volo, contatti…</p>'}
        <button type="button" class="link-btn" data-action="add-detail">${icon('plus')}<span>Aggiungi dettaglio</span></button>
      </div>
      <div class="bk-sec">
        <p class="bk-sec-head">Documenti <span>salvati su questo dispositivo, si aprono anche offline</span></p>
        ${docs.length ? `<ul class="doc-list doc-list-edit">${docs.map((d) => `
          <li>${docLink(d)}
            <button type="button" class="icon-btn" data-action="remove-doc" data-doc="${esc(d.id)}" aria-label="Rimuovi ${esc(d.name)}">${icon('trash')}</button>
          </li>`).join('')}</ul>` : ''}
        <label class="btn btn-ghost btn-s attach">${icon('clip')}<span>Allega PDF o foto</span><input type="file" accept="${ACCEPT}" multiple data-action="attach-doc" ${attrs} hidden></label>
      </div>
      <div class="bk-edit-foot"><button type="button" class="btn btn-danger btn-s" data-action="remove-booking">${icon('trash')}<span>Rimuovi prenotazione</span></button></div>
    </fieldset>`;
}

function transferRow(t) {
  return `<li class="transfer" aria-label="Spostamento: ${esc(MODE_LABEL[t.mode] || '')}, ${esc(duration(t.minutes))}">
    ${icon(t.mode)}<span>${esc(t.label || MODE_LABEL[t.mode] || '')} · ${esc(duration(t.minutes))}</span></li>`;
}

function positionEditor(s) {
  const has = typeof s.lat === 'number' && typeof s.lng === 'number';
  const picking = state.picking === s.id;
  return `
    <fieldset class="pos-edit" data-id="${s.id}">
      <legend>Posizione sulla mappa</legend>
      <p class="pos-status${has ? ' is-set' : ''}">${has
        ? `${icon('check')}<span>Sulla mappa · <span class="num">${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}</span></span>`
        : `${icon('place')}<span>Non ancora sulla mappa</span>`}</p>
      <label class="field"><span>Link di Google Maps o coordinate</span><input name="pos" placeholder="https://maps.google.com/… oppure 38.7139, -9.1394" autocomplete="off" spellcheck="false" inputmode="url"></label>
      <div class="btn-row">
        <button type="button" class="btn btn-ghost btn-s" data-action="geocode" data-id="${s.id}">${icon('place')}<span>Trova dall’indirizzo</span></button>
        <button type="button" class="btn btn-ghost btn-s" data-action="pick-map" data-id="${s.id}" aria-pressed="${picking}">${icon('map')}<span>${picking ? 'Tocca la mappa…' : 'Scegli sulla mappa'}</span></button>
        ${has ? `<button type="button" class="link-btn link-danger" data-action="clear-pos" data-id="${s.id}">Togli dalla mappa</button>` : ''}
      </div>
    </fieldset>`;
}

function stopEditor(s, i, total) {
  const kinds = Object.entries(KIND_LABEL).map(([k, l]) => `<option value="${k}"${s.kind === k ? ' selected' : ''}>${l}</option>`).join('');
  const modes = `<option value="">Nessuno</option>` + Object.entries(MODE_LABEL).map(([k, l]) => `<option value="${k}"${s.transfer?.mode === k ? ' selected' : ''}>${l}</option>`).join('');
  const f = (name, label, value, attrs = '') => `<label class="field"><span>${label}</span><input name="${name}" value="${esc(value ?? '')}" ${attrs}></label>`;
  return `
    <li class="stop stop-edit" data-id="${s.id}">
      <span class="stop-num" aria-hidden="true">${s.n}</span>
      <form class="stop-form" data-id="${s.id}" aria-label="Tappa ${s.n}">
        <div class="row row-2">
          ${f('time', 'Orario', s.time, 'type="time" required')}
          <label class="field"><span>Tipo</span><select name="kind">${kinds}</select></label>
        </div>
        ${f('name', 'Nome', s.name, 'required autocomplete="off"')}
        ${f('address', 'Indirizzo', s.address, 'autocomplete="off"')}
        ${positionEditor(s)}
        <label class="field"><span>Note</span><textarea name="note" rows="2">${esc(s.note || '')}</textarea></label>
        ${bookingEditor(s, state.dayIndex)}
        ${i < total - 1 ? `<fieldset><legend>Spostamento verso la tappa ${s.n + 1}</legend>
          <div class="row row-3">
            <label class="field"><span>Mezzo</span><select name="mode">${modes}</select></label>
            ${f('minutes', 'Minuti', s.transfer?.minutes, 'type="number" min="0" step="1" inputmode="numeric"')}
            ${f('line', 'Linea', s.transfer?.label, 'placeholder="Bus 207"')}
          </div></fieldset>` : ''}
        <div class="edit-actions">
          <button type="button" class="icon-btn" data-action="move-up" data-id="${s.id}" ${i === 0 ? 'disabled' : ''} aria-label="Sposta su">${icon('up')}</button>
          <button type="button" class="icon-btn" data-action="move-down" data-id="${s.id}" ${i === total - 1 ? 'disabled' : ''} aria-label="Sposta giù">${icon('down')}</button>
          <button type="button" class="btn btn-danger" data-action="delete-stop" data-id="${s.id}">${icon('trash')}<span>Elimina</span></button>
        </div>
      </form>
    </li>`;
}

function viewBookings() {
  const rows = [];
  state.trip.days.forEach((d, i) => d.stops.forEach((s) => { if (s.booking) rows.push({ d, i, s }); }));
  const head = `<header class="day-head"><h1>Prenotazioni</h1>${rows.length ? `<p class="day-summary">${rows.length} in tutto il viaggio, in ordine di giorno</p>` : ''}</header>`;
  const hint = state.editing ? `<p class="edit-note">${icon('edit')}<span>Stai modificando le prenotazioni. Per aggiungerne una, apri il giorno e usa “Aggiungi prenotazione” sulla tappa.</span></p>` : '';
  if (!rows.length) {
    return `${head}${hint}<div class="empty"><h3>Nessuna prenotazione</h3><p>Le prenotazioni aggiunte alle tappe compaiono qui, in ordine di giorno.</p></div>`;
  }
  const when = (d, i, s) => `<p class="bk-when"><span class="num">${esc(dayMonth(d.date))}</span> · giorno ${i + 1} · <span class="num">${esc(s.time)}</span></p>`;
  if (state.editing) {
    return `${head}${hint}<ul class="bk-list">${rows.map(({ d, i, s }) => `
      <li class="bk-item bk-item-edit">
        <div class="bk-edit-head">${when(d, i, s)}<h3>${esc(s.name || 'Tappa senza nome')}</h3></div>
        <form class="bk-form" onsubmit="return false">${bookingEditor(s, i)}</form>
      </li>`).join('')}</ul>`;
  }
  return `${head}
    <ul class="bk-list">${rows.map(({ d, i, s }) => `
      <li class="bk-item">
        <div class="bk-main">
          ${when(d, i, s)}
          <h3>${esc(s.name || 'Tappa senza nome')}</h3>
          <p class="bk-type">${icon(s.kind || 'ticket')}<span>${esc(s.booking.type || 'Prenotazione')}</span></p>
        </div>
        <div class="bk-side">
          ${s.booking.code ? `<button type="button" class="code-btn" data-action="copy" data-code="${esc(s.booking.code)}" aria-label="Copia il codice ${esc(s.booking.code)}"><code class="code">${esc(s.booking.code)}</code>${icon('copy')}</button>` : ''}
        </div>
        ${detailsList(s.booking) || (s.booking.docs || []).length ? `<div class="bk-more">${detailsList(s.booking)}${docsList(s.booking)}</div>` : ''}
        <div class="bk-foot">${safeUrl(s.booking.link) ? `<a class="link-btn" href="${esc(safeUrl(s.booking.link))}" target="_blank" rel="noopener">${esc(linkLabel(s.booking.link))} ${icon('maps')}</a>` : ''}<button type="button" class="link-btn" data-action="goto-stop" data-day="${i}" data-id="${s.id}">Vai al giorno ${icon('chevron')}</button></div>
      </li>`).join('')}</ul>`;
}

function viewMore() {
  const t = state.trip;
  const cities = t.cities.map((c) => {
    const ds = t.days.map((d, i) => (d.city === c.id ? i + 1 : null)).filter(Boolean);
    return ds.length ? `<li><strong>${esc(c.name)}</strong><span>${ds.length === 1 ? `giorno ${ds[0]}` : `giorni ${ds[0]}–${ds[ds.length - 1]}`} · ${esc(utcOffsetLabel(c.tz, t.days.find((d) => d.city === c.id)?.date))}</span></li>` : '';
  }).join('');
  return `
    <header class="day-head"><h1>${esc(t.title)}</h1><p class="day-summary">${t.days.length} giorni${t.travellers ? ` · ${t.travellers} viaggiatori` : ''}</p></header>
    ${READ_ONLY ? '' : `
    <section class="more-sec">
      <h2>Viaggio</h2>
      <form class="trip-meta-form" novalidate>
        <div class="row row-2">
          <label class="field"><span>Nome</span><input name="title" value="${esc(t.title)}" required autocomplete="off"></label>
          <label class="field"><span>Data di inizio</span><input name="start" type="date" value="${esc(t.days[0]?.date || '')}" ${t.days.length ? '' : 'disabled'}></label>
        </div>
        <p class="share-meta">Spostare la data di inizio sposta tutti i giorni del viaggio. Giorni e città si cambiano da Modifica, nell’itinerario.</p>
      </form>
    </section>`}
    ${t.sample && !t.edited ? `<p class="banner banner-quiet">${icon('note')}<span>Questo è un viaggio di esempio con dati inventati. Le tue modifiche lo sostituiscono.</span></p>` : ''}
    <section class="more-sec"><h2>Città</h2><ul class="city-list">${cities}</ul></section>
    <section class="more-sec">
      <h2>Offline</h2>
      <p class="more-text" id="offline-status">${navigator.serviceWorker?.controller ? 'Itinerario, codici e documenti allegati sono salvati su questo dispositivo e si consultano anche senza rete.' : 'Al primo caricamento online l’itinerario viene salvato per l’uso senza rete.'}</p>
      <p class="share-meta">Versione dell’app ${APP_VERSION}</p>
    </section>
    ${SHARED ? `
    <section class="more-sec">
      <h2>Viaggio condiviso</h2>
      <p class="more-text">Questa è la versione in sola lettura condivisa dall’organizzatore.${state.shared.publishedAt ? ` Ultimo aggiornamento: ${esc(formatStamp(state.shared.publishedAt))}.` : ''} Ogni volta che apri il link con la rete, scarica la versione più recente.</p>
    </section>` : ''}
    ${READ_ONLY ? '' : `
    ${shareSection()}
    <section class="more-sec">
      <h2>Dati del viaggio</h2>
      <div class="btn-row">
        <button type="button" class="btn btn-ghost" data-action="export">${icon('download')}<span>Esporta file</span></button>
        <button type="button" class="btn btn-ghost" data-action="go-trips">${icon('chevronLeft')}<span>Tutti i viaggi</span></button>
      </div>
    </section>`}`;
}

/* ---------- Shared link: companion side ---------- */

const fmtStamp = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
function formatStamp(iso) { try { return fmtStamp.format(new Date(iso)); } catch { return ''; } }

function viewSharedStatus() {
  const s = state.shared;
  if (s.status === 'loading') {
    return `<div class="empty share-wait" role="status"><span class="spinner" aria-hidden="true"></span><h2>Apro il viaggio condiviso…</h2><p>Scarico e decifro l’itinerario.</p></div>`;
  }
  return `<div class="empty"><h2>${esc(s.title || 'Non riesco ad aprire il viaggio')}</h2><p>${esc(s.message)}</p>
    ${s.retry ? `<button type="button" class="btn btn-primary" data-action="shared-retry">Riprova</button>` : ''}</div>`;
}

async function loadShared() {
  const cached = loadSharedCache();
  if (!SHARED.key) {
    Object.assign(state.shared, { status: 'error', title: 'Link incompleto', message: 'Manca la parte finale del link, quella dopo “#”, che contiene la chiave. Chiedi all’organizzatore di rimandarti il link intero.' });
    render(); return;
  }
  try {
    const bundle = await decryptBundle(await fetchShared(SHARED.id), SHARED.key);
    for (const d of bundle.docs || []) await putDoc(docFromBundle(d), d.id);
    try { localStorage.setItem(SHARED_KEY, JSON.stringify({ trip: bundle.trip, publishedAt: bundle.publishedAt })); } catch { /* without a cache it only works online */ }
    const first = !cached;
    const updated = cached && cached.publishedAt !== bundle.publishedAt;
    state.trip = bundle.trip;
    Object.assign(state.shared, { status: 'ok', publishedAt: bundle.publishedAt, message: '' });
    if (first) state.dayIndex = tripPhase().index;
    render();
    if (updated) toast('Itinerario aggiornato dall’organizzatore');
  } catch (e) {
    const msg = {
      offline: 'Senza rete non riesco a scaricarlo. Riaprilo quando sei online: dopo la prima volta funziona anche offline.',
      'not-found': 'L’organizzatore non l’ha ancora pubblicato, oppure ha rinnovato il link. Se l’ha appena pubblicato, riprova tra un minuto.',
      key: 'Il link non è corretto: la chiave non apre questo viaggio. Chiedi all’organizzatore di rimandartelo.',
    }[e.code] || 'Si è verificato un errore nello scaricare il viaggio. Riprova tra poco.';
    if (cached && e.code !== 'key') {
      Object.assign(state.shared, { status: 'stale', message: `${e.code === 'offline' ? 'Senza rete' : 'Aggiornamento non riuscito'}: stai vedendo la versione salvata${cached.publishedAt ? ` del ${formatStamp(cached.publishedAt)}` : ''}.` });
    } else {
      state.trip = { title: 'Viaggio condiviso', cities: [], days: [] };
      Object.assign(state.shared, { status: 'error', title: e.code === 'key' ? 'Link non valido' : e.code === 'not-found' ? 'Viaggio non disponibile' : 'Non riesco ad aprire il viaggio', message: msg, retry: e.code !== 'key' });
    }
    render();
  }
}

/* ---------- Shared link: organizer side ---------- */

const allDocs = () => state.trip.days.flatMap((d, i) => d.stops.flatMap((s) => (s.booking?.docs || []).map((doc) => ({ doc, stop: s, day: i }))));

function shareSection() {
  const t = state.trip;
  const sh = t.share || {};
  const cfg = loadPublishSettings() || {};
  const st = state.shareStatus;
  const busy = st?.kind === 'busy';
  const link = sh.id && sh.key && cfg.site ? shareLink(cfg.site, sh.id, sh.key) : '';
  const pending = sh.publishedAt && t.updatedAt && t.updatedAt > sh.publishedAt;
  const docs = allDocs();
  const chosen = new Set(sh.docs || []);
  const canGitHub = !!(cfg.site && cfg.repo && cfg.token);

  return `
    <section class="more-sec share-sec" aria-labelledby="share-h">
      <h2 id="share-h">Link per i compagni</h2>
      <p class="more-text">Il viaggio viene pubblicato cifrato sul tuo sito: solo chi ha il link può leggerlo, in sola lettura. Dopo ogni modifica pubblica di nuovo, e il link resta lo stesso.</p>

      ${link && sh.publishedAt ? `
      <div class="share-link">
        <input class="link-field" value="${esc(link)}" readonly aria-label="Link per i compagni" spellcheck="false">
        <button type="button" class="btn btn-primary btn-s" data-action="copy" data-code="${esc(link)}" data-label="Link">${icon('copy')}<span>Copia</span></button>
      </div>
      <p class="share-meta">Pubblicato il ${esc(formatStamp(sh.publishedAt))}${pending ? ' · <strong>ci sono modifiche non ancora pubblicate</strong>' : ''}</p>` : ''}

      <fieldset class="share-docs">
        <legend>Documenti da includere</legend>
        ${docs.length ? `<ul>${docs.map(({ doc, stop, day }) => `
          <li><label class="check">
            <input type="checkbox" data-action="share-doc" value="${esc(doc.id)}" ${chosen.has(doc.id) ? 'checked' : ''}>
            <span><strong>${esc(doc.name)}</strong><small>Giorno ${day + 1} · ${esc(stop.name || 'Tappa senza nome')} · ${esc(formatSize(doc.size))}</small></span>
          </label></li>`).join('')}</ul>` : '<p class="bk-sec-hint">Nessun documento allegato alle prenotazioni.</p>'}
      </fieldset>

      <div class="btn-row">
        <button type="button" class="btn btn-primary" data-action="publish" ${!canGitHub || busy ? 'disabled' : ''}>${icon('share')}<span>${sh.publishedAt ? 'Pubblica aggiornamento' : 'Pubblica il link'}</span></button>
        <button type="button" class="btn btn-ghost" data-action="publish-file" ${!cfg.site || busy ? 'disabled' : ''}>${icon('download')}<span>Scarica il file da caricare</span></button>
      </div>
      ${!cfg.site ? '<p class="share-meta">Per prima cosa compila le impostazioni di pubblicazione qui sotto.</p>' : ''}
      <p class="share-status${st ? ` is-${st.kind}` : ''}" role="status" aria-live="polite">${st ? `${st.kind === 'busy' ? '<span class="spinner" aria-hidden="true"></span>' : icon(st.kind === 'ok' ? 'check' : 'offline')}<span>${esc(st.msg)}</span>` : ''}</p>

      <details class="share-settings" ${cfg.site ? '' : 'open'}>
        <summary>Impostazioni di pubblicazione (GitHub Pages)</summary>
        <form class="share-form" data-action="save-publish" novalidate>
          <label class="field"><span>Indirizzo del sito</span><input name="site" type="url" value="${esc(cfg.site || '')}" placeholder="https://tuonome.github.io/tripplanner/" autocomplete="off" spellcheck="false" required></label>
          <div class="row row-2">
            <label class="field"><span>Repository</span><input name="repo" value="${esc(cfg.repo || '')}" placeholder="tuonome/tripplanner" autocomplete="off" spellcheck="false"></label>
            <label class="field"><span>Branch</span><input name="branch" value="${esc(cfg.branch || 'main')}" autocomplete="off" spellcheck="false"></label>
          </div>
          <label class="field"><span>Token GitHub</span><input name="token" type="password" value="${esc(cfg.token || '')}" placeholder="github_pat_…" autocomplete="off" spellcheck="false"></label>
          <p class="share-help">Crea un <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">token “fine-grained”</a> con accesso al solo repository del sito e permesso <strong>Contents: Read and write</strong>. Resta salvato solo in questo browser. Senza token puoi comunque scaricare il file e caricarlo a mano nella cartella <code>${SHARE_DIR}/</code> del sito.</p>
          <div class="btn-row">
            <button type="submit" class="btn btn-ghost btn-s">${icon('check')}<span>Salva impostazioni</span></button>
            ${cfg.site ? `<button type="button" class="btn btn-danger btn-s" data-action="forget-publish">${icon('trash')}<span>Dimentica</span></button>` : ''}
          </div>
        </form>
      </details>

      <div class="share-foot">
        <a class="link-btn" href="?vista=condivisa" target="_blank" rel="noopener">Anteprima in sola lettura ${icon('maps')}</a>
        ${sh.id ? `<button type="button" class="link-btn link-danger" data-action="rotate-link" ${busy ? 'disabled' : ''}>Rinnova il link</button>` : ''}
      </div>
    </section>`;
}

function setShareStatus(kind, msg) {
  state.shareStatus = kind ? { kind, msg } : null;
  if (state.view === 'altro') renderView();
}

async function ensureShareIdentity() {
  const sh = (state.trip.share ||= { docs: [] });
  if (!sh.id || !sh.key) { sh.id = newShareId(); sh.key = await newShareKey(); saveTrip({ touch: false }); }
  return sh;
}

async function publish(mode) {
  const cfg = loadPublishSettings();
  if (!cfg?.site) { setShareStatus('error', 'Compila prima l’indirizzo del sito.'); return; }
  try {
    const sh = await ensureShareIdentity();
    setShareStatus('busy', 'Preparo e cifro il viaggio…');
    const bundle = await buildBundle(state.trip, sh.docs || []);
    const text = await encryptBundle(bundle, sh.key);
    if (text.length > MAX_BUNDLE_BYTES) {
      setShareStatus('error', `Il viaggio cifrato pesa ${formatSize(text.length)}: troppo per la pubblicazione. Togli qualche documento dalla selezione.`);
      return;
    }
    if (mode === 'file') {
      const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
      Object.assign(document.createElement('a'), { href: url, download: `${sh.id}.json` }).click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      sh.publishedAt = bundle.publishedAt; saveTrip({ touch: false });
      setShareStatus('ok', `File pronto: caricalo nella cartella ${SHARE_DIR}/ del sito con il nome ${sh.id}.json. Poi il link qui sopra funziona.`);
      return;
    }
    setShareStatus('busy', `Pubblico su GitHub (${formatSize(text.length)})…`);
    await publishToGitHub(cfg, sh.id, text);
    sh.publishedAt = bundle.publishedAt; saveTrip({ touch: false });
    setShareStatus('ok', 'Pubblicato. Il link funziona tra circa un minuto, il tempo che GitHub Pages aggiorni il sito.');
  } catch (e) {
    setShareStatus('error', e.message || 'Pubblicazione non riuscita.');
  }
}

async function rotateLink() {
  const sh = state.trip.share;
  if (!sh?.id || !confirm('Creare un nuovo link? Quello attuale smetterà di funzionare e dovrai mandare il nuovo ai compagni.')) return;
  const cfg = loadPublishSettings();
  const oldId = sh.id;
  sh.id = newShareId(); sh.key = await newShareKey(); delete sh.publishedAt;
  saveTrip({ touch: false });
  if (cfg?.token && cfg.repo) {
    setShareStatus('busy', 'Ritiro il vecchio link…');
    try { await unpublishFromGitHub(cfg, oldId); setShareStatus('ok', 'Vecchio link ritirato. Pubblica per attivare quello nuovo.'); }
    catch (e) { setShareStatus('error', `Nuovo link creato, ma non sono riuscito a rimuovere il vecchio file: ${e.message}`); }
  } else {
    setShareStatus('ok', `Nuovo link creato. Pubblica per attivarlo e cancella dal sito il vecchio file ${SHARE_DIR}/${oldId}.json.`);
  }
}

/* Search by address with OpenStreetMap (Nominatim): only on request, one search per tap. */
async function geocodeStop(id, btn) {
  const s = currentDay().stops.find((x) => x.id === id);
  if (!s) return;
  const q = (s.address || '').trim();
  if (!q) { toast('Scrivi prima l’indirizzo, poi premi “Trova dall’indirizzo”'); return; }
  if (!navigator.onLine) { toast('Per cercare l’indirizzo serve la rete'); return; }
  btn.disabled = true;
  try {
    const res = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=it&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error();
    const [hit] = await res.json();
    if (!hit) { toast('Indirizzo non trovato: prova a scriverlo in modo più completo, o scegli sulla mappa'); return; }
    s.lat = Number(Number(hit.lat).toFixed(6)); s.lng = Number(Number(hit.lon).toFixed(6));
    saveTrip(); render();
    toast(`Trovato: ${String(hit.display_name).split(',').slice(0, 3).join(',')}`);
  } catch {
    toast('Ricerca non riuscita: riprova tra poco, o scegli sulla mappa');
  } finally { btn.disabled = false; }
}

/* ---------- Interaction ---------- */

function selectStop(id) {
  state.activeStop = id;
  if (state.view !== 'oggi' && state.view !== 'mappa') state.view = 'oggi';
  document.querySelectorAll('.stop[data-active]').forEach((el) => el.removeAttribute('data-active'));
  const el = document.getElementById(`stop-${id}`);
  if (el) {
    el.setAttribute('data-active', '');
    el.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'center' });
  }
  dayMap.setActive(id);
}

let toastTimer;
function toast(msg) {
  const t = $('.toast');
  t.textContent = msg;
  t.classList.add('is-on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-on'), 2200);
}

async function copy(text, label = 'Codice') {
  try { await navigator.clipboard.writeText(text); }
  catch {
    const ta = Object.assign(document.createElement('textarea'), { value: text });
    document.body.append(ta); ta.select(); document.execCommand('copy'); ta.remove();
  }
  toast(label === 'Link' ? 'Link copiato' : `Codice ${text} copiato`);
}

const currentDay = () => state.trip.days[state.dayIndex];
const stopAt = (dayi, id) => state.trip.days[dayi]?.stops.find((s) => s.id === id);
const refocus = (sel) => requestAnimationFrame(() => document.querySelector(sel)?.focus());

/* On exiting Modifica: empty detail rows go away, empty bookings disappear. */
function cleanupBookings() {
  let changed = false;
  state.trip.days.forEach((d) => d.stops.forEach((s) => {
    const b = s.booking;
    if (!b) return;
    const details = (b.details || []).map(([k, v]) => [String(k || '').trim(), String(v || '').trim()]).filter(([k, v]) => k || v);
    if (details.length !== (b.details || []).length) changed = true;
    b.details = details;
    if (!b.type && !b.code && !details.length && !(b.docs || []).length) { s.booking = undefined; changed = true; }
  }));
  if (changed) saveTrip();
}

/* Removes from IndexedDB the documents no booking references any more. */
async function gcDocs() {
  try {
    const all = [state.trip, ...listTrips()];
    const used = new Set(all.flatMap((t) => t.days.flatMap((d) => d.stops.flatMap((s) => (s.booking?.docs || []).map((x) => x.id)))));
    const ids = await allDocIds();
    await deleteDocs(ids.filter((x) => !used.has(x)));
  } catch { /* cleanup only: an error here loses nothing */ }
}
const findStop = (id) => currentDay().stops.findIndex((s) => s.id === id);

app.addEventListener('click', (e) => {
  const b = e.target.closest('[data-action], [data-view], [data-day]');
  if (!b) return;
  if (b.dataset.view) {
    state.view = b.dataset.view;
    // In the shared link the "#" fragment holds the key: never overwrite it.
    if (!SHARED) history.replaceState(null, '', `#${state.view}`);
    render();
    if (state.view === 'mappa') dayMap.refresh();
    $('#view').focus({ preventScroll: true });
    window.scrollTo({ top: 0 });
    $('.pane').scrollTop = 0; // on desktop the panel scrolls on its own
    return;
  }
  if (b.dataset.day && !b.dataset.action) {
    state.dayIndex = Number(b.dataset.day); state.activeStop = null; state.openBookings.clear();
    if (state.view !== 'mappa') state.view = 'oggi';
    render(); return;
  }
  const a = b.dataset.action, id = b.dataset.id;
  switch (a) {
    case 'go-today': state.dayIndex = tripPhase().index; state.activeStop = null; render(); break;
    case 'edit-start': state.editing = true; if (state.view !== 'prenotazioni') state.view = 'oggi'; render(); break;
    case 'edit-done': state.newCityFor = null; state.formError = null; if (state.picking) { dayMap.cancelPick(); state.picking = null; } cleanupBookings(); state.editing = false; render(); toast('Modifiche salvate'); gcDocs(); break;
    case 'add-booking': {
      const s = stopAt(Number(b.dataset.dayi), id);
      if (!s) return;
      s.booking = { type: DEFAULT_BK_TYPE[s.kind] || '', code: '', details: [], docs: [] };
      saveTrip(); render();
      refocus(`.bk-edit[data-id="${id}"] input[name="bkCode"]`);
      break;
    }
    case 'remove-booking': {
      const fs = b.closest('.bk-edit'), s = stopAt(Number(fs.dataset.dayi), fs.dataset.id);
      const prev = s.booking;
      s.booking = undefined; saveTrip(); render();
      toastUndo('Prenotazione rimossa', () => { s.booking = prev; saveTrip(); render(); });
      break;
    }
    case 'add-detail': {
      const fs = b.closest('.bk-edit'), s = stopAt(Number(fs.dataset.dayi), fs.dataset.id);
      (s.booking.details ||= []).push(['', '']); saveTrip(); render();
      requestAnimationFrame(() => {
        const inputs = document.querySelectorAll(`.bk-edit[data-id="${s.id}"] input[name="dk"]`);
        inputs[inputs.length - 1]?.focus();
      });
      break;
    }
    case 'remove-detail': {
      const fs = b.closest('.bk-edit'), s = stopAt(Number(fs.dataset.dayi), fs.dataset.id);
      s.booking.details.splice(Number(b.dataset.i), 1); saveTrip(); render();
      refocus(`.bk-edit[data-id="${s.id}"] [data-action="add-detail"]`);
      break;
    }
    case 'remove-doc': {
      const fs = b.closest('.bk-edit'), s = stopAt(Number(fs.dataset.dayi), fs.dataset.id);
      const idx = s.booking.docs.findIndex((d) => d.id === b.dataset.doc);
      const [removed] = s.booking.docs.splice(idx, 1);
      saveTrip(); render();
      toastUndo(`“${removed.name}” rimosso`, () => { s.booking.docs.splice(idx, 0, removed); saveTrip(); render(); });
      break;
    }
    case 'focus-stop': selectStop(id); break;
    case 'toggle-booking':
      if (state.openBookings.has(id)) state.openBookings.delete(id); else state.openBookings.add(id);
      { const box = b.closest('.booking'); const open = state.openBookings.has(id);
        box.classList.toggle('is-open', open); b.setAttribute('aria-expanded', open); box.querySelector('.booking-more').hidden = !open; }
      break;
    case 'copy': copy(b.dataset.code, b.dataset.label); break;
    case 'goto-stop': state.dayIndex = Number(b.dataset.day); state.view = 'oggi'; state.openBookings.add(id); render(); selectStop(id); break;
    case 'add-stop': {
      if (READ_ONLY) return;
      state.editing = true;
      const stops = currentDay().stops;
      const last = stops[stops.length - 1];
      const t = last ? Math.min(toMinutes(last.time) + 120, 23 * 60) : 9 * 60;
      const newId = `s${Date.now().toString(36)}`;
      stops.push({ id: newId, time: `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`, name: '', kind: 'place', address: '' });
      saveTrip(); render();
      $(`.stop-form[data-id="${newId}"] input[name="name"]`)?.focus();
      break;
    }
    case 'move-up': case 'move-down': {
      const stops = currentDay().stops, i = findStop(id), j = a === 'move-up' ? i - 1 : i + 1;
      if (j < 0 || j >= stops.length) return;
      [stops[i], stops[j]] = [stops[j], stops[i]];
      saveTrip(); render();
      $(`[data-action="${a}"][data-id="${id}"]`)?.focus();
      break;
    }
    case 'delete-stop': {
      const stops = currentDay().stops, i = findStop(id);
      const name = stops[i].name || 'Tappa senza nome';
      const [removed] = stops.splice(i, 1);
      saveTrip(); render();
      toastUndo(`“${name}” eliminata`, () => { currentDay().stops.splice(i, 0, removed); saveTrip(); render(); });
      break;
    }
    case 'export': exportTrip(state.trip); break;
    case 'edit-stop': {
      state.editing = true; state.view = 'oggi'; render();
      requestAnimationFrame(() => {
        const form = document.querySelector(`.stop-form[data-id="${id}"]`);
        form?.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        (form?.querySelector('[data-action="add-booking"]') || form?.querySelector('input[name="bkLink"]'))?.focus({ preventScroll: true });
      });
      break;
    }
    case 'geocode': geocodeStop(id, b); break;
    case 'pick-map': {
      if (state.picking === id) { dayMap.cancelPick(); state.picking = null; render(); break; }
      const started = dayMap.pick((lat, lng) => {
        const s = currentDay().stops.find((x) => x.id === id);
        state.picking = null;
        if (s) { s.lat = Math.round(lat * 1e6) / 1e6; s.lng = Math.round(lng * 1e6) / 1e6; saveTrip(); }
        render();
        toast('Posizione salvata');
        requestAnimationFrame(() => document.querySelector(`.pos-edit[data-id="${id}"]`)?.scrollIntoView({ block: 'center' }));
      });
      if (!started) { toast('Per scegliere sulla mappa serve la rete: incolla un link di Google Maps o le coordinate'); break; }
      state.picking = id; render();
      if (!matchMedia(WIDE_QUERY).matches) window.scrollTo({ top: 0, behavior: 'smooth' });
      break;
    }
    case 'pick-cancel': dayMap.cancelPick(); state.picking = null; render(); break;
    case 'clear-pos': {
      const s = currentDay().stops.find((x) => x.id === id);
      if (!s) break;
      const prev = { lat: s.lat, lng: s.lng };
      delete s.lat; delete s.lng; saveTrip(); render();
      toastUndo('Tolta dalla mappa', () => { Object.assign(s, prev); saveTrip(); render(); });
      break;
    }
    case 'map-expand':
      state.view = state.view === 'mappa' ? 'oggi' : 'mappa';
      render(); dayMap.refresh(); window.scrollTo({ top: 0 });
      break;
    case 'ov-focus': {
      state.ovFocus = b.dataset.key || null;
      renderView();
      dayMap.focus(state.ovFocus ? overviewModel().focusIds(state.ovFocus) : []);
      break;
    }
    case 'ov-open':
      state.dayIndex = Number(b.dataset.day); state.view = 'oggi'; state.ovFocus = null; state.activeStop = null; state.openBookings.clear();
      if (!SHARED) history.replaceState(null, '', '#oggi');
      render(); $('.pane').scrollTop = 0; window.scrollTo({ top: 0 });
      break;
    case 'import-open': openImportPicker(); break;
    case 'go-trips': goToTrips(); break;
    case 'new-trip':
      state.creating = true; state.formError = null; state.draft = {}; render();
      requestAnimationFrame(() => { $('.new-trip')?.scrollIntoView({ block: 'start' }); $('.new-trip input[name="title"]')?.focus(); });
      break;
    case 'new-trip-cancel': state.creating = false; state.formError = null; state.draft = {}; render(); break;
    case 'new-city-cancel': state.newCityFor = null; state.formError = null; state.draft = {}; render(); break;
    case 'day-add-after': {
      const t = state.trip, i = state.dayIndex;
      if (t.days.length >= MAX_DAYS) { toast(`Un viaggio può durare al massimo ${MAX_DAYS} giorni`); break; }
      t.days.splice(i + 1, 0, { date: '', city: t.days[i].city, stops: [] });
      reflowDates(t);
      state.dayIndex = i + 1; state.activeStop = null;
      saveTrip(); render();
      toast(`Aggiunto il giorno ${i + 2}`);
      break;
    }
    case 'day-delete': {
      const t = state.trip, i = state.dayIndex;
      if (t.days.length <= 1) break;
      const start = t.days[0].date;
      const [removed] = t.days.splice(i, 1);
      reflowDates(t, i === 0 ? isoAdd(start, 1) : start);
      state.dayIndex = Math.min(i, t.days.length - 1); state.activeStop = null;
      saveTrip(); render();
      toastUndo(`Giorno ${i + 1} eliminato${removed.stops.length ? ` (${removed.stops.length} tappe)` : ''}`, () => {
        t.days.splice(i, 0, removed); reflowDates(t, start); state.dayIndex = i; saveTrip(); render();
      });
      break;
    }
    case 'open-trip': openTrip(id); break;
    case 'trip-export': {
      const t = getTrip(id);
      if (t) exportTrip(t);
      break;
    }
    case 'trip-delete': {
      const t = getTrip(id);
      if (!t) break;
      const removed = removeTrip(id);
      if (state.trip.id === id) state.trip = getTrip(activeTripId()) || listTrips()[0] || state.trip;
      render();
      toastUndo(`“${t.title || 'Viaggio'}” eliminato`, () => { restoreTrip(removed); render(); });
      setTimeout(gcDocs, 6000); // after the time to undo
      break;
    }
    case 'add-default':
      addDefault(defaultTrip); state.flashTrip = 'default-portogallo'; render();
      break;
    case 'publish': publish('github'); break;
    case 'publish-file': publish('file'); break;
    case 'rotate-link': rotateLink(); break;
    case 'forget-publish':
      if (confirm('Dimenticare le impostazioni di pubblicazione e il token su questo browser? Il link già pubblicato continua a funzionare.')) {
        savePublishSettings(null); setShareStatus(null);
      }
      break;
    case 'shared-retry': state.shared.status = 'loading'; render(); loadShared(); break;
    default: break;
  }
});

function toastUndo(msg, undo) {
  const t = $('.toast');
  t.innerHTML = `<span>${esc(msg)}</span><button type="button" class="toast-btn">Annulla</button>`;
  t.classList.add('is-on');
  $('.toast-btn', t).addEventListener('click', () => { undo(); t.classList.remove('is-on'); }, { once: true });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('is-on'), 5000);
}

app.addEventListener('input', (e) => {
  if (e.target.type === 'file') return;
  const fs = e.target.closest('.bk-edit');
  if (fs) {
    const s = stopAt(Number(fs.dataset.dayi), fs.dataset.id);
    if (!s?.booking) return;
    const vals = (n) => [...fs.querySelectorAll(`[name="${n}"]`)].map((x) => x.value);
    const ks = vals('dk'), vs = vals('dv');
    Object.assign(s.booking, { type: vals('bkType')[0].trim(), code: vals('bkCode')[0].trim(), link: (vals('bkLink')[0] || '').trim() || undefined, details: ks.map((k, i) => [k, vs[i]]) });
    saveTrip();
    return;
  }
  const form = e.target.closest('.stop-form');
  if (!form) return;
  const s = currentDay().stops[findStop(form.dataset.id)];
  const v = Object.fromEntries(new FormData(form));
  Object.assign(s, { time: v.time || s.time, kind: v.kind, name: v.name.trim(), address: v.address.trim(), note: v.note.trim() || undefined });
  if ('mode' in v) s.transfer = v.mode ? { mode: v.mode, minutes: Number(v.minutes) || 0, label: v.line?.trim() || undefined } : undefined;
  saveTrip();
});

app.addEventListener('submit', (e) => {
  if (e.target.closest('.new-trip')) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    const res = createTripFrom(v);
    if (typeof res === 'string') { state.formError = res; state.draft = v; render(); $('.new-trip .form-error')?.scrollIntoView({ block: 'nearest' }); return; }
    let id;
    try { id = addTrip(res.trip); } catch { state.formError = 'Impossibile salvare: spazio del browser esaurito.'; render(); return; }
    state.creating = false; state.formError = null; state.draft = {};
    openTrip(id);
    state.view = 'oggi'; state.editing = true; state.dayIndex = 0;
    history.replaceState({ trip: id }, '', '#oggi');
    render();
    toast(`“${res.trip.title}” creato: aggiungi le tappe del giorno 1`);
    locateCity(id, res.trip.cities[0].id);
    return;
  }
  if (e.target.closest('.new-city')) {
    e.preventDefault();
    const v = Object.fromEntries(new FormData(e.target));
    const name = (v.city || '').trim(), tz = (v.tz || '').trim();
    if (!name) { state.formError = 'Scrivi il nome della città.'; state.draft = v; render(); return; }
    if (!tzOk(tz)) { state.formError = 'Fuso orario non riconosciuto: sceglilo dall’elenco.'; state.draft = v; render(); return; }
    const c = { id: newCityId(), name, country: '', tz };
    state.trip.cities.push(c);
    state.trip.days[state.newCityFor ?? state.dayIndex].city = c.id;
    state.newCityFor = null; state.formError = null; state.draft = {};
    saveTrip(); render();
    toast(`${name} aggiunta al giorno ${state.dayIndex + 1}`);
    locateCity(state.trip.id, c.id);
    return;
  }
  if (e.target.closest('.trip-meta-form')) { e.preventDefault(); return; }
  const form = e.target.closest('.share-form');
  if (!form) return;
  e.preventDefault();
  const v = Object.fromEntries(new FormData(form));
  const site = v.site.trim(), repo = v.repo.trim().replace(/^https:\/\/github\.com\//, '').replace(/\.git$/, '').replace(/\/$/, '');
  if (!/^https:\/\/[^\s/]+\.[^\s]+/.test(site)) { setShareStatus('error', 'L’indirizzo del sito deve iniziare con https:// (es. https://tuonome.github.io/tripplanner/).'); return; }
  if (repo && !/^[\w.-]+\/[\w.-]+$/.test(repo)) { setShareStatus('error', 'Il repository va scritto come “utente/nome”, es. tuonome/tripplanner.'); return; }
  if (v.token.trim() && !repo) { setShareStatus('error', 'Con il token serve anche il repository.'); return; }
  savePublishSettings({ site: site.endsWith('/') ? site : `${site}/`, repo, branch: v.branch.trim() || 'main', token: v.token.trim() });
  setShareStatus('ok', v.token.trim() ? 'Impostazioni salvate. Ora puoi pubblicare il link.' : 'Impostazioni salvate. Senza token: scarica il file e caricalo a mano sul sito.');
});

app.addEventListener('change', async (e) => {
  if (e.target.dataset.action === 'day-city') {
    if (e.target.value === '__new') { state.newCityFor = state.dayIndex; state.formError = null; render(); requestAnimationFrame(() => $('.new-city input[name="city"]')?.focus()); return; }
    state.trip.days[state.dayIndex].city = e.target.value;
    state.newCityFor = null;
    saveTrip(); render();
    return;
  }
  if (e.target.closest('.trip-meta-form')) {
    const t = state.trip;
    if (e.target.name === 'title') {
      const v = e.target.value.trim();
      if (!v) { e.target.value = t.title; toast('Il nome non può essere vuoto'); return; }
      t.title = v; saveTrip(); render(); toast('Nome aggiornato');
    } else if (e.target.name === 'start' && /^\d{4}-\d{2}-\d{2}$/.test(e.target.value)) {
      reflowDates(t, e.target.value); saveTrip(); state.dayIndex = Math.min(state.dayIndex, t.days.length - 1); render();
      toast(`Il viaggio ora va dal ${dayMonth(t.days[0].date)} al ${dayMonth(t.days[t.days.length - 1].date)}`);
    }
    return;
  }
  if (e.target.name === 'pos') {
    const form = e.target.closest('.stop-form');
    const s = form && currentDay().stops.find((x) => x.id === form.dataset.id);
    const text = e.target.value.trim();
    if (!s || !text) return;
    const p = parsePosition(text);
    if (!p) {
      toast(/goo\.gl|maps\.app/.test(text)
        ? 'I link brevi di Google Maps non contengono le coordinate: apri il link e copia l’indirizzo completo, oppure usa “Scegli sulla mappa”'
        : 'Non trovo le coordinate in questo testo: incolla un link di Google Maps o “latitudine, longitudine”');
      return;
    }
    Object.assign(s, p); saveTrip(); render(); toast('Posizione salvata');
    return;
  }
  if (e.target.dataset.action === 'share-doc') {
    const sh = (state.trip.share ||= { docs: [] });
    const set = new Set(sh.docs || []);
    if (e.target.checked) set.add(e.target.value); else set.delete(e.target.value);
    sh.docs = [...set];
    saveTrip({ touch: false });
    return;
  }
  if (e.target.dataset.action === 'attach-doc') {
    const input = e.target;
    const s = stopAt(Number(input.dataset.dayi), input.dataset.id);
    const files = [...input.files];
    input.value = '';
    if (!s?.booking || !files.length) return;
    let added = 0;
    for (const f of files) {
      if (!(f.type === 'application/pdf' || f.type.startsWith('image/'))) { toast(`${f.name}: si possono allegare solo PDF e immagini`); continue; }
      if (f.size > MAX_BYTES) { toast(`${f.name} supera i 15 MB`); continue; }
      try {
        (s.booking.docs ||= []).push(await putDoc(f));
        added++;
      } catch {
        toast('Impossibile salvare il documento: spazio del browser esaurito o archivio non disponibile');
        break;
      }
    }
    if (added) {
      saveTrip(); render();
      toast(added === 1 ? 'Documento allegato' : `${added} documenti allegati`);
      refocus(`.bk-edit[data-id="${s.id}"] .attach`);
    }
    return;
  }
});

/* ---------- Trip import ----------
   A fixed input (never re-rendered) with its own listener: the chosen file can never get lost.
   It also works by dropping the file on the page. */
const importInput = $('#import-input');

function openImportPicker() {
  importInput.value = ''; // the same file can be picked twice in a row
  importInput.click();
}

async function importTripFile(file) {
  if (!file) return;
  if (READ_ONLY) { toast('In sola lettura non si può importare un viaggio'); return; }
  console.info(`[TripPlanner ${APP_VERSION}] importo`, file.name, file.size, 'byte');
  toast(`Leggo “${file.name}”…`);
  let text;
  try { text = await file.text(); } catch (e) {
    console.error('[TripPlanner] lettura del file non riuscita', e);
    toast('Non riesco a leggere il file. Riprova a sceglierlo.'); return;
  }
  let t;
  try { t = JSON.parse(text.replace(/^\uFEFF/, '')); } catch (e) {
    console.error('[TripPlanner] JSON non valido', e);
    toast(`“${file.name}” non è un file JSON valido`); return;
  }
  if (!t || !Array.isArray(t.days) || !Array.isArray(t.cities)) {
    toast(`“${file.name}” non contiene un viaggio di TripPlanner (mancano giorni o città)`); return;
  }
  let newId;
  try { newId = addTrip({ ...t, edited: true }); } catch {
    toast('Impossibile salvare il viaggio: spazio del browser esaurito'); return;
  }
  goToTrips({ flash: newId });
  toast(`Viaggio aggiunto: ${t.title || file.name} (${t.days.length} giorni)`);
  console.info('[TripPlanner] viaggio importato:', t.title, t.days.length, 'giorni');
}

importInput.addEventListener('change', () => importTripFile(importInput.files[0]));

// Drag and drop: drop a .json on the page
if (!READ_ONLY) {
  const overlay = $('.drop-overlay');
  let depth = 0;
  const hasFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
  window.addEventListener('dragenter', (e) => { if (!hasFiles(e)) return; depth++; overlay.hidden = false; });
  window.addEventListener('dragleave', () => { depth = Math.max(0, depth - 1); if (!depth) overlay.hidden = true; });
  window.addEventListener('dragover', (e) => { if (hasFiles(e)) e.preventDefault(); });
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault(); depth = 0; overlay.hidden = true;
    const file = [...e.dataTransfer.files].find((f) => /\.json$/i.test(f.name) || f.type === 'application/json');
    if (file) importTripFile(file); else toast('Trascina un file .json esportato da TripPlanner');
  });
}

/* ---------- New trip and editing of days/cities ---------- */

const MAX_DAYS = 60;
const deviceTz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Rome'; } catch { return 'Europe/Rome'; } };
let tzListCache = null;
function tzList() {
  if (!tzListCache) {
    try { tzListCache = Intl.supportedValuesOf('timeZone'); }
    catch { tzListCache = ['Europe/Rome', 'Europe/Lisbon', 'Europe/London', 'Europe/Paris', 'Europe/Madrid', 'Europe/Berlin', 'Europe/Athens', 'America/New_York', 'America/Los_Angeles', 'Asia/Tokyo', 'Asia/Bangkok', 'Australia/Sydney']; }
    if (!tzListCache.includes('UTC')) tzListCache = [...tzListCache, 'UTC'];
  }
  return tzListCache;
}
const tzOk = (tz) => tzList().includes(tz);
const isoAdd = (iso, n) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
const newCityId = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

function tzDatalist() {
  return `<datalist id="tz-list">${tzList().map((z) => `<option value="${z}">`).join('')}</datalist>`;
}

function newTripForm() {
  const today = new Date().toISOString().slice(0, 10);
  const d = state.draft || {};
  return `
    <form class="new-trip" novalidate aria-labelledby="new-trip-h">
      <h2 id="new-trip-h">Nuovo viaggio</h2>
      <label class="field"><span>Nome del viaggio</span><input name="title" required placeholder="Es. Estate in Grecia" autocomplete="off" value="${esc(d.title || '')}"></label>
      <div class="row row-2">
        <label class="field"><span>Dal</span><input name="start" type="date" required value="${esc(d.start || today)}"></label>
        <label class="field"><span>Al</span><input name="end" type="date" required value="${esc(d.end || isoAdd(today, 6))}"></label>
      </div>
      <div class="row row-2">
        <label class="field"><span>Prima città</span><input name="city" required placeholder="Es. Atene" autocomplete="off" value="${esc(d.city || '')}"></label>
        <label class="field"><span>Fuso orario</span><input name="tz" list="tz-list" value="${esc(d.tz || deviceTz())}" autocomplete="off" spellcheck="false"></label>
      </div>
      ${tzDatalist()}
      <p class="share-meta">Tutti i giorni partono in questa città: altre città, giorni e tappe li aggiungi poi da Modifica.</p>
      <p class="form-error" role="alert">${state.formError ? `${icon('offline')}<span>${esc(state.formError)}</span>` : ''}</p>
      <div class="new-trip-actions">
        <button type="button" class="link-btn" data-action="new-trip-cancel">Annulla</button>
        <button type="submit" class="btn btn-primary">${icon('check')}<span>Crea viaggio</span></button>
      </div>
    </form>`;
}

function createTripFrom(v) {
  const title = (v.title || '').trim(), city = (v.city || '').trim(), tz = (v.tz || '').trim();
  if (!title) return 'Dai un nome al viaggio.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.start || '') || !/^\d{4}-\d{2}-\d{2}$/.test(v.end || '')) return 'Indica le date di inizio e di fine.';
  const n = daysBetween(v.start, v.end) + 1;
  if (n < 1) return 'La data di fine deve essere uguale o successiva a quella di inizio.';
  if (n > MAX_DAYS) return `Un viaggio può durare al massimo ${MAX_DAYS} giorni.`;
  if (!city) return 'Indica la prima città.';
  if (!tzOk(tz)) return 'Fuso orario non riconosciuto: sceglilo dall’elenco (es. Europe/Rome).';
  const cid = newCityId();
  const trip = {
    title,
    cities: [{ id: cid, name: city, country: '', tz }],
    days: Array.from({ length: n }, (_, i) => ({ date: isoAdd(v.start, i), city: cid, stops: [] })),
    edited: true,
    createdAt: new Date().toISOString(),
  };
  return { trip };
}

/* Consecutive dates starting from the first day: after adding/removing days. */
function reflowDates(t, start = t.days[0]?.date) {
  if (!start) return;
  t.days.forEach((d, i) => { d.date = isoAdd(start, i); });
}

function dayEditor(day) {
  const t = state.trip;
  const i = state.dayIndex;
  const adding = state.newCityFor === i;
  return `
    <div class="day-edit">
      <div class="day-edit-row">
        <label class="field"><span>Città del giorno ${i + 1}</span>
          <select data-action="day-city">
            ${t.cities.map((c) => `<option value="${esc(c.id)}"${c.id === day.city ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}
            <option value="__new"${adding ? ' selected' : ''}>+ Nuova città…</option>
          </select>
        </label>
      </div>
      ${adding ? `
      <form class="new-city" novalidate>
        <div class="row row-2">
          <label class="field"><span>Nome della città</span><input name="city" required autocomplete="off" placeholder="Es. Porto" value="${esc(state.draft?.city || '')}"></label>
          <label class="field"><span>Fuso orario</span><input name="tz" list="tz-list" value="${esc(state.draft?.tz || cityOf(day).tz || deviceTz())}" autocomplete="off" spellcheck="false"></label>
        </div>
        ${tzDatalist()}
        <p class="form-error" role="alert">${state.formError ? `${icon('offline')}<span>${esc(state.formError)}</span>` : ''}</p>
        <div class="new-trip-actions">
          <button type="button" class="link-btn" data-action="new-city-cancel">Annulla</button>
          <button type="submit" class="btn btn-primary btn-s">${icon('check')}<span>Aggiungi città</span></button>
        </div>
      </form>` : ''}
      <div class="btn-row">
        <button type="button" class="btn btn-ghost btn-s" data-action="day-add-after">${icon('plus')}<span>Aggiungi un giorno dopo</span></button>
        ${t.days.length > 1 ? `<button type="button" class="btn btn-danger btn-s" data-action="day-delete">${icon('trash')}<span>Elimina questo giorno</span></button>` : ''}
      </div>
    </div>`;
}

/* ---------- Trips panel ---------- */

const fmtTripDay = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

function tripSummary(t) {
  const days = t.days || [];
  const first = days[0], last = days[days.length - 1];
  const tz = t.cities?.[0]?.tz || 'UTC';
  const today = TODAY_OVERRIDE || todayIn(tz);
  let status = 'empty', toGo = 0;
  if (first) {
    if (today < first.date) { status = 'before'; toGo = daysBetween(today, first.date); }
    else if (today > last.date) status = 'after';
    else status = 'during';
  }
  // stages: runs of consecutive days in the same city
  const stages = [];
  days.forEach((d) => { if (!stages.length || stages[stages.length - 1] !== d.city) stages.push(d.city); });
  const name = (id) => t.cities.find((c) => c.id === id)?.name || '';
  const places = days.reduce((n, d) => n + d.stops.filter((x) => typeof x.lat === 'number').length, 0);
  let range = '';
  if (first) {
    const a = new Date(`${first.date}T00:00:00Z`), b = new Date(`${last.date}T00:00:00Z`);
    range = first.date === last.date ? fmtTripDay.format(a)
      : a.getUTCMonth() === b.getUTCMonth() && a.getUTCFullYear() === b.getUTCFullYear()
      ? `${a.getUTCDate()}–${fmtTripDay.format(b)}`
      : `${fmtTripDay.format(a).replace(/ \d{4}$/, a.getUTCFullYear() === b.getUTCFullYear() ? '' : ` ${a.getUTCFullYear()}`)} – ${fmtTripDay.format(b)}`;
  }
  const route = stages.length > 1 ? `${name(stages[0])} → ${name(stages[stages.length - 1])}` : name(stages[0]);
  return { status, toGo, range, route, stages: stages.length, places, days: days.length, first: first?.date || '' };
}

/* Thumbnail: the shape of the route, drawn from the coordinates of the places. */
function tripThumb(t) {
  const pts = t.days.flatMap((d) => d.stops).filter((x) => typeof x.lat === 'number' && !x.arrive);
  if (pts.length < 2) return `<span class="trip-thumb is-empty" aria-hidden="true">${icon('route')}</span>`;
  const k = Math.cos((pts.reduce((a, p) => a + p.lat, 0) / pts.length) * Math.PI / 180);
  const xs = pts.map((p) => p.lng * k), ys = pts.map((p) => -p.lat);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const S = 52, pad = 6, span = Math.max(maxX - minX, maxY - minY) || 1e-3, sc = (S - pad * 2) / span;
  const ox = pad + ((S - pad * 2) - (maxX - minX) * sc) / 2, oy = pad + ((S - pad * 2) - (maxY - minY) * sc) / 2;
  const c = pts.map((p, i) => [ox + (xs[i] - minX) * sc, oy + (ys[i] - minY) * sc]);
  const d = c.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
  const [sx, sy] = c[0], [ex, ey] = c[c.length - 1];
  return `<svg class="trip-thumb" viewBox="0 0 ${S} ${S}" aria-hidden="true"><path d="${d}"/><circle class="a" cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="3.2"/><circle class="b" cx="${ex.toFixed(1)}" cy="${ey.toFixed(1)}" r="3.2"/></svg>`;
}

function renderTripsScreen() {
  const trips = listTrips().map((t) => ({ t, s: tripSummary(t) }));
  const rank = { during: 0, before: 1, after: 2, empty: 3 };
  trips.sort((x, y) => rank[x.s.status] - rank[y.s.status]
    || (x.s.status === 'after' ? y.s.first.localeCompare(x.s.first) : x.s.first.localeCompare(y.s.first)));
  $('.trip-bar').innerHTML = `
    <div class="trip-id">
      <p class="trip-title">TripPlanner</p>
      <p class="trip-range">${trips.length} ${trips.length === 1 ? 'viaggio' : 'viaggi'} su questo dispositivo</p>
    </div>
    <button type="button" class="btn btn-primary" data-action="new-trip" ${state.creating ? 'hidden' : ''}>${icon('plus')}<span>Nuovo viaggio</span></button>`;
  const statusText = (s) => ({ during: 'In corso', before: s.toGo === 1 ? 'Domani' : `Tra ${s.toGo} giorni`, after: 'Concluso', empty: 'Senza giorni' }[s.status]);
  $('#view').innerHTML = `
    <header class="day-head trips-head">
      <h1>I tuoi viaggi</h1>
      <p class="day-summary">Tocca un viaggio per aprirlo. Ogni importazione aggiunge un viaggio, senza toccare gli altri.</p>
    </header>
    ${state.creating ? newTripForm() : ''}
    ${trips.length ? `<ul class="trip-list">${trips.map(({ t, s }) => `
      <li class="trip-card${state.flashTrip === t.id ? ' is-new' : ''}${s.status === 'during' ? ' is-now' : ''}">
        <button type="button" class="trip-open" data-action="open-trip" data-id="${esc(t.id)}">
          ${tripThumb(t)}
          <span class="trip-card-body">
            <span class="trip-card-title">${esc(t.title || 'Viaggio senza titolo')}</span>
            <span class="trip-card-meta"><span class="pill pill-${s.status === 'during' ? 'now' : s.status === 'before' ? 'next' : 'past'}">${esc(statusText(s))}</span>${esc(s.range)}${s.range ? ' · ' : ''}${s.days} ${s.days === 1 ? 'giorno' : 'giorni'}</span>
            <span class="trip-card-route">${esc(s.route)}${s.stages > 1 ? ` · ${s.stages} tappe` : ''}${s.places ? ` · ${s.places} luoghi` : ''}</span>
          </span>
          ${icon('chevron', 'trip-card-go')}
        </button>
        <div class="trip-card-actions">
          <button type="button" class="icon-btn" data-action="trip-export" data-id="${esc(t.id)}" aria-label="Esporta “${esc(t.title)}”">${icon('download')}</button>
          <button type="button" class="icon-btn" data-action="trip-delete" data-id="${esc(t.id)}" aria-label="Elimina “${esc(t.title)}”">${icon('trash')}</button>
        </div>
      </li>`).join('')}</ul>` : `<div class="empty"><h2>Nessun viaggio</h2><p>Importa un file .json esportato da TripPlanner per iniziare.</p></div>`}
    <button type="button" class="trip-import" data-action="import-open">
      ${icon('upload')}
      <span><strong>Importa un viaggio</strong><span>Scegli un file .json, oppure trascinalo qui</span></span>
    </button>
    ${!hasDefault() ? `<button type="button" class="link-btn trips-restore" data-action="add-default">${icon('plus')}<span>Aggiungi di nuovo “Portogallo in agosto”</span></button>` : ''}`;
  if (state.flashTrip) {
    const el = document.querySelector('.trip-card.is-new');
    el?.scrollIntoView({ block: 'center' });
    state.flashTrip = null;
  }
}

function exportTrip(t) {
  const blob = new Blob([JSON.stringify(t, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  Object.assign(document.createElement('a'), { href: url, download: `${String(t.title || 'viaggio').replace(/\W+/g, '-').toLowerCase()}.json` }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  if (t.days.some((d) => d.stops.some((x) => x.booking?.docs?.length))) toast('Esportato. I documenti allegati restano su questo dispositivo.');
}

function openTrip(id) {
  const t = getTrip(id);
  if (!t) { toast('Viaggio non trovato'); render(); return; }
  state.trip = t; setActive(id);
  Object.assign(state, { screen: 'trip', editing: false, activeStop: null, ovFocus: null, shareStatus: null, picking: null });
  state.openBookings.clear();
  state.dayIndex = tripPhase().index;
  state.view = tripPhase().phase === 'during' ? 'oggi' : 'panoramica';
  history.pushState({ trip: id }, '', `#${state.view}`); // the "back" button returns to the panel
  render(); dayMap.refresh();
  $('.pane').scrollTop = 0; window.scrollTo({ top: 0 });
}

function goToTrips({ flash = null } = {}) {
  if (state.editing) { if (state.picking) { dayMap.cancelPick(); state.picking = null; } cleanupBookings(); state.editing = false; }
  state.screen = 'trips'; state.flashTrip = flash;
  history.replaceState(null, '', location.pathname + location.search);
  render();
  $('.pane').scrollTop = 0; window.scrollTo({ top: 0 });
}

// "Back" button of the browser/phone: from the trip to the panel and vice versa
window.addEventListener('popstate', () => {
  if (READ_ONLY) return;
  const h = location.hash.slice(1);
  if (!h && state.screen === 'trip') goToTrips();
  else if (VIEWS.includes(h) && state.screen === 'trips') openTrip(activeTripId() || listTrips()[0]?.id);
});

/* ---------- Start ---------- */

render();
if (state.view === 'oggi') {
  const d = currentDay();
  const next = d && annotate(d).stops.find((s) => s.st === 'next' || s.st === 'now');
  if (next && tripPhase().phase === 'during') requestAnimationFrame(() => document.getElementById(`stop-${next.id}`)?.scrollIntoView({ block: 'nearest' }));
}

if (SHARED) loadShared();

/* ?importa=viaggi/file.json: imports a trip from a file on the same site, without the file picker. */
async function importFromUrl(path) {
  const clean = () => history.replaceState(null, '', location.pathname + location.hash);
  if (!/^[\w./-]+\.json$/.test(path) || path.includes('..')) { toast('Indirizzo di importazione non valido'); clean(); return; }
  try {
    const res = await fetch(path, { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status === 404 ? 'File non trovato sul sito' : `Errore ${res.status}`);
    const t = await res.json();
    if (!Array.isArray(t.days) || !Array.isArray(t.cities)) throw new Error('Il file non è un viaggio di TripPlanner');
    clean();
    const newId = addTrip({ ...t, edited: true });
    goToTrips({ flash: newId });
    toast(`Viaggio aggiunto: ${t.title}`);
  } catch (e) {
    clean();
    toast(`Importazione non riuscita: ${e.message}`);
  }
}
if (!SHARED && params.get('importa')) importFromUrl(params.get('importa'));

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
