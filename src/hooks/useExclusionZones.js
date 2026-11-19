import { useMemo } from 'react';
import { useTracking } from '../context/TrackingContext';

/**
 * Custom Hook retournant l'état normalisé { data, status, error, isOffline, refetch, actions }
 * pour la gestion du planning hebdomadaire et des zones de non-suivi (clean-js-architecture).
 */
export function useExclusionZones() {
  const {
    schedule,
    todayEffectiveSchedule,
    updateSchedule,
    updateDaySchedule,
    exclusionZones,
    addExclusionZone,
    removeExclusionZone,
    toggleExclusionZone,
    favoriteRoutes = [],
    addFavoriteRoute,
    removeFavoriteRoute,
    toggleFavoriteRoute,
    currentLocation,
    screenSimState,
    refreshData,
  } = useTracking();

  const status = useMemo(() => {
    if (screenSimState.isLoading) {
      return 'loading';
    }
    if (screenSimState.isError) {
      return 'error';
    }
    return 'success';
  }, [screenSimState.isLoading, screenSimState.isError]);

  const data = useMemo(
    () => ({
      schedule,
      todayEffectiveSchedule,
      exclusionZones,
      favoriteRoutes,
      currentLocation,
    }),
    [schedule, todayEffectiveSchedule, exclusionZones, favoriteRoutes, currentLocation]
  );

  const actions = useMemo(
    () => ({
      updateSchedule,
      updateDaySchedule,
      addExclusionZone,
      removeExclusionZone,
      toggleExclusionZone,
      addFavoriteRoute,
      removeFavoriteRoute,
      toggleFavoriteRoute,
    }),
    [
      updateSchedule,
      updateDaySchedule,
      addExclusionZone,
      removeExclusionZone,
      toggleExclusionZone,
      addFavoriteRoute,
      removeFavoriteRoute,
      toggleFavoriteRoute,
    ]
  );

  return {
    data,
    status,
    error: screenSimState.isError
      ? 'Impossible de charger vos règles de confidentialité.'
      : null,
    isOffline: Boolean(screenSimState.isOffline),
    refetch: refreshData,
    actions,
  };
}
