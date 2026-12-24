// Small, privacy-conscious frontend error reporter.
// Sends a sanitized message, page path and source file to POST /api/client-errors.
// It never sends the session token, email address, passwords or answer data.
import { apiUrl } from './api.js';

const MAX_PER_SESSION = 5;
const recent = new Map();
let sent = 0;

export function sanitizeErrorMessage(value) {
  let text = String(value === undefined || value === null ? '' : value);
  text = text.replace(/[\u0000-\u001f\u007f]/g, ' ');
  text = text.replace(/\bBearer\s+[A-Za-z0-9._\-]+/gi, 'Bearer [redacted]');
  text = text.replace(/[^\s@]+@[^\s@]+\.[^\s@]+/g, '[redacted-email]');
  text = text.replace(/[A-Za-z0-9_\-]{24,}/g, '[redacted]');
  text = text.replace(/\s+/g, ' ').trim();
  return text.slice(0, 300);
}

export function sanitizePath(value) {
  const raw = String(value || '/');
  const cut = raw.split('?')[0].split('#')[0];
  return sanitizeErrorMessage(cut).slice(0, 160) || '/';
}

export function buildClientError(input) {
  return {
    message: sanitizeErrorMessage(input && input.message) || 'Unknown error',
    source: input && input.source ? sanitizeErrorMessage(String(input.source).split('?')[0].split('#')[0]).slice(0, 120) : '',
    path: sanitizePath(typeof window !== 'undefined' ? window.location.pathname : '/app'),
    line: Number.isFinite(Number(input && input.line)) ? Number(input.line) : 0,
    col: Number.isFinite(Number(input && input.col)) ? Number(input.col) : 0,
  };
}

export function reportClientError(input) {
  if (typeof window === 'undefined') return false;
  if (sent >= MAX_PER_SESSION) return false;
  const payload = buildClientError(input);
  const key = payload.message + '|' + payload.path;
  const now = Date.now();
  const last = recent.get(key);
  if (last && now - last < 10000) return false;
  recent.set(key, now);
  sent += 1;
  try {
    fetch(apiUrl('/api/client-errors'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch (e) { /* reporting must never break the app */ }
  return true;
}

export function installErrorReporting() {
  if (typeof window === 'undefined' || window.__wiastroErrorReporting) return;
  window.__wiastroErrorReporting = true;
  window.addEventListener('error', (e) => {
    reportClientError({ message: (e && e.message) || 'Script error', source: e && e.filename, line: e && e.lineno, col: e && e.colno });
  });
  window.addEventListener('unhandledrejection', (e) => {
    const r = e && e.reason;
    reportClientError({ message: (r && (r.message || String(r))) || 'Unhandled rejection' });
  });
}

// For tests: reset the in-memory throttle.
export function resetClientErrorThrottle() {
  recent.clear();
  sent = 0;
}
