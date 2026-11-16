import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  calculateHaversineDistance, evaluateLocationPoint, getFirstAndLastActivity,
} from '../utils/trackingFilters';
import {
  calculateBearing, extrapolateCoordinate, refineOrEstimatePoint, bridgeShortSignalGap,
} from '../utils/deadReckoning';
import { STORAGE_KEYS, DEFAULT_WEEKLY_SCHEDULE } from './localStorageService';

export const BACKGROUND_LOCATION_TASK = 'YOURWAY_BG_LOCATION';
let foregroundTripListener = null;

export function setForegroundTripListener(listener) {
  foregroundTripListener = typeof listener === 'function' ? listener : null;
}

export async function processIncomingLocations(rawLocations = []) {
  if (!Array.isArray(rawLocations) || rawLocations.length === 0) return null;
  try {
    const [scheduleRaw, zonesRaw, tripsRaw, trackingRaw] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.WEEKLY_SCHEDULE),
      AsyncStorage.getItem(STORAGE_KEYS.EXCLUSION_ZONES),
      AsyncStorage.getItem(STORAGE_KEYS.DAILY_TRIPS_MAP),
      AsyncStorage.getItem(STORAGE_KEYS.TRACKING_ENABLED),
    ]);
    if (trackingRaw === 'false') return null;

    const schedule = scheduleRaw ? JSON.parse(scheduleRaw) : DEFAULT_WEEKLY_SCHEDULE;
    const exclusionZones = zonesRaw ? JSON.parse(zonesRaw) : [];
    const dailyTripsMap = tripsRaw ? JSON.parse(tripsRaw) : {};
    const rules = {
      startHour: schedule.startHour, endHour: schedule.endHour,
      scheduleEnabled: schedule.enabled !== false, days: schedule.days || null, exclusionZones,
    };

    let hasChanges = false;
    let lastAcceptedPoint = null;

    for (const loc of rawLocations) {
      const coords = loc.coords || loc;
      if (typeof coords.latitude !== 'number' || typeof coords.longitude !== 'number') continue;
      const timestamp = loc.timestamp ? new Date(loc.timestamp).toISOString() : new Date().toISOString();
      const dateKey = timestamp.slice(0, 10);
      if (!Array.isArray(dailyTripsMap[dateKey])) dailyTripsMap[dateKey] = [];
      const dayPoints = dailyTripsMap[dateKey];

      const refined = refineOrEstimatePoint(
        {
          latitude: coords.latitude, longitude: coords.longitude,
          accuracy: coords.accuracy, speed: coords.speed, heading: coords.heading, timestamp,
        },
        dayPoints
      );
      if (!refined) continue;

      const prevPt = dayPoints.length > 0 ? dayPoints[dayPoints.length - 1] : null;
      if (prevPt) {
        const dtSec = Math.abs(new Date(refined.timestamp).getTime() - new Date(prevPt.timestamp).getTime()) / 1000;
        if (dtSec < 3 && calculateHaversineDistance(prevPt, refined) < 5) continue;
      }
      if (!evaluateLocationPoint(refined, rules).allowed) continue;

      const bridged = bridgeShortSignalGap(dayPoints, refined, rules);
      if (bridged.length > 0) dayPoints.push(...bridged);

      dayPoints.push(refined);
      lastAcceptedPoint = refined;
      hasChanges = true;
    }

    if (hasChanges) {
      await AsyncStorage.setItem(STORAGE_KEYS.DAILY_TRIPS_MAP, JSON.stringify(dailyTripsMap));
      getFirstAndLastActivity(dailyTripsMap[new Date().toISOString().slice(0, 10)] || []);
      if (foregroundTripListener) foregroundTripListener(dailyTripsMap, lastAcceptedPoint);
    }
    return dailyTripsMap;
  } catch (_err) {
    return null;
  }
}

try {
  TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
    if (error || !data || !Array.isArray(data.locations) || data.locations.length === 0) return;
    await processIncomingLocations(data.locations);
  });
} catch (_err) {}

export async function checkLocationPermissionsStatus() {
  try {
    const fg = await Location.getForegroundPermissionsAsync();
    const bg = await Location.getBackgroundPermissionsAsync();
    return {
      foreground: fg.status === 'granted',
      background: bg.status === 'granted',
      level: bg.status === 'granted' ? 'always' : fg.status === 'granted' ? 'when_in_use' : 'denied',
    };
  } catch (_err) {
    return { foreground: false, background: false, level: 'denied' };
  }
}

export async function startBackgroundLocationTracking() {
  try {
    const fgPerm = await Location.requestForegroundPermissionsAsync();
    if (fgPerm.status !== 'granted') {
      return { started: false, level: 'denied', error: 'Autorisation de localisation au premier plan refusée.' };
    }
    const bgPerm = await Location.requestBackgroundPermissionsAsync().catch(() => ({ status: 'denied' }));
    const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    if (!alreadyStarted) {
      await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
        accuracy: Location.Accuracy.High || Location.Accuracy.Balanced,
        distanceInterval: 15, timeInterval: 15000,
        activityType: Location.ActivityType.OtherNavigation || Location.ActivityType.Fitness,
        pausesUpdatesAutomatically: false, showsBackgroundLocationIndicator: true,
        deferredUpdatesDistance: 30, deferredUpdatesInterval: 15000,
      });
    }
    return { started: true, level: bgPerm?.status === 'granted' ? 'always' : 'when_in_use' };
  } catch (err) {
    return { started: false, level: 'denied', error: err?.message || 'Impossible de démarrer le suivi GPS.' };
  }
}

export async function stopBackgroundLocationTracking() {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_LOCATION_TASK);
    if (isRegistered) await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  } catch (_err) {}
}

export async function initForegroundLocationSession(onPositionUpdate) {
  let subscription = null;
  let drTimer = null;
  let lastFix = null;
  let prevFix = null;
  let drSteps = 0;

  const recordFix = (coords, timestamp, shouldPersist) => {
    prevFix = lastFix;
    lastFix = {
      latitude: coords.latitude, longitude: coords.longitude,
      speed: coords.speed, heading: coords.heading, accuracy: coords.accuracy, timeMs: Date.now(),
    };
    drSteps = 0;
    onPositionUpdate(coords, timestamp, shouldPersist);
  };

  try {
    const perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return () => {};
    if (typeof Location.getLastKnownPositionAsync === 'function') {
      const lastKnown = await Location.getLastKnownPositionAsync().catch(() => null);
      if (lastKnown?.coords) recordFix(lastKnown.coords, lastKnown.timestamp, false);
    }
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced })
      .then((pos) => { if (pos?.coords) recordFix(pos.coords, pos.timestamp, true); })
      .catch(() => {});
    if (typeof Location.watchPositionAsync === 'function') {
      subscription = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.High || Location.Accuracy.Balanced, distanceInterval: 15, timeInterval: 10000 },
        (pos) => { if (pos?.coords) recordFix(pos.coords, pos.timestamp, true); }
      ).catch(() => null);
    }
    if (process.env.JEST_WORKER_ID === undefined) {
      drTimer = setInterval(() => {
        if (!lastFix || drSteps >= 3) return;
        const elapsedSec = (Date.now() - lastFix.timeMs) / 1000;
        if (elapsedSec < 22 || elapsedSec > 120) return;
        let speed = typeof lastFix.speed === 'number' && lastFix.speed > 0.6 ? lastFix.speed : 0;
        let heading = typeof lastFix.heading === 'number' && lastFix.heading >= 0 ? lastFix.heading : null;
        if ((!speed || heading === null) && prevFix) {
          const dt = Math.max(1, (lastFix.timeMs - prevFix.timeMs) / 1000);
          speed = Math.min(15, calculateHaversineDistance(prevFix, lastFix) / dt);
          heading = calculateBearing(prevFix, lastFix);
        }
        if (speed >= 0.7 && heading !== null) {
          drSteps += 1;
          const est = extrapolateCoordinate(lastFix, speed * 18 * Math.pow(0.7, drSteps - 1), heading);
          if (est) {
            lastFix = { ...lastFix, latitude: est.latitude, longitude: est.longitude, timeMs: Date.now() };
            onPositionUpdate({ ...est, accuracy: 95, speed: speed * 0.7, heading }, Date.now(), true);
          }
        }
      }, 20000);
    }
  } catch (_err) {}

  return () => {
    if (drTimer) clearInterval(drTimer);
    if (subscription && typeof subscription.remove === 'function') subscription.remove();
  };
}
