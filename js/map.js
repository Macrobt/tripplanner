// Map of the day: MapLibre GL + OpenFreeMap vector tiles (style in mapstyle.js) when online,
// SVG diagram of the stops offline.
import { icon } from './icons.js';
import { loadMapStyle } from './mapstyle.js';
const BLUE = '#2563EB', GREY = '#9CA3AF';
const MIN_SEP = 32; // minimum distance in px between two pins

// Pushes apart points that are too close (positions in px). Returns offsets {dx, dy}.
function relax(pts, minSep = MIN_SEP) {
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
  return off;
}

// Legs of the route: done (grey) up to the current stop, then blue.
function legs(points) {
  const out = [];
  for (let i = 0; i < points.length - 1; i++) out.push({ a: points[i], b: points[i + 1], done: points[i + 1].st === 'done' || points[i + 1].st === 'now' });
  return out;
}

const pinClass = (p, activeId) => `pin${p.st === 'done' ? ' is-done' : ''}${p.st === 'now' ? ' is-now' : ''}${p.id === activeId ? ' is-active' : ''}`;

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
  let points = [];
  let fallback = null; // center of the city when the day has no stops with a position
  let activeId = null;
  let tilesFailed = false;

  // ?mappa=schema forces the offline diagram (to test it without disconnecting).
  const forceSchema = new URLSearchParams(location.search).get('mappa') === 'schema';
  const canUseLive = () => !forceSchema && navigator.onLine && window.maplibregl && !tilesFailed;
  const isDesktop = () => window.matchMedia('(min-width: 960px)').matches;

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
          container: live, style, center: [135.76, 35.0], zoom: 4,
          attributionControl: false, dragRotate: false, pitchWithRotate: false, touchPitch: false,
          scrollZoom: false, cooperativeGestures: false, fadeDuration: 0,
        });
      } catch { fail(); return; } // WebGL not available
      map.touchZoomRotate.disableRotation();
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
        map.addLayer({ id: 'route-case', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': '#FFFFFF', 'line-width': 9 } });
        map.addLayer({ id: 'route-line', type: 'line', source: 'route', layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: { 'line-color': ['case', ['get', 'done'], GREY, BLUE], 'line-width': 5 } });
        map.on('move', declutter);
        resolve(map);
      });
    })).catch(() => { fail(); });
    return mapReady;
  }

  // Pins that are too close to each other on screen get nudged apart.
  function declutter() {
    if (!map || !points.length) return;
    const px = points.map((p) => map.project([p.lng, p.lat]));
    const off = relax(px);
    points.forEach((p, i) => {
      const el = markers.get(p.id)?.getElement()?.querySelector('.pin');
      if (el) el.style.translate = `${off[i].dx.toFixed(1)}px ${off[i].dy.toFixed(1)}px`;
    });
  }

  async function renderLive() {
    live.hidden = false; schema.hidden = true;
    const m = await ensureMap();
    if (!m || !canUseLive()) return;
    m.resize();
    markers.forEach((mk) => mk.remove()); markers.clear();
    m.getSource('route').setData({ type: 'FeatureCollection', features: legs(points).map(({ a, b, done }) => ({
      type: 'Feature', properties: { done }, geometry: { type: 'LineString', coordinates: [[a.lng, a.lat], [b.lng, b.lat]] },
    })) });
    if (!points.length) {
      m.jumpTo({ center: fallback ? [fallback[1], fallback[0]] : [135.76, 35.0], zoom: fallback ? 12 : 4 });
      return;
    }
    points.forEach((p) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'pin-wrap';
      el.setAttribute('aria-label', `${p.n}. ${p.name}`);
      el.innerHTML = `<span class="${pinClass(p, activeId)}">${p.n}</span>`;
      el.style.zIndex = p.st === 'now' || p.st === 'next' || p.id === activeId ? 2 : 1;
      el.addEventListener('click', (e) => { e.stopPropagation(); onSelect && onSelect(p.id); });
      markers.set(p.id, new window.maplibregl.Marker({ element: el }).setLngLat([p.lng, p.lat]).addTo(m));
    });
    // On the phone the trip bar floats over the top of the map: leave it room.
    const top = isDesktop() ? 48 : 100;
    if (points.length === 1) m.jumpTo({ center: [points[0].lng, points[0].lat], zoom: 15 });
    else {
      const lngs = points.map((p) => p.lng), lats = points.map((p) => p.lat);
      m.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]],
        { padding: { top, bottom: 40, left: 48, right: 60 }, maxZoom: 16, duration: 0 });
    }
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
    const off = relax(raw);
    const pos = points.map((p, i) => ({ ...p, x: raw[i].x + off[i].dx, y: raw[i].y + off[i].dy }));
    const byId = Object.fromEntries(pos.map((p) => [p.id, p]));
    const legSvg = legs(points).map(({ a, b, done }) => {
      const A = byId[a.id], B = byId[b.id];
      return `<line x1="${A.x.toFixed(1)}" y1="${A.y.toFixed(1)}" x2="${B.x.toFixed(1)}" y2="${B.y.toFixed(1)}" class="leg-case"/>
              <line x1="${A.x.toFixed(1)}" y1="${A.y.toFixed(1)}" x2="${B.x.toFixed(1)}" y2="${B.y.toFixed(1)}" class="leg${done ? ' is-done' : ''}"/>`;
    }).join('');
    const order = [...pos].sort((a, b) => (a.st === 'now' || a.st === 'next' ? 1 : 0) - (b.st === 'now' || b.st === 'next' ? 1 : 0));
    schema.innerHTML = `
      <svg viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="Schema delle tappe del giorno">
        <defs><pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#E2E5EA" stroke-width="1"/></pattern></defs>
        <rect width="${W}" height="${H}" fill="url(#grid)"/>
        ${legSvg}
        ${order.map((p) => `
          <g class="schema-pt${p.st === 'done' ? ' is-done' : ''}${p.st === 'now' ? ' is-now' : ''}${p.id === activeId ? ' is-active' : ''}" data-id="${p.id}" tabindex="0" role="button" aria-label="${p.n}. ${escapeAttr(p.name)}">
            <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="14"/>
            <text x="${p.x.toFixed(1)}" y="${(p.y + 4.6).toFixed(1)}" text-anchor="middle">${p.n}</text>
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
      status.innerHTML = `${icon('offline')}<span>${missing ? 'Senza rete. Nessuna tappa con posizione oggi.' : 'Senza rete: schema delle tappe'}</span>`;
    } else if (missing) {
      status.hidden = false;
      status.innerHTML = `${icon('place')}<span>Nessuna tappa con posizione in questo giorno</span>`;
    } else {
      status.hidden = true;
    }
  }

  window.addEventListener('online', () => { tilesFailed = false; render(); });
  window.addEventListener('offline', render);
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (!canUseLive()) renderSchema(); }, 150); });

  return {
    setStops(stops, center = null) {
      points = stops.filter((s) => typeof s.lat === 'number' && typeof s.lng === 'number');
      fallback = center;
      render();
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
    refresh() { if (map) { map.resize(); declutter(); } else if (!canUseLive()) renderSchema(); },
  };
}

function escapeAttr(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
