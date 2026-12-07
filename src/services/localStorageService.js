import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEYS = {
  ONBOARDING_DONE: '@yourway_onboarding_v2',
  WEEKLY_SCHEDULE: '@yourway_weekly_schedule_v3',
  EXCLUSION_ZONES: '@yourway_exclusion_zones_v2',
  FAVORITE_ROUTES: '@yourway_favorite_routes_v1',
  DAILY_TRIPS_MAP: '@yourway_daily_trips_map_v2',
  MOCK_DATA_ENABLED: '@yourway_mock_data_enabled_v2',
  TRACKING_ENABLED: '@yourway_tracking_enabled_v2',
  NOTIFICATIONS_ENABLED: '@yourway_notifications_enabled_v1',
  PENDING_BREAK_REASON: '@yourway_pending_break_v1',
  LAST_TRANSIT_NOTIFS: '@yourway_last_transit_notifs_v1',
};

export const DEFAULT_WEEKLY_SCHEDULE = {
  startHour: '06:00',
  endHour: '23:00',
  enabled: true,
  days: {
    monday: { label: 'Lundi', short: 'Lun', enabled: true, useCustomHours: false, startHour: '06:00', endHour: '23:00' },
    tuesday: { label: 'Mardi', short: 'Mar', enabled: true, useCustomHours: false, startHour: '06:00', endHour: '23:00' },
    wednesday: { label: 'Mercredi', short: 'Mer', enabled: true, useCustomHours: false, startHour: '06:00', endHour: '23:00' },
    thursday: { label: 'Jeudi', short: 'Jeu', enabled: true, useCustomHours: false, startHour: '06:00', endHour: '23:00' },
    friday: { label: 'Vendredi', short: 'Ven', enabled: true, useCustomHours: false, startHour: '06:00', endHour: '23:00' },
    saturday: { label: 'Samedi', short: 'Sam', enabled: true, useCustomHours: false, startHour: '06:00', endHour: '23:00' },
    sunday: { label: 'Dimanche', short: 'Dim', enabled: true, useCustomHours: false, startHour: '06:00', endHour: '23:00' },
  },
};

export const DEFAULT_EXCLUSION_ZONES = [];

export const MOCK_EXCLUSION_ZONES = [
  { id: 'zone-home', name: 'Domicile (Sphère privée)', latitude: 48.8584, longitude: 2.3488, radius: 200, enabled: true },
  { id: 'zone-campus', name: 'Campus Ynov Paris', latitude: 48.8924, longitude: 2.2369, radius: 150, enabled: true },
];

export function buildInitialLocalTrips() {
  const todayKey = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  const twoDaysAgo = new Date(Date.now() - 2 * 86400000).toISOString().slice(0, 10);

  return {
    [todayKey]: [
      { latitude: 48.8566, longitude: 2.3522, timestamp: `${todayKey}T08:15:00.000Z`, label: 'Châtelet' },
      { latitude: 48.8589, longitude: 2.347, timestamp: `${todayKey}T08:35:00.000Z`, label: 'Les Halles' },
      { latitude: 48.8606, longitude: 2.3376, timestamp: `${todayKey}T09:05:00.000Z`, label: 'Palais Royal - Louvre' },
      { latitude: 48.8638, longitude: 2.327, timestamp: `${todayKey}T10:20:00.000Z`, label: 'Jardin des Tuileries' },
      { latitude: 48.8656, longitude: 2.3212, timestamp: `${todayKey}T11:45:00.000Z`, label: 'Place de la Concorde' },
      { latitude: 48.8698, longitude: 2.3075, timestamp: `${todayKey}T14:10:00.000Z`, label: 'Champs-Élysées' },
      { latitude: 48.8738, longitude: 2.295, timestamp: `${todayKey}T16:00:00.000Z`, label: 'Arc de Triomphe' },
      { latitude: 48.8792, longitude: 2.318, timestamp: `${todayKey}T17:30:00.000Z`, label: 'Parc Monceau' },
      { latitude: 48.8841, longitude: 2.3324, timestamp: `${todayKey}T18:20:00.000Z`, label: 'Pigalle' },
      { latitude: 48.8867, longitude: 2.3431, timestamp: `${todayKey}T19:05:00.000Z`, label: 'Butte Montmartre' },
    ],
    [yesterday]: [
      { latitude: 48.8462, longitude: 2.3464, timestamp: `${yesterday}T08:30:00.000Z`, label: 'Panthéon' },
      { latitude: 48.8503, longitude: 2.3432, timestamp: `${yesterday}T10:15:00.000Z`, label: 'Sorbonne' },
      { latitude: 48.853, longitude: 2.3499, timestamp: `${yesterday}T12:40:00.000Z`, label: 'Île de la Cité' },
      { latitude: 48.8566, longitude: 2.3522, timestamp: `${yesterday}T15:20:00.000Z`, label: 'Hôtel de Ville' },
      { latitude: 48.8638, longitude: 2.3615, timestamp: `${yesterday}T18:45:00.000Z`, label: 'Haut Marais' },
    ],
    [twoDaysAgo]: [
      { latitude: 48.8323, longitude: 2.3561, timestamp: `${twoDaysAgo}T09:00:00.000Z`, label: 'Place d’Italie' },
      { latitude: 48.8401, longitude: 2.3605, timestamp: `${twoDaysAgo}T11:30:00.000Z`, label: 'Jardin des Plantes' },
      { latitude: 48.8492, longitude: 2.3714, timestamp: `${twoDaysAgo}T14:50:00.000Z`, label: 'Gare de Lyon' },
      { latitude: 48.8532, longitude: 2.3691, timestamp: `${twoDaysAgo}T17:55:00.000Z`, label: 'Bastille' },
    ],
  };
}

export async function loadLocalAppState() {
  try {
    const [onboardingRaw, scheduleRaw, zonesRaw, routesRaw, tripsRaw, mockEnabledRaw, trackingRaw, notifRaw] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING_DONE),
      AsyncStorage.getItem(STORAGE_KEYS.WEEKLY_SCHEDULE),
      AsyncStorage.getItem(STORAGE_KEYS.EXCLUSION_ZONES),
      AsyncStorage.getItem(STORAGE_KEYS.FAVORITE_ROUTES),
      AsyncStorage.getItem(STORAGE_KEYS.DAILY_TRIPS_MAP),
      AsyncStorage.getItem(STORAGE_KEYS.MOCK_DATA_ENABLED),
      AsyncStorage.getItem(STORAGE_KEYS.TRACKING_ENABLED),
      AsyncStorage.getItem(STORAGE_KEYS.NOTIFICATIONS_ENABLED),
    ]);

    return {
      hasCompletedOnboarding: onboardingRaw !== 'false',
      isMockDataEnabled: mockEnabledRaw === 'true',
      isTrackingEnabled: trackingRaw !== 'false',
      notificationsEnabled: notifRaw !== 'false',
      schedule: scheduleRaw ? JSON.parse(scheduleRaw) : null,
      exclusionZones: zonesRaw ? JSON.parse(zonesRaw) : null,
      favoriteRoutes: routesRaw ? JSON.parse(routesRaw) : null,
      dailyTripsMap: tripsRaw ? JSON.parse(tripsRaw) : null,
    };
  } catch (_err) {
    return {
      hasCompletedOnboarding: true, isMockDataEnabled: false, isTrackingEnabled: true, notificationsEnabled: true,
      schedule: null, exclusionZones: null, favoriteRoutes: null, dailyTripsMap: null,
    };
  }
}

export async function saveTrackingEnabled(enabled = true) {
  try { await AsyncStorage.setItem(STORAGE_KEYS.TRACKING_ENABLED, enabled ? 'true' : 'false'); } catch (_err) {}
}
export const saveLocalTrackingEnabled = saveTrackingEnabled;

export async function saveLocalNotificationsEnabled(enabled = true) {
  try { await AsyncStorage.setItem(STORAGE_KEYS.NOTIFICATIONS_ENABLED, enabled ? 'true' : 'false'); } catch (_err) {}
}

export async function saveOnboardingDone(done = true) {
  try { await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING_DONE, done ? 'true' : 'false'); } catch (_err) {}
}

export async function saveLocalSchedule(schedule) {
  try { await AsyncStorage.setItem(STORAGE_KEYS.WEEKLY_SCHEDULE, JSON.stringify(schedule)); } catch (_err) {}
}

export async function saveLocalExclusionZones(zones) {
  try { await AsyncStorage.setItem(STORAGE_KEYS.EXCLUSION_ZONES, JSON.stringify(zones)); } catch (_err) {}
}

export async function saveLocalFavoriteRoutes(routes) {
  try { await AsyncStorage.setItem(STORAGE_KEYS.FAVORITE_ROUTES, JSON.stringify(routes)); } catch (_err) {}
}

export async function saveLocalDailyTripsMap(dailyTripsMap, isMock = false) {
  try {
    await Promise.all([
      AsyncStorage.setItem(STORAGE_KEYS.DAILY_TRIPS_MAP, JSON.stringify(dailyTripsMap)),
      AsyncStorage.setItem(STORAGE_KEYS.MOCK_DATA_ENABLED, isMock ? 'true' : 'false'),
    ]);
  } catch (_err) {}
}
