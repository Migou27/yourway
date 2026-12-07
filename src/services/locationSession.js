import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';
import { calculateHaversineDistance } from '../utils/trackingFilters';
import { estimateNextDeadReckoningPoint } from '../utils/deadReckoning';
import { MAX_STALE_LAST_KNOWN_MS } from '../utils/locationQuality';
import { syncNativeBackgroundTracking } from './nativeBgLocationService';

export const BACKGROUND_LOCATION_TASK = 'YOURWAY_BG_LOCATION';
const BEST_ACCURACY = Location.Accuracy?.BestForNavigation || Location.Accuracy?.Highest || Location.Accuracy?.High || Location.Accuracy?.Balanced;

let activeRecordFix = null;

export function getActiveRecordFix() {
  return activeRecordFix;
}

export async function checkLocationPermissionsStatus() {
  try {
    const [fg, bg] = await Promise.all([Location.getForegroundPermissionsAsync(), Location.getBackgroundPermissionsAsync()]);
    const fgOk = fg.status === 'granted';
    const bgOk = bg.status === 'granted';
    return { foreground: fgOk, background: bgOk, level: bgOk ? 'always' : fgOk ? 'when_in_use' : 'denied' };
  } catch (_err) {
    return { foreground: false, background: false, level: 'denied' };
  }
}

export async function startBackgroundLocationTracking() {
  try {
    const fgPerm = await Location.requestForegroundPermissionsAsync();
    if (fgPerm.status !== 'granted') return { started: false, level: 'denied', error: 'Autorisation de localisation refusée.' };
    const bgPerm = await Location.requestBackgroundPermissionsAsync().catch(() => ({ status: 'denied' }));
    if (!(await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK))) {
      await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
        accuracy: BEST_ACCURACY,
        distanceInterval: 15,
        timeInterval: 5000,
        activityType: Location.ActivityType?.OtherNavigation || Location.ActivityType?.AutomotiveNavigation,
        pausesUpdatesAutomatically: false,
        showsBackgroundLocationIndicator: true,
      });
    }
    syncNativeBackgroundTracking(true);
    return { started: true, level: bgPerm?.status === 'granted' ? 'always' : 'when_in_use' };
  } catch (err) {
    return { started: false, level: 'denied', error: err?.message || 'Impossible de démarrer le suivi GPS.' };
  }
}

export async function stopBackgroundLocationTracking() {
  syncNativeBackgroundTracking(false);
  try {
    if (await TaskManager.isTaskRegisteredAsync(BACKGROUND_LOCATION_TASK)) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    }
  } catch (_err) {}
}

export async function initForegroundLocationSession(onPositionUpdate) {
  let subscription = null;
  let drTimer = null;
  const fixHistory = [];
  let drSteps = 0;

  const recordFix = (coords, timestamp, shouldPersist = true) => {
    if (!coords || typeof coords.latitude !== 'number' || typeof coords.longitude !== 'number') return;
    if (!coords.isEstimated && typeof coords.accuracy === 'number' && (coords.accuracy <= 0 || coords.accuracy > 250)) return;
    const prev = fixHistory.length > 0 ? fixHistory[fixHistory.length - 1] : null;
    if (prev && calculateHaversineDistance(prev, coords) < 2 && Date.now() - prev.timeMs < 1500) return;
    fixHistory.push({
      latitude: coords.latitude,
      longitude: coords.longitude,
      speed: coords.speed,
      heading: coords.heading,
      accuracy: coords.accuracy,
      isEstimated: Boolean(coords.isEstimated),
      timestamp: timestamp ? new Date(timestamp).toISOString() : new Date().toISOString(),
      timeMs: Date.now(),
    });
    if (fixHistory.length > 6) fixHistory.shift();
    if (!coords.isEstimated) drSteps = 0;
    onPositionUpdate(coords, timestamp || Date.now(), shouldPersist);
  };
  activeRecordFix = recordFix;

  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return () => {};
    if (typeof Location.getLastKnownPositionAsync === 'function') {
      const lastKnown = await Location.getLastKnownPositionAsync().catch(() => null);
      if (lastKnown?.coords && (!lastKnown.timestamp || Date.now() - lastKnown.timestamp <= MAX_STALE_LAST_KNOWN_MS)) {
        recordFix(lastKnown.coords, lastKnown.timestamp, true);
      }
    }
    Location.getCurrentPositionAsync({ accuracy: BEST_ACCURACY })
      .then((pos) => { if (pos?.coords) recordFix(pos.coords, pos.timestamp, true); })
      .catch(() => {});
    if (typeof Location.watchPositionAsync === 'function') {
      subscription = await Location.watchPositionAsync(
        { accuracy: BEST_ACCURACY, distanceInterval: 10, timeInterval: 5000 },
        (pos) => { if (pos?.coords) recordFix(pos.coords, pos.timestamp, true); }
      ).catch(() => null);
    }
    if (process.env.JEST_WORKER_ID === undefined) {
      drTimer = setInterval(() => {
        if (fixHistory.length === 0 || drSteps >= 6) return;
        const est = estimateNextDeadReckoningPoint(fixHistory, Date.now(), drSteps + 1);
        if (est) { drSteps += 1; recordFix(est, est.timestamp, true); }
      }, 12000);
    }
  } catch (_err) {}

  return () => {
    if (activeRecordFix === recordFix) activeRecordFix = null;
    if (drTimer) clearInterval(drTimer);
    if (subscription && typeof subscription.remove === 'function') subscription.remove();
  };
}
