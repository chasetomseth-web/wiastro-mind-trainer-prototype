// Email delivery. Uses Resend when RESEND_API_KEY is set. Otherwise the message is
// written to the worker log, so development and tests work without a provider.
// Logs never include recipient addresses or message bodies when Resend fails.

export async function sendEmail(env, { to, subject, text }) {
  if (!env.RESEND_API_KEY) {
    console.log(JSON.stringify({ email: 'console', to, subject, text }));
    return { delivered: false, transport: 'console', status: 0 };
  }
  let res;
  try {
    res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env.EMAIL_FROM, to: [to], subject, text }),
    });
  } catch (e) {
    return { delivered: false, transport: 'resend', error: 'network error', status: 0 };
  }
  if (!res.ok) {
    console.error(JSON.stringify({ email: 'resend-failed', status: res.status }));
    return { delivered: false, transport: 'resend', error: 'send failed', status: res.status };
  }
  return { delivered: true, transport: 'resend', status: res.status || 200 };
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

// Moderation notice. Sent when content is removed or an account is restricted
// or suspended, with the reason and how to appeal within 30 days.
export function moderationMessage(name, actionLabel, reason) {
  return {
    subject: 'WIASTRO community moderation decision',
    text: `Hi ${name},\n\nWe took this action on your WIASTRO Mind Trainer account: ${actionLabel}.\n\nReason: ${reason || 'A community guidelines concern.'}\n\nIf you believe this was a mistake, you can appeal within 30 days by emailing support@wiastro.com. Include the email address on your account and any details you want us to review.\n\nWIASTRO Mind Trainer`,
  };
}

// Optional daily reminder. Sent only to verified accounts that switched
// reminders on in Account settings. Always includes a one-click unsubscribe link.
export function reminderMessage(name, workoutUrl, unsubscribeUrl) {
  return {
    subject: 'A short WIASTRO session today?',
    text: `Hi ${name},\n\nA short workout is ready for you on WIASTRO Mind Trainer:\n\n${workoutUrl}\n\nA few minutes is enough to keep your training record going.\n\nYou asked for these reminders in your account settings. To stop them, open this link:\n\n${unsubscribeUrl}\n\nWIASTRO Mind Trainer`,
  };
}
