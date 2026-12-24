import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  sanitizeErrorMessage, sanitizePath, buildClientError, reportClientError, resetClientErrorThrottle,
} from './monitor.js';

afterEach(() => { vi.unstubAllGlobals(); resetClientErrorThrottle(); });

describe('frontend error reporting', () => {
  it('removes emails, bearer tokens and long token-like strings from error messages', () => {
    const out = sanitizeErrorMessage('Failed for ada@example.com with Bearer secret.token.123 and key abcdefghijklmnopqrstuvwxyz012345');
    expect(out).not.toContain('ada@example.com');
    expect(out).not.toContain('secret.token.123');
    expect(out).not.toContain('abcdefghijklmnopqrstuvwxyz012345');
    expect(out).toContain('[redacted-email]');
  });

  it('drops query strings and fragments from page paths', () => {
    expect(sanitizePath('/app/reset-password?token=secret#part')).toBe('/app/reset-password');
    expect(sanitizePath('/app/games/mental-math')).toBe('/app/games/mental-math');
  });

  it('builds a bounded, sanitized payload with no credentials', () => {
    const payload = buildClientError({ message: 'TypeError: x '.repeat(80), source: 'https://app.wiastro.com/assets/a.js?token=abc', line: 12, col: 'bad' });
    expect(payload.message.length).toBeLessThanOrEqual(300);
    expect(payload.path).toBe('/app');
    expect(payload.source).not.toContain('token=abc');
    expect(payload.line).toBe(12);
    expect(payload.col).toBe(0);
    expect(Object.keys(payload).sort()).toEqual(['col', 'line', 'message', 'path', 'source']);
  });

  it('posts at most five reports per page session and throttles duplicates', async () => {
    const calls = [];
    vi.stubGlobal('window', { location: { pathname: '/app/coach' } });
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => { calls.push({ url, opts }); return new Response(null, { status: 202 }); }));
    expect(reportClientError({ message: 'First failure' })).toBe(true);
    expect(reportClientError({ message: 'First failure' })).toBe(false);
    for (let i = 2; i <= 5; i++) expect(reportClientError({ message: `Failure ${i}` })).toBe(true);
    expect(reportClientError({ message: 'Sixth failure' })).toBe(false);
    expect(calls).toHaveLength(5);
    expect(calls[0].url).toBe('/api/client-errors');
    expect(calls[0].opts.method).toBe('POST');
    const body = JSON.parse(calls[0].opts.body);
    expect(body.message).toBe('First failure');
    expect(body.path).toBe('/app/coach');
  });
});
