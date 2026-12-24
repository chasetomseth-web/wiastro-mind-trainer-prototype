import { env, applyD1Migrations } from 'cloudflare:test';

// Each test file gets a fresh database. Tests clear tables in beforeEach.
await applyD1Migrations(env.DB, env.TEST_MIGRATIONS);
