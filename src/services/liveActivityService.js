import { NativeModules, Platform } from 'react-native';

const IS_JEST = process.env.JEST_WORKER_ID !== undefined;
const NativeLiveActivity = Platform.OS === 'ios' ? NativeModules.YourWayLiveActivity : null;

const STATUS_LABELS = {
  active: 'Suivi actif',
  in_exclusion_zone: 'Zone privée',
  out_of_schedule: 'Hors horaire',
  paused: 'En pause',
};

/**
 * Met à jour ou démarre la Live Activity personnalisée dans la Dynamic Island iOS (ActivityKit).
 * Sans effet sur simulateur ancien, Android ou Jest.
 */
export async function syncDynamicIslandActivity({
  status = 'active',
  distanceKm = 0,
  walkingKm = 0,
  steps = 0,
  scheduleText = '08:00 – 20:00',
} = {}) {
  if (IS_JEST || !NativeLiveActivity || typeof NativeLiveActivity.startOrUpdate !== 'function') {
    return false;
  }
  try {
    const label = STATUS_LABELS[status] || STATUS_LABELS.active;
    return await NativeLiveActivity.startOrUpdate(
      String(status),
      String(label),
      Number(distanceKm) || 0,
      Number(walkingKm) || 0,
      Math.max(0, Math.round(Number(steps) || 0)),
      String(scheduleText || '08:00 – 20:00')
    );
  } catch (_err) {
    return false;
  }
}

export async function stopDynamicIslandActivity() {
  if (IS_JEST || !NativeLiveActivity || typeof NativeLiveActivity.stop !== 'function') {
    return true;
  }
  try {
    return await NativeLiveActivity.stop();
  } catch (_err) {
    return false;
  }
}
