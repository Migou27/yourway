import { calculateHaversineDistance, formatTimeHHMM } from './trackingFilters';
import { isVoluntaryBreak, isTotalGpsLoss } from './locationQuality';

/**
 * Pré-indexe les points une seule fois (tri + distances cumulées)
 * pour garantir un scrubbing O(log N) ultra-fluide même avec > 2000 points.
 */
export function prepareTrajectory(points = []) {
  if (!Array.isArray(points) || points.length === 0) {
    return { sorted: [], cumDist: [], segIsGap: [], segIsBreak: [], totalDist: 0 };
  }
  const sorted = points
    .filter((pt) => pt && typeof pt.latitude === 'number' && typeof pt.longitude === 'number')
    .slice()
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  const n = sorted.length;
  const cumDist = new Array(n).fill(0);
  const segIsGap = new Array(n).fill(false);
  const segIsBreak = new Array(n).fill(false);

  for (let i = 1; i < n; i += 1) {
    const p1 = sorted[i - 1];
    const p2 = sorted[i];
    const isBreak = isVoluntaryBreak(p1, p2);
    segIsBreak[i - 1] = isBreak;
    if (isBreak) {
      cumDist[i] = cumDist[i - 1];
      continue;
    }
    const dist = calculateHaversineDistance(p1, p2);
    segIsGap[i - 1] = isTotalGpsLoss(p1, p2);
    cumDist[i] = cumDist[i - 1] + dist;
  }

  return {
    sorted,
    cumDist,
    segIsGap,
    segIsBreak,
    totalDist: n > 0 ? cumDist[n - 1] : 0,
  };
}

function findSegmentByDistance(cumDist, targetDist) {
  let low = 0;
  let high = cumDist.length - 1;
  while (low < high - 1) {
    const mid = (low + high) >> 1;
    if (cumDist[mid] <= targetDist) low = mid;
    else high = mid;
  }
  return low;
}

export function computeReplayFrame(pointsOrPrepared = [], progressRatio = 1) {
  const prepared = Array.isArray(pointsOrPrepared)
    ? prepareTrajectory(pointsOrPrepared)
    : pointsOrPrepared || prepareTrajectory([]);

  const { sorted, cumDist, segIsGap, segIsBreak = [], totalDist } = prepared;

  if (!sorted || sorted.length === 0) {
    return {
      progress: 0, currentPosition: null, currentTimestamp: null,
      currentTimeFormatted: '--:--', currentLabel: 'Aucun point',
      traversedPoints: [], cumulativeDistanceMeters: 0, cumulativeDistanceKm: '0.00', currentIndex: 0,
    };
  }

  if (sorted.length === 1) {
    const only = sorted[0];
    return {
      progress: 1,
      currentPosition: { latitude: only.latitude, longitude: only.longitude },
      currentTimestamp: only.timestamp,
      currentTimeFormatted: formatTimeHHMM(only.timestamp) || '--:--',
      currentLabel: only.label || 'Position initiale',
      traversedPoints: [only],
      cumulativeDistanceMeters: 0,
      cumulativeDistanceKm: '0.00',
      currentIndex: 0,
    };
  }

  const clamped = Math.max(0, Math.min(1, Number(progressRatio) || 0));
  const maxIndex = sorted.length - 1;
  let lowerIdx;
  let upperIdx;
  let segmentFraction;
  let cumulativeMeters = 0;

  if (totalDist > 1) {
    cumulativeMeters = clamped * totalDist;
    lowerIdx = findSegmentByDistance(cumDist, cumulativeMeters);
    upperIdx = Math.min(maxIndex, lowerIdx + 1);
    const segLen = cumDist[upperIdx] - cumDist[lowerIdx];
    segmentFraction = segLen > 0.1 ? (cumulativeMeters - cumDist[lowerIdx]) / segLen : 0;
  } else {
    const exactPos = clamped * maxIndex;
    lowerIdx = Math.floor(exactPos);
    upperIdx = Math.min(maxIndex, lowerIdx + 1);
    segmentFraction = exactPos - lowerIdx;
  }

  const p1 = sorted[lowerIdx];
  const p2 = sorted[upperIdx];
  const isBreakSegment = Boolean(segIsBreak[lowerIdx]);
  const isGapSegment = Boolean(segIsGap[lowerIdx]);
  const noInterp = isBreakSegment || isGapSegment;
  const t1 = new Date(p1.timestamp).getTime();
  const t2 = new Date(p2.timestamp).getTime();

  const lat = noInterp
    ? (segmentFraction < 0.5 ? p1.latitude : p2.latitude)
    : p1.latitude + (p2.latitude - p1.latitude) * segmentFraction;
  const lng = noInterp
    ? (segmentFraction < 0.5 ? p1.longitude : p2.longitude)
    : p1.longitude + (p2.longitude - p1.longitude) * segmentFraction;

  const interpolatedMs = t1 + (t2 - t1) * segmentFraction;
  const currentIso = new Date(interpolatedMs).toISOString();

  const currentPosition = {
    latitude: lat, longitude: lng, timestamp: currentIso,
    isEstimated: !isBreakSegment && Boolean(p1.isEstimated || p2.isEstimated || isGapSegment),
  };

  const traversedPoints = sorted.slice(0, lowerIdx + 1);
  if (segmentFraction > 0.01 && !noInterp) {
    traversedPoints.push(currentPosition);
  }

  const activePoint = segmentFraction > 0.5 ? p2 : p1;
  const progressPct = Math.round(clamped * 100);
  const fallbackLabel = isBreakSegment
    ? 'Suivi suspendu · reprise'
    : isGapSegment
    ? 'Perte GPS · segment estimé'
    : activePoint.isEstimated
    ? 'Position estimée (hors-ligne)'
    : `Parcours à ${progressPct}%`;

  return {
    progress: clamped, currentPosition, currentTimestamp: currentIso,
    currentTimeFormatted: formatTimeHHMM(currentIso) || '--:--',
    currentLabel: activePoint.label || fallbackLabel,
    traversedPoints,
    cumulativeDistanceMeters: Math.round(cumulativeMeters),
    cumulativeDistanceKm: (cumulativeMeters / 1000).toFixed(2),
    currentIndex: segmentFraction > 0.5 ? upperIdx : lowerIdx,
  };
}
