// Email delivery. Uses Resend when RESEND_API_KEY is set. Otherwise the message is
// written to the worker log, so development and tests work without a provider.

export async function sendEmail(env, { to, subject, text }) {
  if (!env.RESEND_API_KEY) {
    console.log(JSON.stringify({ email: 'console', to, subject, text }));
    return { delivered: false, transport: 'console' };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, text }),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    console.error(JSON.stringify({ email: 'resend-failed', status: res.status, body: body.slice(0, 300) }));
    return { delivered: false, transport: 'resend', error: 'send failed' };
  }
  return { delivered: true, transport: 'resend' };
}

export function verifyEmailMessage(name, link) {
  return {
    subject: 'Verify your WIASTRO email address',
    text: `Hi ${name},\n\nOpen this link to verify your email address for WIASTRO Mind Trainer:\n\n${link}\n\nThe link works for 24 hours.\n\nIf you did not create a WIASTRO account, ignore this message.\n\nWIASTRO Mind Trainer`,
  };
}

export function resetPasswordMessage(name, link) {
  return {
    subject: 'Reset your WIASTRO password',
    text: `Hi ${name},\n\nOpen this link to set a new WIASTRO Mind Trainer password:\n\n${link}\n\nThe link works for 30 minutes and can be used once.\n\nIf you did not ask for a password reset, ignore this message. Your password stays the same.\n\nWIASTRO Mind Trainer`,
  };
}
