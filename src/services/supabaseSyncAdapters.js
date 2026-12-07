import { supabase } from './supabase';
import { sha256Bytes, encryptPayload, decryptPayload } from '../utils/cryptoVault';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function utf8Bytes(str) {
  const encoded = encodeURIComponent(String(str || ''));
  const out = [];
  for (let i = 0; i < encoded.length; i += 1) {
    if (encoded[i] === '%') {
      out.push(parseInt(encoded.slice(i + 1, i + 3), 16));
      i += 2;
    } else {
      out.push(encoded.charCodeAt(i));
    }
  }
  return out;
}

export function toDeterministicUuid(namespace, rawId) {
  const str = String(rawId || '');
  if (UUID_REGEX.test(str)) return str.toLowerCase();
  const hash = sha256Bytes(utf8Bytes(`${namespace}:${str}`)).slice(0, 16);
  hash[6] = (hash[6] & 0x0f) | 0x50;
  hash[8] = (hash[8] & 0x3f) | 0x80;
  const hex = hash.map((b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

export function isMissingTableError(error) {
  if (!error) return false;
  const code = String(error.code || '');
  const msg = String(error.message || '');
  return code === '42P01' || code === 'PGRST205' || /could not find the table|relation .* does not exist/i.test(msg);
}

async function syncCollectionTable(table, userId, items, vaultKey, { allowMissingTable = false } = {}) {
  const list = Array.isArray(items) ? items : [];
  const nowIso = new Date().toISOString();
  const rows = list.map((item, idx) => ({
    id: toDeterministicUuid(`${userId}:${table}`, item?.id || `${idx}`),
    user_id: userId,
    encrypted_payload: encryptPayload(item, vaultKey),
    enabled: item?.enabled !== false,
    updated_at: nowIso,
  }));

  if (rows.length > 0) {
    const { error } = await supabase.from(table).upsert(rows, { onConflict: 'id' });
    if (error) {
      if (allowMissingTable && isMissingTableError(error)) return { skippedMissingTable: true };
      throw error;
    }
  }

  const { data: existingRows, error: selectErr } = await supabase.from(table).select('id').eq('user_id', userId);
  if (selectErr) {
    if (allowMissingTable && isMissingTableError(selectErr)) return { skippedMissingTable: true };
    throw selectErr;
  }

  const keepIds = new Set(rows.map((r) => r.id));
  const staleIds = (existingRows || []).map((r) => r.id).filter((id) => !keepIds.has(id));
  if (staleIds.length > 0) {
    const { error: delErr } = await supabase.from(table).delete().eq('user_id', userId).in('id', staleIds);
    if (delErr) throw delErr;
  }
  return { syncedCount: rows.length, deletedCount: staleIds.length };
}

function decodeJobPayload(job, vaultKey) {
  if (job.rawPayload !== undefined) return job.rawPayload;
  if (job.encryptedPayload) return decryptPayload(job.encryptedPayload, vaultKey);
  return null;
}

export async function executeSyncJobOnSupabase(job, userId, vaultKey) {
  const nowIso = new Date().toISOString();

  if (job.jobType === 'exclusion_zones') {
    const zones = decodeJobPayload(job, vaultKey);
    return syncCollectionTable('exclusion_zones', userId, zones, vaultKey, { allowMissingTable: false });
  }

  if (job.jobType === 'favorite_routes') {
    const routes = decodeJobPayload(job, vaultKey);
    return syncCollectionTable('favorite_routes', userId, routes, vaultKey, { allowMissingTable: true });
  }

  const cipher = job.encryptedPayload || encryptPayload(job.rawPayload, vaultKey);
  if (job.jobType === 'user_settings') {
    const { error } = await supabase
      .from('profiles')
      .upsert({ id: userId, user_id: userId, encrypted_payload: cipher, updated_at: nowIso }, { onConflict: 'user_id' });
    if (error) throw error;
    return { table: 'profiles' };
  }

  const { error } = await supabase
    .from('daily_trips')
    .upsert({ user_id: userId, date: job.date, encrypted_payload: cipher, updated_at: nowIso }, { onConflict: 'user_id,date' });
  if (error) throw error;
  return { table: 'daily_trips' };
}

function safeDecryptRows(rows, vaultKey) {
  const decoded = [];
  for (const row of rows || []) {
    if (!row?.encrypted_payload) continue;
    try {
      const item = decryptPayload(row.encrypted_payload, vaultKey);
      if (item && typeof item === 'object') {
        decoded.push({ ...item, enabled: row.enabled !== undefined ? row.enabled : item.enabled !== false });
      }
    } catch (_err) {}
  }
  return decoded;
}

export async function pullAllBackupFromSupabase(userId, vaultKey) {
  const [profileRes, tripsRes, zonesRes, routesRes] = await Promise.all([
    supabase.from('profiles').select('encrypted_payload').eq('user_id', userId).maybeSingle(),
    supabase.from('daily_trips').select('date, encrypted_payload').eq('user_id', userId).order('date', { ascending: false }),
    supabase.from('exclusion_zones').select('id, encrypted_payload, enabled').eq('user_id', userId),
    supabase.from('favorite_routes').select('id, encrypted_payload, enabled').eq('user_id', userId),
  ]);

  const fatalError = profileRes.error || tripsRes.error || zonesRes.error
    || (routesRes.error && !isMissingTableError(routesRes.error) ? routesRes.error : null);
  if (fatalError) {
    return { restored: false, reason: 'supabase_error', errorMessage: fatalError.message };
  }

  let profileSettings = null;
  if (profileRes.data?.encrypted_payload) {
    try { profileSettings = decryptPayload(profileRes.data.encrypted_payload, vaultKey); } catch (_err) {}
  }

  const tableZones = safeDecryptRows(zonesRes.data, vaultKey);
  const tableRoutes = routesRes.error ? [] : safeDecryptRows(routesRes.data, vaultKey);

  const restoredTrips = {};
  for (const row of tripsRes.data || []) {
    if (!row?.encrypted_payload) continue;
    try {
      const decoded = decryptPayload(row.encrypted_payload, vaultKey);
      if (Array.isArray(decoded?.points) && decoded.points.length > 0) restoredTrips[row.date] = decoded.points;
    } catch (_decErr) {}
  }

  const settings = {
    schedule: profileSettings?.schedule || null,
    exclusionZones: tableZones.length > 0 ? tableZones : (Array.isArray(profileSettings?.exclusionZones) ? profileSettings.exclusionZones : null),
    favoriteRoutes: tableRoutes.length > 0 ? tableRoutes : (Array.isArray(profileSettings?.favoriteRoutes) ? profileSettings.favoriteRoutes : null),
  };

  return {
    restored: true,
    settings,
    dailyTripsMap: restoredTrips,
    daysCount: Object.keys(restoredTrips).length,
    zonesCount: Array.isArray(settings.exclusionZones) ? settings.exclusionZones.length : 0,
    routesCount: Array.isArray(settings.favoriteRoutes) ? settings.favoriteRoutes.length : 0,
  };
}
