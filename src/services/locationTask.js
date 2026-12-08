import * as TaskManager from 'expo-task-manager';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { evaluateLocationPoint, getFirstAndLastActivity } from '../utils/trackingFilters';
import { refineOrEstimatePoint, bridgeShortSignalGap, isMeaningfulDisplacement } from '../utils/deadReckoning';
import { toLocalDateKey, getLastRealPoint, stripTrailingEstimatedPoints, sanitizeDailyTripsMap, isNullIslandCoord } from '../utils/locationQuality';
import { matchAndApplyTransitRoute, isPostTransitArrivalOverlap } from '../utils/transitMatcher';
import { STORAGE_KEYS, DEFAULT_WEEKLY_SCHEDULE } from './localStorageService';
import { consumeNativeBackgroundLocations } from './nativeBgLocationService';
import { triggerSmartEncryptedSync, resetInactivitySyncTimer, checkDailyFixedSyncCheckpoint } from './trackingSync';
import { sendLocalTrackingNotification } from './notificationService';
import {
  BACKGROUND_LOCATION_TASK,
  checkLocationPermissionsStatus,
  startBackgroundLocationTracking,
  stopBackgroundLocationTracking,
  initForegroundLocationSession,
} from './locationSession';

export {
  BACKGROUND_LOCATION_TASK,
  checkLocationPermissionsStatus,
  startBackgroundLocationTracking,
  stopBackgroundLocationTracking,
  initForegroundLocationSession,
};

let foregroundTripListener = null;
let lastSyncTriggerByReason = {};
const TRANSIT_NOTIF_COOLDOWN_MS = 90 * 60 * 1000;
let processingQueue = Promise.resolve(null);

export function setForegroundTripListener(listener) {
  foregroundTripListener = typeof listener === 'function' ? listener : null;
}

export async function markTrackingBreak(reason = 'paused') {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.PENDING_BREAK_REASON, String(reason));
  } catch (_err) {}
}

export function reportNativeMapLocation(coord) {
  if (isNullIslandCoord(coord)) return;
}

async function processBatchInternal(rawLocations = []) {
  try {
    const [scheduleRaw, zonesRaw, routesRaw, tripsRaw, trackingRaw, notifRaw, pendingBreakRaw, transitNotifsRaw] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.WEEKLY_SCHEDULE), AsyncStorage.getItem(STORAGE_KEYS.EXCLUSION_ZONES),
      AsyncStorage.getItem(STORAGE_KEYS.FAVORITE_ROUTES), AsyncStorage.getItem(STORAGE_KEYS.DAILY_TRIPS_MAP),
      AsyncStorage.getItem(STORAGE_KEYS.TRACKING_ENABLED), AsyncStorage.getItem(STORAGE_KEYS.NOTIFICATIONS_ENABLED),
      AsyncStorage.getItem(STORAGE_KEYS.PENDING_BREAK_REASON), AsyncStorage.getItem(STORAGE_KEYS.LAST_TRANSIT_NOTIFS),
    ]);
    if (trackingRaw === 'false') return null;

    const notificationsEnabled = notifRaw !== 'false';
    const lastTransitNotifs = transitNotifsRaw ? JSON.parse(transitNotifsRaw) : {};
    let transitNotifsDirty = false;
    const schedule = scheduleRaw ? JSON.parse(scheduleRaw) : DEFAULT_WEEKLY_SCHEDULE;
    const exclusionZones = zonesRaw ? JSON.parse(zonesRaw) : [];
    const favoriteRoutes = routesRaw ? JSON.parse(routesRaw) : [];
    const dailyTripsMap = sanitizeDailyTripsMap(tripsRaw ? JSON.parse(tripsRaw) : {});
    const rules = {
      startHour: schedule.startHour, endHour: schedule.endHour,
      scheduleEnabled: schedule.enabled !== false, days: schedule.days || null, exclusionZones,
    };
    let pendingBreak = pendingBreakRaw || null;
    let pendingBreakDirty = false;
    let hasChanges = false;
    let lastAcceptedPoint = null;
    let completedTransitDateKey = null;

    for (const loc of rawLocations) {
      const coords = loc.coords || loc;
      if (typeof coords.latitude !== 'number' || typeof coords.longitude !== 'number') continue;
      const rawTs = loc.timestamp || coords.timestamp;
      const timestamp = rawTs ? new Date(rawTs).toISOString() : new Date().toISOString();
      const dateKey = toLocalDateKey(timestamp);
      if (!Array.isArray(dailyTripsMap[dateKey])) dailyTripsMap[dateKey] = [];
      const dayPoints = dailyTripsMap[dateKey];

      const refined = refineOrEstimatePoint({
        latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy,
        speed: coords.speed, heading: coords.heading, isEstimated: Boolean(loc.isEstimated || coords.isEstimated),
        label: loc.label || coords.label, timestamp,
      }, dayPoints);
      if (!refined) continue;

      const evalRes = evaluateLocationPoint(refined, rules);
      if (!evalRes.allowed) {
        if (stripTrailingEstimatedPoints(dayPoints) > 0) hasChanges = true;
        if (pendingBreak !== evalRes.reason) { pendingBreak = evalRes.reason; pendingBreakDirty = true; }
        if (lastSyncTriggerByReason[dateKey] !== evalRes.reason) {
          lastSyncTriggerByReason[dateKey] = evalRes.reason;
          const isZone = evalRes.reason === 'in_exclusion_zone';
          if (dayPoints.length > 0) triggerSmartEncryptedSync(isZone ? 'entered_exclusion_zone' : 'schedule_ended', dateKey).catch(() => {});
          if (notificationsEnabled) {
            sendLocalTrackingNotification(
              isZone ? 'Zone privée détectée' : 'Hors plage horaire',
              isZone ? 'Suivi mis en pause dans cette zone privée.' : 'Suivi suspendu jusqu’à votre prochaine plage active.',
              '/(tabs)/rules'
            );
          }
        }
        continue;
      }

      lastSyncTriggerByReason[dateKey] = 'active';
      const hasVoluntaryBreak = Boolean(pendingBreak && dayPoints.length > 0);
      const lastReal = getLastRealPoint(dayPoints);

      if (!refined.isEstimated && lastReal && !hasVoluntaryBreak && !isMeaningfulDisplacement(lastReal, refined)) continue;

      let skipRawAppend = false;
      if (hasVoluntaryBreak) {
        if (refined.isEstimated) continue;
        stripTrailingEstimatedPoints(dayPoints);
        refined.breakBefore = true;
        refined.breakReason = pendingBreak;
        pendingBreak = null;
        pendingBreakDirty = true;
      } else if (!refined.isEstimated) {
        const transit = matchAndApplyTransitRoute(dayPoints, refined, favoriteRoutes, rules);
        if (transit.matched) {
          skipRawAppend = Boolean(transit.skipRawAppend);
          if (transit.isFinalJourneyMatch) {
            completedTransitDateKey = dateKey;
            if (notificationsEnabled) {
              const notifKey = `${dateKey}:${transit.route?.id || transit.route?.lineName}:${transit.fromStation?.name || ''}->${transit.toStation?.name || ''}`;
              const nowMs = new Date(timestamp).getTime() || Date.now();
              const lastSentMs = Number(lastTransitNotifs[notifKey]) || 0;
              if (!lastSentMs || nowMs - lastSentMs > TRANSIT_NOTIF_COOLDOWN_MS) {
                lastTransitNotifs[notifKey] = nowMs;
                transitNotifsDirty = true;
                sendLocalTrackingNotification('Trajet transport terminé', `${transit.route?.lineName || 'Ligne'} : ${transit.fromStation?.name} → ${transit.toStation?.name}`, '/(tabs)/activity');
              }
            }
          }
        } else {
          if (isPostTransitArrivalOverlap(dayPoints, refined)) continue;
          stripTrailingEstimatedPoints(dayPoints);
          const bridged = bridgeShortSignalGap(dayPoints, refined, rules);
          if (bridged.length > 0) dayPoints.push(...bridged);
        }
      }

      if (!skipRawAppend) {
        dayPoints.push(refined);
        lastAcceptedPoint = refined;
      } else {
        lastAcceptedPoint = dayPoints[dayPoints.length - 1] || refined;
      }
      hasChanges = true;
    }

    if (transitNotifsDirty) {
      await AsyncStorage.setItem(STORAGE_KEYS.LAST_TRANSIT_NOTIFS, JSON.stringify(lastTransitNotifs));
    }
    if (pendingBreakDirty) {
      if (pendingBreak) await AsyncStorage.setItem(STORAGE_KEYS.PENDING_BREAK_REASON, pendingBreak);
      else await AsyncStorage.removeItem(STORAGE_KEYS.PENDING_BREAK_REASON);
    }
    if (hasChanges) {
      await AsyncStorage.setItem(STORAGE_KEYS.DAILY_TRIPS_MAP, JSON.stringify(dailyTripsMap));
      const todayKey = toLocalDateKey();
      getFirstAndLastActivity(dailyTripsMap[todayKey] || []);
      if (completedTransitDateKey) triggerSmartEncryptedSync('transit_completed', completedTransitDateKey).catch(() => {});
      resetInactivitySyncTimer(todayKey);
      checkDailyFixedSyncCheckpoint().catch(() => {});
      if (foregroundTripListener) foregroundTripListener(dailyTripsMap, lastAcceptedPoint);
    }
    return dailyTripsMap;
  } catch (_err) {
    return null;
  }
}

export function processIncomingLocations(rawLocations = []) {
  if (!Array.isArray(rawLocations) || rawLocations.length === 0) return Promise.resolve(null);
  const run = processingQueue.then(() => processBatchInternal(rawLocations));
  processingQueue = run.catch(() => null);
  return run;
}

export async function drainNativeBackgroundLocations() {
  const buffered = await consumeNativeBackgroundLocations();
  if (!buffered || buffered.length === 0) return null;
  return processIncomingLocations(buffered);
}

try {
  TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
    if (error || !data || !Array.isArray(data.locations) || data.locations.length === 0) return;
    await processIncomingLocations(data.locations);
  });
} catch (_err) {}
