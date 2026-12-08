import { calculateHaversineDistance, evaluateLocationPoint } from './trackingFilters';
import { buildRouteBetweenStations } from './transitGraph';

const URBAN_STATION_RADIUS_M = 400, TRAIN_STATION_RADIUS_M = 750;
const CONTINUOUS_URBAN_ARRIVAL_M = 220, CONTINUOUS_TRAIN_ARRIVAL_M = 340, CORE_ARRIVAL_M = 160;
const APPROACHING_SPEED_MS = 5.0, POST_ARRIVAL_WINDOW_MS = 150 * 1000, POST_ARRIVAL_QUAY_M = 220;
const MIN_TRANSIT_DURATION_SEC = 20, MAX_TRANSIT_DURATION_SEC = 18000;
const CORRIDOR_OFF_RAIL_M = 4500, PROGRESSIVE_CORRIDOR_M = 800, COMPLETED_COOLDOWN_MS = 90 * 60 * 1000;

const isTrainRoute = (route) => {
  const mode = String(route?.lineMode || route?.lineCode || '').toLowerCase();
  return mode.includes('train') || mode.includes('sncf') || (route?.distanceKm || 0) >= 20;
};
const getStationRadius = (route) => (isTrainRoute(route) ? TRAIN_STATION_RADIUS_M : URBAN_STATION_RADIUS_M);

function getArrivalRadius(route, nextPoint, prevPoint, t2) {
  if (typeof nextPoint.speed === 'number' && nextPoint.speed >= APPROACHING_SPEED_MS) return CORE_ARRIVAL_M;
  const dtPrevSec = prevPoint ? (t2 - new Date(prevPoint.timestamp).getTime()) / 1000 : Infinity;
  const distPrevM = prevPoint ? calculateHaversineDistance(prevPoint, nextPoint) : Infinity;
  if (!prevPoint || dtPrevSec >= 120 || distPrevM >= 2500) return getStationRadius(route);
  return isTrainRoute(route) ? CONTINUOUS_TRAIN_ARRIVAL_M : CONTINUOUS_URBAN_ARRIVAL_M;
}

function getDurationWindowSec(route, railDistMeters) {
  const railKm = railDistMeters / 1000;
  let expectedSec = Number(route?.expectedDurationMin) > 0 ? Number(route.expectedDurationMin) * 60 : 0;
  if (expectedSec > 0 && Number(route?.distanceKm) > 0.5 && railKm < Number(route.distanceKm) * 0.9) expectedSec *= railKm / Number(route.distanceKm);
  if (!expectedSec || expectedSec < 60) {
    const mode = String(route?.lineMode || '').toLowerCase();
    expectedSec = (railKm / (mode === 'metro' ? 30 : mode === 'tram' ? 20 : mode === 'rer' ? 45 : 95)) * 3600;
  }
  return { expectedSec, minSec: Math.max(MIN_TRANSIT_DURATION_SEC, Math.min(expectedSec * 0.45, railDistMeters / 95)), maxSec: Math.min(MAX_TRANSIT_DURATION_SEC, Math.max(expectedSec * 2.25 + 1200, 1800)) };
}

function findNearestIndex(point, list = [], maxRadius = Infinity) {
  if (!point || !Array.isArray(list)) return -1;
  let bestIdx = -1, bestDist = maxRadius;
  for (let i = 0; i < list.length; i += 1) {
    const dist = calculateHaversineDistance(point, list[i]);
    if (dist <= bestDist) { bestDist = dist; bestIdx = i; }
  }
  return bestIdx;
}

function extractSubTrack(route, stationA, stationB, endCoordOverride = null) {
  if (Array.isArray(route.pathCoords) && route.pathCoords.length >= 2) {
    const pIdxA = findNearestIndex(stationA, route.pathCoords), pIdxB = findNearestIndex(endCoordOverride || stationB, route.pathCoords);
    if (pIdxA !== -1 && pIdxB !== -1 && pIdxA !== pIdxB) {
      const sliced = pIdxA < pIdxB ? route.pathCoords.slice(pIdxA, pIdxB + 1) : route.pathCoords.slice(pIdxB, pIdxA + 1).reverse();
      let distM = 0;
      for (let i = 1; i < sliced.length; i += 1) distM += calculateHaversineDistance(sliced[i - 1], sliced[i]);
      return { pathCoords: sliced, distanceKm: Number((distM / 1000).toFixed(2)) };
    }
  }
  return buildRouteBetweenStations(route.stations, stationA, stationB);
}

function isCorridorConsistent(intermediatePoints = [], pathCoords = []) {
  if (!Array.isArray(pathCoords) || pathCoords.length < 2) return true;
  const accurate = intermediatePoints.filter((p) => p && !p.isEstimated && !p.isTransit && typeof p.accuracy === 'number' && p.accuracy > 0 && p.accuracy <= 50);
  if (accurate.length === 0) return true;
  const farCount = accurate.filter((p) => pathCoords.every((c) => calculateHaversineDistance(p, c) > CORRIDOR_OFF_RAIL_M)).length;
  return farCount / accurate.length < 0.6;
}

function injectTransitTrack(dayPoints, anchorIdx, t1, t2, path, avgSpeedMs, route, destLabel, rules, isCompleted, journeyKey, arrivalOffsetM = 0) {
  dayPoints.splice(anchorIdx + 1);
  const injected = [];
  for (let i = 0; i < path.length; i += 1) {
    const isLast = i === path.length - 1, pt = path[i];
    const ratio = isLast ? 1 : (i + 1) / (path.length + 1);
    const transitPt = {
      latitude: pt.latitude, longitude: pt.longitude,
      timestamp: new Date(Math.round(t1 + (t2 - t1) * ratio)).toISOString(),
      speed: Number(avgSpeedMs.toFixed(2)), isEstimated: false, isTransit: true,
      transitCompleted: Boolean(isCompleted), transitJourneyKey: journeyKey,
      ...(isCompleted && isLast ? { transitArrivalOffsetM: Math.round(arrivalOffsetM) } : {}),
      transitLine: route.lineName, label: `${route.lineName} · ${pt.stationName || destLabel}`,
    };
    if (!rules || evaluateLocationPoint(transitPt, rules).allowed) injected.push(transitPt);
  }
  if (injected.length > 0) dayPoints.push(...injected);
  return injected.length;
}

function hasRecentCompletedJourney(dayPoints, journeyKey, nowMs, prefixOnly = false) {
  for (let i = dayPoints.length - 1; i >= 0; i -= 1) {
    const pt = dayPoints[i];
    if (!pt?.transitCompleted || !pt.transitJourneyKey) continue;
    if (!(prefixOnly ? pt.transitJourneyKey.startsWith(journeyKey) : pt.transitJourneyKey === journeyKey)) continue;
    const ptMs = new Date(pt.timestamp).getTime();
    if (!Number.isNaN(ptMs) && nowMs - ptMs <= COMPLETED_COOLDOWN_MS) return true;
  }
  return false;
}

/** Filtre les points résiduels à quai juste après complétion (évite aller-retour / double comptage). */
export function isPostTransitArrivalOverlap(dayPoints = [], nextPoint) {
  if (!Array.isArray(dayPoints) || dayPoints.length === 0 || !nextPoint) return false;
  const lastPt = dayPoints[dayPoints.length - 1];
  if (!lastPt?.transitCompleted) return false;
  const tLast = new Date(lastPt.timestamp).getTime(), tNext = new Date(nextPoint.timestamp).getTime();
  if (Number.isNaN(tLast) || Number.isNaN(tNext) || tNext - tLast > POST_ARRIVAL_WINDOW_MS) return false;
  const distToStation = calculateHaversineDistance(lastPt, nextPoint);
  const offset = lastPt.transitArrivalOffsetM || 0;
  if (distToStation > Math.max(POST_ARRIVAL_QUAY_M, offset + 25)) return false;
  return (typeof nextPoint.speed === 'number' && nextPoint.speed >= 4.0) || distToStation <= Math.max(180, offset + 15);
}

function tryStationMatch(dayPoints, route, cand, idxA, idxB, nextPoint, t2, rules) {
  const lastIdx = route.stations.length - 1, dtSec = (t2 - cand.t1) / 1000;
  if (dtSec < MIN_TRANSIT_DURATION_SEC) return null;
  const stationA = route.stations[idxA], stationB = route.stations[idxB];
  const subRoute = extractSubTrack(route, stationA, stationB);
  const railDistM = subRoute.distanceKm * 1000;
  if (railDistM < 150) return null;

  const { minSec, maxSec } = getDurationWindowSec(route, railDistM);
  const avgSpeedMs = railDistM / dtSec;
  if (dtSec < minSec || dtSec > maxSec || avgSpeedMs > 95) return null;
  if (!isCorridorConsistent(dayPoints.slice(cand.idx + 1), subRoute.pathCoords)) return null;

  const isFinalJourneyMatch = (idxA === 0 && idxB === lastIdx) || (idxA === lastIdx && idxB === 0);
  const journeyKey = `${route.id || route.lineName}:${stationA.name}->${stationB.name}`;
  if (hasRecentCompletedJourney(dayPoints, journeyKey, t2)) return null;
  const distToStationB = calculateHaversineDistance(nextPoint, stationB);
  const injectedCount = injectTransitTrack(dayPoints, cand.idx, cand.t1, t2, subRoute.pathCoords || [], avgSpeedMs, route, stationB.name, rules, isFinalJourneyMatch, journeyKey, distToStationB);
  if (injectedCount <= 0) return null;
  return { matched: true, isProgressive: !isFinalJourneyMatch, isFinalJourneyMatch, skipRawAppend: distToStationB <= POST_ARRIVAL_QUAY_M + 140, anchorTimestamp: cand.point.timestamp, route, fromStation: stationA, toStation: stationB, injectedCount };
}

function matchStationPass(dayPoints, activeRoutes, candidates, prevKnown, nextPoint, t2, rules, finalOnly) {
  for (const route of activeRoutes) {
    const originR = getStationRadius(route), arrivalR = getArrivalRadius(route, nextPoint, prevKnown, t2);
    const lastIdx = route.stations.length - 1;
    const idxB = findNearestIndex(nextPoint, route.stations, arrivalR);
    if (idxB === -1 || (finalOnly && idxB !== 0 && idxB !== lastIdx)) continue;
    const requiredOrigin = finalOnly ? (idxB === 0 ? lastIdx : 0) : -1;
    for (const cand of candidates) {
      const idxA = findNearestIndex(cand.point, route.stations, originR);
      if (idxA === -1 || idxA === idxB || (finalOnly && idxA !== requiredOrigin)) continue;
      const res = tryStationMatch(dayPoints, route, cand, idxA, idxB, nextPoint, t2, rules);
      if (res) return res;
    }
  }
  return null;
}

export function matchAndApplyTransitRoute(dayPoints = [], nextPoint, favoriteRoutes = [], rules = null) {
  const noMatch = { matched: false, isFinalJourneyMatch: false, skipRawAppend: false, injectedCount: 0 };
  if (!Array.isArray(dayPoints) || dayPoints.length === 0 || !nextPoint || !Array.isArray(favoriteRoutes) || favoriteRoutes.length === 0) return noMatch;
  const activeRoutes = favoriteRoutes.filter((r) => r && r.enabled !== false && Array.isArray(r.stations) && r.stations.length >= 2);
  const t2 = new Date(nextPoint.timestamp).getTime();
  if (activeRoutes.length === 0 || Number.isNaN(t2)) return noMatch;

  const candidates = [];
  for (let i = dayPoints.length - 1; i >= 0; i -= 1) {
    const pt = dayPoints[i];
    if (!pt) continue;
    const t1 = new Date(pt.timestamp).getTime();
    if (Number.isNaN(t1) || (t2 - t1) / 1000 > MAX_TRANSIT_DURATION_SEC) break;
    if (!pt.isEstimated && !pt.isTransit) candidates.push({ idx: i, point: pt, t1 });
    if (pt.breakBefore) break;
  }
  if (candidates.length === 0) return noMatch;
  const prevKnown = dayPoints[dayPoints.length - 1] || candidates[0].point;

  // 1) Priorité absolue : reconstitution FINALE, puis 2) stations intermédiaires silencieuses
  const finalMatch = matchStationPass(dayPoints, activeRoutes, candidates, prevKnown, nextPoint, t2, rules, true);
  if (finalMatch) return finalMatch;
  const midMatch = matchStationPass(dayPoints, activeRoutes, candidates, prevKnown, nextPoint, t2, rules, false);
  if (midMatch) return midMatch;

  // 3) Reconstitution silencieuse progressive le long du corridor ferré
  for (const route of activeRoutes) {
    if (!Array.isArray(route.pathCoords) || route.pathCoords.length < 4) continue;
    if (hasRecentCompletedJourney(dayPoints, `${route.id || route.lineName}:`, t2, true)) continue;
    const onRailIdx = findNearestIndex(nextPoint, route.pathCoords, PROGRESSIVE_CORRIDOR_M);
    if (onRailIdx === -1) continue;
    const radius = getStationRadius(route);
    for (const cand of candidates) {
      const dtSec = (t2 - cand.t1) / 1000;
      const idxA = dtSec >= 60 ? findNearestIndex(cand.point, route.stations, radius) : -1;
      if (idxA === -1) continue;
      const subRoute = extractSubTrack(route, route.stations[idxA], route.stations[idxA], route.pathCoords[onRailIdx]);
      const railDistM = subRoute.distanceKm * 1000;
      if (railDistM < 2000) continue;
      const { minSec, maxSec } = getDurationWindowSec(route, railDistM);
      const avgSpeedMs = railDistM / dtSec;
      if (dtSec < minSec || dtSec > maxSec || avgSpeedMs < 5 || avgSpeedMs > 95 || !isCorridorConsistent(dayPoints.slice(cand.idx + 1), subRoute.pathCoords)) continue;
      const injectedCount = injectTransitTrack(dayPoints, cand.idx, cand.t1, t2, subRoute.pathCoords || [], avgSpeedMs, route, route.toStationName || 'En cours', rules, false, '');
      if (injectedCount > 0) return { matched: true, isProgressive: true, isFinalJourneyMatch: false, skipRawAppend: true, route, fromStation: route.stations[idxA], toStation: { name: 'En cours' }, injectedCount };
    }
  }
  return noMatch;
}
