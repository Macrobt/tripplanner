// Map style: OpenFreeMap "liberty" (vector tiles, no API key) recoloured as a
// contemporary navigation map: neutral ground, white roads with a grey casing,
// yellow motorways, blue water, green parks, labels in Italian or Latin script.

const STYLE_URL = 'https://tiles.openfreemap.org/styles/liberty';

const C = {
  land: '#F8F9FA',
  residential: '#F4F5F7',
  park: '#CBEAD1',
  wood: '#C1E3C8',
  water: '#AAD5F7',
  waterLabel: '#3B78B5',
  building: '#ECEDF0',
  buildingLine: '#E0E2E6',
  road: '#FFFFFF',
  roadCase: '#D9DCE1',
  arterialCase: '#CBCFD5',
  motorway: '#FFE08A',
  motorwayCase: '#E8B640',
  rail: '#BEC3CA',
  path: '#D9DCE1',
  aeroway: '#E6E8EC',
  hospital: '#FBE7E5',
  school: '#F2EFE6',
  label: '#5F6368',
  labelStrong: '#3C4043',
  poi: '#70757A',
  boundary: '#A9AEB6',
};

// One-line label: Italian name, then the Latin transliteration. name_en is not used: in OpenMapTiles
// it repeats the original name (kanji) when the English one is missing. Without a readable name the
// label is omitted, as Google does for those who do not read the local script.
const NAME = ['coalesce', ['get', 'name:it'], ['get', 'name:latin'], ''];

const has = (id, ...parts) => parts.some((p) => id.includes(p));

function paintFor(layer) {
  const id = layer.id;
  const t = layer.type;
  if (t === 'background') return { 'background-color': C.land };
  if (t === 'fill') {
    if (id === 'water') return { 'fill-color': C.water };
    if (id === 'park') return { 'fill-color': C.park, 'fill-opacity': 1, 'fill-outline-color': C.park };
    if (has(id, 'wood')) return { 'fill-color': C.wood, 'fill-opacity': 1 };
    if (has(id, 'grass', 'pitch', 'cemetery', 'wetland')) return { 'fill-color': C.park, 'fill-opacity': 0.8 };
    if (has(id, 'residential')) return { 'fill-color': C.residential, 'fill-opacity': 1 };
    if (has(id, 'hospital')) return { 'fill-color': C.hospital };
    if (has(id, 'school')) return { 'fill-color': C.school };
    if (has(id, 'sand', 'track', 'ice')) return { 'fill-color': C.residential };
    if (has(id, 'aeroway')) return { 'fill-color': C.aeroway };
    if (id === 'building') return { 'fill-color': C.building, 'fill-outline-color': C.buildingLine };
    if (has(id, 'road_area')) return { 'fill-color': C.road, 'fill-opacity': 1 };
  }
  if (t === 'line') {
    if (has(id, 'waterway')) return { 'line-color': C.water };
    if (has(id, 'park_outline')) return { 'line-opacity': 0 };
    if (has(id, 'aeroway')) return { 'line-color': '#FFFFFF' };
    if (has(id, 'boundary')) return { 'line-color': C.boundary };
    if (has(id, 'hatching')) return { 'line-color': C.rail, 'line-opacity': 0.6 };
    if (has(id, 'rail')) return { 'line-color': C.rail };
    if (has(id, 'path', 'pedestrian')) return { 'line-color': C.path, 'line-opacity': 0.9 };
    const casing = id.endsWith('_casing');
    if (has(id, 'motorway')) return { 'line-color': casing ? C.motorwayCase : C.motorway };
    if (has(id, 'trunk', 'primary')) return { 'line-color': casing ? C.arterialCase : C.road };
    if (casing) return { 'line-color': C.roadCase };
    if (has(id, 'road', 'tunnel', 'bridge')) return { 'line-color': C.road };
  }
  if (t === 'symbol') {
    if (has(id, 'water')) return { 'text-color': C.waterLabel, 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.2 };
    if (has(id, 'label_city', 'label_country', 'label_state')) return { 'text-color': C.labelStrong, 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.4, 'text-halo-blur': 0 };
    if (has(id, 'poi', 'airport')) return { 'text-color': C.poi, 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.2 };
    return { 'text-color': C.label, 'text-halo-color': '#FFFFFF', 'text-halo-width': 1.2, 'text-halo-blur': 0 };
  }
  return null;
}

// Layers dropped: shaded relief (the "atlas" look), 3D buildings, one-way arrows, dense POI tiers.
const DROP = new Set(['natural_earth', 'building-3d', 'road_one_way_arrow', 'road_one_way_arrow_opposite', 'poi_r20', 'poi_r7', 'highway-shield-non-us', 'highway-shield-us-interstate', 'road_shield_us']);

export async function loadMapStyle() {
  const res = await fetch(STYLE_URL, { cache: 'force-cache' });
  if (!res.ok) throw new Error(`style ${res.status}`);
  const style = await res.json();
  delete style.sources.ne2_shaded;
  style.layers = style.layers.filter((l) => !DROP.has(l.id)).map((l) => {
    const p = paintFor(l);
    const layer = { ...l };
    if (p) layer.paint = { ...(l.paint || {}), ...p };
    if (l.type === 'symbol' && l.layout?.['text-field']) {
      layer.layout = { ...l.layout, 'text-field': NAME };
    }
    return layer;
  });
  return style;
}
