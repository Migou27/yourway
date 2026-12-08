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
 * Calcule l'altitude Apple Maps idéale (mètres) en fonction de la vitesse instantanée.
 * Plus on va vite (train/TGV), plus la caméra dézoome pour garder le tracé lisible
 * et permettre à MapKit de charger les tuiles sans saccades.
 */
export function computeTargetAltitude(speedKmh = 0, transportMode = 'walk') {
  const v = Math.max(0, Number(speedKmh) || 0);
  if (transportMode === 'dashed') return Math.max(4500, Math.min(28000, 3500 + v * 140));

  let altitude;
  if (v <= 7) {
    altitude = 850 + v * 50;
  } else if (v <= 25) {
    altitude = 1200 + (v - 7) * 95;
  } else if (v <= 70) {
    altitude = 2910 + (v - 25) * 115;
  } else if (v <= 170) {
    altitude = 8085 + (v - 70) * 175;
  } else {
    altitude = 25585 + (v - 170) * 120;
  }

  if (transportMode === 'transit') altitude = Math.max(altitude, 4200);
  return Math.round(Math.max(800, Math.min(48000, altitude)));
}

/**
 * Anticipe légèrement la position devant le curseur (look-ahead) pour que
 * l'utilisateur voie où va le trajet et qu'Apple Maps précharge les tuiles à venir.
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
 * Easing cubique doux pour le zoom initial rapide (fly-in).
 */
export function easeInOutCubic(t) {
  const clamped = Math.max(0, Math.min(1, Number(t) || 0));
  return clamped < 0.5
    ? 4 * clamped * clamped * clamped
    : 1 - Math.pow(-2 * clamped + 2, 3) / 2;
}

/**
 * Interpole une caméra entre deux états (centre linéaire + altitude logarithmique
 * pour une vitesse de zoom optiquement constante).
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
 * Filtrage exponentiel continu (indépendant du framerate) pour le suivi caméra
 * 60 fps sans à-coups. Altitude lissée en espace logarithmique (dézoom rapide,
 * re-zoom doux).
 */
export function stepCameraFollow(prev, target, dtSec = 0.016) {
  if (!prev || !target) return target;
  const distJumpM = calculateHaversineDistance(prev, target);
  if (distJumpM > 15000) return target;

  const dt = Math.max(0.004, Math.min(0.1, Number(dtSec) || 0.016));
  const posAlpha = 1 - Math.exp(-dt / 0.14);
  const altTau = target.altitude > prev.altitude ? 0.22 : 0.45;
  const altAlpha = 1 - Math.exp(-dt / altTau);

  const safePrevAlt = Math.max(250, Number(prev.altitude) || 1200);
  const safeTargetAlt = Math.max(250, Number(target.altitude) || 1200);
  const nextAlt = Math.exp(Math.log(safePrevAlt) + (Math.log(safeTargetAlt) - Math.log(safePrevAlt)) * altAlpha);

  return {
    latitude: prev.latitude + (target.latitude - prev.latitude) * posAlpha,
    longitude: prev.longitude + (target.longitude - prev.longitude) * posAlpha,
    altitude: Math.round(nextAlt),
  };
}

/**
 * Lisse la cible caméra (compatibilité pas fixe).
 */
export function smoothCameraState(prev, target) {
  return stepCameraFollow(prev, target, 0.08);
}
