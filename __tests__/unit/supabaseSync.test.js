import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../../src/services/localStorageService';

const mockDb = {
  profiles: [],
  daily_trips: [],
  exclusion_zones: [],
  favorite_routes: [],
  missingTables: new Set(),
  failNextTable: null,
};

function mockCreateQueryBuilder(table) {
  const state = { filters: {}, inFilter: null, mode: 'select', payload: null };
  const execute = async () => {
    if (mockDb.missingTables.has(table)) {
      return { data: null, error: { code: 'PGRST205', message: `Could not find the table 'public.${table}'` } };
    }
    if (mockDb.failNextTable === table) {
      mockDb.failNextTable = null;
      return { data: null, error: { code: '42501', message: 'new row violates row-level security policy' } };
    }
    const rows = mockDb[table] || [];
    if (state.mode === 'upsert') {
      const items = Array.isArray(state.payload) ? state.payload : [state.payload];
      for (const item of items) {
        const idx = rows.findIndex((r) => (table === 'daily_trips' ? r.user_id === item.user_id && r.date === item.date : table === 'profiles' ? r.user_id === item.user_id : r.id === item.id));
        if (idx >= 0) rows[idx] = { ...rows[idx], ...item };
        else rows.push({ ...item });
      }
      return { data: items, error: null };
    }
    if (state.mode === 'delete') {
      mockDb[table] = rows.filter((r) => {
        if (state.filters.user_id && r.user_id !== state.filters.user_id) return true;
        if (state.inFilter && !state.inFilter.values.includes(r[state.inFilter.col])) return true;
        return false;
      });
      return { data: [], error: null };
    }
    const filtered = rows.filter((r) => Object.entries(state.filters).every(([k, v]) => r[k] === v));
    return { data: state.single ? (filtered[0] || null) : filtered, error: null };
  };
  const builder = {
    select: () => { state.mode = 'select'; return builder; },
    upsert: (payload) => { state.mode = 'upsert'; state.payload = payload; return execute(); },
    delete: () => { state.mode = 'delete'; return builder; },
    eq: (col, val) => { state.filters[col] = val; return builder; },
    in: (col, values) => { state.inFilter = { col, values }; return execute(); },
    order: () => builder,
    maybeSingle: () => { state.single = true; return execute(); },
    then: (resolve, reject) => execute().then(resolve, reject),
  };
  return builder;
}

jest.mock('../../src/services/supabase', () => ({
  isSupabaseConfigured: true,
  isCloudSyncEnabled: true,
  supabase: {
    auth: { getSession: jest.fn(async () => ({ data: { session: { access_token: 'jwt-ok', user: { id: 'user-uuid-1' } } } })) },
    from: jest.fn((table) => mockCreateQueryBuilder(table)),
  },
}));

const { toDeterministicUuid } = require('../../src/services/supabaseSyncAdapters');
const {
  AUTH_STORAGE_KEY,
  initializeUserVaultKey,
  syncAllUserStateToCloud,
  pullEncryptedBackupFromSupabase,
  triggerSmartEncryptedSync,
  triggerSettingsEncryptedSync,
} = require('../../src/services/trackingSync');
const { secureVaultStorage } = require('../../src/services/secureVaultStorage');

describe('Synchronisation Supabase E2EE (trajets, zones, horaires, transports)', () => {
  let store;

  beforeEach(async () => {
    store = new Map();
    AsyncStorage.getItem.mockImplementation(async (k) => (store.has(k) ? store.get(k) : null));
    AsyncStorage.setItem.mockImplementation(async (k, v) => { store.set(k, String(v)); });
    AsyncStorage.removeItem.mockImplementation(async (k) => { store.delete(k); });
    mockDb.profiles = [];
    mockDb.daily_trips = [];
    mockDb.exclusion_zones = [];
    mockDb.favorite_routes = [];
    mockDb.missingTables = new Set();
    mockDb.failNextTable = null;
    await initializeUserVaultKey('SuperSecret2026!', 'miguel@yourway.app');
    await secureVaultStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({ id: 'user-uuid-1', email: 'miguel@yourway.app', isDemo: false }));
  });

  test('1. syncAllUserStateToCloud & pullEncryptedBackupFromSupabase synchronisent trajets, horaires, zones et transports chiffrés', async () => {
    const localState = {
      schedule: { startHour: '07:30', endHour: '21:00', enabled: true, days: { monday: { enabled: true } } },
      exclusionZones: [
        { id: 'zone-home', name: 'Maison', latitude: 49.09, longitude: 1.48, radius: 250, enabled: true },
        { id: 'zone-work', name: 'Campus', latitude: 48.89, longitude: 2.23, radius: 150, enabled: false },
      ],
      favoriteRoutes: [
        { id: 'route-nomad', lineName: 'Nomad Normandie', mode: 'train', enabled: true, theoreticalDurationMin: 50 },
      ],
      dailyTripsMap: {
        '2026-12-07': [
          { latitude: 49.091, longitude: 1.484, timestamp: '2026-12-07T07:40:00.000Z' },
          { latitude: 48.876, longitude: 2.325, timestamp: '2026-12-07T08:30:00.000Z' },
        ],
      },
    };

    const syncRes = await syncAllUserStateToCloud('user-uuid-1', localState);
    expect(syncRes.ok).toBe(true);
    expect(syncRes.failed).toBe(0);
    expect(mockDb.daily_trips).toHaveLength(1);
    expect(mockDb.profiles).toHaveLength(1);
    expect(mockDb.exclusion_zones).toHaveLength(2);
    expect(mockDb.favorite_routes).toHaveLength(1);
    expect(mockDb.exclusion_zones[0].encrypted_payload.startsWith('yw1:')).toBe(true);
    expect(mockDb.exclusion_zones[0].encrypted_payload.includes('Maison')).toBe(false);
    expect(mockDb.favorite_routes[0].encrypted_payload.startsWith('yw1:')).toBe(true);
    expect(toDeterministicUuid('user-uuid-1:exclusion_zones', 'zone-home')).toMatch(/^[0-9a-f-]{36}$/);

    // Suppression d'une zone localement -> supprimée dans la table exclusion_zones
    await triggerSettingsEncryptedSync('zone_removed', {
      schedule: localState.schedule,
      exclusionZones: [localState.exclusionZones[0]],
      favoriteRoutes: localState.favoriteRoutes,
    });
    expect(mockDb.exclusion_zones).toHaveLength(1);

    const restored = await pullEncryptedBackupFromSupabase('user-uuid-1');
    expect(restored.restored).toBe(true);
    expect(restored.daysCount).toBe(1);
    expect(restored.zonesCount).toBe(1);
    expect(restored.routesCount).toBe(1);
    expect(restored.settings.schedule.startHour).toBe('07:30');
    expect(restored.settings.exclusionZones[0].name).toBe('Maison');
    expect(restored.settings.favoriteRoutes[0].lineName).toBe('Nomad Normandie');
  });

  test('2. triggerSmartEncryptedSync retrouve la session yourway_auth_user_v1 et pousse le trajet automatiquement', async () => {
    const dateKey = '2026-12-07';
    await AsyncStorage.setItem(STORAGE_KEYS.DAILY_TRIPS_MAP, JSON.stringify({
      [dateKey]: [{ latitude: 48.876, longitude: 2.325, timestamp: '2026-12-07T08:30:00.000Z' }],
    }));

    const res = await triggerSmartEncryptedSync('entered_exclusion_zone', dateKey);
    expect(res.triggered).toBe(true);
    expect(res.flushRes.flushed).toBe(1);
    expect(mockDb.daily_trips).toHaveLength(1);
    expect(mockDb.daily_trips[0].date).toBe(dateKey);
  });

  test('3. Fallback gracieux si favorite_routes n’est pas encore migrée et remontée d’erreur RLS réelle', async () => {
    mockDb.missingTables.add('favorite_routes');
    const syncRes = await triggerSettingsEncryptedSync('route_added', {
      schedule: { startHour: '08:00', endHour: '20:00', enabled: true },
      exclusionZones: [],
      favoriteRoutes: [{ id: 'route-l', lineName: 'Transilien L', enabled: true }],
    });
    expect(syncRes.failed).toBe(0);
    const restored = await pullEncryptedBackupFromSupabase('user-uuid-1');
    expect(restored.restored).toBe(true);
    expect(restored.settings.favoriteRoutes[0].lineName).toBe('Transilien L');

    // Erreur RLS remontée explicitement dans lastError
    mockDb.failNextTable = 'exclusion_zones';
    const errRes = await triggerSettingsEncryptedSync('zone_added', {
      schedule: { startHour: '08:00', endHour: '20:00', enabled: true },
      exclusionZones: [{ id: 'z1', name: 'Test', latitude: 48.85, longitude: 2.35, radius: 100, enabled: true }],
      favoriteRoutes: [],
    });
    expect(errRes.failed).toBeGreaterThan(0);
    expect(errRes.lastError).toMatch(/row-level security/i);
  });
});
