import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import * as Location from 'expo-location';
import {
  isWithinWeeklySchedule,
  isInExclusionZone,
  getFirstAndLastActivity,
  getEffectiveDaySchedule,
} from '../utils/trackingFilters';
import { sendLocalTrackingNotification } from '../services/notificationService';
import { startBackgroundLocationTracking } from '../services/locationTask';
import {
  DEFAULT_WEEKLY_SCHEDULE,
  DEFAULT_EXCLUSION_ZONES,
  MOCK_EXCLUSION_ZONES,
  buildInitialLocalTrips,
  loadLocalAppState,
  saveOnboardingDone,
  saveLocalSchedule,
  saveLocalExclusionZones,
  saveLocalDailyTripsMap,
} from '../services/localStorageService';

const DEFAULT_CURRENT_LOCATION = { latitude: 48.8566, longitude: 2.3522 };
const TrackingContext = createContext(null);

export function TrackingProvider({
  children,
  initialSchedule = DEFAULT_WEEKLY_SCHEDULE,
  initialZones = DEFAULT_EXCLUSION_ZONES,
}) {
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(true);
  const [isStorageHydrated, setIsStorageHydrated] = useState(false);
  const [isMockDataEnabled, setIsMockDataEnabled] = useState(false);
  const [schedule, setSchedule] = useState(initialSchedule);
  const [exclusionZones, setExclusionZones] = useState(initialZones);
  const [dailyTripsMap, setDailyTripsMap] = useState({});
  const [isTrackingEnabled, setIsTrackingEnabled] = useState(true);
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [currentLocation, setCurrentLocation] = useState(DEFAULT_CURRENT_LOCATION);
  const [screenSimState, setScreenSimState] = useState({ isLoading: false, isError: false, isOffline: false });

  useEffect(() => {
    if (process.env.JEST_WORKER_ID !== undefined) {
      setIsStorageHydrated(true);
      return undefined;
    }
    let mounted = true;
    loadLocalAppState().then((loaded) => {
      if (!mounted) return;
      setHasCompletedOnboarding(loaded.hasCompletedOnboarding);
      setIsMockDataEnabled(Boolean(loaded.isMockDataEnabled));
      if (loaded.schedule) {
        setSchedule({
          ...DEFAULT_WEEKLY_SCHEDULE,
          ...loaded.schedule,
          days: { ...DEFAULT_WEEKLY_SCHEDULE.days, ...(loaded.schedule.days || {}) },
        });
      }
      if (Array.isArray(loaded.exclusionZones)) setExclusionZones(loaded.exclusionZones);
      if (loaded.dailyTripsMap) setDailyTripsMap(loaded.dailyTripsMap);
      setIsStorageHydrated(true);
    });

    (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status === 'granted') {
          const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          if (mounted && pos?.coords) {
            setCurrentLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
          }
          startBackgroundLocationTracking();
        }
      } catch (_err) { }
    })();

    return () => { mounted = false; };
  }, []);

  const completeOnboarding = async () => { setHasCompletedOnboarding(true); await saveOnboardingDone(true); };
  const resetOnboarding = async () => { setHasCompletedOnboarding(false); await saveOnboardingDone(false); };

  const loadMockData = async () => {
    const freshTrips = buildInitialLocalTrips();
    setDailyTripsMap(freshTrips);
    setExclusionZones(MOCK_EXCLUSION_ZONES);
    setSchedule(DEFAULT_WEEKLY_SCHEDULE);
    setIsMockDataEnabled(true);
    setScreenSimState({ isLoading: false, isError: false, isOffline: false });
    await Promise.all([
      saveLocalDailyTripsMap(freshTrips, true),
      saveLocalExclusionZones(MOCK_EXCLUSION_ZONES),
      saveLocalSchedule(DEFAULT_WEEKLY_SCHEDULE),
    ]);
  };

  const clearMockData = async () => {
    setDailyTripsMap({});
    setExclusionZones([]);
    setIsMockDataEnabled(false);
    await Promise.all([saveLocalDailyTripsMap({}, false), saveLocalExclusionZones([])]);
  };

  const updateSchedule = (nextStartHour, nextEndHour, enabled = schedule.enabled, nextDays = null) => {
    const updated = {
      ...schedule,
      startHour: nextStartHour,
      endHour: nextEndHour,
      enabled,
      days: nextDays || schedule.days || DEFAULT_WEEKLY_SCHEDULE.days,
    };
    setSchedule(updated);
    saveLocalSchedule(updated);
    if (notificationsEnabled) sendLocalTrackingNotification('Plage horaire mise à jour', `Suivi actif de ${nextStartHour} à ${nextEndHour}.`);
  };

  const updateDaySchedule = (dayKey, dayUpdates) => {
    const currentDays = schedule.days || DEFAULT_WEEKLY_SCHEDULE.days;
    const updated = { ...schedule, days: { ...currentDays, [dayKey]: { ...currentDays[dayKey], ...dayUpdates } } };
    setSchedule(updated);
    saveLocalSchedule(updated);
  };

  const addExclusionZone = ({ name, latitude, longitude, radius }) => {
    const parsedRadius = Number(radius) || 200;
    const newZone = {
      id: `zone-${Date.now()}`,
      name: (name || '').trim() || `Zone d'exclusion (${parsedRadius}m)`,
      latitude: typeof latitude === 'number' ? latitude : currentLocation.latitude,
      longitude: typeof longitude === 'number' ? longitude : currentLocation.longitude,
      radius: parsedRadius,
      enabled: true,
    };
    setExclusionZones((prev) => {
      const next = [...prev, newZone];
      saveLocalExclusionZones(next);
      return next;
    });
    return newZone;
  };

  const removeExclusionZone = (zoneId) => {
    setExclusionZones((prev) => {
      const next = prev.filter((z) => z.id !== zoneId);
      saveLocalExclusionZones(next);
      return next;
    });
  };

  const toggleExclusionZone = (zoneId) => {
    setExclusionZones((prev) => {
      const next = prev.map((z) => (z.id === zoneId ? { ...z, enabled: !z.enabled } : z));
      saveLocalExclusionZones(next);
      return next;
    });
  };

  const toggleBackgroundTracking = () => setIsTrackingEnabled((prev) => !prev);

  const trackingStatus = useMemo(() => {
    if (!isTrackingEnabled) return 'paused';
    if (isInExclusionZone(currentLocation, exclusionZones)) return 'in_exclusion_zone';
    if (!isWithinWeeklySchedule(new Date(), schedule)) return 'out_of_schedule';
    return 'active';
  }, [isTrackingEnabled, currentLocation, exclusionZones, schedule]);

  const todayEffectiveSchedule = useMemo(() => getEffectiveDaySchedule(new Date(), schedule), [schedule]);
  const availableDates = useMemo(() => Object.keys(dailyTripsMap).sort((a, b) => (a < b ? 1 : -1)), [dailyTripsMap]);

  const getActivitySummary = (period = 'day', specificDateKey = null) => {
    const todayKey = new Date().toISOString().slice(0, 10);
    let points = [];
    if (period === 'day') {
      points = dailyTripsMap[specificDateKey || availableDates[0] || todayKey] || [];
    } else if (period === 'week') {
      points = availableDates.slice(0, 7).flatMap((d) => dailyTripsMap[d] || []);
    } else {
      points = availableDates.flatMap((d) => dailyTripsMap[d] || []);
    }
    return { points, ...getFirstAndLastActivity(points) };
  };

  const refreshData = () => setScreenSimState({ isLoading: false, isError: false, isOffline: false });

  const value = {
    hasCompletedOnboarding, isStorageHydrated, isMockDataEnabled, loadMockData, clearMockData,
    completeOnboarding, resetOnboarding, schedule, todayEffectiveSchedule, updateSchedule, updateDaySchedule,
    exclusionZones, addExclusionZone, removeExclusionZone, toggleExclusionZone,
    isTrackingEnabled, toggleBackgroundTracking, trackingStatus, notificationsEnabled, setNotificationsEnabled,
    currentLocation, setCurrentLocation, dailyTripsMap, availableDates, getActivitySummary,
    screenSimState, setScreenSimState, refreshData,
  };

  return <TrackingContext.Provider value={value}>{children}</TrackingContext.Provider>;
}

export function useTracking() {
  return useContext(TrackingContext);
}
