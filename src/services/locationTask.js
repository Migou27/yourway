import * as TaskManager from 'expo-task-manager';
import * as Location from 'expo-location';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  isWithinSchedule,
  isInExclusionZone,
  getFirstAndLastActivity,
} from '../utils/trackingFilters';

export const BACKGROUND_LOCATION_TASK = 'YOURWAY_BG_LOCATION';
export const RULES_STORAGE_KEY = '@yourway_tracking_rules';
export const POINTS_STORAGE_KEY = '@yourway_recorded_points';

/**
 * Définition de la tâche de géolocalisation en arrière-plan au top-level
 * (conformément au skill ios-background-location).
 */
try {
  TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
    if (error) {
      return;
    }
    if (!data || !Array.isArray(data.locations) || data.locations.length === 0) {
      return;
    }

    try {
      const rulesRaw = await AsyncStorage.getItem(RULES_STORAGE_KEY);
      const rules = rulesRaw
        ? JSON.parse(rulesRaw)
        : { startHour: '08:00', endHour: '20:00', exclusionZones: [] };

      const existingPointsRaw = await AsyncStorage.getItem(POINTS_STORAGE_KEY);
      const existingPoints = existingPointsRaw ? JSON.parse(existingPointsRaw) : [];

      let addedCount = 0;

      for (const loc of data.locations) {
        const coords = loc.coords || {};
        const timestamp = loc.timestamp ? new Date(loc.timestamp).toISOString() : new Date().toISOString();

        // a. Filtrage local de la plage horaire
        if (!isWithinSchedule(timestamp, rules.startHour, rules.endHour)) {
          continue;
        }

        // b. Filtrage local des zones de non-suivi (Haversine sur l'iPhone)
        if (isInExclusionZone(coords, rules.exclusionZones || [])) {
          continue;
        }

        existingPoints.push({
          latitude: coords.latitude,
          longitude: coords.longitude,
          timestamp,
        });
        addedCount += 1;
      }

      if (addedCount > 0) {
        await AsyncStorage.setItem(POINTS_STORAGE_KEY, JSON.stringify(existingPoints));
        getFirstAndLastActivity(existingPoints);
      }
    } catch (_err) {
      // Ne pas faire planter la tâche d'arrière-plan
    }
  });
} catch (_err) {
  // Sécurité pour les environnements de test Jest
}

/**
 * Démarre le suivi GPS en arrière-plan avec les paramètres optimisés iOS.
 * @returns {Promise<{ started: boolean, error?: string }>}
 */
export async function startBackgroundLocationTracking() {
  try {
    const fgPerm = await Location.requestForegroundPermissionsAsync();
    if (fgPerm.status !== 'granted') {
      return { started: false, error: 'Permission GPS au premier plan refusée.' };
    }

    const bgPerm = await Location.requestBackgroundPermissionsAsync();
    if (bgPerm.status !== 'granted') {
      return { started: false, error: 'Permission GPS en arrière-plan ("Toujours") requise.' };
    }

    await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
      accuracy: Location.Accuracy.Balanced,
      distanceInterval: 25,
      activityType: Location.ActivityType.Fitness,
      pausesUpdatesAutomatically: true,
      showsBackgroundLocationIndicator: true,
    });

    return { started: true };
  } catch (err) {
    return { started: false, error: err?.message || 'Impossible de démarrer le suivi GPS.' };
  }
}

/**
 * Arrête le suivi GPS en arrière-plan.
 */
export async function stopBackgroundLocationTracking() {
  try {
    const isRegistered = await TaskManager.isTaskRegisteredAsync(BACKGROUND_LOCATION_TASK);
    if (isRegistered) {
      await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
    }
  } catch (_err) {
    // Ignore stop error in simulator/test
  }
}
