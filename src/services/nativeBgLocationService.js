import { NativeModules, Platform } from 'react-native';

function getNativeBgModule() {
  if (Platform.OS !== 'ios' || process.env.JEST_WORKER_ID !== undefined) return null;
  return NativeModules?.YourWayBackgroundLocation || null;
}

export function syncNativeBackgroundTracking(enabled = true) {
  const mod = getNativeBgModule();
  if (!mod || typeof mod.setTrackingEnabled !== 'function') return;
  try {
    mod.setTrackingEnabled(Boolean(enabled));
  } catch (_err) {}
}

export async function consumeNativeBackgroundLocations() {
  const mod = getNativeBgModule();
  if (!mod || typeof mod.consumeBufferedLocations !== 'function') return [];
  try {
    const raw = await mod.consumeBufferedLocations();
    return Array.isArray(raw) ? raw : [];
  } catch (_err) {
    return [];
  }
}
