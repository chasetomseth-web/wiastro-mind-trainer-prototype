import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useApp } from './store.jsx';

export function AuthShell({ children }) {
  return (
    <div className="authpage">
      <div className="authhero">
        <div className="brandline"><img className="logoimg big" src={`${import.meta.env.BASE_URL}logo.png`} alt="Wiastro Mind Trainer logo" /><span className="brandcaps">MIND TRAINER</span></div>
        <h1>Train your brain. Strengthen your mind.</h1>
        <p className="hero-lead">A premium gym for the mind: 126 exercises across twelve brain skills, 16 distinct game types, adaptive levels, spaced-repetition memory, and an honest record of how you improve.</p>
        <ul className="hero-list">
          <li>16 distinct playable game types behind 126 exercises</li>
          <li>Levels 1 to 10. Start at level 3 and move up after two correct answers in a row</li>
          <li>Every session, answer and card rating kept in your own record</li>
        </ul>
      </div>
      <div className="authpanel">
        {children}
        <p className="privacy"><span className="lock">🔒</span> Your training history is private to your account. We store scores and answer data so you can see progress — never to sell.</p>
      </div>
    </div>
  );
}

export function LoginPage() {
  const { login, register, user } = useApp();
  const nav = useNavigate();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [show, setShow] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) nav('/app', { replace: true }); }, [user]);

  const submit = (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    const err = mode === 'login' ? login(email, pass) : register(name, email, pass);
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
              <button type="button" className="showbtn" onClick={() => setShow((s) => !s)} aria-label="Show password">{show ? 'Hide' : 'Show'}</button>
            </div>
          </label>
          {error && <div className="error">{error}</div>}
          <button type="submit" className="btn primary full" disabled={busy}>{busy ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}</button>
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
      <p className="muted small">Local prototype: accounts are stored in this browser only. They are not connected to the live WIASTRO service.</p>
    </AuthShell>
  );
}

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  return (
    <AuthShell>
      <div className="authcard">
        <Link to="/login" className="backlink">← Back to sign in</Link>
        <h2>Forgotten your password?</h2>
        <p className="muted">Enter the email address you signed up with. We will send you a link that lets you choose a new password.</p>
        {sent ? (
          <div className="notice">
            If an account exists for <b>{email}</b>, a reset link has been prepared. Email delivery is not connected in this local copy, so no message is sent.
          </div>
        ) : (
          <form onSubmit={(e) => { e.preventDefault(); setSent(true); }}>
            <label className="field">
              <span>Email address <b>*</b></span>
              <input type="email" placeholder="Enter your email" value={email} onChange={(e) => setEmail(e.target.value)} required />
            </label>
            <button type="submit" className="btn primary full">Send reset link</button>
          </form>
        )}
        <p className="muted small">The link expires after an hour. If it does not arrive, check your spam folder, then try again.</p>
        <p className="muted small"><Link to="/reset-password">Open the reset page directly (local copy only) ›</Link></p>
      </div>
    </AuthShell>
  );
}
