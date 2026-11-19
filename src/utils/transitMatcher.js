import { calculateHaversineDistance, evaluateLocationPoint } from './trackingFilters';
import { buildRouteBetweenStations } from './transitGraph';

const STATION_RADIUS_METERS = 360;
const MIN_TRANSIT_DURATION_SEC = 20;
const MAX_TRANSIT_DURATION_SEC = 5400;

function findNearestIndex(point, list = [], maxRadius = Infinity) {
  if (!point || !Array.isArray(list)) return -1;
  let bestIdx = -1;
  let bestDist = maxRadius;
  for (let i = 0; i < list.length; i += 1) {
    const dist = calculateHaversineDistance(point, list[i]);
    if (dist <= bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function extractSubTrack(route, stationA, stationB) {
  if (Array.isArray(route.pathCoords) && route.pathCoords.length >= 2) {
    const pIdxA = findNearestIndex(stationA, route.pathCoords);
    const pIdxB = findNearestIndex(stationB, route.pathCoords);
    if (pIdxA !== -1 && pIdxB !== -1 && pIdxA !== pIdxB) {
      const sliced = pIdxA < pIdxB
        ? route.pathCoords.slice(pIdxA, pIdxB + 1)
        : route.pathCoords.slice(pIdxB, pIdxA + 1).reverse();
      let distM = 0;
      for (let i = 1; i < sliced.length; i += 1) {
        distM += calculateHaversineDistance(sliced[i - 1], sliced[i]);
      }
      return { pathCoords: sliced, distanceKm: Number((distM / 1000).toFixed(2)) };
    }
  }
  return buildRouteBetweenStations(route.stations, stationA, stationB);
}

/**
 * Détecte si l'utilisateur a emprunté l'un de ses trajets favoris (dans le sens
 * aller ou retour, complet ou partiel). Si oui :
 * 1. Supprime les points estimés (Dead Reckoning) générés pendant la coupure.
 * 2. Injecte les points GPS du vrai tracé de la ligne de transport.
 */
export function matchAndApplyTransitRoute(
  dayPoints = [],
  nextPoint,
  favoriteRoutes = [],
  rules = null
) {
  if (
    !Array.isArray(dayPoints) ||
    dayPoints.length === 0 ||
    !nextPoint ||
    !Array.isArray(favoriteRoutes) ||
    favoriteRoutes.length === 0
  ) {
    return { matched: false, injectedCount: 0 };
  }

  const activeRoutes = favoriteRoutes.filter(
    (r) => r && r.enabled !== false && Array.isArray(r.stations) && r.stations.length >= 2
  );
  if (activeRoutes.length === 0) return { matched: false, injectedCount: 0 };

  let anchorIdx = dayPoints.length - 1;
  while (anchorIdx > 0 && dayPoints[anchorIdx]?.isEstimated) {
    anchorIdx -= 1;
  }
  const anchorPoint = dayPoints[anchorIdx];
  if (!anchorPoint) return { matched: false, injectedCount: 0 };

  const t1 = new Date(anchorPoint.timestamp).getTime();
  const t2 = new Date(nextPoint.timestamp).getTime();
  const dtSec = (t2 - t1) / 1000;
  if (dtSec < MIN_TRANSIT_DURATION_SEC || dtSec > MAX_TRANSIT_DURATION_SEC) {
    return { matched: false, injectedCount: 0 };
  }

  for (const route of activeRoutes) {
    const idxA = findNearestIndex(anchorPoint, route.stations, STATION_RADIUS_METERS);
    if (idxA === -1) continue;

    const idxB = findNearestIndex(nextPoint, route.stations, STATION_RADIUS_METERS);
    if (idxB === -1 || idxA === idxB) continue;

    const stationA = route.stations[idxA];
    const stationB = route.stations[idxB];
    const subRoute = extractSubTrack(route, stationA, stationB);
    const railDistMeters = subRoute.distanceKm * 1000;
    if (railDistMeters < 150) continue;

    const avgSpeedMs = railDistMeters / dtSec;
    if (avgSpeedMs < 1.2 || avgSpeedMs > 65) continue;

    dayPoints.splice(anchorIdx + 1);

    const path = subRoute.pathCoords || [];
    const injected = [];
    for (let i = 0; i < path.length; i += 1) {
      const ratio = (i + 1) / (path.length + 1);
      const pt = path[i];
      const timestamp = new Date(Math.round(t1 + (t2 - t1) * ratio)).toISOString();
      const transitPt = {
        latitude: pt.latitude,
        longitude: pt.longitude,
        timestamp,
        speed: Number(avgSpeedMs.toFixed(2)),
        isEstimated: false,
        isTransit: true,
        transitLine: route.lineName,
        label: `${route.lineName} · ${pt.stationName || stationB.name}`,
      };
      if (!rules || evaluateLocationPoint(transitPt, rules).allowed) {
        injected.push(transitPt);
      }
    }

    if (injected.length > 0) {
      dayPoints.push(...injected);
      return {
        matched: true,
        route,
        fromStation: stationA,
        toStation: stationB,
        injectedCount: injected.length,
      };
    }
  }

  return { matched: false, injectedCount: 0 };
}
