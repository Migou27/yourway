import { buildRouteBetweenStations, projectStationsOnRailTrack } from '../utils/transitGraph';
import {
  FRENCH_CITIES,
  DEFAULT_SNCF_STATIONS,
  NATIONAL_URBAN_LINES,
} from './frenchTransitCatalog';

const IDFM_BASE = 'https://data.iledefrance-mobilites.fr/api/explore/v2.1/catalog/datasets';
const SNCF_GARES_URL = 'https://ressources.data.sncf.com/api/explore/v2.1/catalog/datasets/liste-des-gares/records';
const BROUTER_RAIL_URL = 'https://brouter.de/brouter';

export const FALLBACK_TRANSIT_LINES = NATIONAL_URBAN_LINES;
export { FRENCH_CITIES, DEFAULT_SNCF_STATIONS, buildRouteBetweenStations };

function normalizeHexColor(raw, fallback = '#007AFF') {
  if (!raw || typeof raw !== 'string') return fallback;
  const clean = raw.trim().replace(/^#/, '');
  return /^[0-9A-Fa-f]{6}$/.test(clean) ? `#${clean}` : fallback;
}

export async function searchTransitLines(query = '', modeFilter = 'ALL', cityFilter = 'ALL') {
  const q = query.trim().toLowerCase();
  const filterFn = (line) => {
    const cityOk = cityFilter === 'ALL' || (line.city || 'Paris / IDF') === cityFilter;
    const modeOk = modeFilter === 'ALL' || line.mode.toUpperCase() === modeFilter.toUpperCase();
    const textOk =
      !q ||
      line.name.toLowerCase().includes(q) ||
      line.code.toLowerCase().includes(q) ||
      (line.city || '').toLowerCase().includes(q);
    return cityOk && modeOk && textOk;
  };

  const localMatches = NATIONAL_URBAN_LINES.filter(filterFn);
  if (cityFilter !== 'ALL' && cityFilter !== 'Paris / IDF') {
    return localMatches;
  }

  try {
    const whereParts = ['transportmode IN ("metro", "rail", "tram")'];
    if (q) whereParts.push(`(shortname_line LIKE "${q}" OR name_line LIKE "${q}")`);
    const url = `${IDFM_BASE}/referentiel-des-lignes/records?limit=25&where=${encodeURIComponent(whereParts.join(' AND '))}`;
    const res = await fetch(url);
    if (!res.ok) return localMatches;
    const data = await res.json();
    const apiLines = (data.results || [])
      .map((r) => {
        const rawMode = (r.transportmode || '').toLowerCase();
        const subMode = (r.transportsubmode || '').toLowerCase();
        const mode = rawMode === 'metro' ? 'Metro' : rawMode === 'tram' ? 'Tram' : subMode.includes('regional') ? 'RER' : 'Train';
        const code = r.shortname_line || r.name_line || '?';
        return {
          id: `IDFM:${r.id_line}`, rawId: r.id_line, code,
          name: `${mode === 'Metro' ? 'Métro' : mode} ${code}`,
          city: 'Paris / IDF', mode, color: normalizeHexColor(r.colourweb_hexa),
        };
      })
      .filter(filterFn);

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

export async function searchSncfStations(query = '') {
  const q = query.trim().toLowerCase();
  const localMatches = DEFAULT_SNCF_STATIONS.filter((s) => !q || s.name.toLowerCase().includes(q) || (s.city || '').toLowerCase().includes(q));
  if (q.length < 2) return localMatches;
  try {
    const safeQ = query.trim().replace(/"/g, '');
    const where = `voyageurs="O" AND (libelle LIKE "${safeQ}" OR commune LIKE "${safeQ}")`;
    const res = await fetch(`${SNCF_GARES_URL}?limit=30&where=${encodeURIComponent(where)}`);
    if (!res.ok) return localMatches;
    const json = await res.json();
    const byName = new Map();
    for (const st of localMatches) byName.set(st.name.toLowerCase(), st);
    for (const r of json.results || []) {
      const lat = Number(r.c_geo?.lat), lon = Number(r.c_geo?.lon);
      if (!r.libelle || Number.isNaN(lat) || Number.isNaN(lon)) continue;
      const name = r.libelle.trim(), key = name.toLowerCase();
      if (!byName.has(key)) byName.set(key, { id: `sncf-${r.code_uic || key}`, name, city: r.commune || 'SNCF', latitude: lat, longitude: lon });
    }
    return [...byName.values()];
  } catch (_err) { return localMatches; }
}

export async function fetchLineStationsAndGeometry(line) {
  if (!line) return { stations: [], trackSegments: [] };
  const fallback = NATIONAL_URBAN_LINES.find((l) => l.id === line.id || l.name === line.name);
  if (!String(line.id || '').startsWith('IDFM:')) {
    return { stations: fallback ? fallback.stations : [], trackSegments: [] };
  }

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

export function estimateTheoreticalDurationMin(distanceKm = 0, mode = 'Train', apiTimeSec = 0) {
  const m = String(mode || 'Train').toLowerCase();
  const profile = m === 'metro' ? { avg: 30, min: 18, max: 55 }
    : m === 'tram' ? { avg: 20, min: 12, max: 40 }
    : m === 'rer' ? { avg: 45, min: 25, max: 90 }
    : { avg: 95, min: 45, max: 260 };
  if (apiTimeSec > 60 && distanceKm > 0.3) {
    const kmh = distanceKm / (apiTimeSec / 3600);
    if (kmh >= profile.min && kmh <= profile.max) return Math.max(2, Math.round(apiTimeSec / 60));
  }
  return Math.max(2, Math.round((Math.max(0.5, distanceKm) / profile.avg) * 60));
}

export async function fetchExactRailRoute(fromStation, toStation, stations = [], trackSegments = [], mode = 'Train') {
  if (!fromStation || !toStation) return null;
  if (Array.isArray(trackSegments) && trackSegments.length > 0) {
    const built = buildRouteBetweenStations(stations, fromStation, toStation, trackSegments);
    return { ...built, expectedDurationMin: estimateTheoreticalDurationMin(built.distanceKm, mode, 0) };
  }
  try {
    const lonlats = `${fromStation.longitude},${fromStation.latitude}|${toStation.longitude},${toStation.latitude}`;
    const res = await fetch(`${BROUTER_RAIL_URL}?lonlats=${lonlats}&profile=rail&alternativeidx=0&format=geojson`);
    if (res.ok) {
      const geojson = await res.json();
      const feat = geojson?.features?.[0];
      const coords = feat?.geometry?.coordinates;
      const trackLenM = Number(feat?.properties?.['track-length']) || 0;
      const totalTimeSec = Number(feat?.properties?.['total-time']) || 0;
      if (Array.isArray(coords) && coords.length >= 2) {
        const railPts = coords.map(([lng, lat]) => ({ latitude: Number(lat), longitude: Number(lng) }));
        const projected = projectStationsOnRailTrack(railPts, trackLenM, stations, fromStation, toStation);
        return { ...projected, expectedDurationMin: estimateTheoreticalDurationMin(projected.distanceKm, mode, totalTimeSec) };
      }
    }
  } catch (_err) {}
  const fallback = buildRouteBetweenStations(stations, fromStation, toStation, []);
  return { ...fallback, expectedDurationMin: estimateTheoreticalDurationMin(fallback.distanceKm, mode, 0) };
}
