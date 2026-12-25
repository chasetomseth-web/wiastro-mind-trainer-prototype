// Runs selected Playwright specs in Firefox against the local stack.
// Same shared-library handling as e2e/run.mjs.
import { spawn } from 'node:child_process';
import { existsSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

function findLibDirs(root, out = []) {
  try { if (!statSync(root).isDirectory()) return out; } catch (e) { return out; }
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

const specs = process.argv.slice(2);
if (!specs.length) {
  console.error('Pass one or more spec files, for example: e2e/accounts.spec.js');
  process.exit(2);
}
const child = spawn('npx', ['playwright', 'test', '-c', 'playwright.firefox.config.js', ...specs], { stdio: 'inherit', env });
child.on('exit', (code) => process.exit(code === null ? 1 : code));
child.on('error', (err) => { console.error(err); process.exit(1); });
