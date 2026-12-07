import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { supabase, isCloudSyncEnabled } from './supabase';
import { secureVaultStorage } from './secureVaultStorage';
import { STORAGE_KEYS } from './localStorageService';
import { evaluateLocationPoint, getFirstAndLastActivity } from '../utils/trackingFilters';
import { toLocalDateKey } from '../utils/locationQuality';
import { deriveVaultKey, encryptPayload } from '../utils/cryptoVault';
import { executeSyncJobOnSupabase, pullAllBackupFromSupabase } from './supabaseSyncAdapters';

export const AUTH_STORAGE_KEY = 'yourway_auth_user_v1';
const LEGACY_AUTH_STORAGE_KEY = '@yourway_auth_user';
export const SYNC_QUEUE_STORAGE_KEY = '@yourway_sync_queue_v1';
export const VAULT_KEY_STORAGE_KEY = 'yourway_e2ee_vault_key_v1';
export const LAST_DAILY_SYNC_KEY = '@yourway_last_daily_sync_date_v1';
export const LAST_SYNC_AT_KEY = '@yourway_last_cloud_sync_at_v1';
export const INACTIVITY_SYNC_DELAY_MS = 20 * 60 * 1000;

let inactivityTimer = null;

export async function initializeUserVaultKey(password, userSalt) {
  if (!password) return null;
  const vaultKey = deriveVaultKey(password, userSalt || 'yourway-e2ee-salt');
  await secureVaultStorage.setItem(VAULT_KEY_STORAGE_KEY, vaultKey);
  return vaultKey;
}

export async function clearUserVaultKey() {
  await Promise.all([
    secureVaultStorage.removeItem(VAULT_KEY_STORAGE_KEY),
    AsyncStorage.removeItem(SYNC_QUEUE_STORAGE_KEY).catch(() => {}),
    AsyncStorage.removeItem(LAST_SYNC_AT_KEY).catch(() => {}),
  ]);
}

export async function getStoredVaultKey() { return secureVaultStorage.getItem(VAULT_KEY_STORAGE_KEY); }

export async function getAuthenticatedCloudUserId() {
  try {
    const raw = (await secureVaultStorage.getItem(AUTH_STORAGE_KEY)) || (await secureVaultStorage.getItem(LEGACY_AUTH_STORAGE_KEY));
    const parsed = raw ? JSON.parse(raw) : null;
    if (parsed?.id && !parsed.isDemo) return parsed.id;
  } catch (_err) {}
  try {
    if (isCloudSyncEnabled && supabase) {
      const { data } = await supabase.auth.getSession();
      if (data?.session?.user?.id) return data.session.user.id;
    }
  } catch (_err) {}
  return null;
}

export async function getPendingSyncQueue() {
  try { const raw = await AsyncStorage.getItem(SYNC_QUEUE_STORAGE_KEY); return raw ? JSON.parse(raw) : []; }
  catch (_err) { return []; }
}

export async function getCloudSyncStatus() {
  const [queue, lastSyncAt, vaultKey] = await Promise.all([
    getPendingSyncQueue(), AsyncStorage.getItem(LAST_SYNC_AT_KEY).catch(() => null), getStoredVaultKey().catch(() => null),
  ]);
  return { isCloudSyncEnabled, pendingCount: queue.length, lastSyncAt, hasVaultKey: Boolean(vaultKey) };
}

export async function enqueueEncryptedSyncJob(jobType, itemKey, rawPayload, metadata = {}) {
  try {
    const vaultKey = await getStoredVaultKey();
    const encryptedPayload = vaultKey ? encryptPayload(rawPayload, vaultKey) : null;
    const queue = (await getPendingSyncQueue()).filter((item) => item.id !== `${jobType}:${itemKey}`);
    queue.push({
      id: `${jobType}:${itemKey}`, jobType, itemKey, date: metadata.date || itemKey, reason: metadata.reason || 'manual',
      encryptedPayload, rawPayload: encryptedPayload ? undefined : rawPayload, queuedAt: new Date().toISOString(),
    });
    await AsyncStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(queue));
    return { queued: true, queueLength: queue.length, isEncrypted: Boolean(encryptedPayload) };
  } catch (_err) { return { queued: false, queueLength: 0, isEncrypted: false }; }
}

export async function flushSyncQueue(userId) {
  const queue = await getPendingSyncQueue();
  if (!isCloudSyncEnabled || !supabase || !userId || queue.length === 0) {
    return { flushed: 0, failed: 0, pending: queue.length, lastError: null, skippedReason: !isCloudSyncEnabled ? 'cloud_sync_disabled' : 'empty_or_no_session' };
  }
  try {
    const netState = await NetInfo.fetch();
    if (netState && netState.isConnected === false) return { flushed: 0, failed: 0, pending: queue.length, lastError: null, skippedReason: 'offline' };
  } catch (_err) {}
  try {
    const { data } = await supabase.auth.getSession();
    if (!data?.session?.access_token) return { flushed: 0, failed: 0, pending: queue.length, lastError: 'Session expirée : reconnectez-vous.', skippedReason: 'no_supabase_session' };
  } catch (_err) {}

  const vaultKey = await getStoredVaultKey();
  if (!vaultKey) return { flushed: 0, failed: 0, pending: queue.length, lastError: 'Clé de chiffrement manquante : reconnectez-vous.', skippedReason: 'missing_vault_key' };

  const remaining = [];
  let flushedCount = 0;
  let lastError = null;
  for (const job of queue) {
    try { await executeSyncJobOnSupabase(job, userId, vaultKey); flushedCount += 1; }
    catch (err) { lastError = err?.message || 'Erreur Supabase'; remaining.push(job); }
  }
  await AsyncStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(remaining));
  if (flushedCount > 0) await AsyncStorage.setItem(LAST_SYNC_AT_KEY, new Date().toISOString());
  return { flushed: flushedCount, failed: remaining.length, pending: remaining.length, lastError, skippedReason: null };
}

export async function flushPendingSyncIfAuthenticated() {
  const userId = await getAuthenticatedCloudUserId();
  return userId ? flushSyncQueue(userId) : { flushed: 0, failed: 0, pending: 0, skippedReason: 'no_session' };
}

async function enqueueSettingsBundle(schedule, exclusionZones, favoriteRoutes, reason) {
  await enqueueEncryptedSyncJob('user_settings', 'profile', { schedule, exclusionZones, favoriteRoutes, updatedAt: new Date().toISOString() }, { reason });
  await enqueueEncryptedSyncJob('exclusion_zones', 'all', exclusionZones, { reason });
  await enqueueEncryptedSyncJob('favorite_routes', 'all', favoriteRoutes, { reason });
}

export async function triggerSettingsEncryptedSync(reason = 'settings_updated', overrideState = null) {
  try {
    const [scheduleRaw, zonesRaw, routesRaw] = await Promise.all([
      overrideState?.schedule !== undefined ? null : AsyncStorage.getItem(STORAGE_KEYS.WEEKLY_SCHEDULE),
      overrideState?.exclusionZones !== undefined ? null : AsyncStorage.getItem(STORAGE_KEYS.EXCLUSION_ZONES),
      overrideState?.favoriteRoutes !== undefined ? null : AsyncStorage.getItem(STORAGE_KEYS.FAVORITE_ROUTES),
    ]);
    const schedule = overrideState?.schedule !== undefined ? overrideState.schedule : (scheduleRaw ? JSON.parse(scheduleRaw) : null);
    const exclusionZones = overrideState?.exclusionZones !== undefined ? overrideState.exclusionZones : (zonesRaw ? JSON.parse(zonesRaw) : []);
    const favoriteRoutes = overrideState?.favoriteRoutes !== undefined ? overrideState.favoriteRoutes : (routesRaw ? JSON.parse(routesRaw) : []);
    await enqueueSettingsBundle(schedule, exclusionZones, favoriteRoutes, reason);
    const userId = await getAuthenticatedCloudUserId();
    return userId ? flushSyncQueue(userId) : { flushed: 0, failed: 0, pending: 3, skippedReason: 'local_only' };
  } catch (_err) { return { flushed: 0, failed: 0, pending: 0, skippedReason: 'error' }; }
}

export async function syncAllUserStateToCloud(userId, localState) {
  if (!userId) return { ok: false, message: 'Connectez-vous pour synchroniser le coffre-fort Cloud.' };
  const tripsMap = localState?.dailyTripsMap || {};
  for (const [dateKey, dayPoints] of Object.entries(tripsMap)) {
    if (!Array.isArray(dayPoints) || dayPoints.length === 0) continue;
    const metrics = getFirstAndLastActivity(dayPoints);
    await enqueueEncryptedSyncJob('daily_trip', dateKey, { date: dateKey, ...metrics, points: dayPoints }, { date: dateKey, reason: 'manual_full_sync' });
  }
  await enqueueSettingsBundle(localState?.schedule || null, localState?.exclusionZones || [], localState?.favoriteRoutes || [], 'manual_full_sync');
  const res = await flushSyncQueue(userId);
  return { ok: !res.skippedReason && res.failed === 0, ...res };
}

export async function pullEncryptedBackupFromSupabase(userId) {
  if (!isCloudSyncEnabled || !supabase || !userId) return { restored: false, reason: 'cloud_sync_disabled' };
  const vaultKey = await getStoredVaultKey();
  if (!vaultKey) return { restored: false, reason: 'missing_vault_key' };
  try { return await pullAllBackupFromSupabase(userId, vaultKey); }
  catch (_err) { return { restored: false, reason: 'network_error' }; }
}

export async function triggerSmartEncryptedSync(reason, dateKey = toLocalDateKey()) {
  try {
    const tripsRaw = await AsyncStorage.getItem(STORAGE_KEYS.DAILY_TRIPS_MAP);
    const tripsMap = tripsRaw ? JSON.parse(tripsRaw) : {};
    const dayPoints = tripsMap[dateKey] || [];
    if (dayPoints.length === 0) return { triggered: false, reason };
    const metrics = getFirstAndLastActivity(dayPoints);
    const enqueueRes = await enqueueEncryptedSyncJob('daily_trip', dateKey, { date: dateKey, ...metrics, points: dayPoints }, { date: dateKey, reason });
    const userId = await getAuthenticatedCloudUserId();
    const flushRes = userId ? await flushSyncQueue(userId) : null;
    return { triggered: true, reason, ...enqueueRes, flushRes };
  } catch (_err) { return { triggered: false, reason }; }
}

export async function checkDailyFixedSyncCheckpoint() {
  try {
    const todayKey = toLocalDateKey();
    if ((await AsyncStorage.getItem(LAST_DAILY_SYNC_KEY)) === todayKey) return { checked: true, triggered: false };
    await AsyncStorage.setItem(LAST_DAILY_SYNC_KEY, todayKey);
    await triggerSmartEncryptedSync('daily_checkpoint', toLocalDateKey(Date.now() - 86400000));
    return triggerSmartEncryptedSync('daily_checkpoint', todayKey);
  } catch (_err) { return { checked: false, triggered: false }; }
}

export function resetInactivitySyncTimer(dateKey) {
  if (inactivityTimer) clearTimeout(inactivityTimer);
  if (process.env.JEST_WORKER_ID !== undefined) return;
  inactivityTimer = setTimeout(() => { triggerSmartEncryptedSync('inactivity_timeout', dateKey); }, INACTIVITY_SYNC_DELAY_MS);
}

export async function insertLocationPointFiltered(userId, tripId, point, rules) {
  const evaluation = evaluateLocationPoint(point, rules);
  if (!evaluation.allowed) {
    if (evaluation.reason === 'in_exclusion_zone') triggerSmartEncryptedSync('entered_exclusion_zone');
    if (evaluation.reason === 'out_of_schedule') triggerSmartEncryptedSync('schedule_ended');
    return { recorded: false, reason: evaluation.reason };
  }
  return { recorded: true, localOnly: !isCloudSyncEnabled, reason: 'active' };
}
