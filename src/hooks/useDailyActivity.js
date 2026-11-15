import { useMemo } from 'react';
import { useTracking } from '../context/TrackingContext';
import { useAuth } from '../context/AuthContext';

const DAY_LABELS_FR = {
  monday: 'Lundi',
  tuesday: 'Mardi',
  wednesday: 'Mercredi',
  thursday: 'Jeudi',
  friday: 'Vendredi',
  saturday: 'Samedi',
  sunday: 'Dimanche',
};

/**
 * Custom Hook retournant l'état normalisé { data, status, error, isOffline, refetch }
 * pour l'écran d'Accueil et le suivi quotidien (conformément à clean-js-architecture).
 */
export function useDailyActivity(period = 'day', specificDateKey = null) {
  const {
    schedule,
    todayEffectiveSchedule,
    exclusionZones,
    isTrackingEnabled,
    toggleBackgroundTracking,
    trackingStatus,
    notificationsEnabled,
    currentLocation,
    availableDates,
    getActivitySummary,
    screenSimState,
    refreshData,
  } = useTracking();

  const { user, isAuthenticated } = useAuth();

  const summary = useMemo(
    () => getActivitySummary(period, specificDateKey),
    [period, specificDateKey, getActivitySummary]
  );

  const activeZonesCount = useMemo(
    () => exclusionZones.filter((z) => z.enabled !== false).length,
    [exclusionZones]
  );

  const status = useMemo(() => {
    if (screenSimState.isLoading) {
      return 'loading';
    }
    if (screenSimState.isError) {
      return 'error';
    }
    if (summary.pointCount === 0) {
      return 'empty';
    }
    return 'success';
  }, [screenSimState.isLoading, screenSimState.isError, summary.pointCount]);

  const data = useMemo(
    () => ({
      summary,
      schedule,
      todaySchedule: {
        ...todayEffectiveSchedule,
        dayLabel: DAY_LABELS_FR[todayEffectiveSchedule.dayKey] || 'Aujourd’hui',
      },
      exclusionZones,
      activeZonesCount,
      isTrackingEnabled,
      trackingStatus,
      notificationsEnabled,
      currentLocation,
      availableDates,
      isAuthenticated,
      user,
    }),
    [
      summary,
      schedule,
      todayEffectiveSchedule,
      exclusionZones,
      activeZonesCount,
      isTrackingEnabled,
      trackingStatus,
      notificationsEnabled,
      currentLocation,
      availableDates,
      isAuthenticated,
      user,
    ]
  );

  return {
    data,
    status,
    error: screenSimState.isError
      ? 'Impossible de synchroniser les déplacements.'
      : null,
    isOffline: Boolean(screenSimState.isOffline),
    refetch: refreshData,
    toggleBackgroundTracking,
  };
}
