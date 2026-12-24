import { execSync } from 'node:child_process';

// Each test run creates several accounts against the local Worker. Clear the
// local rate limit counts so repeated local runs start from a clean state.
// (CI starts from a fresh local D1 database anyway.)
export default async function globalSetup() {
  try {
    execSync('npx wrangler d1 execute wiastro-dev -c worker/wrangler.toml --local --command "DELETE FROM rate_limits"', {
      cwd: process.cwd(),
      stdio: 'ignore',
      timeout: 60_000,
    });
  } catch (e) {
    console.warn('[e2e] Could not clear local rate limits before the run:', e.message);
  }
}
