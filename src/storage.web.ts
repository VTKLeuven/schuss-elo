/**
 * De webversie van `storage.ts`. `expo-sqlite` en `expo-secure-store` bestaan
 * niet in de browser; `localStorage` volstaat voor een voorbeeldweergave.
 */
const local = {
  get: (key: string): string | null => globalThis.localStorage?.getItem(key) ?? null,
  set: (key: string, value: string) => globalThis.localStorage?.setItem(key, value),
  remove: async (key: string) => globalThis.localStorage?.removeItem(key),
};

export const prefs = local;
export const secrets = local;
