import { calculateHaversineDistance, formatTimeHHMM } from './trackingFilters';
import { calculateBearing } from './deadReckoning';
import { isVoluntaryBreak, isTotalGpsLoss, MAX_REALISTIC_SPEED_MS } from './locationQuality';
import { simplifyCoordinates, computeTargetAltitude } from './mapCameraMath';

const EMPTY_PREPARED = {
  sorted: [], cumDist: [], cumWeight: [], segIsGap: [], segIsBreak: [], segSpeedKmh: [],
  segBearing: [], segMode: [], segTargetAltitude: [], precomputedSegments: [],
  totalDist: 0, totalWeight: 0, recommendedDurationSec: 14,
};

function classifySegment(p1, p2, dist, speedKmh, isBreak, isGap) {
  if (isBreak) return 'break';
  if (p1.isTransit || p2.isTransit || p1.transitLine || p2.transitLine) return 'transit';
  if (isGap || p1.isEstimated || p2.isEstimated) return 'dashed';
  return speedKmh >= 24 && dist >= 40 ? 'vehicle' : 'walk';
}

function buildPrecomputedSegments(sorted, segMode) {
  if (!sorted || sorted.length < 2) return [];
  const raw = [];
  let segStart = 0, currentType = null, coords = [];
  for (let i = 0; i < sorted.length - 1; i += 1) {
    const mode = segMode[i];
    if (mode === 'break') {
      if (coords.length >= 2) raw.push({ type: currentType, startIdx: segStart, endIdx: i, coordinates: coords });
      coords = []; currentType = null; continue;
    }
    const visualType = mode === 'dashed' ? 'dashed' : (mode === 'transit' || mode === 'vehicle') ? 'transit' : 'walk';
    if (currentType === visualType && coords.length > 0) coords.push(sorted[i + 1]);
    else {
      if (coords.length >= 2) raw.push({ type: currentType, startIdx: segStart, endIdx: i, coordinates: coords });
      segStart = i; currentType = visualType; coords = [sorted[i], sorted[i + 1]];
    }
  }
  if (coords.length >= 2) raw.push({ type: currentType, startIdx: segStart, endIdx: sorted.length - 1, coordinates: coords });
  return raw.map((seg) => ({ ...seg, simplified: simplifyCoordinates(seg.coordinates) }));
}

function computeRecommendedDurationSec(totalDistM, activeSegmentsCount, hasTransit) {
  const base = (11 + Math.sqrt(Math.max(0.2, totalDistM / 1000)) * 3.2 + Math.min(8, activeSegmentsCount * 1.1) + (hasTransit ? 3 : 0)) * (4 / 3);
  return Math.round(Math.max(16, Math.min(58, base)));
}

function smoothSegmentAltitudes(rawAlt, cumWeight, segIsBreak) {
  const segCount = rawAlt.length;
  if (segCount === 0) return [];
  const windowW = Math.min(2.2, Math.max(0.5, (cumWeight[cumWeight.length - 1] || 1) * 0.045));
  const invDenom = 1 / (2 * windowW * windowW * 0.25);
  return rawAlt.map((alt, i) => {
    if (segIsBreak[i]) return alt;
    const centerW = (cumWeight[i] + cumWeight[i + 1]) * 0.5;
    let sumLog = 0, sumW = 0;
    for (let j = 0; j < segCount; j += 1) {
      if (segIsBreak[j]) continue;
      const diff = (cumWeight[j] + cumWeight[j + 1]) * 0.5 - centerW;
      if (diff < -windowW * 0.5 || diff > windowW) continue;
      const w = Math.max(0.05, cumWeight[j + 1] - cumWeight[j]) * Math.exp(-(diff * diff) * invDenom);
      sumLog += Math.log(Math.max(400, rawAlt[j])) * w;
      sumW += w;
    }
    return sumW > 0 ? Math.round(Math.exp(sumLog / sumW)) : alt;
  });
}

export function prepareTrajectory(points = []) {
  if (!Array.isArray(points) || points.length === 0) return EMPTY_PREPARED;
  const sorted = points
    .filter((pt) => pt && typeof pt.latitude === 'number' && typeof pt.longitude === 'number')
    .slice()
    .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

  const n = sorted.length;
  const cumDist = new Array(n).fill(0), cumWeight = new Array(n).fill(0);
  const segIsGap = new Array(n).fill(false), segIsBreak = new Array(n).fill(false);
  const segSpeedKmh = new Array(n).fill(0), segBearing = new Array(n).fill(0), segMode = new Array(n).fill('walk');
  const rawAlt = new Array(Math.max(0, n - 1)).fill(1150);
  let hasTransit = false;

  for (let i = 1; i < n; i += 1) {
    const p1 = sorted[i - 1], p2 = sorted[i];
    const isBreak = isVoluntaryBreak(p1, p2);
    segIsBreak[i - 1] = isBreak;
    if (isBreak) {
      cumDist[i] = cumDist[i - 1]; segMode[i - 1] = 'break'; rawAlt[i - 1] = 1200;
      cumWeight[i] = cumWeight[i - 1] + 0.45; continue;
    }
    const dist = calculateHaversineDistance(p1, p2);
    const t1 = new Date(p1.timestamp).getTime(), t2 = new Date(p2.timestamp).getTime();
    const dtSec = Number.isFinite(t1) && Number.isFinite(t2) ? Math.max(1, (t2 - t1) / 1000) : 10;
    const isTransitEdge = Boolean(p1.isTransit || p2.isTransit || p1.transitLine || p2.transitLine);
    const isGap = !isTransitEdge && isTotalGpsLoss(p1, p2);
    const rawSpeedMs = Math.min(MAX_REALISTIC_SPEED_MS, dist / dtSec);
    const reportedMs = typeof p2.speed === 'number' && p2.speed > 0.3 ? Math.min(MAX_REALISTIC_SPEED_MS, p2.speed) : null;
    const speedKmh = Math.round(((reportedMs !== null && !isGap ? (reportedMs * 0.4 + rawSpeedMs * 0.6) : rawSpeedMs)) * 3.6);

    segIsGap[i - 1] = isGap; segSpeedKmh[i - 1] = speedKmh; segBearing[i - 1] = calculateBearing(p1, p2);
    const mode = classifySegment(p1, p2, dist, speedKmh, false, isGap);
    segMode[i - 1] = mode;
    if (mode === 'transit') hasTransit = true;

    const alt = computeTargetAltitude(speedKmh, mode);
    rawAlt[i - 1] = alt;
    cumDist[i] = cumDist[i - 1] + dist;
    cumWeight[i] = cumWeight[i - 1] + (isGap ? Math.min(1.5, Math.max(0.25, dist / (alt * 0.25))) : Math.max(0.01, dist / (alt * 0.14)));
  }

  const smoothSpeed = segSpeedKmh.slice();
  for (let i = 1; i < n - 2; i += 1) {
    if (!segIsBreak[i] && !segIsBreak[i - 1] && !segIsBreak[i + 1]) {
      smoothSpeed[i] = Math.round((segSpeedKmh[i - 1] + segSpeedKmh[i] * 2 + segSpeedKmh[i + 1]) / 4);
    }
  }
  const precomputedSegments = buildPrecomputedSegments(sorted, segMode);
  const totalDist = n > 0 ? cumDist[n - 1] : 0;
  return {
    sorted, cumDist, cumWeight, segIsGap, segIsBreak, segSpeedKmh: smoothSpeed, segBearing, segMode,
    segTargetAltitude: smoothSegmentAltitudes(rawAlt, cumWeight, segIsBreak), precomputedSegments,
    totalDist, totalWeight: n > 0 ? cumWeight[n - 1] : 0,
    recommendedDurationSec: computeRecommendedDurationSec(totalDist, precomputedSegments.length, hasTransit),
  };
}

function findSegmentByValue(cumArray, targetVal) {
  let low = 0, high = cumArray.length - 1;
  while (low < high - 1) {
    const mid = (low + high) >> 1;
    if (cumArray[mid] <= targetVal) low = mid;
    else high = mid;
  }
  return low;
}

function sliceActiveSegments(precomputedSegments, lowerIdx, currentPosition, noInterp) {
  const active = [];
  for (let i = 0; i < precomputedSegments.length; i += 1) {
    const seg = precomputedSegments[i];
    if (seg.startIdx > lowerIdx) break;
    if (seg.endIdx <= lowerIdx) { active.push({ type: seg.type, coordinates: seg.simplified }); continue; }
    const partial = seg.coordinates.slice(0, Math.min(seg.coordinates.length - 1, lowerIdx - seg.startIdx) + 1);
    if (currentPosition && !noInterp) partial.push(currentPosition);
    if (partial.length >= 2) active.push({ type: seg.type, coordinates: partial.length > 160 ? simplifyCoordinates(partial) : partial });
  }
  return active;
}

export function computeReplayFrame(pointsOrPrepared = [], progressRatio = 1) {
  const prepared = Array.isArray(pointsOrPrepared) ? prepareTrajectory(pointsOrPrepared) : pointsOrPrepared || EMPTY_PREPARED;
  const { sorted, cumDist, cumWeight, segIsGap, segIsBreak = [], segSpeedKmh = [], segBearing = [], segMode = [], segTargetAltitude = [], precomputedSegments = [], totalWeight = 0 } = prepared;
  if (!sorted || sorted.length === 0) {
    return {
      progress: 0, currentPosition: null, currentTimestamp: null, currentTimeFormatted: '--:--', currentLabel: 'Aucun point',
      traversedPoints: [], activeSegments: [], cumulativeDistanceMeters: 0, cumulativeDistanceKm: '0.00',
      currentIndex: 0, speedKmh: 0, bearing: 0, transportMode: 'walk', targetAltitude: 1150,
    };
  }
  if (sorted.length === 1) {
    const only = sorted[0];
    return {
      progress: 1, currentPosition: { latitude: only.latitude, longitude: only.longitude }, currentTimestamp: only.timestamp,
      currentTimeFormatted: formatTimeHHMM(only.timestamp) || '--:--', currentLabel: only.label || 'Position initiale',
      traversedPoints: [only], activeSegments: [], cumulativeDistanceMeters: 0, cumulativeDistanceKm: '0.00',
      currentIndex: 0, speedKmh: 0, bearing: 0, transportMode: 'walk', targetAltitude: 1150,
    };
  }

  const clamped = Math.max(0, Math.min(1, Number(progressRatio) || 0));
  const maxIndex = sorted.length - 1;
  const targetWeight = clamped * totalWeight;
  const lowerIdx = totalWeight > 0 ? findSegmentByValue(cumWeight, targetWeight) : Math.floor(clamped * maxIndex);
  const upperIdx = Math.min(maxIndex, lowerIdx + 1);
  const segWeight = cumWeight[upperIdx] - cumWeight[lowerIdx];
  const segmentFraction = segWeight > 0.0001 ? Math.max(0, Math.min(1, (targetWeight - cumWeight[lowerIdx]) / segWeight)) : 0;

  const p1 = sorted[lowerIdx], p2 = sorted[upperIdx];
  const isBreakSegment = Boolean(segIsBreak[lowerIdx]);
  const isGapSegment = Boolean(segIsGap[lowerIdx]);
  const noInterp = isBreakSegment || isGapSegment;
  const lat = noInterp ? (segmentFraction < 0.5 ? p1.latitude : p2.latitude) : p1.latitude + (p2.latitude - p1.latitude) * segmentFraction;
  const lng = noInterp ? (segmentFraction < 0.5 ? p1.longitude : p2.longitude) : p1.longitude + (p2.longitude - p1.longitude) * segmentFraction;
  const t1 = new Date(p1.timestamp).getTime(), t2 = new Date(p2.timestamp).getTime();
  const currentIso = new Date(t1 + (t2 - t1) * segmentFraction).toISOString();
  const cumulativeMeters = isBreakSegment ? cumDist[lowerIdx] : cumDist[lowerIdx] + (cumDist[upperIdx] - cumDist[lowerIdx]) * segmentFraction;
  const currentPosition = { latitude: lat, longitude: lng, timestamp: currentIso, isEstimated: !isBreakSegment && Boolean(p1.isEstimated || p2.isEstimated || isGapSegment) };
  const activePoint = segmentFraction > 0.5 ? p2 : p1;
  const transportMode = segMode[lowerIdx] || 'walk';
  const speedKmh = isBreakSegment ? 0 : (segSpeedKmh[lowerIdx] || 0);
  const alt1 = Math.max(400, segTargetAltitude[lowerIdx] || computeTargetAltitude(speedKmh, transportMode));
  const alt2 = Math.max(400, segTargetAltitude[Math.min(segTargetAltitude.length - 1, lowerIdx + 1)] || alt1);
  const targetAltitude = Math.round(Math.exp(Math.log(alt1) + (Math.log(alt2) - Math.log(alt1)) * segmentFraction));
  const fallbackLabel = isBreakSegment ? 'Suivi suspendu · reprise' : isGapSegment ? 'Perte GPS · estimé' : transportMode === 'transit' ? (activePoint.transitLine || 'Transport') : `Parcours · ${Math.round(clamped * 100)}%`;

  return {
    progress: clamped, currentPosition, currentTimestamp: currentIso, currentTimeFormatted: formatTimeHHMM(currentIso) || '--:--',
    currentLabel: activePoint.label || fallbackLabel, traversedPoints: sorted.slice(0, lowerIdx + 1),
    activeSegments: sliceActiveSegments(precomputedSegments, lowerIdx, segmentFraction > 0.01 ? currentPosition : null, noInterp),
    cumulativeDistanceMeters: Math.round(cumulativeMeters), cumulativeDistanceKm: (cumulativeMeters / 1000).toFixed(2),
    currentIndex: segmentFraction > 0.5 ? upperIdx : lowerIdx, speedKmh, bearing: segBearing[lowerIdx] || 0, transportMode, targetAltitude,
  };
}
