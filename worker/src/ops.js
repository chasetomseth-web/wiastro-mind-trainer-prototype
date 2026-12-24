// Privacy-conscious operational logging for the WIASTRO API.
// Events are written to D1 (ops_events) and to the Worker log. Nothing here
// stores emails, names, IP addresses, session tokens, secrets or card data.

const TOKEN_RE = /[A-Za-z0-9_\-]{24,}/g;
const BEARER_RE = /\bBearer\s+[A-Za-z0-9._\-]+/gi;
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[^\s@]+/g;

// Remove emails, bearer tokens and long token-like strings, then trim.
export function sanitizeText(value, maxLen = 300) {
  let text = String(value === undefined || value === null ? '' : value);
  text = text.replace(/[\u0000-\u001f\u007f]/g, ' ');
  text = text.replace(BEARER_RE, 'Bearer [redacted]');
  text = text.replace(EMAIL_RE, '[redacted-email]');
  text = text.replace(TOKEN_RE, '[redacted]');
  text = text.replace(/\s+/g, ' ').trim();
  return text.slice(0, maxLen);
}

export function sanitizeRoute(value, maxLen = 160) {
  let route = String(value === undefined || value === null ? '' : value);
  // Drop query strings and fragments first: they can carry tokens or emails, and
  // an email regex would otherwise swallow the path in front of the "@".
  route = route.replace(/[\u0000-\u001f\u007f]/g, '');
  const cut = route.search(/[?#]/);
  if (cut !== -1) route = route.slice(0, cut);
  route = route.replace(EMAIL_RE, '[redacted-email]').replace(TOKEN_RE, '[redacted]');
  return route.slice(0, maxLen);
}

// Insert one sanitized ops event. Never throws: logging must not break a request.
export async function recordOp(env, { kind, level = 'info', route = '', message = '' } = {}) {
  const cleanKind = sanitizeText(kind, 40) || 'unknown';
  const cleanLevel = ['info', 'warn', 'error'].includes(level) ? level : 'info';
  const cleanRoute = sanitizeRoute(route, 160);
  const cleanMessage = sanitizeText(message, 300);
  const stamp = new Date().toISOString();
  try {
    if (env && env.DB) {
      await env.DB.prepare('INSERT INTO ops_events (kind, level, route, message, created_at) VALUES (?, ?, ?, ?, ?)')
        .bind(cleanKind, cleanLevel, cleanRoute, cleanMessage, stamp).run();
    }
  } catch (e) {
    // Swallow: a missing ops table or a full disk must not fail the user's request.
  }
  const line = JSON.stringify({ ops: cleanKind, level: cleanLevel, route: cleanRoute, message: cleanMessage });
  if (cleanLevel === 'error') console.error(line);
  else if (cleanLevel === 'warn') console.warn(line);
  else console.log(line);
  return true;
}

// Record the result of an email delivery attempt that used Resend.
export async function trackEmail(env, route, sent) {
  if (!sent || sent.transport !== 'resend') return;
  if (sent.delivered) {
    await recordOp(env, { kind: 'email', level: 'info', route, message: 'sent' });
  } else {
    await recordOp(env, { kind: 'email', level: 'error', route, message: `resend failed (status ${sent.status || 'unknown'})` });
  }
}
