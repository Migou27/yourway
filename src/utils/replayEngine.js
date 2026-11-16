import {
  calculateHaversineDistance,
  formatTimeHHMM,
} from './trackingFilters';

const GAP_DISTANCE_METERS = 280;
const GAP_TIME_SECONDS = 180;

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
  const t1 = new Date(p1.timestamp).getTime();
  const t2 = new Date(p2.timestamp).getTime();
  const segDist = calculateHaversineDistance(p1, p2);
  const segDtSec = Math.abs(t2 - t1) / 1000;
  const isGapSegment = segDist > GAP_DISTANCE_METERS || (segDtSec > GAP_TIME_SECONDS && segDist > 80);

  const lat = isGapSegment
    ? (segmentFraction < 0.5 ? p1.latitude : p2.latitude)
    : p1.latitude + (p2.latitude - p1.latitude) * segmentFraction;
  const lng = isGapSegment
    ? (segmentFraction < 0.5 ? p1.longitude : p2.longitude)
    : p1.longitude + (p2.longitude - p1.longitude) * segmentFraction;

  const interpolatedMs = t1 + (t2 - t1) * segmentFraction;
  const currentIso = new Date(interpolatedMs).toISOString();

  const currentPosition = {
    latitude: lat,
    longitude: lng,
    timestamp: currentIso,
    isEstimated: Boolean(p1.isEstimated || p2.isEstimated || isGapSegment),
  };

  const traversedPoints = sorted.slice(0, lowerIdx + 1).map((pt) => ({
    latitude: pt.latitude,
    longitude: pt.longitude,
    timestamp: pt.timestamp,
    isEstimated: Boolean(pt.isEstimated),
  }));

  if (segmentFraction > 0.01 && !isGapSegment) {
    traversedPoints.push(currentPosition);
  }

  let cumulativeMeters = 0;
  for (let i = 1; i <= lowerIdx; i += 1) {
    cumulativeMeters += calculateHaversineDistance(sorted[i - 1], sorted[i]);
  }
  if (segmentFraction > 0 && upperIdx > lowerIdx && !isGapSegment) {
    cumulativeMeters += calculateHaversineDistance(p1, currentPosition);
  }

  const activePoint = segmentFraction > 0.5 ? p2 : p1;
  const fallbackLabel = isGapSegment
    ? 'Interruption GPS · segment estimé'
    : activePoint.isEstimated
    ? 'Position estimée (calcul)'
    : `Étape ${lowerIdx + 1}/${sorted.length}`;

  return {
    progress: clamped,
    currentPosition,
    currentTimestamp: currentIso,
    currentTimeFormatted: formatTimeHHMM(currentIso) || '--:--',
    currentLabel: activePoint.label || fallbackLabel,
    traversedPoints,
    cumulativeDistanceMeters: Math.round(cumulativeMeters),
    cumulativeDistanceKm: (cumulativeMeters / 1000).toFixed(2),
    currentIndex: Math.round(exactPos),
  };
}
