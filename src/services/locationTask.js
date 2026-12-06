import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { calculateHaversineDistance, evaluateLocationPoint, getFirstAndLastActivity } from '../utils/trackingFilters';
import { refineOrEstimatePoint, bridgeShortSignalGap, estimateNextDeadReckoningPoint } from '../utils/deadReckoning';
import { matchAndApplyTransitRoute } from '../utils/transitMatcher';
import { STORAGE_KEYS, DEFAULT_WEEKLY_SCHEDULE } from './localStorageService';
import { triggerSmartEncryptedSync, resetInactivitySyncTimer, checkDailyFixedSyncCheckpoint } from './trackingSync';
import { sendLocalTrackingNotification } from './notificationService';

export const BACKGROUND_LOCATION_TASK = 'YOURWAY_BG_LOCATION';
const BEST_ACCURACY = Location.Accuracy?.BestForNavigation || Location.Accuracy?.Highest || Location.Accuracy?.High || Location.Accuracy?.Balanced;

let foregroundTripListener = null;
let activeRecordFix = null;
let lastSyncTriggerByReason = {};

export function setForegroundTripListener(listener) { foregroundTripListener = typeof listener === 'function' ? listener : null; }

export function reportNativeMapLocation(coord) {
  if (!coord || typeof coord.latitude !== 'number' || typeof coord.longitude !== 'number') return;
  if (activeRecordFix) activeRecordFix(coord, coord.timestamp || Date.now(), true);
  else processIncomingLocations([{ coords: coord, timestamp: coord.timestamp || Date.now() }]);
}

export async function processIncomingLocations(rawLocations = []) {
  if (!Array.isArray(rawLocations) || rawLocations.length === 0) return null;
  try {
    const [scheduleRaw, zonesRaw, routesRaw, tripsRaw, trackingRaw, notifRaw] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.WEEKLY_SCHEDULE), AsyncStorage.getItem(STORAGE_KEYS.EXCLUSION_ZONES),
      AsyncStorage.getItem(STORAGE_KEYS.FAVORITE_ROUTES), AsyncStorage.getItem(STORAGE_KEYS.DAILY_TRIPS_MAP),
      AsyncStorage.getItem(STORAGE_KEYS.TRACKING_ENABLED), AsyncStorage.getItem(STORAGE_KEYS.NOTIFICATIONS_ENABLED),
    ]);
    if (trackingRaw === 'false') return null;

    const notificationsEnabled = notifRaw !== 'false';
    const schedule = scheduleRaw ? JSON.parse(scheduleRaw) : DEFAULT_WEEKLY_SCHEDULE;
    const exclusionZones = zonesRaw ? JSON.parse(zonesRaw) : [];
    const favoriteRoutes = routesRaw ? JSON.parse(routesRaw) : [];
    const dailyTripsMap = tripsRaw ? JSON.parse(tripsRaw) : {};
    const rules = { startHour: schedule.startHour, endHour: schedule.endHour, scheduleEnabled: schedule.enabled !== false, days: schedule.days || null, exclusionZones };
    let hasChanges = false;
    let lastAcceptedPoint = null;

    for (const loc of rawLocations) {
      const coords = loc.coords || loc;
      if (typeof coords.latitude !== 'number' || typeof coords.longitude !== 'number') continue;
      const rawTs = loc.timestamp || coords.timestamp;
      const timestamp = rawTs ? new Date(rawTs).toISOString() : new Date().toISOString();
      const dateKey = timestamp.slice(0, 10);
      if (!Array.isArray(dailyTripsMap[dateKey])) dailyTripsMap[dateKey] = [];
      const dayPoints = dailyTripsMap[dateKey];

      const refined = refineOrEstimatePoint({
        latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy,
        speed: coords.speed, heading: coords.heading, isEstimated: Boolean(loc.isEstimated || coords.isEstimated),
        label: loc.label || coords.label, timestamp,
      }, dayPoints);
      if (!refined) continue;

      const prevPt = dayPoints.length > 0 ? dayPoints[dayPoints.length - 1] : null;
      if (prevPt && !refined.isEstimated && Math.abs(new Date(refined.timestamp).getTime() - new Date(prevPt.timestamp).getTime()) / 1000 < 2 && calculateHaversineDistance(prevPt, refined) < 3) continue;

      const evalRes = evaluateLocationPoint(refined, rules);
      if (!evalRes.allowed) {
        if (lastSyncTriggerByReason[dateKey] !== evalRes.reason) {
          lastSyncTriggerByReason[dateKey] = evalRes.reason;
          if (dayPoints.length > 0) {
            triggerSmartEncryptedSync(evalRes.reason === 'excluded_zone' ? 'entered_exclusion_zone' : 'schedule_ended', dateKey).catch(() => {});
          }
          if (notificationsEnabled) {
            const isZone = evalRes.reason === 'excluded_zone';
            sendLocalTrackingNotification(
              isZone ? 'Zone de non-suivi détectée' : 'Hors plage horaire',
              isZone ? 'Suivi mis en pause dans cette sphère privée.' : 'Suivi suspendu jusqu’à votre prochaine plage active.',
              '/(tabs)/rules'
            );
          }
        }
        continue;
      }
      lastSyncTriggerByReason[dateKey] = 'active';
      if (!refined.isEstimated) {
        const transit = matchAndApplyTransitRoute(dayPoints, refined, favoriteRoutes, rules);
        if (transit.matched && notificationsEnabled) {
          sendLocalTrackingNotification('Trajet transport reconstitué', `${transit.route?.lineName || 'Ligne'} : ${transit.fromStation?.name} → ${transit.toStation?.name}`, '/(tabs)/activity');
        } else if (!transit.matched) {
          const bridged = bridgeShortSignalGap(dayPoints, refined, rules);
          if (bridged.length > 0) dayPoints.push(...bridged);
        }
      }
      dayPoints.push(refined);
      lastAcceptedPoint = refined;
      hasChanges = true;
    }

    if (hasChanges) {
      await AsyncStorage.setItem(STORAGE_KEYS.DAILY_TRIPS_MAP, JSON.stringify(dailyTripsMap));
      const todayKey = new Date().toISOString().slice(0, 10);
      getFirstAndLastActivity(dailyTripsMap[todayKey] || []);
      resetInactivitySyncTimer(todayKey);
      checkDailyFixedSyncCheckpoint().catch(() => {});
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
        accuracy: BEST_ACCURACY, distanceInterval: 10, timeInterval: 8000,
        activityType: Location.ActivityType?.Fitness || Location.ActivityType?.OtherNavigation,
        pausesUpdatesAutomatically: false, showsBackgroundLocationIndicator: true,
      });
    }
    return { started: true, level: bgPerm?.status === 'granted' ? 'always' : 'when_in_use' };
  } catch (err) {
    return { started: false, level: 'denied', error: err?.message || 'Impossible de démarrer le suivi GPS.' };
  }
}

export async function stopBackgroundLocationTracking() {
  try {
    if (await TaskManager.isTaskRegisteredAsync(BACKGROUND_LOCATION_TASK)) await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  } catch (_err) {}
}

export async function initForegroundLocationSession(onPositionUpdate) {
  let subscription = null;
  let drTimer = null;
  const fixHistory = [];
  let drSteps = 0;

  const recordFix = (coords, timestamp, shouldPersist = true) => {
    if (!coords || typeof coords.latitude !== 'number' || typeof coords.longitude !== 'number') return;
    const prev = fixHistory.length > 0 ? fixHistory[fixHistory.length - 1] : null;
    if (prev && calculateHaversineDistance(prev, coords) < 2 && Date.now() - prev.timeMs < 1500) return;
    fixHistory.push({
      latitude: coords.latitude, longitude: coords.longitude, speed: coords.speed, heading: coords.heading,
      accuracy: coords.accuracy, timestamp: timestamp ? new Date(timestamp).toISOString() : new Date().toISOString(), timeMs: Date.now(),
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
      if (lastKnown?.coords) recordFix(lastKnown.coords, lastKnown.timestamp, true);
    }
    Location.getCurrentPositionAsync({ accuracy: BEST_ACCURACY }).then((pos) => { if (pos?.coords) recordFix(pos.coords, pos.timestamp, true); }).catch(() => {});
    if (typeof Location.watchPositionAsync === 'function') {
      subscription = await Location.watchPositionAsync({ accuracy: BEST_ACCURACY, distanceInterval: 8, timeInterval: 6000 }, (pos) => { if (pos?.coords) recordFix(pos.coords, pos.timestamp, true); }).catch(() => null);
    }
    if (process.env.JEST_WORKER_ID === undefined) {
      drTimer = setInterval(() => {
        if (fixHistory.length === 0 || drSteps >= 10) return;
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
