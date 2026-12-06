import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { supabase, isCloudSyncEnabled } from './supabase';
import { secureVaultStorage } from './secureVaultStorage';
import { STORAGE_KEYS } from './localStorageService';
import { evaluateLocationPoint, getFirstAndLastActivity } from '../utils/trackingFilters';
import { deriveVaultKey, encryptPayload, decryptPayload } from '../utils/cryptoVault';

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
  await secureVaultStorage.removeItem(VAULT_KEY_STORAGE_KEY);
  await AsyncStorage.removeItem(SYNC_QUEUE_STORAGE_KEY).catch(() => {});
  await AsyncStorage.removeItem(LAST_SYNC_AT_KEY).catch(() => {});
}

export async function getStoredVaultKey() {
  return secureVaultStorage.getItem(VAULT_KEY_STORAGE_KEY);
}

export async function getPendingSyncQueue() {
  try {
    const raw = await AsyncStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (_err) {
    return [];
  }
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
  } catch (_err) {
    return { queued: false, queueLength: 0, isEncrypted: false };
  }
}

export async function flushSyncQueue(userId) {
  const queue = await getPendingSyncQueue();
  if (!isCloudSyncEnabled || !supabase || !userId || queue.length === 0) {
    return { flushed: 0, pending: queue.length, skippedReason: !isCloudSyncEnabled ? 'cloud_sync_disabled' : 'empty_or_no_session' };
  }
  try {
    const netState = await NetInfo.fetch();
    if (netState && netState.isConnected === false) return { flushed: 0, pending: queue.length, skippedReason: 'offline' };
  } catch (_err) {}

  const vaultKey = await getStoredVaultKey();
  if (!vaultKey) return { flushed: 0, pending: queue.length, skippedReason: 'missing_vault_key' };

  const remaining = [];
  let flushedCount = 0;
  for (const job of queue) {
    try {
      const cipher = job.encryptedPayload || encryptPayload(job.rawPayload, vaultKey);
      const table = job.jobType === 'user_settings' ? 'profiles' : 'daily_trips';
      const payload = job.jobType === 'user_settings'
        ? { id: userId, user_id: userId, encrypted_payload: cipher, updated_at: new Date().toISOString() }
        : { user_id: userId, date: job.date, encrypted_payload: cipher, updated_at: new Date().toISOString() };
      const { error } = await supabase.from(table).upsert(payload, { onConflict: job.jobType === 'user_settings' ? 'user_id' : 'user_id,date' });
      if (error) throw error;
      flushedCount += 1;
    } catch (_err) { remaining.push(job); }
  }
  await AsyncStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(remaining));
  if (flushedCount > 0) await AsyncStorage.setItem(LAST_SYNC_AT_KEY, new Date().toISOString());
  return { flushed: flushedCount, pending: remaining.length, skippedReason: null };
}

export async function syncAllUserStateToCloud(userId, localState) {
  if (!userId) return { ok: false, message: 'Connectez-vous pour synchroniser le coffre-fort Cloud.' };
  const tripsMap = localState?.dailyTripsMap || {};
  for (const [dateKey, dayPoints] of Object.entries(tripsMap)) {
    if (!Array.isArray(dayPoints) || dayPoints.length === 0) continue;
    const metrics = getFirstAndLastActivity(dayPoints);
    await enqueueEncryptedSyncJob('daily_trip', dateKey, {
      date: dateKey, ...metrics, points: dayPoints,
    }, { date: dateKey, reason: 'manual_full_sync' });
  }
  await enqueueEncryptedSyncJob('user_settings', 'profile', {
    schedule: localState?.schedule || null,
    exclusionZones: localState?.exclusionZones || [],
    favoriteRoutes: localState?.favoriteRoutes || [],
  }, { reason: 'manual_full_sync' });

  const res = await flushSyncQueue(userId);
  return { ok: !res.skippedReason || res.flushed > 0, ...res };
}

export async function pullEncryptedBackupFromSupabase(userId) {
  if (!isCloudSyncEnabled || !supabase || !userId) return { restored: false, reason: 'cloud_sync_disabled' };
  const vaultKey = await getStoredVaultKey();
  if (!vaultKey) return { restored: false, reason: 'missing_vault_key' };

  try {
    const [profileRes, tripsRes] = await Promise.all([
      supabase.from('profiles').select('encrypted_payload').eq('user_id', userId).maybeSingle(),
      supabase.from('daily_trips').select('date, encrypted_payload').eq('user_id', userId).order('date', { ascending: false }),
    ]);
    if (profileRes.error || tripsRes.error) return { restored: false, reason: 'supabase_error' };

    const restoredSettings = profileRes.data?.encrypted_payload ? decryptPayload(profileRes.data.encrypted_payload, vaultKey) : null;
    const restoredTrips = {};
    for (const row of tripsRes.data || []) {
      if (!row?.encrypted_payload) continue;
      try {
        const decoded = decryptPayload(row.encrypted_payload, vaultKey);
        if (Array.isArray(decoded?.points) && decoded.points.length > 0) restoredTrips[row.date] = decoded.points;
      } catch (_decErr) {}
    }
    return { restored: true, settings: restoredSettings, dailyTripsMap: restoredTrips, daysCount: Object.keys(restoredTrips).length };
  } catch (_err) {
    return { restored: false, reason: 'network_error' };
  }
}

export async function triggerSmartEncryptedSync(reason, dateKey = new Date().toISOString().slice(0, 10)) {
  try {
    const tripsRaw = await AsyncStorage.getItem(STORAGE_KEYS.DAILY_TRIPS_MAP);
    const tripsMap = tripsRaw ? JSON.parse(tripsRaw) : {};
    const dayPoints = tripsMap[dateKey] || [];
    if (dayPoints.length === 0) return { triggered: false, reason };

    const metrics = getFirstAndLastActivity(dayPoints);
    const enqueueRes = await enqueueEncryptedSyncJob('daily_trip', dateKey, {
      date: dateKey, ...metrics, points: dayPoints,
    }, { date: dateKey, reason });
    const authRaw = await secureVaultStorage.getItem('@yourway_auth_user');
    const authUser = authRaw ? JSON.parse(authRaw) : null;
    if (authUser?.id && !authUser.isDemo) await flushSyncQueue(authUser.id);
    return { triggered: true, reason, ...enqueueRes };
  } catch (_err) {
    return { triggered: false, reason };
  }
}

export async function checkDailyFixedSyncCheckpoint() {
  try {
    const todayKey = new Date().toISOString().slice(0, 10);
    if ((await AsyncStorage.getItem(LAST_DAILY_SYNC_KEY)) === todayKey) return { checked: true, triggered: false };
    await AsyncStorage.setItem(LAST_DAILY_SYNC_KEY, todayKey);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    await triggerSmartEncryptedSync('daily_checkpoint', yesterday);
    return triggerSmartEncryptedSync('daily_checkpoint', todayKey);
  } catch (_err) {
    return { checked: false, triggered: false };
  }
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
