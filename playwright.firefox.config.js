import base from './playwright.config.js';
import { devices } from '@playwright/test';

// Local cross-browser run (Firefox) against the same local Worker + Vite stack.
// Used by the Phase 7 cross-browser check:
//   node e2e/run-firefox.mjs e2e/landing.spec.js e2e/accounts.spec.js e2e/layout.spec.js e2e/accessibility.spec.js
// CI installs Firefox and runs selected critical specs with e2e/run-firefox.mjs;
// the full default suite stays on Chromium desktop + mobile.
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
