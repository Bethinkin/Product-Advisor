import * as SecureStore from "expo-secure-store";

// iPhone's secure storage can refuse values over 2048 bytes, and a session is longer, so it is saved in pieces.
const PIECE = 1000;
const options = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };

async function pieces(key: string): Promise<number> {
  return Number((await SecureStore.getItemAsync(key)) ?? 0);
}

async function removeFrom(key: string, start: number, end: number) {
  for (let i = start; i < end; i++) await SecureStore.deleteItemAsync(`${key}.${i}`);
}

/** Session storage for the Supabase client. */
export const secureSession = {
  async getItem(key: string): Promise<string | null> {
    const count = await pieces(key);
    let value = "";
    for (let i = 0; i < count; i++) {
      const piece = await SecureStore.getItemAsync(`${key}.${i}`);
      if (piece === null) return null;
      value += piece;
    }
    return value || null;
  },

  async setItem(key: string, value: string): Promise<void> {
    const before = await pieces(key);
    const count = Math.ceil(value.length / PIECE);
    for (let i = 0; i < count; i++) {
      await SecureStore.setItemAsync(`${key}.${i}`, value.slice(i * PIECE, (i + 1) * PIECE), options);
    }
    await SecureStore.setItemAsync(key, String(count), options);
    await removeFrom(key, count, before);
  },

  async removeItem(key: string): Promise<void> {
    const count = await pieces(key);
    await SecureStore.deleteItemAsync(key);
    await removeFrom(key, 0, count);
  },
};
