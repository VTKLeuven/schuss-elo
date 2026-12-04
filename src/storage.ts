import * as SecureStore from 'expo-secure-store';
import Storage from 'expo-sqlite/kv-store';

/** Kleine voorkeuren die een herstart moeten overleven (het serveradres). Op het web: `storage.web.ts`. */
export const prefs = {
  get: (key: string): string | null => Storage.getItemSync(key),
  set: (key: string, value: string) => Storage.setItemSync(key, value),
  remove: (key: string) => {
    Storage.removeItemSync(key);
  },
};

/** Het sessietoken, in de sleutelhanger (iOS) of de Keystore (Android). */
export const secrets = {
  get: (key: string): string | null => SecureStore.getItem(key),
  set: (key: string, value: string) => SecureStore.setItem(key, value),
  remove: (key: string) => SecureStore.deleteItemAsync(key),
};
