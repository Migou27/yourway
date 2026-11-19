import { calculateHaversineDistance, evaluateLocationPoint } from './trackingFilters';
import { buildRouteBetweenStations } from '../services/transitService';

const STATION_RADIUS_METERS = 360;
const MIN_TRANSIT_DURATION_SEC = 20;
const MAX_TRANSIT_DURATION_SEC = 5400;

function findNearestStationIndex(point, stations = [], maxRadius = STATION_RADIUS_METERS) {
  if (!point || !Array.isArray(stations)) return -1;
  let bestIdx = -1;
  let bestDist = maxRadius;
  for (let i = 0; i < stations.length; i += 1) {
    const dist = calculateHaversineDistance(point, stations[i]);
    if (dist <= bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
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

  // Remonte avant les points extrapolés (isEstimated: true) pour retrouver le point d'entrée en station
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
    const idxA = findNearestStationIndex(anchorPoint, route.stations);
    if (idxA === -1) continue;

    const idxB = findNearestStationIndex(nextPoint, route.stations);
    if (idxB === -1 || idxA === idxB) continue;

    const stationA = route.stations[idxA];
    const stationB = route.stations[idxB];
    const subRoute = buildRouteBetweenStations(route.stations, stationA, stationB);
    const railDistMeters = subRoute.distanceKm * 1000;
    if (railDistMeters < 150) continue;

    const avgSpeedMs = railDistMeters / dtSec;
    // Vitesse moyenne plausible en transport en commun (4,3 km/h à 230 km/h)
    if (avgSpeedMs < 1.2 || avgSpeedMs > 65) continue;

    // Supprime les points calculés par Dead Reckoning depuis l'entrée dans la station A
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
