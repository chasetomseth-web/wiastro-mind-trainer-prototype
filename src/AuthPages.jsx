import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from './store.jsx';
import { LegalFooterLinks } from './LegalPages.jsx';
import Icon from './Icon.jsx';

export function AuthShell({ children }) {
  return (
    <div className="authpage premium-auth">
      <div className="auth-hero-panel">
        <div className="auth-hero-inner">
          <Link to="/" className="brandline auth-brand" aria-label="Wiastro MindTrainer home">
            <img className="logoimg big" src={`${import.meta.env.BASE_URL}logo.webp`} alt="Wiastro MindTrainer logo" />
            <span className="brandcaps">WiAstro <em>MindTrainer</em></span>
          </Link>
          <Link to="/" className="auth-back-link">← Back to homepage</Link>
          <span className="auth-eyebrow"><Icon name="spark" size={14} /> Your daily brain ritual</span>
          <h1>Train sharper.<br /><span>Every day.</span></h1>
          <p className="hero-lead">A calm, guided training space built around your own pace. Practice focus, memory, speed and reasoning in short sessions — then see your progress build.</p>
          <div className="auth-feature-grid">
            <div className="auth-feature"><span><Icon name="grid" size={19} /></span><strong>126 exercises</strong><small>Across 12 cognitive skills and 16 game types</small></div>
            <div className="auth-feature"><span><Icon name="target" size={19} /></span><strong>10 adaptive levels</strong><small>Each drill grows with you as you improve</small></div>
            <div className="auth-feature"><span><Icon name="chart" size={19} /></span><strong>Real progress</strong><small>Streaks, personal bests and skill profiles</small></div>
          </div>
          <p className="auth-hero-note"><Icon name="check" size={15} /> Core training is free. No credit card needed.</p>
        </div>
      </div>
      <main className="authpanel">
        <div className="auth-panel-inner">
          {children}
          <p className="privacy"><span className="lock"><Icon name="lock" size={14} /></span> Your training history is private to your account. We store scores and answer data so you can see progress — never to sell.</p>
          <LegalFooterLinks compact />
        </div>
      </main>
    </div>
  );
}

export function LoginPage() {
  const { login, register, user, status } = useApp();
  const nav = useNavigate();
  const [mode, setMode] = useState(() => (typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('mode') === 'register' ? 'register' : 'login'));
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) nav('/app', { replace: true }); }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    let err;
    try {
      err = mode === 'login' ? await login(email, pass) : await register(name, email, pass);
    } catch (ex) {
      err = 'Something went wrong. Try again.';
    }
    setBusy(false);
    if (err) setError(err);
    else nav('/app', { replace: true });
  };

  return (
    <AuthShell>
      <div className="authcard">
        <h2>{mode === 'login' ? 'Welcome to WIASTRO' : 'Create your account'}</h2>
        <p className="muted">{mode === 'login' ? 'Fill in the details below to log in' : 'Fill in the details below to register'}</p>
        <hr />
        <form onSubmit={submit}>
          {mode === 'register' && (
            <label className="field">
              <span>Name <b>*</b></span>
              <input type="text" placeholder="Enter your name" value={name} onChange={(e) => setName(e.target.value)} required />
            </label>
          )}
          <label className="field">
            <span>Email address <b>*</b></span>
            <input type="email" placeholder="Enter your email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="username" />
          </label>
          <label className="field">
            <span>Password <b>*</b></span>
            <div className="passrow">
              <input type={show ? 'text' : 'password'} placeholder="Enter Password" value={pass} onChange={(e) => setPass(e.target.value)} required autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
              <button type="button" className="showbtn" onClick={() => setShow((s) => !s)}>{show ? 'Hide password' : 'Show password'}</button>
            </div>
          </label>
          {error && <div className="error" role="alert">{error}</div>}
          <button type="submit" className="btn primary full" disabled={busy || status === 'loading'}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
          {mode === 'register' && (
            <p className="muted small" style={{ marginTop: 12 }}>
              By creating an account, you agree to our <Link to="/terms" style={{ textDecoration: 'underline' }}>Terms of Service</Link> and <Link to="/privacy" style={{ textDecoration: 'underline' }}>Privacy Policy</Link>.
            </p>
          )}
        </form>
        <p className="switchline">
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <button type="button" className="linkbtn" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); }}>
            {mode === 'login' ? 'Register an account' : 'Log in instead'}
          </button>
        </p>
      </div>
      <div className="authfoot">
        <Link to="/forgot-password">Forgotten your password?</Link>
      </div>
      <p className="muted small">Your account is stored on the WIASTRO server, so your progress follows you to any device.</p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const { requestPasswordReset, emailConfigured } = useApp();
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState('');
  const [devLink, setDevLink] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const res = await requestPasswordReset(email);
    setBusy(false);
    if (res.error) { setError(res.error); return; }
    setMessage(res.message || 'If an account exists for that email, a reset link has been sent.');
    setDevLink(res.devResetLink || null);
    setSent(true);
  };

  return (
    <AuthShell>
      <div className="authcard">
        <Link to="/login" className="backlink">← Back to sign in</Link>
        <h2>Forgotten your password?</h2>
        <p className="muted">Enter the email address you signed up with. We will send you a link that lets you choose a new password.</p>
        {!emailConfigured ? (
          <div className="notice">
            Password reset by email is not switched on yet. Ask the site owner to finish email setup.
          </div>
        ) : sent ? (
          <div className="notice">
            {message}
            {devLink && (
              <p className="small" style={{ margin: '8px 0 0' }}>Development mode (no email provider is set): <a href={devLink}>open the reset link</a>.</p>
            )}
          </div>
        ) : (
          <form onSubmit={submit}>
            <label className="field">
              <span>Email address <b>*</b></span>
              <input type="email" placeholder="Enter your email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            {error && <div className="error" role="alert">{error}</div>}
            <button type="submit" className="btn primary full" disabled={busy}>{busy ? 'Please wait…' : 'Send reset link'}</button>
          </form>
        )}
        <p className="muted small">The link works for 30 minutes and can be used once. If it does not arrive, check your spam folder, then try again.</p>
      </div>
    </AuthShell>
  );
}
