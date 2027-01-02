// Small fetch wrapper for the WIASTRO API.
// In development Vite proxies /api to the local Worker (see vite.config.js).
// In production, VITE_API_URL points at the deployed Worker. With no value the
// app calls its own origin.

const BASE = String(import.meta.env.VITE_API_URL || '').replace(/\/+$/, '');
const TOKEN_KEY = 'wiastro_session_token_v1';

// The session lives in an HttpOnly cookie when the app and the API share a site.
// When the API is on another site (separate development host), the browser blocks
// that cookie, so the login reply also carries a session token. That token is kept
// here and sent as an Authorization header.
export function getAuthToken() {
  try { return localStorage.getItem(TOKEN_KEY); } catch (e) { return null; }
}

export function setAuthToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch (e) { /* ignore */ }
}

export function apiUrl(path) {
  return BASE + path;
}

export function newRequestKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export async function apiFetch(path, { method = 'GET', body, keepalive = false, headers } = {}) {
  const opts = { method, credentials: 'include', headers: { ...(headers || {}) } };
  // keepalive lets a save finish after the tab hides or unloads.
  if (keepalive) opts.keepalive = true;
  const token = getAuthToken();
  if (token) opts.headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) {
    opts.headers['Content-Type'] = 'application/json';
    opts.body = JSON.stringify(body);
  }
  try {
    const res = await fetch(apiUrl(path), opts);
    return res;
  } catch (e) {
    const err = new Error('Could not reach the server. Check your connection and try again.');
    err.network = true;
    throw err;
  }
}

// Returns { ok, status, data }. data is the parsed JSON body, or { error } text.
export async function api(path, { method = 'GET', body, keepalive = false, headers } = {}) {
  let res;
  try {
    res = await apiFetch(path, { method, body, keepalive, headers });
  } catch (e) {
    return { ok: false, status: 0, data: { error: e.message } };
  }
  let data = null;
  let text = '';
  try {
    text = await res.text();
  } catch (e) {
    // The page may navigate away while the response body is still arriving.
    return { ok: false, status: 0, data: { error: 'Could not reach the server. Check your connection and try again.' } };
  }
  if (text) {
    try { data = JSON.parse(text); } catch (e) { data = { error: text }; }
  }
  return { ok: res.ok, status: res.status, data: data || {} };
}
