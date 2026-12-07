import AsyncStorage from '@react-native-async-storage/async-storage';

let SecureStore = null;
try {
  SecureStore = require('expo-secure-store');
} catch (_err) {
  SecureStore = null;
}

const CHUNK_SIZE = 1800;

function getKeychainOptions() {
  if (SecureStore && SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY !== undefined) {
    return { keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY };
  }
  return undefined;
}

function sanitizeSecureKey(rawKey) {
  return String(rawKey || 'key').replace(/[^A-Za-z0-9._-]/g, '_');
}

async function isSecureStoreReady() {
  if (!SecureStore || typeof SecureStore.setItemAsync !== 'function') return false;
  if (typeof SecureStore.isAvailableAsync === 'function') {
    try {
      return await SecureStore.isAvailableAsync();
    } catch (_err) {
      return false;
    }
  }
  return true;
}

async function clearChunks(baseKey) {
  const opts = getKeychainOptions();
  const countStr = await SecureStore.getItemAsync(`${baseKey}.__chunks`, opts).catch(() => null);
  const count = Number(countStr) || 0;
  for (let i = 0; i < count; i += 1) {
    await SecureStore.deleteItemAsync(`${baseKey}.__c${i}`, opts).catch(() => {});
  }
  await SecureStore.deleteItemAsync(`${baseKey}.__chunks`, opts).catch(() => {});
  await SecureStore.deleteItemAsync(baseKey, opts).catch(() => {});
}

/**
 * Adaptateur de stockage chiffré dans le Keychain iOS (`expo-secure-store`),
 * accessible en arrière-plan après premier déverrouillage (`AFTER_FIRST_UNLOCK`)
 * et compatible avec `supabase.auth.storage` (découpage en blocs < 2 Ko).
 */
export const secureVaultStorage = {
  async getItem(key) {
    const safeKey = sanitizeSecureKey(key);
    const opts = getKeychainOptions();
    try {
      if (await isSecureStoreReady()) {
        const chunkCountRaw = await SecureStore.getItemAsync(`${safeKey}.__chunks`, opts);
        if (chunkCountRaw) {
          const count = Number(chunkCountRaw) || 0;
          const parts = [];
          for (let i = 0; i < count; i += 1) {
            const part = await SecureStore.getItemAsync(`${safeKey}.__c${i}`, opts);
            if (part === null) return null;
            parts.push(part);
          }
          return parts.join('');
        }
        const single = await SecureStore.getItemAsync(safeKey, opts);
        if (single !== null) return single;
      }
    } catch (_err) {
      // Fallback lecture AsyncStorage en cas de migration d'une ancienne session
    }
    return AsyncStorage.getItem(key);
  },

  async setItem(key, value) {
    const safeKey = sanitizeSecureKey(key);
    const opts = getKeychainOptions();
    const strValue = typeof value === 'string' ? value : JSON.stringify(value);
    try {
      if (await isSecureStoreReady()) {
        await clearChunks(safeKey);
        if (strValue.length <= CHUNK_SIZE) {
          await SecureStore.setItemAsync(safeKey, strValue, opts);
        } else {
          const chunks = [];
          for (let i = 0; i < strValue.length; i += CHUNK_SIZE) {
            chunks.push(strValue.slice(i, i + CHUNK_SIZE));
          }
          for (let i = 0; i < chunks.length; i += 1) {
            await SecureStore.setItemAsync(`${safeKey}.__c${i}`, chunks[i], opts);
          }
          await SecureStore.setItemAsync(`${safeKey}.__chunks`, String(chunks.length), opts);
        }
        await AsyncStorage.removeItem(key).catch(() => {});
        return;
      }
    } catch (_err) {
      // Fallback sécurisé si Keychain indisponible (ex. Jest)
    }
    await AsyncStorage.setItem(key, strValue);
  },

  async removeItem(key) {
    const safeKey = sanitizeSecureKey(key);
    try {
      if (await isSecureStoreReady()) {
        await clearChunks(safeKey);
      }
    } catch (_err) {}
    await AsyncStorage.removeItem(key).catch(() => {});
  },
};
