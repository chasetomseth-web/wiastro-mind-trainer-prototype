import React from 'react';

// Centred brand loader shown while the account or the authenticated app bundle loads.
export default function Loading() {
  return (
    <div className="app-loading" role="status" aria-live="polite">
      <div className="app-loading-card">
        <img className="logoimg big" src={`${import.meta.env.BASE_URL}logo.webp`} alt="Wiastro MindTrainer logo" />
        <div className="app-loading-brand">WiAstro <em>MindTrainer</em></div>
        <div className="app-loading-ring" aria-hidden="true" />
        <p className="muted">Loading your account…</p>
      </div>
    </div>
  );
}
