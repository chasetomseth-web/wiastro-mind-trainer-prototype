import base from './playwright.config.js';
import { devices } from '@playwright/test';

// Local cross-browser run (Firefox) against the same local Worker + Vite stack.
// Used by the Phase 7 cross-browser check:
//   node e2e/run-firefox.mjs e2e/landing.spec.js e2e/accounts.spec.js e2e/layout.spec.js e2e/accessibility.spec.js
// Firefox is not part of the default CI gate (CI installs Chromium only).
export default {
  ...base,
  projects: [
    {
      name: 'desktop-firefox',
      use: { ...devices['Desktop Firefox'], viewport: { width: 1440, height: 900 } },
    },
  ],
  reporter: [['list']],
};
