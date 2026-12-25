import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, apiFetch, apiUrl } from './api.js';

afterEach(() => vi.unstubAllGlobals());

function mockFetch(handler) {
  const calls = [];
  const fn = vi.fn(async (url, opts) => {
    calls.push({ url, opts });
    return handler(url, opts);
  });
  vi.stubGlobal('fetch', fn);
  return calls;
}

describe('api client', () => {
  it('sends JSON with credentials and parses the reply', async () => {
    const calls = mockFetch(async () => new Response(JSON.stringify({ user: { id: 'u1' } }), { status: 200 }));
    const res = await api('/api/auth/login', { method: 'POST', body: { email: 'a@b.co', password: 'x' } });
    expect(res).toEqual({ ok: true, status: 200, data: { user: { id: 'u1' } } });
    expect(calls[0].url).toBe('/api/auth/login');
    expect(calls[0].opts.method).toBe('POST');
    expect(calls[0].opts.credentials).toBe('include');
    expect(calls[0].opts.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(calls[0].opts.body)).toEqual({ email: 'a@b.co', password: 'x' });
  });

  it('does not send a body or content type on GET', async () => {
    const calls = mockFetch(async () => new Response('{"ok":true}', { status: 200 }));
    await api('/api/data');
    expect(calls[0].opts.method).toBe('GET');
    expect(calls[0].opts.body).toBeUndefined();
    expect(calls[0].opts.headers['Content-Type']).toBeUndefined();
  });

  it('passes the server error message back to the caller', async () => {
    mockFetch(async () => new Response(JSON.stringify({ error: 'That email and password do not match a WIASTRO account.' }), { status: 401 }));
    const res = await api('/api/auth/login', { method: 'POST', body: {} });
    expect(res.ok).toBe(false);
    expect(res.status).toBe(401);
    expect(res.data.error).toMatch(/do not match/);
  });

  it('keeps conflict details on a 409 reply', async () => {
    mockFetch(async () => new Response(JSON.stringify({ conflict: true, version: 4, data: { sessions: [] } }), { status: 409 }));
    const res = await api('/api/data', { method: 'PUT', body: { data: {}, version: 3 } });
    expect(res.status).toBe(409);
    expect(res.data.version).toBe(4);
    expect(res.data.conflict).toBe(true);
  });

  it('returns a friendly message when the network fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('Failed to fetch'); }));
    const res = await api('/api/auth/me');
    expect(res.ok).toBe(false);
    expect(res.status).toBe(0);
    expect(res.data.error).toMatch(/Could not reach the server/);
  });

  it('handles an empty reply body', async () => {
    mockFetch(async () => new Response(null, { status: 204 }));
    const res = await api('/api/auth/logout', { method: 'POST' });
    expect(res).toEqual({ ok: true, status: 204, data: {} });
  });

  it('sends the stored session token as a Bearer header', async () => {
    vi.stubGlobal('localStorage', { getItem: () => 'tok-123', setItem() {}, removeItem() {} });
    const calls = mockFetch(async () => new Response('{}', { status: 200 }));
    await api('/api/data');
    expect(calls[0].opts.headers.Authorization).toBe('Bearer tok-123');
  });

  it('builds URLs from the configured API base', () => {
    expect(apiUrl('/api/health')).toBe('/api/health');
  });

  it('sets keepalive only when a save must survive page unload', async () => {
    const calls = mockFetch(async () => new Response('{}', { status: 200 }));
    await api('/api/data', { method: 'PUT', body: { data: {}, version: 1 } });
    await api('/api/data', { method: 'PUT', body: { data: {}, version: 1 }, keepalive: true });
    expect(calls[0].opts.keepalive).toBeUndefined();
    expect(calls[1].opts.keepalive).toBe(true);
  });

  it('apiFetch returns the raw response for downloads', async () => {
    mockFetch(async () => new Response('file-bytes', { status: 200, headers: { 'Content-Type': 'application/json' } }));
    const res = await apiFetch('/api/account/export');
    expect(await res.text()).toBe('file-bytes');
  });
});
