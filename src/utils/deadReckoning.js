import { calculateHaversineDistance, evaluateLocationPoint } from './trackingFilters';
import { MAX_REALISTIC_SPEED_MS, GOOD_ACCURACY_M, getLastRealPoint, validateRawGpsFix, isVoluntaryBreak, isTotalGpsLoss, shortestAngleDiffDeg } from './locationQuality';

const EARTH_RADIUS_M = 6371000;
const DR_MIN_GAP_SEC = 35;
const DR_MAX_GAP_SEC = 900;
const DR_MIN_DIST_M = 25;
const DR_MAX_DIST_M = 15000;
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
  const lat1 = toRad(fromCoord.latitude), lat2 = toRad(toCoord.latitude);
  const dLon = toRad(toCoord.longitude - fromCoord.longitude);
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

export function extrapolateCoordinate(origin, distanceMeters, bearingDegrees) {
  if (!origin || !distanceMeters || distanceMeters <= 0) return origin ? { latitude: origin.latitude, longitude: origin.longitude } : null;
  const angDist = distanceMeters / EARTH_RADIUS_M, brng = toRad(bearingDegrees || 0);
  const lat1 = toRad(origin.latitude), lon1 = toRad(origin.longitude);
  const sinLat2 = Math.sin(lat1) * Math.cos(angDist) + Math.cos(lat1) * Math.sin(angDist) * Math.cos(brng);
  const lat2 = Math.asin(Math.max(-1, Math.min(1, sinLat2)));
  const lon2 = lon1 + Math.atan2(Math.sin(brng) * Math.sin(angDist) * Math.cos(lat1), Math.cos(angDist) - Math.sin(lat1) * sinLat2);
  return { latitude: Number(toDeg(lat2).toFixed(6)), longitude: Number((((toDeg(lon2) + 540) % 360) - 180).toFixed(6)) };
}

export function deriveKinematics(last, prev) {
  if (!last) return { speed: 0, heading: null };
  let speed = typeof last.speed === 'number' && last.speed > 0.3 ? Math.min(MAX_REALISTIC_SPEED_MS, last.speed) : null;
  let heading = typeof last.heading === 'number' && last.heading >= 0 ? last.heading : null;
  if ((speed === null || heading === null) && prev) {
    const tLast = new Date(last.timestamp || last.timeMs || Date.now()).getTime();
    const tPrev = new Date(prev.timestamp || prev.timeMs || Date.now()).getTime();
    const dtSec = Math.max(1, Math.abs(tLast - tPrev) / 1000);
    const dist = calculateHaversineDistance(prev, last);
    if (speed === null && dist >= 3) speed = Math.min(MAX_REALISTIC_SPEED_MS, dist / dtSec);
    if (heading === null && dist >= 3) heading = calculateBearing(prev, last);
  }
  return { speed: speed ?? 0, heading };
}

export function refineOrEstimatePoint(rawPoint, historyPoints = []) {
  const realPoints = (historyPoints || []).filter((p) => p && !p.isEstimated);
  const lastReal = getLastRealPoint(historyPoints);
  const check = validateRawGpsFix(rawPoint, lastReal, realPoints.slice(-25));
  if (!check.valid) return null;

  const accuracy = check.accuracy;
  const explicitlyEstimated = Boolean(rawPoint.isEstimated);
  const timestamp = rawPoint.timestamp || new Date().toISOString();

  if (!lastReal || accuracy <= GOOD_ACCURACY_M || explicitlyEstimated) {
    return {
      latitude: rawPoint.latitude, longitude: rawPoint.longitude, timestamp,
      speed: rawPoint.speed ?? null, heading: rawPoint.heading ?? null,
      accuracy, isEstimated: explicitlyEstimated, ...(rawPoint.label ? { label: rawPoint.label } : {}),
    };
  }

  const tNow = new Date(timestamp).getTime();
  const dtSec = Math.max(1, (tNow - new Date(lastReal.timestamp).getTime()) / 1000);
  if (dtSec > 300) {
    return { latitude: rawPoint.latitude, longitude: rawPoint.longitude, timestamp, accuracy, isEstimated: accuracy > 200 };
  }

  const prevReal = realPoints.length >= 2 ? realPoints[realPoints.length - 2] : null;
  const { speed, heading } = deriveKinematics(lastReal, prevReal);
  const chordBearing = calculateBearing(lastReal, rawPoint);
  const headingAligned = heading !== null && shortestAngleDiffDeg(heading, chordBearing) <= 45;

  if (speed >= 0.5 && headingAligned) {
    const predicted = extrapolateCoordinate(lastReal, Math.min(speed * dtSec, 5000), heading);
    const trustWeight = Math.max(0.45, Math.min(0.88, 65 / accuracy));
    return {
      latitude: Number((predicted.latitude * (1 - trustWeight) + rawPoint.latitude * trustWeight).toFixed(6)),
      longitude: Number((predicted.longitude * (1 - trustWeight) + rawPoint.longitude * trustWeight).toFixed(6)),
      timestamp, speed, heading: chordBearing, accuracy, isEstimated: accuracy > 200,
    };
  }
  return { latitude: rawPoint.latitude, longitude: rawPoint.longitude, timestamp, accuracy, isEstimated: accuracy > 200 };
}

export function estimateNextDeadReckoningPoint(historyPoints = [], nowMs = Date.now(), stepIndex = 1) {
  if (!Array.isArray(historyPoints) || historyPoints.length === 0 || stepIndex > 4) return null;
  const last = historyPoints[historyPoints.length - 1];
  const realPoints = historyPoints.filter((p) => p && !p.isEstimated);
  if (realPoints.length === 0) return null;
  const anchor = realPoints[realPoints.length - 1];
  const prevAnchor = realPoints.length >= 2 ? realPoints[realPoints.length - 2] : null;
  const lastTimeMs = new Date(last.timestamp || last.timeMs || nowMs).getTime();
  const anchorTimeMs = new Date(anchor.timestamp || anchor.timeMs || nowMs).getTime();
  const elapsedSec = (nowMs - lastTimeMs) / 1000;
  const totalBlindSec = (nowMs - anchorTimeMs) / 1000;
  if (elapsedSec < 10 || elapsedSec > 120 || totalBlindSec > 180) return null;

  const { speed, heading } = deriveKinematics(anchor, prevAnchor);
  if (speed < 0.8 || heading === null) return null;

  const damping = Math.pow(0.85, Math.max(0, stepIndex - 1));
  const stepDist = Math.min(600, Math.max(8, speed * Math.min(elapsedSec, 20) * damping));
  if (calculateHaversineDistance(anchor, last) + stepDist > 2200) return null;
  const coords = extrapolateCoordinate(last, stepDist, heading);
  if (!coords) return null;

  return {
    latitude: coords.latitude, longitude: coords.longitude,
    timestamp: new Date(nowMs).toISOString(),
    speed: Number((speed * damping).toFixed(2)), heading,
    accuracy: 95, isEstimated: true, label: 'Position estimée (hors-ligne)',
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
  if (avgSpeed < 0.35 || avgSpeed > MAX_REALISTIC_SPEED_MS) return [];

  const steps = Math.min(12, Math.max(1, Math.floor(distM / Math.max(65, avgSpeed * 12))));
  const chordBearing = calculateBearing(last, nextPoint);
  const { heading: kinHeading } = deriveKinematics(last, prev);
  const useCurve = kinHeading !== null && shortestAngleDiffDeg(kinHeading, chordBearing) <= 35;
  const controlPoint = useCurve ? extrapolateCoordinate(last, distM * 0.45, kinHeading) : null;
  const estimatedPoints = [];

  for (let i = 1; i <= steps; i += 1) {
    const u = i / (steps + 1);
    const inv = 1 - u;
    const lat = controlPoint
      ? inv * inv * last.latitude + 2 * inv * u * controlPoint.latitude + u * u * nextPoint.latitude
      : last.latitude + (nextPoint.latitude - last.latitude) * u;
    const lng = controlPoint
      ? inv * inv * last.longitude + 2 * inv * u * controlPoint.longitude + u * u * nextPoint.longitude
      : last.longitude + (nextPoint.longitude - last.longitude) * u;
    const candidate = {
      latitude: Number(lat.toFixed(6)), longitude: Number(lng.toFixed(6)),
      timestamp: new Date(Math.round(t1 + (t2 - t1) * u)).toISOString(),
      speed: Number(avgSpeed.toFixed(2)), heading: chordBearing,
      isEstimated: true, label: 'Perte GPS · position estimée',
    };
    if (!rules || evaluateLocationPoint(candidate, rules).allowed) estimatedPoints.push(candidate);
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
    if (isVoluntaryBreak(prev, curr)) {
      if (currentCoords.length >= 2) segments.push({ type: currentType, coordinates: currentCoords });
      currentCoords = [curr];
      currentType = curr?.isEstimated ? 'dashed' : 'solid';
      continue;
    }
    const edgeType = isTotalGpsLoss(prev, curr) ? 'dashed' : 'solid';
    if (edgeType === currentType) currentCoords.push(curr);
    else {
      if (currentCoords.length >= 2) segments.push({ type: currentType, coordinates: currentCoords });
      currentCoords = [prev, curr];
      currentType = edgeType;
    }
  }
  if (currentCoords.length >= 2) segments.push({ type: currentType, coordinates: currentCoords });
  return segments;
}
