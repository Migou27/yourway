import React, { createContext, useContext, useState, useEffect, useMemo, useRef } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { isWithinWeeklySchedule, isInExclusionZone, getFirstAndLastActivity, getEffectiveDaySchedule, calculateHaversineDistance } from '../utils/trackingFilters';
import { toLocalDateKey, sanitizeDailyTripsMap } from '../utils/locationQuality';
import { sendLocalTrackingNotification } from '../services/notificationService';
import { startBackgroundLocationTracking, stopBackgroundLocationTracking, initForegroundLocationSession, processIncomingLocations, setForegroundTripListener, drainNativeBackgroundLocations, markTrackingBreak } from '../services/locationTask';
import { readNativePedometerToday } from '../services/pedometerService';
import { syncAllUserStateToCloud, pullEncryptedBackupFromSupabase, triggerSettingsEncryptedSync, flushPendingSyncIfAuthenticated } from '../services/trackingSync';
import { DEFAULT_WEEKLY_SCHEDULE, DEFAULT_EXCLUSION_ZONES, MOCK_EXCLUSION_ZONES, buildInitialLocalTrips, loadLocalAppState, saveOnboardingDone, saveLocalSchedule, saveLocalExclusionZones, saveLocalFavoriteRoutes, saveLocalDailyTripsMap, saveLocalTrackingEnabled, saveLocalNotificationsEnabled } from '../services/localStorageService';

const DEFAULT_CURRENT_LOCATION = { latitude: 48.8566, longitude: 2.3522 };
const TrackingContext = createContext(null);

export function TrackingProvider({ children, initialSchedule = DEFAULT_WEEKLY_SCHEDULE, initialZones = DEFAULT_EXCLUSION_ZONES }) {
  const [hasCompletedOnboarding, setHasCompletedOnboarding] = useState(true);
  const [isStorageHydrated, setIsStorageHydrated] = useState(false);
  const [isMockDataEnabled, setIsMockDataEnabled] = useState(false);
  const [schedule, setSchedule] = useState(initialSchedule);
  const [exclusionZones, setExclusionZones] = useState(initialZones);
  const [favoriteRoutes, setFavoriteRoutes] = useState([]);
  const [dailyTripsMap, setDailyTripsMap] = useState({});
  const [isTrackingEnabled, setIsTrackingEnabled] = useState(true);
  const [notificationsEnabled, setNotificationsEnabledState] = useState(true);
  const [currentLocation, setCurrentLocation] = useState(DEFAULT_CURRENT_LOCATION);
  const [pedometerToday, setPedometerToday] = useState(null);
  const [screenSimState, setScreenSimState] = useState({ isLoading: false, isError: false, isOffline: false });

  const stateRef = useRef({ isTrackingEnabled });
  const lastUiLocRef = useRef(null);
  useEffect(() => { stateRef.current = { isTrackingEnabled }; }, [isTrackingEnabled]);
  useEffect(() => {
    if (process.env.JEST_WORKER_ID !== undefined) { setIsStorageHydrated(true); return undefined; }
    let mounted = true;
    let cleanupLocation = () => {};
    const syncFromStorage = () => {
      drainNativeBackgroundLocations().finally(() => {
        loadLocalAppState().then((loaded) => {
          if (!mounted) return;
          setHasCompletedOnboarding(loaded.hasCompletedOnboarding);
          setIsMockDataEnabled(Boolean(loaded.isMockDataEnabled));
          setIsTrackingEnabled(loaded.isTrackingEnabled !== false);
          setNotificationsEnabledState(loaded.notificationsEnabled !== false);
          if (loaded.schedule) setSchedule({ ...DEFAULT_WEEKLY_SCHEDULE, ...loaded.schedule, days: { ...DEFAULT_WEEKLY_SCHEDULE.days, ...(loaded.schedule.days || {}) } });
          if (Array.isArray(loaded.exclusionZones)) setExclusionZones(loaded.exclusionZones);
          if (Array.isArray(loaded.favoriteRoutes)) setFavoriteRoutes(loaded.favoriteRoutes);
          if (loaded.dailyTripsMap) setDailyTripsMap(sanitizeDailyTripsMap(loaded.dailyTripsMap));
          setIsStorageHydrated(true);
        });
      });
      readNativePedometerToday().then((ped) => { if (mounted && ped) setPedometerToday(ped); });
    };

    syncFromStorage();
    flushPendingSyncIfAuthenticated().catch(() => {});
    const pedTimer = setInterval(() => { readNativePedometerToday().then((ped) => { if (mounted && ped) setPedometerToday(ped); }); }, 8000);

    setForegroundTripListener((updatedMap, latestPoint) => {
      if (!mounted) return;
      if (updatedMap) setDailyTripsMap(updatedMap);
      if (latestPoint) setCurrentLocation({ latitude: latestPoint.latitude, longitude: latestPoint.longitude });
    });

    initForegroundLocationSession((coords, rawTimestamp, shouldRecord) => {
      if (!mounted || !coords) return;
      const nextLoc = { latitude: coords.latitude, longitude: coords.longitude };
      if (!lastUiLocRef.current || calculateHaversineDistance(lastUiLocRef.current, nextLoc) >= 10) {
        lastUiLocRef.current = nextLoc;
        setCurrentLocation(nextLoc);
      }
      if (!shouldRecord || !stateRef.current.isTrackingEnabled) return;
      processIncomingLocations([{ coords, timestamp: rawTimestamp || Date.now() }]);
    }).then((cleanup) => {
      cleanupLocation = cleanup;
      if (mounted && stateRef.current.isTrackingEnabled) startBackgroundLocationTracking();
    });

    const appStateSub = AppState.addEventListener('change', (nextState) => {
      if ((nextState === 'active' || nextState === 'inactive') && mounted) {
        syncFromStorage();
        if (nextState === 'active') flushPendingSyncIfAuthenticated().catch(() => {});
      }
    });
    const unsubscribeNetInfo = typeof NetInfo.addEventListener === 'function'
      ? NetInfo.addEventListener((netState) => { if (mounted && netState?.isConnected) flushPendingSyncIfAuthenticated().catch(() => {}); }) : null;
    return () => {
      mounted = false; clearInterval(pedTimer); setForegroundTripListener(null); cleanupLocation();
      appStateSub?.remove?.(); unsubscribeNetInfo?.();
    };
  }, []);

  const setNotificationsEnabled = (val) => { setNotificationsEnabledState(Boolean(val)); saveLocalNotificationsEnabled(Boolean(val)); };
  const completeOnboarding = async () => { setHasCompletedOnboarding(true); await saveOnboardingDone(true); };
  const resetOnboarding = async () => { setHasCompletedOnboarding(false); await saveOnboardingDone(false); };

  const loadMockData = async () => {
    const freshTrips = buildInitialLocalTrips();
    setDailyTripsMap(freshTrips); setExclusionZones(MOCK_EXCLUSION_ZONES);
    setSchedule(DEFAULT_WEEKLY_SCHEDULE); setIsMockDataEnabled(true);
    setScreenSimState({ isLoading: false, isError: false, isOffline: false });
    await Promise.all([saveLocalDailyTripsMap(freshTrips, true), saveLocalExclusionZones(MOCK_EXCLUSION_ZONES), saveLocalSchedule(DEFAULT_WEEKLY_SCHEDULE)]);
  };

  const clearMockData = async () => {
    setDailyTripsMap({}); setExclusionZones([]); setIsMockDataEnabled(false);
    await Promise.all([saveLocalDailyTripsMap({}, false), saveLocalExclusionZones([])]);
  };
  const syncToCloud = async (userId) => syncAllUserStateToCloud(userId, { dailyTripsMap, schedule, exclusionZones, favoriteRoutes });
  const restoreFromCloud = async (userId) => {
    const res = await pullEncryptedBackupFromSupabase(userId);
    if (!res.restored) return res;
    const mergedTrips = sanitizeDailyTripsMap({ ...dailyTripsMap, ...(res.dailyTripsMap || {}) });
    setDailyTripsMap(mergedTrips);
    await saveLocalDailyTripsMap(mergedTrips, false);
    if (res.settings?.schedule) { setSchedule(res.settings.schedule); await saveLocalSchedule(res.settings.schedule); }
    if (Array.isArray(res.settings?.exclusionZones)) { setExclusionZones(res.settings.exclusionZones); await saveLocalExclusionZones(res.settings.exclusionZones); }
    if (Array.isArray(res.settings?.favoriteRoutes)) { setFavoriteRoutes(res.settings.favoriteRoutes); await saveLocalFavoriteRoutes(res.settings.favoriteRoutes); }
    return res;
  };

  const updateSchedule = (nextStartHour, nextEndHour, enabled = schedule.enabled, nextDays = null) => {
    const updated = { ...schedule, startHour: nextStartHour, endHour: nextEndHour, enabled, days: nextDays || schedule.days || DEFAULT_WEEKLY_SCHEDULE.days };
    setSchedule(updated); saveLocalSchedule(updated);
    triggerSettingsEncryptedSync('schedule_updated', { schedule: updated }).catch(() => {});
    if (notificationsEnabled) sendLocalTrackingNotification('Plage horaire mise à jour', `Suivi actif de ${nextStartHour} à ${nextEndHour}.`, '/(tabs)/rules');
  };

  const updateDaySchedule = (dayKey, dayUpdates) => {
    const currentDays = schedule.days || DEFAULT_WEEKLY_SCHEDULE.days;
    const updated = { ...schedule, days: { ...currentDays, [dayKey]: { ...currentDays[dayKey], ...dayUpdates } } };
    setSchedule(updated); saveLocalSchedule(updated);
    triggerSettingsEncryptedSync('schedule_day_updated', { schedule: updated }).catch(() => {});
  };

  const addExclusionZone = ({ name, latitude, longitude, radius }) => {
    const parsedRadius = Number(radius) || 200;
    const newZone = {
      id: `zone-${Date.now()}`, name: (name || '').trim() || `Zone d'exclusion (${parsedRadius}m)`,
      latitude: typeof latitude === 'number' ? latitude : currentLocation.latitude,
      longitude: typeof longitude === 'number' ? longitude : currentLocation.longitude, radius: parsedRadius, enabled: true,
    };
    setExclusionZones((prev) => { const next = [...prev, newZone]; saveLocalExclusionZones(next); triggerSettingsEncryptedSync('zone_added', { exclusionZones: next }).catch(() => {}); return next; });
    return newZone;
  };

  const removeExclusionZone = (zoneId) => setExclusionZones((prev) => { const next = prev.filter((z) => z.id !== zoneId); saveLocalExclusionZones(next); triggerSettingsEncryptedSync('zone_removed', { exclusionZones: next }).catch(() => {}); return next; });
  const toggleExclusionZone = (zoneId) => setExclusionZones((prev) => { const next = prev.map((z) => (z.id === zoneId ? { ...z, enabled: !z.enabled } : z)); saveLocalExclusionZones(next); triggerSettingsEncryptedSync('zone_toggled', { exclusionZones: next }).catch(() => {}); return next; });
  const addFavoriteRoute = (routePayload) => { const newRoute = { id: `route-${Date.now()}`, enabled: true, ...routePayload }; setFavoriteRoutes((prev) => { const next = [...prev, newRoute]; saveLocalFavoriteRoutes(next); triggerSettingsEncryptedSync('route_added', { favoriteRoutes: next }).catch(() => {}); return next; }); return newRoute; };
  const removeFavoriteRoute = (routeId) => setFavoriteRoutes((prev) => { const next = prev.filter((r) => r.id !== routeId); saveLocalFavoriteRoutes(next); triggerSettingsEncryptedSync('route_removed', { favoriteRoutes: next }).catch(() => {}); return next; });
  const toggleFavoriteRoute = (routeId) => setFavoriteRoutes((prev) => { const next = prev.map((r) => (r.id === routeId ? { ...r, enabled: !r.enabled } : r)); saveLocalFavoriteRoutes(next); triggerSettingsEncryptedSync('route_toggled', { favoriteRoutes: next }).catch(() => {}); return next; });

  const toggleBackgroundTracking = () => {
    setIsTrackingEnabled((prev) => {
      const next = !prev; saveLocalTrackingEnabled(next);
      if (next) startBackgroundLocationTracking(); else { markTrackingBreak('paused'); stopBackgroundLocationTracking(); }
      return next;
    });
  };

  const trackingStatus = useMemo(() => {
    if (!isTrackingEnabled) return 'paused';
    if (isInExclusionZone(currentLocation, exclusionZones)) return 'in_exclusion_zone';
    if (!isWithinWeeklySchedule(new Date(), schedule)) return 'out_of_schedule';
    return 'active';
  }, [isTrackingEnabled, currentLocation, exclusionZones, schedule]);

  const todayEffectiveSchedule = useMemo(() => getEffectiveDaySchedule(new Date(), schedule), [schedule]);
  const availableDates = useMemo(() => Object.keys(dailyTripsMap).sort((a, b) => (a < b ? 1 : -1)), [dailyTripsMap]);

  const getActivitySummary = (period = 'day', specificDateKey = null) => {
    const todayKey = toLocalDateKey();
    const activeDate = specificDateKey || availableDates[0] || todayKey;
    const points = period === 'day' ? dailyTripsMap[activeDate] || []
      : (period === 'week' ? availableDates.slice(0, 7) : availableDates).flatMap((d) => dailyTripsMap[d] || []);
    const usePed = period === 'day' && activeDate === todayKey && !isMockDataEnabled ? pedometerToday : null;
    return { points, ...getFirstAndLastActivity(points, usePed) };
  };

  const refreshData = () => setScreenSimState({ isLoading: false, isError: false, isOffline: false });

  return (
    <TrackingContext.Provider
      value={{
        hasCompletedOnboarding, isStorageHydrated, isMockDataEnabled, loadMockData, clearMockData, completeOnboarding, resetOnboarding,
        schedule, todayEffectiveSchedule, updateSchedule, updateDaySchedule, exclusionZones, addExclusionZone, removeExclusionZone, toggleExclusionZone,
        favoriteRoutes, addFavoriteRoute, removeFavoriteRoute, toggleFavoriteRoute, isTrackingEnabled, toggleBackgroundTracking, trackingStatus,
        notificationsEnabled, setNotificationsEnabled, currentLocation, setCurrentLocation, dailyTripsMap, availableDates, getActivitySummary,
        syncToCloud, restoreFromCloud, screenSimState, setScreenSimState, refreshData,
      }}
    >
      {children}
    </TrackingContext.Provider>
  );
}

export function useTracking() { return useContext(TrackingContext); }
