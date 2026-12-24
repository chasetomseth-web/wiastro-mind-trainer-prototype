// Runs the Playwright test suite. In sandboxes where the browser's shared
// libraries were extracted to /tmp/pwlibs (no root to apt-get install them),
// this adds those folders to LD_LIBRARY_PATH before starting Playwright.
// On CI, `npx playwright install --with-deps chromium` installs them normally
// and this script just passes through.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function findLibDirs(root, out = []) {
  try {
    if (!statSync(root).isDirectory()) return out;
  } catch (e) { return out; }
  const files = readdirSync(root);
  if (files.some((f) => f.includes('.so'))) out.push(root);
  for (const f of files) {
    if (f === 'share' || f === 'doc' || f === 'man' || f === 'include') continue;
    const p = join(root, f);
    try { if (statSync(p).isDirectory()) findLibDirs(p, out); } catch (e) { /* ignore */ }
  }
  return out;
}

const env = { ...process.env };
const extraRoot = process.env.PLAYWRIGHT_LIB_PATH || '/tmp/pwlibs';
if (existsSync(extraRoot) && process.platform === 'linux') {
  const dirs = findLibDirs(extraRoot);
  if (dirs.length) env.LD_LIBRARY_PATH = [dirs.join(':'), env.LD_LIBRARY_PATH || ''].filter(Boolean).join(':');
  if (!env.FONTCONFIG_FILE && existsSync('/tmp/pwfonts/fonts.conf')) env.FONTCONFIG_FILE = '/tmp/pwfonts/fonts.conf';
}

const args = process.argv.slice(2);
const child = spawn('npx', ['playwright', 'test', ...args], { stdio: 'inherit', env, shell: process.platform === 'win32' });
child.on('exit', (code) => process.exit(code === null ? 1 : code));
child.on('error', (err) => { console.error(err); process.exit(1); });
