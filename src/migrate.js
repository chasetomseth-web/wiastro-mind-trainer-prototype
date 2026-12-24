// Moving progress saved by the old browser-only copy into a cloud account.
// The old copy kept each account's progress under "wiastro_data_v1:<email>".
// On the first sign-in, if the account has no cloud data yet and this browser
// holds progress for that email, the app uploads it once.

export const LOCAL_DATA_PREFIX = 'wiastro_data_v1:';

export function readLocalProgress(email, storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store || !email) return null;
  const key = LOCAL_DATA_PREFIX + String(email).trim().toLowerCase();
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    return parsed;
  } catch (e) {
    return null;
  }
}

export function clearLocalProgress(email, storage) {
  const store = storage || (typeof localStorage !== 'undefined' ? localStorage : null);
  if (!store || !email) return;
  try { store.removeItem(LOCAL_DATA_PREFIX + String(email).trim().toLowerCase()); } catch (e) { /* ignore */ }
}
