import { calculateHaversineDistance } from './trackingFilters';
import { extrapolateCoordinate } from './deadReckoning';

const MIN_OVERVIEW_DELTA = 0.0065;

function perpendicularDistSq(point, lineStart, lineEnd) {
  let x = lineStart.longitude;
  let y = lineStart.latitude;
  let dx = lineEnd.longitude - x;
  let dy = lineEnd.latitude - y;
  if (dx !== 0 || dy !== 0) {
    const t = ((point.longitude - x) * dx + (point.latitude - y) * dy) / (dx * dx + dy * dy);
    if (t > 1) { x = lineEnd.longitude; y = lineEnd.latitude; }
    else if (t > 0) { x += dx * t; y += dy * t; }
  }
  dx = point.longitude - x;
  dy = point.latitude - y;
  return dx * dx + dy * dy;
}

/**
 * Simplification Ramer-Douglas-Peucker itérative pour réduire le nombre
 * de sommets envoyés à Apple Maps (MapKit) sans déformer le tracé.
 */
export function simplifyCoordinates(coords = [], toleranceDeg = null) {
  if (!Array.isArray(coords) || coords.length <= 3) return coords || [];
  const tol = toleranceDeg !== null
    ? toleranceDeg
    : coords.length > 900 ? 0.00012 : coords.length > 350 ? 0.000065 : coords.length > 140 ? 0.000035 : 0;
  if (tol <= 0) return coords;

  const sqTol = tol * tol;
  const keep = new Uint8Array(coords.length);
  keep[0] = 1;
  keep[coords.length - 1] = 1;
  const stack = [[0, coords.length - 1]];

  while (stack.length > 0) {
    const [first, last] = stack.pop();
    let maxSq = 0;
    let maxIdx = -1;
    for (let i = first + 1; i < last; i += 1) {
      const sq = perpendicularDistSq(coords[i], coords[first], coords[last]);
      if (sq > maxSq) { maxSq = sq; maxIdx = i; }
    }
    if (maxSq > sqTol && maxIdx !== -1) {
      keep[maxIdx] = 1;
      if (maxIdx - first > 1) stack.push([first, maxIdx]);
      if (last - maxIdx > 1) stack.push([maxIdx, last]);
    }
  }

  const out = [];
  for (let i = 0; i < coords.length; i += 1) {
    if (keep[i]) out.push(coords[i]);
  }
  return out;
}

/**
 * Calcule la région englobante (vue globale) d'un parcours.
 */
export function computeBoundingRegion(points = []) {
  const valid = (points || []).filter((p) => p && typeof p.latitude === 'number' && typeof p.longitude === 'number');
  if (valid.length === 0) return null;

  let minLat = valid[0].latitude;
  let maxLat = valid[0].latitude;
  let minLng = valid[0].longitude;
  let maxLng = valid[0].longitude;
  for (let i = 1; i < valid.length; i += 1) {
    const { latitude, longitude } = valid[i];
    if (latitude < minLat) minLat = latitude;
    if (latitude > maxLat) maxLat = latitude;
    if (longitude < minLng) minLng = longitude;
    if (longitude > maxLng) maxLng = longitude;
  }

  const latSpan = maxLat - minLat;
  const lngSpan = maxLng - minLng;
  const latitudeDelta = Math.max(MIN_OVERVIEW_DELTA, latSpan * 1.38);
  const longitudeDelta = Math.max(MIN_OVERVIEW_DELTA, lngSpan * 1.38);
  const spanMeters = calculateHaversineDistance({ latitude: minLat, longitude: minLng }, { latitude: maxLat, longitude: maxLng });

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta,
    longitudeDelta,
    spanMeters,
    fitCoordinates: [
      { latitude: minLat, longitude: minLng },
      { latitude: maxLat, longitude: maxLng },
    ],
  };
}

/**
 * Calcule l'altitude Apple Maps idéale (mètres) par paliers stables.
 * Évite les micro-zooms parasites sur de petites variations GPS à pied ou en ville.
 */
export function computeTargetAltitude(speedKmh = 0, transportMode = 'walk') {
  const v = Math.max(0, Number(speedKmh) || 0);
  if (transportMode === 'break') return 1200;
  if (transportMode === 'dashed') return v > 60 ? 12000 : 5000;
  if (transportMode === 'walk' && v < 16) return 1150;
  if (transportMode === 'transit') {
    if (v >= 170) return 28000;
    if (v >= 95) return 20000;
    if (v >= 45) return 11000;
    return 5500;
  }
  if (v < 16) return 1150;
  if (v < 50) return 3800;
  if (v < 100) return 10500;
  return 20000;
}

/**
 * Anticipe légèrement la position devant le curseur (utilitaire conservé pour compatibilité).
 */
export function computeLookAheadCenter(position, bearingDeg, speedKmh = 0, altitudeM = 1200) {
  if (!position) return null;
  if (speedKmh < 3 || typeof bearingDeg !== 'number' || Number.isNaN(bearingDeg)) {
    return { latitude: position.latitude, longitude: position.longitude };
  }
  const lookAheadMeters = Math.min(4500, Math.max(35, altitudeM * 0.11));
  const projected = extrapolateCoordinate(position, lookAheadMeters, bearingDeg);
  return projected || { latitude: position.latitude, longitude: position.longitude };
}

/**
 * Easing quintique (smootherstep : accélération et décélération infiniment douces)
 * pour un zoom initial cinématique et velouté.
 */
export function easeInOutCubic(t) {
  const c = Math.max(0, Math.min(1, Number(t) || 0));
  return c * c * c * (c * (c * 6 - 15) + 10);
}

/**
 * Interpole une caméra entre deux états (centre linéaire + altitude logarithmique).
 */
export function interpolateCameraFlyIn(fromCam, toCam, rawT) {
  if (!fromCam || !toCam) return toCam || fromCam;
  const e = easeInOutCubic(rawT);
  const safeFromAlt = Math.max(250, Number(fromCam.altitude) || 2000);
  const safeToAlt = Math.max(250, Number(toCam.altitude) || 1200);
  const logAlt = Math.log(safeFromAlt) + (Math.log(safeToAlt) - Math.log(safeFromAlt)) * e;
  return {
    latitude: fromCam.latitude + (toCam.latitude - fromCam.latitude) * e,
    longitude: fromCam.longitude + (toCam.longitude - fromCam.longitude) * e,
    altitude: Math.round(Math.exp(logAlt)),
  };
}

/**
 * Suivi caméra calme avec laisse (dead-zone ~4.5% de l'altitude) et garde-fou
 * garantissant que le point reste toujours dans la fenêtre centrale (<= 12.5%).
 */
export function stepCameraFollow(prev, target, dtSec = 0.016, useLeash = true) {
  if (!prev || !target) return target;
  const distM = calculateHaversineDistance(prev, target);
  const safePrevAlt = Math.max(250, Number(prev.altitude) || 1150);
  const safeTargetAlt = Math.max(250, Number(target.altitude) || 1150);
  if (distM > Math.max(15000, safePrevAlt * 3)) return target;

  const dt = Math.max(0.004, Math.min(0.1, Number(dtSec) || 0.016));
  const altRatio = safeTargetAlt / safePrevAlt;
  let nextAlt = safePrevAlt;
  if (Math.abs(altRatio - 1) > 0.06) {
    const altAlpha = 1 - Math.exp(-dt / (safeTargetAlt > safePrevAlt ? 0.34 : 0.58));
    nextAlt = Math.exp(Math.log(safePrevAlt) + (Math.log(safeTargetAlt) - Math.log(safePrevAlt)) * altAlpha);
  }

  const leashM = useLeash ? Math.max(35, nextAlt * 0.045) : 0;
  const maxOffsetM = useLeash ? Math.max(95, nextAlt * 0.125) : 0;
  let nextLat = prev.latitude;
  let nextLng = prev.longitude;
  if (distM > leashM) {
    const excessRatio = (distM - leashM) / Math.max(1, distM);
    const desiredLat = prev.latitude + (target.latitude - prev.latitude) * excessRatio;
    const desiredLng = prev.longitude + (target.longitude - prev.longitude) * excessRatio;
    const posAlpha = 1 - Math.exp(-dt / (distM > nextAlt * 0.11 ? 0.065 : 0.14));
    nextLat = prev.latitude + (desiredLat - prev.latitude) * posAlpha;
    nextLng = prev.longitude + (desiredLng - prev.longitude) * posAlpha;

    const afterDistM = calculateHaversineDistance({ latitude: nextLat, longitude: nextLng }, target);
    if (useLeash && afterDistM > maxOffsetM) {
      const pullRatio = (afterDistM - maxOffsetM) / Math.max(1, afterDistM);
      nextLat += (target.latitude - nextLat) * pullRatio;
      nextLng += (target.longitude - nextLng) * pullRatio;
    }
  }
  return { latitude: nextLat, longitude: nextLng, altitude: Math.round(nextAlt) };
}

export function smoothCameraState(prev, target) {
  return stepCameraFollow(prev, target, 0.08, false);
}
