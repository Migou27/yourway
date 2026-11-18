import { Platform, Settings } from 'react-native';

/**
 * Lit la distance marchée et le nombre de pas calculés nativement par le
 * coprocesseur de mouvement de l'iPhone (CoreMotion CMPedometer) depuis 00:00.
 */
export async function readNativePedometerToday() {
  if (Platform.OS !== 'ios' || process.env.JEST_WORKER_ID !== undefined) {
    return null;
  }

  const todayKey = new Date().toISOString().slice(0, 10);

  try {
    const FileSystem = require('expo-file-system/legacy');
    if (FileSystem?.documentDirectory && typeof FileSystem.readAsStringAsync === 'function') {
      const fileUri = `${FileSystem.documentDirectory}yourway_pedometer.json`;
      const raw = await FileSystem.readAsStringAsync(fileUri).catch(() => null);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.dateKey === todayKey && typeof parsed.distanceMeters === 'number') {
          return {
            dateKey: todayKey,
            distanceMeters: Math.max(0, Math.round(parsed.distanceMeters)),
            steps: Math.max(0, Number(parsed.steps) || 0),
            isHardware: true,
          };
        }
      }
    }
  } catch (_err) {
    // Fallback sur NSUserDefaults via Settings
  }

  try {
    if (Settings && typeof Settings.get === 'function') {
      const savedDate = Settings.get('yourway_pedometer_date');
      const dist = Number(Settings.get('yourway_pedometer_distance_m'));
      const steps = Number(Settings.get('yourway_pedometer_steps')) || 0;
      if (savedDate === todayKey && !Number.isNaN(dist) && dist >= 0) {
        return {
          dateKey: todayKey,
          distanceMeters: Math.round(dist),
          steps: Math.max(0, Math.round(steps)),
          isHardware: true,
        };
      }
    }
  } catch (_err) {}

  return null;
}
