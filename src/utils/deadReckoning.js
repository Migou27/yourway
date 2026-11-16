import { calculateHaversineDistance, evaluateLocationPoint } from './trackingFilters';

const EARTH_RADIUS_M = 6371000;
const GAP_DISTANCE_METERS = 280;
const GAP_TIME_SECONDS = 180;
const DR_MIN_GAP_SEC = 18;
const DR_MAX_GAP_SEC = 210;
const DR_MIN_DIST_M = 35;
const DR_MAX_DIST_M = 750;

const toRad = (deg) => (deg * Math.PI) / 180;
const toDeg = (rad) => (rad * 180) / Math.PI;

export function calculateBearing(fromCoord, toCoord) {
  if (!fromCoord || !toCoord) return 0;
  const lat1 = toRad(fromCoord.latitude);
  const lat2 = toRad(toCoord.latitude);
  const dLon = toRad(toCoord.longitude - fromCoord.longitude);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function extrapolateCoordinate(origin, distanceMeters, bearingDegrees) {
  if (!origin || !distanceMeters || distanceMeters <= 0) {
    return origin ? { latitude: origin.latitude, longitude: origin.longitude } : null;
  }
  const angDist = distanceMeters / EARTH_RADIUS_M;
  const brng = toRad(bearingDegrees || 0);
  const lat1 = toRad(origin.latitude);
  const lon1 = toRad(origin.longitude);
  const sinLat1 = Math.sin(lat1);
  const cosLat1 = Math.cos(lat1);
  const sinAng = Math.sin(angDist);
  const cosAng = Math.cos(angDist);

  const sinLat2 = sinLat1 * cosAng + cosLat1 * sinAng * Math.cos(brng);
  const lat2 = Math.asin(Math.max(-1, Math.min(1, sinLat2)));
  const lon2 = lon1 + Math.atan2(Math.sin(brng) * sinAng * cosLat1, cosAng - sinLat1 * sinLat2);

  return {
    latitude: Number(toDeg(lat2).toFixed(6)),
    longitude: Number((((toDeg(lon2) + 540) % 360) - 180).toFixed(6)),
  };
}

export function refineOrEstimatePoint(rawPoint, historyPoints = []) {
  if (!rawPoint || typeof rawPoint.latitude !== 'number' || typeof rawPoint.longitude !== 'number') {
    return null;
  }
  const accuracy = typeof rawPoint.accuracy === 'number' && rawPoint.accuracy > 0 ? rawPoint.accuracy : 15;
  const n = historyPoints.length;
  if (n === 0 || accuracy <= 50) {
    return {
      latitude: rawPoint.latitude, longitude: rawPoint.longitude,
      timestamp: rawPoint.timestamp || new Date().toISOString(),
      speed: rawPoint.speed ?? null, heading: rawPoint.heading ?? null,
      accuracy, isEstimated: false,
    };
  }

  const last = historyPoints[n - 1];
  const prev = n >= 2 ? historyPoints[n - 2] : null;
  const tNow = new Date(rawPoint.timestamp || Date.now()).getTime();
  const tLast = new Date(last.timestamp).getTime();
  const dtSec = Math.max(1, (tNow - tLast) / 1000);

  if (dtSec > 180) {
    return {
      latitude: rawPoint.latitude, longitude: rawPoint.longitude,
      timestamp: rawPoint.timestamp || new Date().toISOString(),
      accuracy, isEstimated: accuracy > 100,
    };
  }

  let speed = typeof rawPoint.speed === 'number' && rawPoint.speed >= 0 ? rawPoint.speed : null;
  let heading = typeof rawPoint.heading === 'number' && rawPoint.heading >= 0 ? rawPoint.heading : null;

  if ((speed === null || heading === null) && prev) {
    const prevDt = Math.max(1, (tLast - new Date(prev.timestamp).getTime()) / 1000);
    const prevDist = calculateHaversineDistance(prev, last);
    if (speed === null) speed = Math.min(30, prevDist / prevDt);
    if (heading === null) heading = calculateBearing(prev, last);
  }

  if (speed !== null && heading !== null && speed >= 0.4) {
    const predicted = extrapolateCoordinate(last, Math.min(speed * dtSec, 300), heading);
    const trustWeight = Math.max(0.2, Math.min(0.8, 35 / accuracy));
    return {
      latitude: Number((predicted.latitude * (1 - trustWeight) + rawPoint.latitude * trustWeight).toFixed(6)),
      longitude: Number((predicted.longitude * (1 - trustWeight) + rawPoint.longitude * trustWeight).toFixed(6)),
      timestamp: rawPoint.timestamp || new Date().toISOString(),
      speed, heading, accuracy, isEstimated: true,
    };
  }

  return {
    latitude: rawPoint.latitude, longitude: rawPoint.longitude,
    timestamp: rawPoint.timestamp || new Date().toISOString(),
    accuracy, isEstimated: accuracy > 100,
  };
}

export function bridgeShortSignalGap(historyPoints = [], nextPoint, rules = null) {
  if (!Array.isArray(historyPoints) || historyPoints.length === 0 || !nextPoint) return [];
  const last = historyPoints[historyPoints.length - 1];
  const prev = historyPoints.length >= 2 ? historyPoints[historyPoints.length - 2] : null;

  const t1 = new Date(last.timestamp).getTime();
  const t2 = new Date(nextPoint.timestamp).getTime();
  const dtSec = (t2 - t1) / 1000;
  if (dtSec < DR_MIN_GAP_SEC || dtSec > DR_MAX_GAP_SEC) return [];

  const distM = calculateHaversineDistance(last, nextPoint);
  if (distM < DR_MIN_DIST_M || distM > DR_MAX_DIST_M) return [];

  const avgSpeed = distM / dtSec;
  if (avgSpeed < 0.6 || avgSpeed > 28) return [];

  const steps = Math.min(5, Math.max(1, Math.floor(distM / 60)));
  const entryHeading =
    typeof last.heading === 'number' && last.heading >= 0
      ? last.heading
      : prev
      ? calculateBearing(prev, last)
      : calculateBearing(last, nextPoint);

  const controlPoint = extrapolateCoordinate(last, distM * 0.45, entryHeading);
  const estimatedPoints = [];

  for (let i = 1; i <= steps; i += 1) {
    const u = i / (steps + 1);
    const inv = 1 - u;
    const lat = inv * inv * last.latitude + 2 * inv * u * controlPoint.latitude + u * u * nextPoint.latitude;
    const lng = inv * inv * last.longitude + 2 * inv * u * controlPoint.longitude + u * u * nextPoint.longitude;
    const timestamp = new Date(Math.round(t1 + (t2 - t1) * u)).toISOString();
    const candidate = {
      latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)),
      timestamp, isEstimated: true, label: 'Position estimée (calcul)',
    };
    if (!rules || evaluateLocationPoint(candidate, rules).allowed) {
      estimatedPoints.push(candidate);
    }
  }
  return estimatedPoints;
}

export function buildTrajectorySegments(points = []) {
  if (!Array.isArray(points) || points.length < 2) return [];
  const segments = [];
  let currentCoords = [points[0]];
  let currentType = points[0]?.isEstimated ? 'dashed' : 'solid';

  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const dist = calculateHaversineDistance(prev, curr);
    const tPrev = prev?.timestamp ? new Date(prev.timestamp).getTime() : 0;
    const tCurr = curr?.timestamp ? new Date(curr.timestamp).getTime() : 0;
    const dtSec = tPrev && tCurr ? Math.abs(tCurr - tPrev) / 1000 : 0;

    const isGap = dist > GAP_DISTANCE_METERS || (dtSec > GAP_TIME_SECONDS && dist > 80);
    const edgeType = isGap || prev?.isEstimated || curr?.isEstimated ? 'dashed' : 'solid';

    if (edgeType === currentType) {
      currentCoords.push(curr);
    } else {
      if (currentCoords.length >= 2) segments.push({ type: currentType, coordinates: currentCoords });
      currentCoords = [prev, curr];
      currentType = edgeType;
    }
  }
  if (currentCoords.length >= 2) segments.push({ type: currentType, coordinates: currentCoords });
  return segments;
}
