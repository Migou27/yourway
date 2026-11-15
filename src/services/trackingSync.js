import { supabase, isSupabaseConfigured } from './supabase';
import { evaluateLocationPoint } from '../utils/trackingFilters';

/**
 * Synchronise les règles (horaires & zones d'exclusion) et les points GPS
 * avec Supabase lorsque le backend est configuré, tout en garantissant
 * le filtrage local préalable sur l'iPhone.
 */

export async function fetchUserRulesFromSupabase(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    return null;
  }

  const [profileRes, zonesRes] = await Promise.all([
    supabase.from('profiles').select('*').eq('user_id', userId).maybeSingle(),
    supabase.from('exclusion_zones').select('*').eq('user_id', userId).order('created_at', { ascending: true }),
  ]);

  if (profileRes.error || zonesRes.error) {
    throw new Error(profileRes.error?.message || zonesRes.error?.message);
  }

  return {
    schedule: profileRes.data
      ? {
          startHour: profileRes.data.start_hour || '08:00',
          endHour: profileRes.data.end_hour || '20:00',
          enabled: profileRes.data.schedule_enabled !== false,
        }
      : null,
    exclusionZones: (zonesRes.data || []).map((row) => ({
      id: row.id,
      name: row.name,
      latitude: row.lat,
      longitude: row.lng,
      radius: row.radius,
      enabled: row.enabled,
    })),
  };
}

export async function saveScheduleToSupabase(userId, { startHour, endHour, enabled = true }) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    return { synced: false };
  }

  const { error } = await supabase.from('profiles').upsert(
    {
      id: userId,
      user_id: userId,
      start_hour: startHour,
      end_hour: endHour,
      schedule_enabled: enabled,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    throw new Error(error.message);
  }

  return { synced: true };
}

export async function insertLocationPointFiltered(userId, tripId, point, rules) {
  // Filtrage local strict sur l'iPhone AVANT toute requête réseau vers Supabase
  const evaluation = evaluateLocationPoint(point, rules);
  if (!evaluation.allowed) {
    return { recorded: false, reason: evaluation.reason };
  }

  if (!isSupabaseConfigured || !supabase || !userId || !tripId) {
    return { recorded: true, localOnly: true, reason: 'active' };
  }

  const { error } = await supabase.from('location_points').insert({
    user_id: userId,
    trip_id: tripId,
    lat: point.latitude,
    lng: point.longitude,
    timestamp: point.timestamp || new Date().toISOString(),
  });

  if (error) {
    throw new Error(error.message);
  }

  return { recorded: true, localOnly: false, reason: 'active' };
}
