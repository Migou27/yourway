import { calculateHaversineDistance } from './trackingFilters';

export const MAX_REALISTIC_SPEED_MS = 105; // ~378 km/h (TGV + marge GPS)
export const MAX_ACCEPTABLE_ACCURACY_M = 250;
export const GOOD_ACCURACY_M = 85;
export const MAX_STALE_LAST_KNOWN_MS = 30000;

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
    if (points[i] && !points[i].isEstimated) return points[i];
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

/**
 * Rejette les fixes GPS invalides (accuracy <= 0), les sauts d'antenne cellulaire
 * (accuracy > 250 m), les points hors chronologie et les téléportations > 378 km/h.
 */
export function validateRawGpsFix(rawPoint, lastRealPoint = null) {
  if (!rawPoint || typeof rawPoint.latitude !== 'number' || typeof rawPoint.longitude !== 'number') {
    return { valid: false, reason: 'invalid_coords' };
  }
  if (Number.isNaN(rawPoint.latitude) || Number.isNaN(rawPoint.longitude)) {
    return { valid: false, reason: 'nan_coords' };
  }
  if (rawPoint.isEstimated) return { valid: true, accuracy: rawPoint.accuracy || 90 };

  const hasAccuracy = typeof rawPoint.accuracy === 'number' && !Number.isNaN(rawPoint.accuracy);
  if (hasAccuracy && rawPoint.accuracy <= 0) {
    return { valid: false, reason: 'invalid_accuracy' };
  }
  const accuracy = hasAccuracy ? rawPoint.accuracy : 20;
  if (accuracy > MAX_ACCEPTABLE_ACCURACY_M) {
    return { valid: false, reason: 'poor_accuracy' };
  }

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
      if (dtSec < 180 && distM > 150) {
        const impliedSpeed = distM / Math.max(1, dtSec);
        if (impliedSpeed > MAX_REALISTIC_SPEED_MS) {
          return { valid: false, reason: 'impossible_jump' };
        }
      }
      if (accuracy > 55 && dtSec < 4 && distM > 150) {
        return { valid: false, reason: 'noisy_spike' };
      }
    }
  }

  return { valid: true, accuracy };
}

/**
 * Coupure volontaire : sortie/entrée de zone privée, hors plage horaire, pause manuelle
 * ou changement de journée en vue Semaine/Mois. Aucun trait n'est dessiné.
 */
export function isVoluntaryBreak(prevPoint, currPoint) {
  if (!prevPoint || !currPoint) return false;
  if (currPoint.breakBefore === true) return true;
  if (prevPoint.timestamp && currPoint.timestamp) {
    return toLocalDateKey(prevPoint.timestamp) !== toLocalDateKey(currPoint.timestamp);
  }
  return false;
}

/**
 * Vraie perte totale de GPS (pointillés) : compatible avec les vitesses TGV (jusqu'à 320 km/h)
 * afin qu'un train qui capte normalement toutes les 5-20s reste en trait plein.
 */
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
  const diff = Math.abs(((a - b + 540) % 360) - 180);
  return diff;
}
