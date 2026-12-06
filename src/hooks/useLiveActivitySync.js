import { useEffect, useRef } from 'react';
import { useTracking } from '../context/TrackingContext';
import { syncDynamicIslandActivity, stopDynamicIslandActivity } from '../services/liveActivityService';

/**
 * Synchronise automatiquement la Dynamic Island iOS (ActivityKit)
 * avec le statut du suivi, la distance et les pas du jour.
 */
export function useLiveActivitySync() {
  const { isTrackingEnabled, trackingStatus, todayEffectiveSchedule, getActivitySummary } = useTracking();
  const lastPayloadRef = useRef('');

  const summary = getActivitySummary('day');
  const scheduleText = todayEffectiveSchedule?.enabled
    ? `${todayEffectiveSchedule.startHour} – ${todayEffectiveSchedule.endHour}`
    : 'Jour désactivé';

  const distanceKm = Number(summary?.totalDistanceKm) || 0;
  const walkingKm = Number(summary?.walkingDistanceKm) || 0;
  const steps = Number(summary?.steps) || 0;

  useEffect(() => {
    if (!isTrackingEnabled) {
      if (lastPayloadRef.current !== 'stopped') {
        lastPayloadRef.current = 'stopped';
        stopDynamicIslandActivity();
      }
      return;
    }

    const signature = `${trackingStatus}|${distanceKm}|${walkingKm}|${steps}|${scheduleText}`;
    if (lastPayloadRef.current === signature) return;
    lastPayloadRef.current = signature;

    syncDynamicIslandActivity({
      status: trackingStatus,
      distanceKm,
      walkingKm,
      steps,
      scheduleText,
    });
  }, [isTrackingEnabled, trackingStatus, distanceKm, walkingKm, steps, scheduleText]);
}
