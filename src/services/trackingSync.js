import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { supabase, isCloudSyncEnabled } from './supabase';
import { STORAGE_KEYS } from './localStorageService';
import { evaluateLocationPoint, getFirstAndLastActivity } from '../utils/trackingFilters';
import { deriveVaultKey, encryptPayload, decryptPayload } from '../utils/cryptoVault';

export const SYNC_QUEUE_STORAGE_KEY = '@yourway_sync_queue_v1';
export const VAULT_KEY_STORAGE_KEY = '@yourway_e2ee_vault_key_v1';
export const LAST_DAILY_SYNC_KEY = '@yourway_last_daily_sync_date_v1';
export const INACTIVITY_SYNC_DELAY_MS = 20 * 60 * 1000; // 20 min d'inactivité

let inactivityTimer = null;

export async function initializeUserVaultKey(password, userSalt) {
  if (!password) return null;
  const vaultKey = deriveVaultKey(password, userSalt || 'yourway-e2ee-salt');
  await AsyncStorage.setItem(VAULT_KEY_STORAGE_KEY, vaultKey);
  return vaultKey;
}

export async function clearUserVaultKey() {
  await AsyncStorage.removeItem(VAULT_KEY_STORAGE_KEY);
}

export async function getStoredVaultKey() {
  return AsyncStorage.getItem(VAULT_KEY_STORAGE_KEY);
}

export async function enqueueEncryptedSyncJob(jobType, itemKey, rawPayload, metadata = {}) {
  try {
    const vaultKey = await getStoredVaultKey();
    const encryptedPayload = vaultKey ? encryptPayload(rawPayload, vaultKey) : null;
    const rawQueue = await AsyncStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
    const queue = rawQueue ? JSON.parse(rawQueue) : [];
    const dedupId = `${jobType}:${itemKey}`;
    const filtered = queue.filter((item) => item.id !== dedupId);

    filtered.push({
      id: dedupId,
      jobType,
      itemKey,
      date: metadata.date || itemKey,
      reason: metadata.reason || 'manual',
      encryptedPayload,
      rawPayload: encryptedPayload ? undefined : rawPayload,
      queuedAt: new Date().toISOString(),
    });

    await AsyncStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(filtered));
    return { queued: true, queueLength: filtered.length, isEncrypted: Boolean(encryptedPayload) };
  } catch (_err) {
    return { queued: false, queueLength: 0, isEncrypted: false };
  }
}

export async function getPendingSyncQueue() {
  try {
    const raw = await AsyncStorage.getItem(SYNC_QUEUE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (_err) {
    return [];
  }
}

/**
 * Vide la file d'attente vers Supabase uniquement si EXPO_PUBLIC_ENABLE_CLOUD_SYNC="true",
 * que l'appareil est connecté au réseau et qu'une clé de chiffrement E2EE est présente.
 */
export async function flushSyncQueue(userId) {
  const queue = await getPendingSyncQueue();
  if (!isCloudSyncEnabled || !supabase || !userId || queue.length === 0) {
    return { flushed: 0, pending: queue.length, skippedReason: !isCloudSyncEnabled ? 'cloud_sync_disabled' : 'no_session' };
  }

  try {
    const netState = await NetInfo.fetch();
    if (netState && netState.isConnected === false) {
      return { flushed: 0, pending: queue.length, skippedReason: 'offline' };
    }
  } catch (_err) {}

  const vaultKey = await getStoredVaultKey();
  if (!vaultKey) {
    return { flushed: 0, pending: queue.length, skippedReason: 'missing_vault_key' };
  }

  const remaining = [];
  let flushedCount = 0;

  for (const job of queue) {
    try {
      const cipher = job.encryptedPayload || encryptPayload(job.rawPayload, vaultKey);
      if (job.jobType === 'daily_trip') {
        const { error } = await supabase.from('daily_trips').upsert(
          {
            user_id: userId,
            date: job.date, // Date en clair pour le debug dev/BDD
            encrypted_payload: cipher,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id,date' }
        );
        if (error) throw error;
      } else if (job.jobType === 'user_settings') {
        const { error } = await supabase.from('profiles').upsert(
          {
            id: userId,
            user_id: userId,
            encrypted_payload: cipher,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        );
        if (error) throw error;
      }
      flushedCount += 1;
    } catch (_err) {
      remaining.push(job);
    }
  }

  await AsyncStorage.setItem(SYNC_QUEUE_STORAGE_KEY, JSON.stringify(remaining));
  return { flushed: flushedCount, pending: remaining.length, skippedReason: null };
}

/**
 * Déclencheurs intelligents de sauvegarde chiffrée :
 * 1. Entrée dans une zone d'exclusion ('entered_exclusion_zone')
 * 2. Fin de plage horaire ('schedule_ended')
 * 3. Inactivité de 20 min après un déplacement ('inactivity_timeout')
 * 4. Point de contrôle fixe 1 fois par jour ('daily_checkpoint')
 */
export async function triggerSmartEncryptedSync(reason, dateKey = new Date().toISOString().slice(0, 10)) {
  try {
    const tripsRaw = await AsyncStorage.getItem(STORAGE_KEYS.DAILY_TRIPS_MAP);
    const tripsMap = tripsRaw ? JSON.parse(tripsRaw) : {};
    const dayPoints = tripsMap[dateKey] || [];
    if (dayPoints.length === 0) return { triggered: false, reason };

    const metrics = getFirstAndLastActivity(dayPoints);
    const tripSnapshot = {
      date: dateKey,
      firstActivityTime: metrics.firstActivityTime,
      lastActivityTime: metrics.lastActivityTime,
      totalDistanceKm: metrics.totalDistanceKm,
      walkDistanceKm: metrics.walkDistanceKm,
      pointsCount: dayPoints.length,
      points: dayPoints,
    };

    const enqueueRes = await enqueueEncryptedSyncJob('daily_trip', dateKey, tripSnapshot, { date: dateKey, reason });
    const authRaw = await AsyncStorage.getItem('@yourway_auth_user');
    const authUser = authRaw ? JSON.parse(authRaw) : null;
    if (authUser?.id && !authUser.isDemo) {
      await flushSyncQueue(authUser.id);
    }
    return { triggered: true, reason, ...enqueueRes };
  } catch (_err) {
    return { triggered: false, reason };
  }
}

export async function checkDailyFixedSyncCheckpoint() {
  try {
    const todayKey = new Date().toISOString().slice(0, 10);
    const lastSyncDate = await AsyncStorage.getItem(LAST_DAILY_SYNC_KEY);
    if (lastSyncDate === todayKey) return { checked: true, triggered: false };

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
  inactivityTimer = setTimeout(() => {
    triggerSmartEncryptedSync('inactivity_timeout', dateKey);
  }, INACTIVITY_SYNC_DELAY_MS);
}

export async function decryptCloudTripRow(row, vaultKey) {
  if (!row?.encrypted_payload || !vaultKey) return null;
  return decryptPayload(row.encrypted_payload, vaultKey);
}

export async function insertLocationPointFiltered(userId, tripId, point, rules) {
  const evaluation = evaluateLocationPoint(point, rules);
  if (!evaluation.allowed) {
    if (evaluation.reason === 'excluded_zone') triggerSmartEncryptedSync('entered_exclusion_zone');
    if (evaluation.reason === 'outside_schedule') triggerSmartEncryptedSync('schedule_ended');
    return { recorded: false, reason: evaluation.reason };
  }
  return { recorded: true, localOnly: !isCloudSyncEnabled, reason: 'active' };
}
