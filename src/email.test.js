import { afterEach, describe, expect, it, vi } from 'vitest';
import { sendEmail, verifyEmailMessage, resetPasswordMessage } from '../worker/src/email.js';

afterEach(() => vi.unstubAllGlobals());

describe('email sender', () => {
  it('logs only, and says so, when no Resend key is set', async () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => {});
    const res = await sendEmail({}, { to: 'a@b.co', subject: 'Hi', text: 'Body' });
    expect(res).toEqual({ delivered: false, transport: 'console' });
    expect(String(log.mock.calls[0][0])).toContain('a@b.co');
    log.mockRestore();
  });

  it('posts to the Resend API with the key, sender, recipient and text', async () => {
    const calls = [];
    vi.stubGlobal('fetch', vi.fn(async (url, opts) => {
      calls.push({ url, opts });
      return new Response(JSON.stringify({ id: 'email_1' }), { status: 200 });
    }));
    const env = { RESEND_API_KEY: 're_test_key', EMAIL_FROM: 'WIASTRO <support@wiastro.com>' };
    const res = await sendEmail(env, { to: 'player@example.com', ...verifyEmailMessage('Ada', 'https://app.wiastro.com/verify-email?token=abc') });
    expect(res).toEqual({ delivered: true, transport: 'resend' });
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('https://api.resend.com/emails');
    expect(calls[0].opts.method).toBe('POST');
    expect(calls[0].opts.headers.Authorization).toBe('Bearer re_test_key');
    const body = JSON.parse(calls[0].opts.body);
    expect(body.from).toBe('WIASTRO <support@wiastro.com>');
    expect(body.to).toEqual(['player@example.com']);
    expect(body.subject).toMatch(/Verify/);
    expect(body.text).toContain('https://app.wiastro.com/verify-email?token=abc');
  });

  it('reports a failed Resend reply without throwing or leaking the key', async () => {
    const err = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{"message":"domain not verified"}', { status: 403 })));
    const res = await sendEmail({ RESEND_API_KEY: 're_secret_key', EMAIL_FROM: 'WIASTRO <support@wiastro.com>' }, { to: 'a@b.co', ...resetPasswordMessage('Ada', 'https://app.wiastro.com/reset-password?token=xyz') });
    expect(res).toMatchObject({ delivered: false, transport: 'resend' });
    expect(String(err.mock.calls[0][0])).not.toContain('re_secret_key');
    err.mockRestore();
  });

  it('includes the link and the working time in both messages', () => {
    const v = verifyEmailMessage('Ada', 'https://x/verify-email?token=1');
    expect(v.text).toContain('24 hours');
    expect(v.text).toContain('https://x/verify-email?token=1');
    const r = resetPasswordMessage('Ada', 'https://x/reset-password?token=2');
    expect(r.text).toContain('30 minutes');
    expect(r.text).toContain('https://x/reset-password?token=2');
  });
});
