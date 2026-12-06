import AsyncStorage from '@react-native-async-storage/async-storage';

let SecureStore = null;
try {
  SecureStore = require('expo-secure-store');
} catch (_err) {
  SecureStore = null;
}

const CHUNK_SIZE = 1800;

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
  const countStr = await SecureStore.getItemAsync(`${baseKey}.__chunks`).catch(() => null);
  const count = Number(countStr) || 0;
  for (let i = 0; i < count; i += 1) {
    await SecureStore.deleteItemAsync(`${baseKey}.__c${i}`).catch(() => {});
  }
  await SecureStore.deleteItemAsync(`${baseKey}.__chunks`).catch(() => {});
  await SecureStore.deleteItemAsync(baseKey).catch(() => {});
}

/**
 * Adaptateur de stockage chiffré dans le Keychain iOS (`expo-secure-store`),
 * compatible avec `supabase.auth.storage` (gère automatiquement les sessions > 2 Ko
 * par découpage en blocs) avec fallback transparent si le module natif est absent.
 */
export const secureVaultStorage = {
  async getItem(key) {
    const safeKey = sanitizeSecureKey(key);
    try {
      if (await isSecureStoreReady()) {
        const chunkCountRaw = await SecureStore.getItemAsync(`${safeKey}.__chunks`);
        if (chunkCountRaw) {
          const count = Number(chunkCountRaw) || 0;
          const parts = [];
          for (let i = 0; i < count; i += 1) {
            const part = await SecureStore.getItemAsync(`${safeKey}.__c${i}`);
            if (part === null) return null;
            parts.push(part);
          }
          return parts.join('');
        }
        const single = await SecureStore.getItemAsync(safeKey);
        if (single !== null) return single;
      }
    } catch (_err) {
      // Fallback lecture AsyncStorage en cas de migration d'une ancienne session
    }
    return AsyncStorage.getItem(key);
  },

  async setItem(key, value) {
    const safeKey = sanitizeSecureKey(key);
    const strValue = typeof value === 'string' ? value : JSON.stringify(value);
    try {
      if (await isSecureStoreReady()) {
        await clearChunks(safeKey);
        if (strValue.length <= CHUNK_SIZE) {
          await SecureStore.setItemAsync(safeKey, strValue);
        } else {
          const chunks = [];
          for (let i = 0; i < strValue.length; i += CHUNK_SIZE) {
            chunks.push(strValue.slice(i, i + CHUNK_SIZE));
          }
          for (let i = 0; i < chunks.length; i += 1) {
            await SecureStore.setItemAsync(`${safeKey}.__c${i}`, chunks[i]);
          }
          await SecureStore.setItemAsync(`${safeKey}.__chunks`, String(chunks.length));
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
