// src/utils/storage.ts
const STORAGE_KEYS = {
  HAS_SECURITY_CODE: 'zar_has_security_code',
  ONBOARDING_DONE: 'zar_onboarding_done',
} as const;

export const localPrefs = {
  getBoolean(key: keyof typeof STORAGE_KEYS): boolean {
    return localStorage.getItem(STORAGE_KEYS[key]) === 'true';
  },
  setBoolean(key: keyof typeof STORAGE_KEYS, value: boolean): void {
    localStorage.setItem(STORAGE_KEYS[key], String(value));
  },
  clearAll(): void {
    Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
  },
};

export async function requestPersistentStorage(): Promise<boolean> {
  if (navigator.storage && navigator.storage.persist) {
    const isPersisted = await navigator.storage.persisted();
    if (isPersisted) return true;
    return navigator.storage.persist();
  }
  return false;
}