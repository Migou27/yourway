import AsyncStorage from '@react-native-async-storage/async-storage';

export const STORAGE_KEYS = {
  ONBOARDING_DONE: '@yourway_onboarding_v1',
  WEEKLY_SCHEDULE: '@yourway_weekly_schedule_v1',
  EXCLUSION_ZONES: '@yourway_exclusion_zones_v1',
  DAILY_TRIPS_MAP: '@yourway_daily_trips_map_v1',
  PERMISSIONS_STATE: '@yourway_permissions_state_v1',
};

export const DEFAULT_WEEKLY_SCHEDULE = {
  startHour: '08:00',
  endHour: '20:00',
  enabled: true,
  days: {
    monday: { label: 'Lundi', short: 'Lun', enabled: true, useCustomHours: false, startHour: '08:00', endHour: '20:00' },
    tuesday: { label: 'Mardi', short: 'Mar', enabled: true, useCustomHours: false, startHour: '08:00', endHour: '20:00' },
    wednesday: { label: 'Mercredi', short: 'Mer', enabled: true, useCustomHours: false, startHour: '08:00', endHour: '20:00' },
    thursday: { label: 'Jeudi', short: 'Jeu', enabled: true, useCustomHours: false, startHour: '08:00', endHour: '20:00' },
    friday: { label: 'Vendredi', short: 'Ven', enabled: true, useCustomHours: false, startHour: '08:00', endHour: '20:00' },
    saturday: { label: 'Samedi', short: 'Sam', enabled: true, useCustomHours: true, startHour: '09:30', endHour: '19:00' },
    sunday: { label: 'Dimanche', short: 'Dim', enabled: false, useCustomHours: false, startHour: '10:00', endHour: '18:00' },
  },
};

export const DEFAULT_EXCLUSION_ZONES = [
  {
    id: 'zone-home',
    name: 'Domicile (Sphère privée)',
    latitude: 48.8584,
    longitude: 2.3488,
    radius: 200,
    enabled: true,
  },
  {
    id: 'zone-campus',
    name: 'Campus Ynov Paris',
    latitude: 48.8924,
    longitude: 2.2369,
    radius: 150,
    enabled: true,
  },
];

/**
 * Génère un jeu de données local détaillé (heure par heure) pour aujourd'hui et les jours récents
 * afin que le mode Replay ("Hero's Path") soit immédiatement testable en mode Local-First.
 */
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
    const [onboardingRaw, scheduleRaw, zonesRaw, tripsRaw] = await Promise.all([
      AsyncStorage.getItem(STORAGE_KEYS.ONBOARDING_DONE),
      AsyncStorage.getItem(STORAGE_KEYS.WEEKLY_SCHEDULE),
      AsyncStorage.getItem(STORAGE_KEYS.EXCLUSION_ZONES),
      AsyncStorage.getItem(STORAGE_KEYS.DAILY_TRIPS_MAP),
    ]);

    const hasCompletedOnboarding = onboardingRaw === 'true';
    const schedule = scheduleRaw ? JSON.parse(scheduleRaw) : DEFAULT_WEEKLY_SCHEDULE;
    const exclusionZones = zonesRaw ? JSON.parse(zonesRaw) : DEFAULT_EXCLUSION_ZONES;
    const dailyTripsMap = tripsRaw ? JSON.parse(tripsRaw) : buildInitialLocalTrips();

    if (!tripsRaw) {
      await AsyncStorage.setItem(STORAGE_KEYS.DAILY_TRIPS_MAP, JSON.stringify(dailyTripsMap));
    }

    return {
      hasCompletedOnboarding,
      schedule,
      exclusionZones,
      dailyTripsMap,
    };
  } catch (_err) {
    return {
      hasCompletedOnboarding: false,
      schedule: DEFAULT_WEEKLY_SCHEDULE,
      exclusionZones: DEFAULT_EXCLUSION_ZONES,
      dailyTripsMap: buildInitialLocalTrips(),
    };
  }
}

export async function saveOnboardingDone(done = true) {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.ONBOARDING_DONE, done ? 'true' : 'false');
  } catch (_err) {
    // Persistance locale best-effort
  }
}

export async function saveLocalSchedule(schedule) {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.WEEKLY_SCHEDULE, JSON.stringify(schedule));
  } catch (_err) {
    // Persistance locale best-effort
  }
}

export async function saveLocalExclusionZones(zones) {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.EXCLUSION_ZONES, JSON.stringify(zones));
  } catch (_err) {
    // Persistance locale best-effort
  }
}

export async function saveLocalDailyTripsMap(dailyTripsMap) {
  try {
    await AsyncStorage.setItem(STORAGE_KEYS.DAILY_TRIPS_MAP, JSON.stringify(dailyTripsMap));
  } catch (_err) {
    // Persistance locale best-effort
  }
}
