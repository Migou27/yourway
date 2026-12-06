import { calculateHaversineDistance, evaluateLocationPoint } from './trackingFilters';

const EARTH_RADIUS_M = 6371000;
const GAP_DISTANCE_METERS = 280;
const GAP_TIME_SECONDS = 180;
const DR_MIN_GAP_SEC = 12;
const DR_MAX_GAP_SEC = 900;
const DR_MIN_DIST_M = 25;
const DR_MAX_DIST_M = 5000;
const MIN_DISPLACEMENT_M = 12;

export function isMeaningfulDisplacement(prevPoint, nextPoint) {
  if (!prevPoint || !nextPoint) return true;
  const distM = calculateHaversineDistance(prevPoint, nextPoint);
  const accuracy = typeof nextPoint.accuracy === 'number' && nextPoint.accuracy > 0 ? nextPoint.accuracy : 15;
  const speed = typeof nextPoint.speed === 'number' && nextPoint.speed >= 0 ? nextPoint.speed : null;
  const noiseFloor = Math.max(MIN_DISPLACEMENT_M, Math.min(35, accuracy * 0.65));
  if (speed !== null && speed >= 0.7 && distM >= 10) return true;
  return distM >= noiseFloor;
}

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
  const sinLat2 = Math.sin(lat1) * Math.cos(angDist) + Math.cos(lat1) * Math.sin(angDist) * Math.cos(brng);
  const lat2 = Math.asin(Math.max(-1, Math.min(1, sinLat2)));
  const lon2 = lon1 + Math.atan2(Math.sin(brng) * Math.sin(angDist) * Math.cos(lat1), Math.cos(angDist) - Math.sin(lat1) * sinLat2);
  return { latitude: Number(toDeg(lat2).toFixed(6)), longitude: Number((((toDeg(lon2) + 540) % 360) - 180).toFixed(6)) };
}

export function deriveKinematics(last, prev) {
  if (!last) return { speed: 0, heading: null };
  let speed = typeof last.speed === 'number' && last.speed > 0.3 ? last.speed : null;
  let heading = typeof last.heading === 'number' && last.heading >= 0 ? last.heading : null;
  if ((speed === null || heading === null) && prev) {
    const tLast = new Date(last.timestamp || last.timeMs || Date.now()).getTime();
    const tPrev = new Date(prev.timestamp || prev.timeMs || Date.now()).getTime();
    const dtSec = Math.max(1, Math.abs(tLast - tPrev) / 1000);
    const dist = calculateHaversineDistance(prev, last);
    if (speed === null && dist >= 3) speed = Math.min(45, dist / dtSec);
    if (heading === null && dist >= 2) heading = calculateBearing(prev, last);
  }
  return { speed: speed ?? 0, heading };
}

export function refineOrEstimatePoint(rawPoint, historyPoints = []) {
  if (!rawPoint || typeof rawPoint.latitude !== 'number' || typeof rawPoint.longitude !== 'number') return null;
  const accuracy = typeof rawPoint.accuracy === 'number' && rawPoint.accuracy > 0 ? rawPoint.accuracy : 15;
  const explicitlyEstimated = Boolean(rawPoint.isEstimated);
  const n = historyPoints.length;
  if (n === 0 || accuracy <= 65 || explicitlyEstimated) {
    return {
      latitude: rawPoint.latitude, longitude: rawPoint.longitude,
      timestamp: rawPoint.timestamp || new Date().toISOString(),
      speed: rawPoint.speed ?? null, heading: rawPoint.heading ?? null,
      accuracy, isEstimated: explicitlyEstimated, ...(rawPoint.label ? { label: rawPoint.label } : {}),
    };
  }
  const last = historyPoints[n - 1];
  const prev = n >= 2 ? historyPoints[n - 2] : null;
  const tNow = new Date(rawPoint.timestamp || Date.now()).getTime();
  const dtSec = Math.max(1, (tNow - new Date(last.timestamp).getTime()) / 1000);
  if (dtSec > 300) {
    return {
      latitude: rawPoint.latitude, longitude: rawPoint.longitude,
      timestamp: rawPoint.timestamp || new Date().toISOString(), accuracy, isEstimated: accuracy > 250,
    };
  }
  const { speed, heading } = deriveKinematics({ ...rawPoint, timestamp: rawPoint.timestamp || tNow }, last || prev);
  if (speed >= 0.35 && heading !== null) {
    const predicted = extrapolateCoordinate(last, Math.min(speed * dtSec, 600), heading);
    const trustWeight = Math.max(0.25, Math.min(0.85, 45 / accuracy));
    return {
      latitude: Number((predicted.latitude * (1 - trustWeight) + rawPoint.latitude * trustWeight).toFixed(6)),
      longitude: Number((predicted.longitude * (1 - trustWeight) + rawPoint.longitude * trustWeight).toFixed(6)),
      timestamp: rawPoint.timestamp || new Date().toISOString(), speed, heading, accuracy, isEstimated: accuracy > 220,
    };
  }
  return {
    latitude: rawPoint.latitude, longitude: rawPoint.longitude,
    timestamp: rawPoint.timestamp || new Date().toISOString(), accuracy, isEstimated: accuracy > 220,
  };
}

export function estimateNextDeadReckoningPoint(historyPoints = [], nowMs = Date.now(), stepIndex = 1) {
  if (!Array.isArray(historyPoints) || historyPoints.length === 0) return null;
  const last = historyPoints[historyPoints.length - 1];
  const prev = historyPoints.length >= 2 ? historyPoints[historyPoints.length - 2] : null;
  const lastTimeMs = new Date(last.timestamp || last.timeMs || nowMs).getTime();
  const elapsedSec = (nowMs - lastTimeMs) / 1000;
  if (elapsedSec < 10 || elapsedSec > 600) return null;

  const { speed, heading } = deriveKinematics(last, prev);
  if (speed < 0.35 || heading === null) return null;

  const damping = Math.pow(0.88, Math.max(0, stepIndex - 1));
  const stepDist = Math.min(250, Math.max(8, speed * Math.min(elapsedSec, 25) * damping));
  const coords = extrapolateCoordinate(last, stepDist, heading);
  if (!coords) return null;

  return {
    latitude: coords.latitude, longitude: coords.longitude,
    timestamp: new Date(nowMs).toISOString(),
    speed: Number((speed * damping).toFixed(2)), heading,
    accuracy: 90, isEstimated: true, label: 'Position estimée (calcul hors-ligne)',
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
  if (avgSpeed < 0.35 || avgSpeed > 45) return [];

  const steps = Math.min(12, Math.max(1, Math.floor(distM / 65)));
  const { heading: kinHeading } = deriveKinematics(last, prev);
  const entryHeading = kinHeading !== null ? kinHeading : calculateBearing(last, nextPoint);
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
      timestamp, speed: Number(avgSpeed.toFixed(2)), heading: entryHeading,
      isEstimated: true, label: 'Position estimée (calcul)',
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

    const isGap = !curr?.isTransit && (dist > GAP_DISTANCE_METERS || (dtSec > GAP_TIME_SECONDS && dist > 80));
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
