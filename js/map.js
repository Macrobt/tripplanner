// Trip map: MapLibre GL + OpenFreeMap vector tiles (style in mapstyle.js) when online,
// SVG diagram of the stops offline. Two modes:
//  - day: the stops of one day, blue route (grey for the parts already done);
//  - overview: the whole trip, legs colored by stage and progressive numbers.
import { icon } from './icons.js';
import { loadMapStyle } from './mapstyle.js';
import { routeFor, requestRoutes, onRoutes } from './routes.js';
const BLUE = '#2563EB', GREY = '#9CA3AF';
// Side panel layout (desktop and landscape phone): the same query as the CSS.
export const WIDE_QUERY = '(min-width: 960px), (orientation: landscape) and (min-width: 640px) and (max-height: 600px)';

// Pushes apart points that are too close (positions in px). Returns offsets {dx, dy}.
// maxOff caps the shift, so a pin never strays far from where it really is.
function relax(pts, minSep, maxOff = Infinity) {
  const off = pts.map(() => ({ dx: 0, dy: 0 }));
  for (let it = 0; it < 40; it++) {
    let moved = false;
    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const ax = pts[i].x + off[i].dx, ay = pts[i].y + off[i].dy;
        const bx = pts[j].x + off[j].dx, by = pts[j].y + off[j].dy;
        let vx = bx - ax, vy = by - ay;
        let d = Math.hypot(vx, vy);
        if (d >= minSep) continue;
        if (d < 0.01) { vx = Math.cos(j * 2.4); vy = Math.sin(j * 2.4); d = 1; }
        const push = (minSep - d) / 2;
        off[i].dx -= (vx / d) * push; off[i].dy -= (vy / d) * push;
        off[j].dx += (vx / d) * push; off[j].dy += (vy / d) * push;
        moved = true;
      }
    }
    if (!moved) break;
  }
  if (maxOff !== Infinity) {
    off.forEach((o) => {
      const m = Math.hypot(o.dx, o.dy);
      if (m > maxOff) { o.dx *= maxOff / m; o.dy *= maxOff / m; }
    });
  }
  return off;
}

// Legs of the day: grey up to the current stop, then blue.
function dayLegs(points) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) {
    const done = points[i + 1].st === 'done' || points[i + 1].st === 'now';
    out.push({ a: points[i], b: points[i + 1], color: done ? GREY : BLUE, dash: false });
  }
  return out;
}

const pinClass = (p, activeId, small) => `pin${small ? ' pin-sm' : ''}${p.alt ? ' pin-alt' : ''}${p.st === 'done' ? ' is-done' : ''}${p.st === 'now' ? ' is-now' : ''}${p.id === activeId ? ' is-active' : ''}`;
const pinStyle = (p) => (p.color ? ` style="--pin:${p.color};--pin-ink:${p.ink || '#FFFFFF'}"` : '');

export function createDayMap(root, { onSelect } = {}) {
  root.classList.add('daymap');
  root.innerHTML = `
    <div class="daymap-live" hidden></div>
    <div class="daymap-schema" hidden></div>
    <p class="daymap-status" hidden role="status"></p>`;
  const live = root.querySelector('.daymap-live');
  const schema = root.querySelector('.daymap-schema');
  const status = root.querySelector('.daymap-status');

  let map = null, markers = new Map();
  let mapReady = null; // promise resolved when the style is loaded
  let mode = 'day';
  let points = [];
  let ovLegs = [];
  let fallback = null; // center of the city when the day has no stops with a position
  let activeId = null;
  let tilesFailed = false;
  let pickCb = null; // placement: the next tap on the map chooses the position

  const overview = () => mode === 'overview';
  const currentLegs = () => (overview() ? ovLegs : dayLegs(points));
  const sep = () => (overview() ? { min: 24, max: 14 } : { min: 32, max: Infinity });

  // ?mappa=schema forces the offline diagram (to test it without disconnecting).
  const forceSchema = new URLSearchParams(location.search).get('mappa') === 'schema';
  const canUseLive = () => !forceSchema && navigator.onLine && window.maplibregl && !tilesFailed;
  const isDesktop = () => window.matchMedia(WIDE_QUERY).matches;
  const topPad = () => (isDesktop() ? 48 : 100); // on the phone the trip bar floats over the map

  function fail() {
    if (tilesFailed) return;
    tilesFailed = true;
    render();
  }

  function ensureMap() {
    if (mapReady) return mapReady;
    mapReady = loadMapStyle().then((style) => new Promise((resolve) => {
      try {
        map = new window.maplibregl.Map({
          container: live, style, center: [12.5, 45.5], zoom: 3.5,
          attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
          scrollZoom: isDesktop(), cooperativeGestures: false, fadeDuration: 0,
        });
      } catch { fail(); return; } // WebGL not available
      map.touchZoomRotate.disableRotation();
      // Wheel zoom: on desktop the map sits still beside the panel, so the wheel zooms it.
      // On narrow screens the map scrolls with the page: the wheel stays for scrolling,
      // and you zoom with the pinch or the +/- buttons.
      const wheel = window.matchMedia(WIDE_QUERY);
      wheel.addEventListener('change', (q) => (q.matches ? map.scrollZoom.enable() : map.scrollZoom.disable()));
      // The OpenFreeMap style references a few icons that its sprite lacks (e.g. "ferry_terminal",
      // "office"): an empty icon avoids the console warnings without showing anything.
      map.on('styleimagemissing', (e) => {
        if (!map.hasImage(e.id)) map.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) });
      });
      map.addControl(new window.maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
      // Own attribution: always collapsed on the "i" button until touched (MapLibre's reopens itself).
      const attrib = document.createElement('details');
      attrib.className = 'map-attrib';
      attrib.innerHTML = `<summary aria-label="Crediti della mappa">${icon('info')}</summary>
        <p><a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · © <a href="https://www.openmaptiles.org/" target="_blank" rel="noopener">OpenMapTiles</a> · Dati © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> · <a href="https://maplibre.org/" target="_blank" rel="noopener">MapLibre</a></p>`;
      live.append(attrib);
      let loaded = false, errors = 0;
      map.on('error', () => { errors++; if (!loaded || errors > 12) fail(); });
      map.on('load', () => {
        loaded = true;
        map.addSource('route', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        const lineLayout = { 'line-cap': 'round', 'line-join': 'round' };
        map.addLayer({ id: 'route-case', type: 'line', source: 'route', layout: lineLayout,
          paint: { 'line-color': '#FFFFFF', 'line-width': ['case', ['get', 'dash'], 6, 9] } });
        map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: lineLayout, filter: ['!', ['get', 'dash']],
          paint: { 'line-color': ['get', 'color'], 'line-width': 5 } });
        // Overnight transfers in the overview: thinner, dashed line.
        map.addLayer({ id: 'route-dash', type: 'line', source: 'route', layout: { 'line-join': 'round' }, filter: ['get', 'dash'],
          paint: { 'line-color': ['get', 'color'], 'line-width': 3, 'line-dasharray': [1.5, 1.5] } });
        map.on('move', declutter);
        map.on('click', (e) => {
          if (!pickCb) return;
          const cb = pickCb; pickCb = null; live.classList.remove('is-picking');
          cb(e.lngLat.lat, e.lngLat.lng);
        });
        resolve(map);
      });
    })).catch(() => { fail(); });
    return mapReady;
  }

  // Pins that are too close to each other on screen get nudged apart.
  function declutter() {
    if (!map || !points.length) return;
    const px = points.map((p) => map.project([p.lng, p.lat]));
    const { min, max } = sep();
    const off = relax(px, min, max);
    points.forEach((p, i) => {
      const el = markers.get(p.id)?.getElement()?.querySelector('.pin');
      if (el) el.style.translate = `${off[i].dx.toFixed(1)}px ${off[i].dy.toFixed(1)}px`;
    });
  }

  // Legs: along the road when the route is already computed, otherwise in a straight line.
  function drawRoutes() {
    const src = map?.getSource('route');
    if (!src) return;
    src.setData({ type: 'FeatureCollection', features: currentLegs().map(({ a, b, color, dash }) => ({
      type: 'Feature', properties: { color, dash: !!dash },
      geometry: { type: 'LineString', coordinates: routeFor(a, b) || [[a.lng, a.lat], [b.lng, b.lat]] },
    })) });
  }
  onRoutes(() => { if (map && canUseLive()) drawRoutes(); });

  function fitTo(pts, animate = false) {
    if (!map || !pts.length) return;
    const opts = { padding: { top: topPad(), bottom: 40, left: 48, right: 60 }, maxZoom: overview() ? 14 : 16, duration: animate && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 600 : 0 };
    if (pts.length === 1) map.easeTo({ center: [pts[0].lng, pts[0].lat], zoom: overview() ? 13 : 15, duration: opts.duration });
    else {
      const lngs = pts.map((p) => p.lng), lats = pts.map((p) => p.lat);
      map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], opts);
    }
  }

  async function renderLive() {
    live.hidden = false; schema.hidden = true;
    const m = await ensureMap();
    if (!m || !canUseLive()) return;
    m.resize();
    markers.forEach((mk) => mk.remove()); markers.clear();
    drawRoutes();
    requestRoutes(currentLegs()); // the missing roads arrive progressively
    if (!points.length) {
      m.jumpTo({ center: fallback ? [fallback[1], fallback[0]] : [12.5, 45.5], zoom: fallback ? 12 : 3.5 }); // without places: Europe
      return;
    }
    const small = overview();
    points.forEach((p) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'pin-wrap';
      el.setAttribute('aria-label', `${p.n}. ${p.name}`);
      el.innerHTML = `<span class="${pinClass(p, activeId, small)}"${pinStyle(p)}>${p.n}</span>`;
      el.style.zIndex = p.st === 'now' || p.st === 'next' || p.id === activeId ? 2 : 1;
      el.addEventListener('click', (e) => { e.stopPropagation(); onSelect && onSelect(p.id); });
      markers.set(p.id, new window.maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m));
    });
    fitTo(points);
    declutter();
  }

  function renderSchema() {
    live.hidden = true; schema.hidden = false;
    if (!points.length) { schema.innerHTML = ''; return; }
    // The viewBox follows the real size of the container: pins and numerals at their true size.
    const W = Math.max(200, Math.round(schema.clientWidth || root.clientWidth || 390));
    const H = Math.max(140, Math.round(schema.clientHeight || root.clientHeight || 248));
    const padX = 28, padTop = isDesktop() ? 28 : 100, padBottom = 56; // room for the trip bar and the status chip
    const lat0 = points.reduce((a, p) => a + p.lat, 0) / points.length;
    const k = Math.cos((lat0 * Math.PI) / 180);
    const xs = points.map((p) => p.lng * k), ys = points.map((p) => -p.lat);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const spanX = maxX - minX || 1e-3, spanY = maxY - minY || 1e-3;
    const boxW = W - padX * 2, boxH = Math.max(40, H - padTop - padBottom);
    const s = Math.min(boxW / spanX, boxH / spanY);
    const ox = padX + (boxW - spanX * s) / 2, oy = padTop + (boxH - spanY * s) / 2;
    const raw = points.map((p, i) => (points.length === 1
      ? { x: W / 2, y: padTop + boxH / 2 }
      : { x: ox + (xs[i] - minX) * s, y: oy + (ys[i] - minY) * s }));
    const { min, max } = sep();
    const off = relax(raw, min, max);
    const pos = points.map((p, i) => ({ ...p, x: raw[i].x + off[i].dx, y: raw[i].y + off[i].dy }));
    const byId = Object.fromEntries(pos.map((p) => [p.id, p]));
    const r = overview() ? 12 : 14;
    const legSvg = currentLegs().map(({ a, b, color, dash }) => {
      const A = byId[a.id], B = byId[b.id];
      const c = `x1="${A.x.toFixed(1)}" y1="${A.y.toFixed(1)}" x2="${B.x.toFixed(1)}" y2="${B.y.toFixed(1)}"`;
      return `<line ${c} class="leg-case${dash ? ' is-dash' : ''}"/><line ${c} class="leg${dash ? ' is-dash' : ''}" style="stroke:${color}"/>`;
    }).join('');
    const order = [...pos].sort((a, b) => (a.st === 'now' || a.st === 'next' ? 1 : 0) - (b.st === 'now' || b.st === 'next' ? 1 : 0));
    schema.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${overview() ? 'Schema del viaggio' : 'Schema delle tappe del giorno'}">
        <defs><pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#E2E5EA" stroke-width="1"/></pattern></defs>
        <rect width="${W}" height="${H}" fill="url(#grid)"/>
        ${legSvg}
        ${order.map((p) => `
          <g class="schema-pt${overview() ? ' is-sm' : ''}${p.st === 'done' ? ' is-done' : ''}${p.st === 'now' ? ' is-now' : ''}${p.id === activeId ? ' is-active' : ''}" data-id="${p.id}" tabindex="0" role="button" aria-label="${p.n}. ${escapeAttr(p.name)}">
            <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${r}"${p.color ? ` style="fill:${p.color}"` : ''}/>
            <text x="${p.x.toFixed(1)}" y="${(p.y + (overview() ? 4 : 4.6)).toFixed(1)}" text-anchor="middle"${p.ink ? ` style="fill:${p.ink}"` : ''}>${p.n}</text>
          </g>`).join('')}
      </svg>`;
    schema.querySelectorAll('.schema-pt').forEach((g) => {
      const go = () => onSelect && onSelect(g.dataset.id);
      g.addEventListener('click', go);
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
    });
  }

  function render() {
    const useLive = canUseLive();
    if (useLive) renderLive(); else renderSchema();
    const missing = points.length === 0;
    if (!useLive) {
      status.hidden = false;
      status.innerHTML = `${icon('offline')}<span>${missing ? 'Senza rete. Nessuna tappa con posizione.' : overview() ? 'Senza rete: schema del viaggio' : 'Senza rete: schema delle tappe'}</span>`;
    } else if (missing) {
      status.hidden = false;
      status.innerHTML = `${icon('place')}<span>${overview() ? 'Nessun luogo con posizione nel viaggio' : 'Nessuna tappa con posizione in questo giorno'}</span>`;
    } else {
      status.hidden = true;
    }
  }

  window.addEventListener('online', () => { tilesFailed = false; render(); });
  window.addEventListener('offline', render);
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!canUseLive()) renderSchema(); }, 150); });

  const hasPos = (s) => typeof s.lat === 'number' && typeof s.lng === 'number';

  return {
    setStops(stops, center = null) {
      mode = 'day';
      points = stops.filter(hasPos);
      ovLegs = [];
      fallback = center;
      render();
    },
    /* Whole trip: pts = [{id, n, name, lat, lng, color}], legs = [{a, b, color, dash}] */
    setOverview(pts, legs) {
      mode = 'overview';
      points = pts.filter(hasPos);
      ovLegs = legs;
      fallback = null;
      render();
    },
    /* Frames a group of points (a day or a stage) inside the overview. */
    focus(ids) {
      const set = new Set(ids);
      const pts = points.filter((p) => set.has(p.id));
      if (canUseLive() && map) fitTo(pts.length ? pts : points, true);
    },
    setActive(id) {
      activeId = id;
      if (canUseLive() && map) {
        markers.forEach((mk, mid) => {
          const el = mk.getElement();
          el.querySelector('.pin')?.classList.toggle('is-active', mid === id);
          if (mid === id) el.style.zIndex = 3;
        });
        const mk = markers.get(id);
        if (mk) map.easeTo({ center: mk.getLngLat(), duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 400 });
      } else {
        schema.querySelectorAll('.schema-pt').forEach((g) => g.classList.toggle('is-active', g.dataset.id === id));
      }
    },
    /* Placement: returns false if the live map is not available (offline). */
    pick(cb) {
      if (!canUseLive() || !map) return false;
      pickCb = cb; live.classList.add('is-picking');
      return true;
    },
    cancelPick() { pickCb = null; live.classList.remove('is-picking'); },
    refresh() { if (map) { map.resize(); declutter(); } else if (!canUseLive()) renderSchema(); },
  };
}

function escapeAttr(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
