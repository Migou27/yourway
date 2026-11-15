import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  evaluateLocationPoint,
  getFirstAndLastActivity,
} from '../utils/trackingFilters';
import {
  STORAGE_KEYS,
  DEFAULT_WEEKLY_SCHEDULE,
} from './localStorageService';

export const BACKGROUND_LOCATION_TASK = 'YOURWAY_BG_LOCATION';

try {
  TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
    if (error || !data || !Array.isArray(data.locations) || data.locations.length === 0) {
      return;
    }

    try {
      const [scheduleRaw, zonesRaw, tripsRaw] = await Promise.all([
        AsyncStorage.getItem(STORAGE_KEYS.WEEKLY_SCHEDULE),
        AsyncStorage.getItem(STORAGE_KEYS.EXCLUSION_ZONES),
        AsyncStorage.getItem(STORAGE_KEYS.DAILY_TRIPS_MAP),
      ]);

      const schedule = scheduleRaw ? JSON.parse(scheduleRaw) : DEFAULT_WEEKLY_SCHEDULE;
      const exclusionZones = zonesRaw ? JSON.parse(zonesRaw) : [];
      const dailyTripsMap = tripsRaw ? JSON.parse(tripsRaw) : {};

      let hasChanges = false;

      for (const loc of data.locations) {
        const coords = loc.coords || {};
        const timestamp = loc.timestamp
          ? new Date(loc.timestamp).toISOString()
          : new Date().toISOString();

        const evaluation = evaluateLocationPoint(
          {
            latitude: coords.latitude,
            longitude: coords.longitude,
            timestamp,
          },
          {
            startHour: schedule.startHour,
            endHour: schedule.endHour,
            scheduleEnabled: schedule.enabled !== false,
            days: schedule.days || null,
            exclusionZones,
          }
        );

        if (!evaluation.allowed) {
          continue;
        }

        const dateKey = timestamp.slice(0, 10);
        if (!Array.isArray(dailyTripsMap[dateKey])) {
          dailyTripsMap[dateKey] = [];
        }

        dailyTripsMap[dateKey].push({
          latitude: coords.latitude,
          longitude: coords.longitude,
          timestamp,
        });
        hasChanges = true;
      }

      if (hasChanges) {
        await AsyncStorage.setItem(
          STORAGE_KEYS.DAILY_TRIPS_MAP,
          JSON.stringify(dailyTripsMap)
        );
        const todayKey = new Date().toISOString().slice(0, 10);
        getFirstAndLastActivity(dailyTripsMap[todayKey] || []);
      }
    } catch (_err) {
      // Ne jamais interrompre la tâche système iOS en arrière-plan
    }
  });
} catch (_err) {
  // Environnement de test Jest
}

export async function checkLocationPermissionsStatus() {
  try {
    const fg = await Location.getForegroundPermissionsAsync();
    const bg = await Location.getBackgroundPermissionsAsync();
    return {
      foreground: fg.status === 'granted',
      background: bg.status === 'granted',
      level:
        bg.status === 'granted'
          ? 'always'
          : fg.status === 'granted'
          ? 'when_in_use'
          : 'denied',
    };
  } catch (_err) {
    return { foreground: false, background: false, level: 'denied' };
  }
}

export async function startBackgroundLocationTracking() {
  try {
    const fgPerm = await Location.requestForegroundPermissionsAsync();
    if (fgPerm.status !== 'granted') {
      return {
        started: false,
        level: 'denied',
        error: 'Autorisation de localisation au premier plan refusée.',
      };
    }

    const bgPerm = await Location.requestBackgroundPermissionsAsync();
    const hasAlways = bgPerm.status === 'granted';

    if (hasAlways) {
      const alreadyStarted = await Location.hasStartedLocationUpdatesAsync(
        BACKGROUND_LOCATION_TASK
      );
      if (!alreadyStarted) {
        await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
          accuracy: Location.Accuracy.Balanced,
          distanceInterval: 25,
          activityType: Location.ActivityType.Fitness,
          pausesUpdatesAutomatically: true,
          showsBackgroundLocationIndicator: true,
        });
      }
    }

    return {
      started: true,
      level: hasAlways ? 'always' : 'when_in_use',
    };
  } catch (err) {
    return {
      started: false,
      level: 'denied',
      error: err?.message || 'Impossible de démarrer le suivi GPS.',
    };
  }
}

export async function stopBackgroundLocationTracking() {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_LOCATION_TASK);
    if (isRegistered) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    }
  } catch (_err) {
    // Ignore en simulateur ou test
  }
}
