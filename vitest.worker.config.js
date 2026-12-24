import { defineConfig } from 'vitest/config';
import { cloudflareTest, readD1Migrations } from '@cloudflare/vitest-plugin';

// Backend tests run inside a real Workers runtime (workerd) against a real D1 database.
const migrations = await readD1Migrations('./worker/migrations');

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: './worker/wrangler.toml' },
      miniflare: { bindings: { TEST_MIGRATIONS: migrations } },
    }),
  ],
  test: {
    include: ['worker/test/**/*.test.js'],
    setupFiles: ['./worker/test/setup.js'],
  },
});
