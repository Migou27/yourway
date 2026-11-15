import {
  calculateHaversineDistance,
  formatTimeHHMM,
} from './trackingFilters';

/**
 * Moteur pur de calcul d'image temporelle ("Hero's Path" / Mode Empreintes).
 * À partir d'un tableau de points GPS triés et d'un ratio de progression [0..1],
 * retourne la position interpolée à l'instant T, le tracé parcouru jusqu'à T,
 * l'horodatage exact et la distance cumulée.
 */
export function computeReplayFrame(points = [], progressRatio = 1) {
  if (!Array.isArray(points) || points.length === 0) {
    return {
      progress: 0,
      currentPosition: null,
      currentTimestamp: null,
      currentTimeFormatted: '--:--',
      currentLabel: 'Aucun point',
      traversedPoints: [],
      cumulativeDistanceMeters: 0,
      cumulativeDistanceKm: '0.00',
      currentIndex: 0,
    };
  }

  const sorted = points
    .slice()
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  if (sorted.length === 1) {
    const only = sorted[0];
    return {
      progress: 1,
      currentPosition: { latitude: only.latitude, longitude: only.longitude },
      currentTimestamp: only.timestamp,
      currentTimeFormatted: formatTimeHHMM(only.timestamp) || '--:--',
      currentLabel: only.label || 'Point unique',
      traversedPoints: [only],
      cumulativeDistanceMeters: 0,
      cumulativeDistanceKm: '0.00',
      currentIndex: 0,
    };
  }

  const clamped = Math.max(0, Math.min(1, Number(progressRatio) || 0));
  const maxIndex = sorted.length - 1;
  const exactPos = clamped * maxIndex;
  const lowerIdx = Math.floor(exactPos);
  const upperIdx = Math.min(maxIndex, lowerIdx + 1);
  const segmentFraction = exactPos - lowerIdx;

  const p1 = sorted[lowerIdx];
  const p2 = sorted[upperIdx];

  const lat = p1.latitude + (p2.latitude - p1.latitude) * segmentFraction;
  const lng = p1.longitude + (p2.longitude - p1.longitude) * segmentFraction;

  const t1 = new Date(p1.timestamp).getTime();
  const t2 = new Date(p2.timestamp).getTime();
  const interpolatedMs = t1 + (t2 - t1) * segmentFraction;
  const currentIso = new Date(interpolatedMs).toISOString();

  const currentPosition = { latitude: lat, longitude: lng };
  const traversedPoints = sorted.slice(0, lowerIdx + 1).map((pt) => ({
    latitude: pt.latitude,
    longitude: pt.longitude,
  }));

  if (segmentFraction > 0.01) {
    traversedPoints.push(currentPosition);
  }

  let cumulativeMeters = 0;
  for (let i = 1; i <= lowerIdx; i += 1) {
    cumulativeMeters += calculateHaversineDistance(sorted[i - 1], sorted[i]);
  }
  if (segmentFraction > 0 && upperIdx > lowerIdx) {
    cumulativeMeters += calculateHaversineDistance(p1, currentPosition);
  }

  const activePoint = segmentFraction > 0.5 ? p2 : p1;

  return {
    progress: clamped,
    currentPosition,
    currentTimestamp: currentIso,
    currentTimeFormatted: formatTimeHHMM(currentIso) || '--:--',
    currentLabel: activePoint.label || `Étape ${lowerIdx + 1}/${sorted.length}`,
    traversedPoints,
    cumulativeDistanceMeters: Math.round(cumulativeMeters),
    cumulativeDistanceKm: (cumulativeMeters / 1000).toFixed(2),
    currentIndex: Math.round(exactPos),
  };
}
