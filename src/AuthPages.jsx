import React, { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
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
  const [ageOk, setAgeOk] = useState(false);
  const [termsOk, setTermsOk] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) nav('/app', { replace: true }); }, [user]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (mode === 'register' && !ageOk) {
      setError('WiAstro Mind Trainer is for adults aged 18 and older. Confirm that you are 18 or older to create an account.');
      return;
    }
    if (mode === 'register' && !termsOk) {
      setError('Please accept the Terms of Service and Privacy Policy to create an account.');
      return;
    }
    setBusy(true);
    let err;
    try {
      err = mode === 'login' ? await login(email, pass) : await register(name, email, pass, { ageConfirmed: ageOk, acceptTerms: termsOk, acceptPrivacy: termsOk });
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
          {mode === 'register' && (
            <fieldset className="consent-set">
              <legend>Before you create an account</legend>
              <label className="checkfield">
                <input type="checkbox" checked={ageOk} onChange={(e) => { setAgeOk(e.target.checked); setError(''); }} />
                <span><b>I confirm that I am 18 years of age or older.</b> WiAstro is for adults in the United States and Canada. This is a self-reported confirmation, not an identity check.</span>
              </label>
              <label className="checkfield">
                <input type="checkbox" checked={termsOk} onChange={(e) => { setTermsOk(e.target.checked); setError(''); }} />
                <span>I have read and accept the <Link to="/terms">Terms of Service</Link> and the <Link to="/privacy">Privacy Policy</Link>.</span>
              </label>
              <p className="muted small">Under 18? Please do not create an account. See the <Link to="/childrens-privacy">Children&apos;s Privacy Policy</Link> for more information.</p>
            </fieldset>
          )}
          {error && <div className="error" role="alert">{error}</div>}
          <button type="submit" className="btn primary full" disabled={busy || status === 'loading'}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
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

// Existing accounts that registered before age and policy acceptance existed,
// or accounts whose accepted policy version is old, confirm here before using the app.
export function AgeConfirmationPage() {
  const { user, data, confirmAge, status } = useApp();
  const nav = useNavigate();
  const [ageOk, setAgeOk] = useState(false);
  const [termsOk, setTermsOk] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const nextPath = () => (data && data.setup && data.setup.done ? '/app' : '/welcome');

  if (status === 'ready' && !user) return <Navigate to="/login" replace />;
  if (status === 'ready' && user && !user.needsPolicyAcceptance) return <Navigate to={nextPath()} replace />;

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!ageOk) { setError('WiAstro Mind Trainer is for adults aged 18 and older. Confirm that you are 18 or older to continue.'); return; }
    if (!termsOk) { setError('Please accept the Terms of Service and Privacy Policy to continue.'); return; }
    setBusy(true);
    const err = await confirmAge({ ageConfirmed: ageOk, acceptTerms: termsOk, acceptPrivacy: termsOk });
    setBusy(false);
    if (err) setError(err);
    else nav(nextPath(), { replace: true });
  };

  return (
    <AuthShell>
      <div className="authcard">
        <h2>Confirm your age and policies</h2>
        <p className="muted">WiAstro Mind Trainer is for adults aged 18 and older in the United States and Canada. Before you continue, confirm your age and accept the current Terms of Service and Privacy Policy.</p>
        {user && user.accountSuspended ? (
          <div className="notice" role="status">Your account is suspended. Email support@wiastro.com to appeal within 30 days.</div>
        ) : (
          <form onSubmit={submit}>
            <fieldset className="consent-set">
              <legend>Required confirmations</legend>
              <label className="checkfield">
                <input type="checkbox" checked={ageOk} onChange={(e) => setAgeOk(e.target.checked)} />
                <span><b>I confirm that I am 18 years of age or older.</b> This is a self-reported confirmation. WiAstro does not independently verify age or identity.</span>
              </label>
              <label className="checkfield">
                <input type="checkbox" checked={termsOk} onChange={(e) => setTermsOk(e.target.checked)} />
                <span>I have read and accept the <Link to="/terms">Terms of Service</Link> and the <Link to="/privacy">Privacy Policy</Link> (version dated 25 December 2026).</span>
              </label>
            </fieldset>
            {error && <div className="error" role="alert">{error}</div>}
            <button type="submit" className="btn primary full" disabled={busy || status === 'loading'}>{busy ? 'Saving…' : 'Confirm and continue'}</button>
          </form>
        )}
        <p className="muted small">We record the date and time of this confirmation, and the policy version you accepted. We do not collect identity documents.</p>
      </div>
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
