import AsyncStorage from '@react-native-async-storage/async-storage';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey =
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || process.env.EXPO_PUBLIC_SUPABASE_KEY || '';
const enableCloudSyncFlag = process.env.EXPO_PUBLIC_ENABLE_CLOUD_SYNC === 'true';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    !supabaseUrl.includes('votre-projet') &&
    supabaseUrl.startsWith('http')
);

/**
 * Tant que la base Supabase n'existe pas ou que EXPO_PUBLIC_ENABLE_CLOUD_SYNC
 * n'est pas à "true", la synchronisation Cloud reste désactivée pour ne jamais
 * casser l'application en fonctionnement Local-First.
 */
export const isCloudSyncEnabled = Boolean(enableCloudSyncFlag && isSupabaseConfigured);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        storage: AsyncStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;
