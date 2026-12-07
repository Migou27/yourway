import { calculateHaversineDistance, evaluateLocationPoint } from './trackingFilters';
import { buildRouteBetweenStations } from './transitGraph';

const URBAN_STATION_RADIUS_M = 400;
const TRAIN_STATION_RADIUS_M = 750;
const MIN_TRANSIT_DURATION_SEC = 20;
const MAX_TRANSIT_DURATION_SEC = 18000; // 5 heures (Nomad / TGV / retards)
const CORRIDOR_OFF_RAIL_M = 4500;
const PROGRESSIVE_CORRIDOR_M = 800;

function getStationRadius(route) {
  const mode = String(route?.lineMode || route?.lineCode || '').toLowerCase();
  return mode.includes('train') || mode.includes('sncf') || (route?.distanceKm || 0) >= 20
    ? TRAIN_STATION_RADIUS_M
    : URBAN_STATION_RADIUS_M;
}

function getDurationWindowSec(route, railDistMeters) {
  const railKm = railDistMeters / 1000;
  let expectedSec = Number(route?.expectedDurationMin) > 0 ? Number(route.expectedDurationMin) * 60 : 0;
  if (expectedSec > 0 && Number(route?.distanceKm) > 0.5 && railKm < Number(route.distanceKm) * 0.9) {
    expectedSec *= railKm / Number(route.distanceKm);
  }
  if (!expectedSec || expectedSec < 60) {
    const mode = String(route?.lineMode || '').toLowerCase();
    const avgKmh = mode === 'metro' ? 30 : mode === 'tram' ? 20 : mode === 'rer' ? 45 : 95;
    expectedSec = (railKm / avgKmh) * 3600;
  }
  const minSec = Math.max(MIN_TRANSIT_DURATION_SEC, Math.min(expectedSec * 0.45, railDistMeters / 95));
  const maxSec = Math.min(MAX_TRANSIT_DURATION_SEC, Math.max(expectedSec * 2.25 + 1200, 1800));
  return { expectedSec, minSec, maxSec };
}

function findNearestIndex(point, list = [], maxRadius = Infinity) {
  if (!point || !Array.isArray(list)) return -1;
  let bestIdx = -1;
  let bestDist = maxRadius;
  for (let i = 0; i < list.length; i += 1) {
    const dist = calculateHaversineDistance(point, list[i]);
    if (dist <= bestDist) { bestDist = dist; bestIdx = i; }
  }
  return bestIdx;
}

function minDistanceToPath(point, pathCoords = []) {
  let best = Infinity;
  for (let i = 0; i < pathCoords.length; i += 1) {
    const d = calculateHaversineDistance(point, pathCoords[i]);
    if (d < best) best = d;
  }
  return best;
}

function extractSubTrack(route, stationA, stationB, endCoordOverride = null) {
  if (Array.isArray(route.pathCoords) && route.pathCoords.length >= 2) {
    const pIdxA = findNearestIndex(stationA, route.pathCoords);
    const pIdxB = findNearestIndex(endCoordOverride || stationB, route.pathCoords);
    if (pIdxA !== -1 && pIdxB !== -1 && pIdxA !== pIdxB) {
      const sliced = pIdxA < pIdxB
        ? route.pathCoords.slice(pIdxA, pIdxB + 1)
        : route.pathCoords.slice(pIdxB, pIdxA + 1).reverse();
      let distM = 0;
      for (let i = 1; i < sliced.length; i += 1) distM += calculateHaversineDistance(sliced[i - 1], sliced[i]);
      return { pathCoords: sliced, distanceKm: Number((distM / 1000).toFixed(2)) };
    }
  }
  return buildRouteBetweenStations(route.stations, stationA, stationB);
}

function isCorridorConsistent(intermediatePoints = [], pathCoords = []) {
  if (!Array.isArray(pathCoords) || pathCoords.length < 2) return true;
  const accurateReal = intermediatePoints.filter(
    (p) => p && !p.isEstimated && !p.isTransit && typeof p.accuracy === 'number' && p.accuracy > 0 && p.accuracy <= 50
  );
  if (accurateReal.length === 0) return true;
  const farCount = accurateReal.filter((p) => minDistanceToPath(p, pathCoords) > CORRIDOR_OFF_RAIL_M).length;
  return farCount / accurateReal.length < 0.6;
}

function injectTransitTrack(dayPoints, anchorIdx, t1, t2, path, avgSpeedMs, route, destLabel, rules, isCompleted = false, anchorTs = '') {
  dayPoints.splice(anchorIdx + 1);
  const injected = [];
  for (let i = 0; i < path.length; i += 1) {
    const ratio = (i + 1) / (path.length + 1);
    const pt = path[i];
    const transitPt = {
      latitude: pt.latitude, longitude: pt.longitude,
      timestamp: new Date(Math.round(t1 + (t2 - t1) * ratio)).toISOString(),
      speed: Number(avgSpeedMs.toFixed(2)), isEstimated: false, isTransit: true,
      transitCompleted: isCompleted, transitRouteId: route.id || route.lineName, transitAnchorTs: anchorTs,
      transitLine: route.lineName, label: `${route.lineName} · ${pt.stationName || destLabel}`,
    };
    if (!rules || evaluateLocationPoint(transitPt, rules).allowed) injected.push(transitPt);
  }
  if (injected.length > 0) dayPoints.push(...injected);
  return injected.length;
}

function hasAlreadyCompletedTransit(dayPoints, anchorIdx, routeId, anchorTs) {
  for (let i = anchorIdx + 1; i < dayPoints.length; i += 1) {
    const pt = dayPoints[i];
    if (pt?.transitCompleted && pt.transitRouteId === routeId && pt.transitAnchorTs === anchorTs) return true;
  }
  return false;
}

/**
 * Détecte un trajet favori (SNCF/Nomad, RER, Métro, Tram) en remontant l'historique
 * du jour jusqu'à 5h, avec fenêtre de durée théorique + garde-fou corridor ferré,
 * ainsi que la détection progressive en cours de trajet le long des rails.
 */
export function matchAndApplyTransitRoute(dayPoints = [], nextPoint, favoriteRoutes = [], rules = null) {
  if (!Array.isArray(dayPoints) || dayPoints.length === 0 || !nextPoint || !Array.isArray(favoriteRoutes) || favoriteRoutes.length === 0) {
    return { matched: false, injectedCount: 0 };
  }
  const activeRoutes = favoriteRoutes.filter((r) => r && r.enabled !== false && Array.isArray(r.stations) && r.stations.length >= 2);
  if (activeRoutes.length === 0) return { matched: false, injectedCount: 0 };

  const t2 = new Date(nextPoint.timestamp).getTime();
  if (Number.isNaN(t2)) return { matched: false, injectedCount: 0 };

  // Remonte les points réels récents (jusqu'à 5h, sans traverser une coupure volontaire)
  const candidates = [];
  for (let i = dayPoints.length - 1; i >= 0; i -= 1) {
    const pt = dayPoints[i];
    if (!pt) continue;
    const t1 = new Date(pt.timestamp).getTime();
    if (Number.isNaN(t1) || (t2 - t1) / 1000 > MAX_TRANSIT_DURATION_SEC) break;
    if (!pt.isEstimated && !pt.isTransit) candidates.push({ idx: i, point: pt, t1 });
    if (pt.breakBefore) break;
  }
  if (candidates.length === 0) return { matched: false, injectedCount: 0 };

  // 1) Détection complète gare A -> gare B (avec vérification durée théorique + corridor)
  for (const route of activeRoutes) {
    const radius = getStationRadius(route);
    const idxB = findNearestIndex(nextPoint, route.stations, radius);
    if (idxB === -1) continue;

    for (const cand of candidates) {
      const dtSec = (t2 - cand.t1) / 1000;
      if (dtSec < MIN_TRANSIT_DURATION_SEC) continue;
      const idxA = findNearestIndex(cand.point, route.stations, radius);
      if (idxA === -1 || idxA === idxB) continue;

      const stationA = route.stations[idxA];
      const stationB = route.stations[idxB];
      const subRoute = extractSubTrack(route, stationA, stationB);
      const railDistM = subRoute.distanceKm * 1000;
      if (railDistM < 150) continue;

      const { minSec, maxSec } = getDurationWindowSec(route, railDistM);
      const avgSpeedMs = railDistM / dtSec;
      if (dtSec < minSec || dtSec > maxSec || avgSpeedMs > 95) continue;
      if (!isCorridorConsistent(dayPoints.slice(cand.idx + 1), subRoute.pathCoords)) continue;
      const routeKey = route.id || route.lineName;
      if (hasAlreadyCompletedTransit(dayPoints, cand.idx, routeKey, cand.point.timestamp)) continue;

      const injectedCount = injectTransitTrack(dayPoints, cand.idx, cand.t1, t2, subRoute.pathCoords || [], avgSpeedMs, route, stationB.name, rules, true, cand.point.timestamp);
      if (injectedCount > 0) {
        return { matched: true, isProgressive: false, anchorTimestamp: cand.point.timestamp, route, fromStation: stationA, toStation: stationB, injectedCount };
      }
    }
  }

  // 2) Détection progressive en cours de trajet le long des rails (pathCoords)
  for (const route of activeRoutes) {
    if (!Array.isArray(route.pathCoords) || route.pathCoords.length < 4) continue;
    const onRailIdx = findNearestIndex(nextPoint, route.pathCoords, PROGRESSIVE_CORRIDOR_M);
    if (onRailIdx === -1) continue;
    const radius = getStationRadius(route);

    for (const cand of candidates) {
      const dtSec = (t2 - cand.t1) / 1000;
      if (dtSec < 60) continue;
      const idxA = findNearestIndex(cand.point, route.stations, radius);
      if (idxA === -1) continue;
      const stationA = route.stations[idxA];
      const subRoute = extractSubTrack(route, stationA, stationA, route.pathCoords[onRailIdx]);
      const railDistM = subRoute.distanceKm * 1000;
      if (railDistM < 2000) continue;

      const { minSec, maxSec } = getDurationWindowSec(route, railDistM);
      const avgSpeedMs = railDistM / dtSec;
      if (dtSec < minSec || dtSec > maxSec || avgSpeedMs < 5 || avgSpeedMs > 95) continue;
      if (!isCorridorConsistent(dayPoints.slice(cand.idx + 1), subRoute.pathCoords)) continue;
      const routeKey = route.id || route.lineName;
      if (hasAlreadyCompletedTransit(dayPoints, cand.idx, routeKey, cand.point.timestamp)) continue;

      const injectedCount = injectTransitTrack(dayPoints, cand.idx, cand.t1, t2, subRoute.pathCoords || [], avgSpeedMs, route, route.toStationName || 'En cours', rules, false, cand.point.timestamp);
      if (injectedCount > 0) {
        return { matched: true, isProgressive: true, route, fromStation: stationA, toStation: { name: 'En cours' }, injectedCount };
      }
    }
  }

  return { matched: false, injectedCount: 0 };
}
