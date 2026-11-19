import { buildRouteBetweenStations } from '../utils/transitGraph';

const IDFM_BASE = 'https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets';

export { buildRouteBetweenStations };

export const FALLBACK_TRANSIT_LINES = [
  {
    id: 'IDFM:C01742', code: 'A', name: 'RER A', mode: 'RER', color: '#E3051C',
    stations: [
      { id: 'rera-1', name: 'La Défense', latitude: 48.8918, longitude: 2.2379 },
      { id: 'rera-2', name: 'Charles de Gaulle - Étoile', latitude: 48.8739, longitude: 2.2951 },
      { id: 'rera-3', name: 'Auber', latitude: 48.8724, longitude: 2.3289 },
      { id: 'rera-4', name: 'Châtelet - Les Halles', latitude: 48.8617, longitude: 2.3470 },
      { id: 'rera-5', name: 'Gare de Lyon', latitude: 48.8448, longitude: 2.3735 },
      { id: 'rera-6', name: 'Nation', latitude: 48.8484, longitude: 2.3959 },
      { id: 'rera-7', name: 'Vincennes', latitude: 48.8473, longitude: 2.4337 },
    ],
  },
  {
    id: 'IDFM:C01743', code: 'B', name: 'RER B', mode: 'RER', color: '#5291CE',
    stations: [
      { id: 'rerb-1', name: 'Gare du Nord', latitude: 48.8809, longitude: 2.3553 },
      { id: 'rerb-2', name: 'Châtelet - Les Halles', latitude: 48.8617, longitude: 2.3470 },
      { id: 'rerb-3', name: 'Saint-Michel Notre-Dame', latitude: 48.8535, longitude: 2.3441 },
      { id: 'rerb-4', name: 'Luxembourg', latitude: 48.8455, longitude: 2.3398 },
      { id: 'rerb-5', name: 'Denfert-Rochereau', latitude: 48.8339, longitude: 2.3324 },
      { id: 'rerb-6', name: 'Cité Universitaire', latitude: 48.8215, longitude: 2.3388 },
    ],
  },
  {
    id: 'IDFM:C01371', code: '1', name: 'Métro 1', mode: 'Metro', color: '#FFCD00',
    stations: [
      { id: 'm1-1', name: 'La Défense', latitude: 48.8918, longitude: 2.2379 },
      { id: 'm1-2', name: 'Porte Maillot', latitude: 48.8781, longitude: 2.2824 },
      { id: 'm1-3', name: 'Charles de Gaulle - Étoile', latitude: 48.8739, longitude: 2.2951 },
      { id: 'm1-4', name: 'Concorde', latitude: 48.8656, longitude: 2.3212 },
      { id: 'm1-5', name: 'Palais Royal - Musée du Louvre', latitude: 48.8626, longitude: 2.3359 },
      { id: 'm1-6', name: 'Châtelet', latitude: 48.8584, longitude: 2.3474 },
      { id: 'm1-7', name: 'Bastille', latitude: 48.8531, longitude: 2.3691 },
      { id: 'm1-8', name: 'Gare de Lyon', latitude: 48.8448, longitude: 2.3735 },
      { id: 'm1-9', name: 'Nation', latitude: 48.8484, longitude: 2.3959 },
    ],
  },
  {
    id: 'IDFM:C01384', code: '14', name: 'Métro 14', mode: 'Metro', color: '#662483',
    stations: [
      { id: 'm14-1', name: 'Saint-Ouen', latitude: 48.9048, longitude: 2.3144 },
      { id: 'm14-2', name: 'Saint-Lazare', latitude: 48.8756, longitude: 2.3257 },
      { id: 'm14-3', name: 'Pyramides', latitude: 48.8649, longitude: 2.3336 },
      { id: 'm14-4', name: 'Châtelet', latitude: 48.8584, longitude: 2.3474 },
      { id: 'm14-5', name: 'Gare de Lyon', latitude: 48.8448, longitude: 2.3735 },
      { id: 'm14-6', name: 'Bibliothèque François Mitterrand', latitude: 48.8298, longitude: 2.3758 },
    ],
  },
  {
    id: 'IDFM:C01740', code: 'L', name: 'Transilien L', mode: 'Train', color: '#CEADD2',
    stations: [
      { id: 'tl-1', name: 'Gare Saint-Lazare', latitude: 48.8763, longitude: 2.3254 },
      { id: 'tl-2', name: 'Pont Cardinet', latitude: 48.8878, longitude: 2.3141 },
      { id: 'tl-3', name: 'Clichy - Levallois', latitude: 48.8975, longitude: 2.2974 },
      { id: 'tl-4', name: 'Asnières-sur-Seine', latitude: 48.9056, longitude: 2.2831 },
      { id: 'tl-5', name: 'Bécon les Bruyères', latitude: 48.9054, longitude: 2.2687 },
      { id: 'tl-6', name: 'Les Vallées', latitude: 48.9114, longitude: 2.2564 },
      { id: 'tl-7', name: 'La Garenne-Colombes', latitude: 48.9096, longitude: 2.2398 },
      { id: 'tl-8', name: 'Nanterre Université', latitude: 48.9014, longitude: 2.2148 },
    ],
  },
  {
    id: 'IDFM:C01390', code: 'T2', name: 'Tramway T2', mode: 'Tram', color: '#C04191',
    stations: [
      { id: 't2-1', name: 'Pont de Bezons', latitude: 48.9235, longitude: 2.2175 },
      { id: 't2-2', name: 'La Défense', latitude: 48.8918, longitude: 2.2379 },
      { id: 't2-3', name: 'Puteaux', latitude: 48.8834, longitude: 2.2337 },
      { id: 't2-4', name: 'Suresnes Longchamp', latitude: 48.8682, longitude: 2.2218 },
      { id: 't2-5', name: 'Issy - Val de Seine', latitude: 48.8307, longitude: 2.2639 },
      { id: 't2-6', name: 'Porte de Versailles', latitude: 48.8322, longitude: 2.2874 },
    ],
  },
];

function normalizeHexColor(raw, fallback = '#007AFF') {
  if (!raw || typeof raw !== 'string') return fallback;
  const clean = raw.trim().replace(/^#/, '');
  return /^[0-9A-Fa-f]{6}$/.test(clean) ? `#${clean}` : fallback;
}

export async function searchTransitLines(query = '', modeFilter = 'ALL') {
  const q = query.trim().toLowerCase();
  const filterFn = (line) => {
    const modeOk = modeFilter === 'ALL' || line.mode.toUpperCase() === modeFilter.toUpperCase();
    const textOk = !q || line.name.toLowerCase().includes(q) || line.code.toLowerCase().includes(q);
    return modeOk && textOk;
  };
  const localMatches = FALLBACK_TRANSIT_LINES.filter(filterFn);

  try {
    const whereParts = ['transportmode IN ("metro", "rail", "tram")'];
    if (q) whereParts.push(`(shortname_line LIKE "${q}" OR name_line LIKE "${q}")`);
    const url = `${IDFM_BASE}/referentiel-des-lignes/records?limit=25&where=${encodeURIComponent(whereParts.join(' AND '))}`;
    const res = await fetch(url);
    if (!res.ok) return localMatches;
    const data = await res.json();
    const apiLines = (data.results || []).map((r) => {
      const rawMode = (r.transportmode || '').toLowerCase();
      const subMode = (r.transportsubmode || '').toLowerCase();
      const mode = rawMode === 'metro' ? 'Metro' : rawMode === 'tram' ? 'Tram' : subMode.includes('regional') ? 'RER' : 'Train';
      const code = r.shortname_line || r.name_line || '?';
      return {
        id: `IDFM:${r.id_line}`, rawId: r.id_line, code,
        name: `${mode === 'Metro' ? 'Métro' : mode} ${code}`,
        mode, color: normalizeHexColor(r.colourweb_hexa),
      };
    }).filter(filterFn);

    const merged = [...localMatches];
    for (const item of apiLines) {
      if (!merged.some((m) => m.id === item.id || m.name.toLowerCase() === item.name.toLowerCase())) {
        merged.push(item);
      }
    }
    return merged;
  } catch (_err) {
    return localMatches;
  }
}

export async function fetchLineStationsAndGeometry(line) {
  if (!line) return { stations: [], trackSegments: [] };
  const fallback = FALLBACK_TRANSIT_LINES.find((l) => l.id === line.id || l.name === line.name);
  const rawLineId = (line.rawId || line.id || '').replace(/^IDFM:/, '');

  try {
    const stopsUrl = `${IDFM_BASE}/arrets-lignes/records?limit=100&where=${encodeURIComponent(`id="IDFM:${rawLineId}"`)}`;
    const shapeUrl = `${IDFM_BASE}/traces-du-reseau-ferre-idf/records?limit=100&where=${encodeURIComponent(`idrefligc="${rawLineId}"`)}`;
    const [stopsRes, shapeRes] = await Promise.all([fetch(stopsUrl).catch(() => null), fetch(shapeUrl).catch(() => null)]);

    let stations = [];
    if (stopsRes && stopsRes.ok) {
      const stopsJson = await stopsRes.json();
      const byName = new Map();
      for (const s of stopsJson.results || []) {
        if (!s.stop_name || !s.stop_lat || !s.stop_lon) continue;
        const name = s.stop_name.trim();
        const key = name.toLowerCase();
        const lat = Number(s.stop_lat);
        const lon = Number(s.stop_lon);
        if (Number.isNaN(lat) || Number.isNaN(lon)) continue;
        if (!byName.has(key)) {
          byName.set(key, { id: s.stop_id || key, name, latitude: lat, longitude: lon, count: 1 });
        } else {
          const cur = byName.get(key);
          cur.latitude = (cur.latitude * cur.count + lat) / (cur.count + 1);
          cur.longitude = (cur.longitude * cur.count + lon) / (cur.count + 1);
          cur.count += 1;
        }
      }
      stations = [...byName.values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
    }
    if (stations.length < 2 && fallback) stations = fallback.stations;

    const trackSegments = [];
    if (shapeRes && shapeRes.ok) {
      const shapeJson = await shapeRes.json();
      for (const rec of shapeJson.results || []) {
        const geom = rec.geo_shape?.geometry;
        const lines = geom?.type === 'LineString' ? [geom.coordinates] : geom?.type === 'MultiLineString' ? geom.coordinates : [];
        for (const coords of lines) {
          if (Array.isArray(coords) && coords.length >= 2) {
            trackSegments.push(coords.map(([lng, lat]) => ({ latitude: Number(lat), longitude: Number(lng) })));
          }
        }
      }
    }
    return { stations, trackSegments };
  } catch (_err) {
    return { stations: fallback ? fallback.stations : [], trackSegments: [] };
  }
}
