import { calculateHaversineDistance } from './trackingFilters';

export const MAX_REALISTIC_SPEED_MS = 105; // ~378 km/h (TGV + marge GPS)
export const MAX_ACCEPTABLE_ACCURACY_M = 250;
export const GOOD_ACCURACY_M = 85;
export const MAX_STALE_LAST_KNOWN_MS = 30000;

export function isNullIslandCoord(point) {
  if (!point || typeof point.latitude !== 'number' || typeof point.longitude !== 'number') return true;
  if (Number.isNaN(point.latitude) || Number.isNaN(point.longitude)) return true;
  if (Math.abs(point.latitude) > 90 || Math.abs(point.longitude) > 180) return true;
  return Math.abs(point.latitude) < 0.001 && Math.abs(point.longitude) < 0.001;
}

export function toLocalDateKey(input = new Date()) {
  const date = input instanceof Date ? input : new Date(input);
  const safe = Number.isNaN(date.getTime()) ? new Date() : date;
  const y = safe.getFullYear();
  const m = String(safe.getMonth() + 1).padStart(2, '0');
  const d = String(safe.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getLastRealPoint(points = []) {
  for (let i = points.length - 1; i >= 0; i -= 1) {
    if (points[i] && !points[i].isEstimated && !isNullIslandCoord(points[i])) return points[i];
  }
  return null;
}

export function stripTrailingEstimatedPoints(points = []) {
  let removed = 0;
  while (points.length > 0 && points[points.length - 1]?.isEstimated) {
    points.pop();
    removed += 1;
  }
  return removed;
}

export function sanitizeDailyTripsMap(tripsMap = {}) {
  if (!tripsMap || typeof tripsMap !== 'object') return {};
  const cleaned = {};
  for (const [dateKey, pts] of Object.entries(tripsMap)) {
    if (!Array.isArray(pts)) continue;
    const valid = pts.filter((p) => !isNullIslandCoord(p));
    if (valid.length > 0) cleaned[dateKey] = valid;
  }
  return cleaned;
}

/**
 * Rejette (0,0), accuracy invalide/absente/faible (>250 m), chronologie inversée,
 * téléportations (>378 km/h) et rebonds Wi-Fi vers une ancienne position figée.
 */
export function validateRawGpsFix(rawPoint, lastRealPoint = null, recentRealPoints = []) {
  if (isNullIslandCoord(rawPoint)) return { valid: false, reason: 'invalid_coords' };
  if (rawPoint.isEstimated) return { valid: true, accuracy: rawPoint.accuracy || 90 };

  const hasAccuracy = typeof rawPoint.accuracy === 'number' && !Number.isNaN(rawPoint.accuracy);
  if (hasAccuracy && rawPoint.accuracy <= 0) return { valid: false, reason: 'invalid_accuracy' };
  const accuracy = hasAccuracy ? rawPoint.accuracy : 20;
  if (accuracy > MAX_ACCEPTABLE_ACCURACY_M) return { valid: false, reason: 'poor_accuracy' };

  const tNow = new Date(rawPoint.timestamp || Date.now()).getTime();
  if (Number.isNaN(tNow)) return { valid: false, reason: 'invalid_timestamp' };

  if (lastRealPoint) {
    const tPrev = new Date(lastRealPoint.timestamp).getTime();
    if (!Number.isNaN(tPrev)) {
      const dtSec = (tNow - tPrev) / 1000;
      if (dtSec <= 0) return { valid: false, reason: 'out_of_order' };

      const prevAcc = typeof lastRealPoint.accuracy === 'number' && lastRealPoint.accuracy > 0 ? lastRealPoint.accuracy : 20;
      if (accuracy > GOOD_ACCURACY_M && prevAcc <= 35 && dtSec < 15) {
        return { valid: false, reason: 'degraded_after_good_fix' };
      }

      const distM = calculateHaversineDistance(lastRealPoint, rawPoint);
      if (dtSec < 3600 && distM > 150) {
        const impliedSpeed = distM / Math.max(1, dtSec);
        if (impliedSpeed > MAX_REALISTIC_SPEED_MS) return { valid: false, reason: 'impossible_jump' };
      }
      if (accuracy > 55 && dtSec < 4 && distM > 150) return { valid: false, reason: 'noisy_spike' };

      // Détection rebond Wi-Fi train (retour brutal vers une gare déjà quittée > 1.5 km)
      const rawSpeed = typeof rawPoint.speed === 'number' ? rawPoint.speed : -1;
      if (distM > 1500 && dtSec < 90 && (rawSpeed <= 0.5 || accuracy > 30)) {
        const matchesOlderAnchor = (recentRealPoints || []).some((oldPt) => {
          if (!oldPt || oldPt === lastRealPoint) return false;
          const ageSec = (tNow - new Date(oldPt.timestamp).getTime()) / 1000;
          return ageSec >= 120 && calculateHaversineDistance(oldPt, rawPoint) <= 350;
        });
        if (matchesOlderAnchor) return { valid: false, reason: 'wifi_snapback' };
      }
    }
  }
  return { valid: true, accuracy };
}

export function isVoluntaryBreak(prevPoint, currPoint) {
  if (!prevPoint || !currPoint) return false;
  if (currPoint.breakBefore === true) return true;
  if (prevPoint.timestamp && currPoint.timestamp) {
    return toLocalDateKey(prevPoint.timestamp) !== toLocalDateKey(currPoint.timestamp);
  }
  return false;
}

export function isTotalGpsLoss(prevPoint, currPoint) {
  if (!prevPoint || !currPoint) return false;
  if (currPoint.isTransit) return false;
  if (prevPoint.isEstimated || currPoint.isEstimated) return true;

  const dist = calculateHaversineDistance(prevPoint, currPoint);
  const tPrev = prevPoint.timestamp ? new Date(prevPoint.timestamp).getTime() : 0;
  const tCurr = currPoint.timestamp ? new Date(currPoint.timestamp).getTime() : 0;
  const dtSec = tPrev && tCurr ? Math.abs(tCurr - tPrev) / 1000 : 0;

  if (dtSec > 180 && dist > 120) return true;
  if (dtSec >= 45 && dist > 1200) return true;
  if (dist > Math.max(2500, dtSec * 95 + 400)) return true;
  return false;
}

export function shortestAngleDiffDeg(a, b) {
  return Math.abs(((a - b + 540) % 360) - 180);
}
