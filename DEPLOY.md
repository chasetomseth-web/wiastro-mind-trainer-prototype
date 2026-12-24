# WIASTRO Mind Trainer backend — deploy and operate

The API is a Cloudflare Worker with a D1 database. The app is the existing React/Vite
frontend on Cloudflare Pages. Progress and accounts are stored in D1.

## Environments

| Environment | Worker | Database | Frontend |
|---|---|---|---|
| dev (local) | `wrangler dev -c worker/wrangler.toml` on port 8787 | local D1 (`.wrangler/state`) | `npm run dev` on port 3000; Vite proxies `/api` to port 8787 |
| dev (remote) | `wiastro-api.chasetomseth.workers.dev` (config top level) | `wiastro-dev` (`b5c0d8f8-1aed-47f6-8adb-082d53996761`) | `preview.wiastro-mind-trainer.pages.dev` (built with `VITE_API_URL`) |
| production | `wiastro-api-prod` | `wiastro-production` (`241bd772-62fc-4dff-9887-e315274d639b`) | `app.wiastro.com` — **not deployed yet** |

Production is prepared but not deployed. Do not deploy it without the owner's approval.

## First-time setup (already done for dev and production)

1. Databases created:
   `wrangler d1 create wiastro-dev` and `wrangler d1 create wiastro-production`.
   IDs are written in `worker/wrangler.toml`.
2. Schema applied to dev: `npm run db:migrate:dev:remote`.
3. Dev Worker deployed: `npm run api:deploy:dev`.
4. Dev preview frontend built with `VITE_API_URL=https://wiastro-api.chasetomseth.workers.dev npm run build`
   and published to the Pages `preview` branch.

## Local development

```sh
# Terminal 1: API on http://127.0.0.1:8787 with a local D1 database
npm run db:migrate:dev        # apply schema locally (once)
npm run api:dev

# Terminal 2: frontend on http://localhost:3000 (proxies /api to 8787)
npm run dev
```

Local sign-in, email verification and password reset work without an email provider:
the API logs the message and returns a `devVerifyLink` / `devResetLink`. The app shows
that link in the UI in development mode only (`ENVIRONMENT=dev`).

## Tests

```sh
npm test          # both suites
npm run test:api  # 31 tests: real Worker + D1 in workerd (vitest plugin)
npm run test:web  # 14 tests: API client and local-progress migration
```

## Email (needed for production)

Email is sent with Resend. Without `RESEND_API_KEY` the Worker only logs the message.

```sh
npx wrangler secret put RESEND_API_KEY -c worker/wrangler.toml --env production
```

Then set the sender in `worker/wrangler.toml` (`EMAIL_FROM`) to an address on a domain
verified in Resend (for example `WIASTRO <support@wiastro.com>`). The Resend DNS records
are already in the wiastro.com zone.

## Production release (needs owner approval)

```sh
# 1. Apply the schema to the production database
npm run db:migrate:prod

# 2. Set the email secret (see above), then deploy the API
npm run api:deploy:prod

# 3. Build the frontend against the production API and deploy Pages
VITE_API_URL=https://wiastro-api-prod.<your-subdomain>.workers.dev npm run build
npx wrangler pages deploy dist --project-name wiastro-mind-trainer --branch main
```

After the Worker custom domain or route `api.wiastro.com` is available on the same zone as
the site, the frontend can be built with no `VITE_API_URL` and the session cookie
(same-site) is used instead of the bearer token.

## Making an administrator

There are no built-in accounts. The first user registers normally, then the owner
promotes that account with SQL:

```sh
npx wrangler d1 execute wiastro-production -c worker/wrangler.toml --env production --remote \
  --command "UPDATE users SET role = 'admin' WHERE email = 'you@example.com'"
```

Use `wiastro-dev` (no `--env`) for the dev database. Admins can list users and set
`role` / `plan` through `GET /api/admin/users` and `PATCH /api/admin/users/:id`.

## API routes

All under `/api`. JSON in and out. A session is an HttpOnly cookie, or
`Authorization: Bearer <token>` for a frontend on another site.

| Method | Path | Use |
|---|---|---|
| GET | `/health` | database check |
| POST | `/auth/register` | create an account, start a session, send a verification email |
| POST | `/auth/login` | start a session |
| POST | `/auth/logout` | end the session |
| GET | `/auth/me` | current account or `{ user: null }` |
| POST | `/auth/verify-email` | confirm an address with the emailed token |
| POST | `/auth/resend-verification` | send a new verification link (signed in) |
| POST | `/auth/forgot-password` | send a reset link; same reply for unknown emails |
| POST | `/auth/reset-password` | set a new password; signs out all sessions |
| PATCH | `/account` | change the display name |
| POST | `/account/password` | change the password; signs out other sessions |
| DELETE | `/account` | delete the account and all its data (password required) |
| GET | `/account/export` | download a JSON file of the account and progress |
| GET | `/data` | read progress with its version |
| PUT | `/data` | save progress; `409` with the server copy if the version is old |
| POST | `/data/import-local` | move old browser progress in, once, when the account is empty |
| GET | `/admin/users` | list accounts (admin) |
| PATCH | `/admin/users/:id` | set role or plan (admin) |

## Database structure

Migration: `worker/migrations/0001_init.sql`.

| Table | Columns | Notes |
|---|---|---|
| `users` | id, email (unique), name, password_hash, role (`user`/`admin`), plan (`free`/`premium`), email_verified, created_at, updated_at | Password is PBKDF2-SHA256, 100,000 iterations, 16-byte salt (the Workers maximum) |
| `sessions` | token_hash (PK), user_id, created_at, expires_at, user_agent | Token is random, only its SHA-256 hash is stored; 30-day expiry |
| `email_tokens` | token_hash (PK), user_id, kind (`verify`/`reset`), created_at, expires_at, used_at | Verify link 24 h, reset link 30 min, single use |
| `user_data` | user_id (PK), data (JSON text), version, updated_at | One progress document per user; 1.5 MB limit |
| `rate_limits` | key (PK), count, reset_at | Per-address limits on register, login, reset and verify |

## Moving progress from the old browser-only copy

On sign-in, if the cloud account has no progress and the browser holds old progress for
that email (`localStorage` key `wiastro_data_v1:<email>`), the app uploads it once
(`POST /api/data/import-local`). Existing old *passwords* cannot move because the old
copy did not store them securely; those players register again with the same email and
their progress follows.
