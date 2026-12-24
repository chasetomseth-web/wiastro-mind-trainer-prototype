# WIASTRO free and Premium feature matrix

Last updated: 24 December 2026.

This document defines what a free account gets and what Premium adds. Every
Premium item below is implemented in the app. Card payments are implemented in
the API but are **closed** until Stripe credentials and prices are approved and
`PAYMENTS_ENABLED=true` is set. No one can be charged today.

## Matrix

| Feature | Free | Premium | Where it is enforced |
|---|---|---|---|
| All 126 exercises and 16 game types, adaptive levels, scores, personal bests | Yes | Yes | Open to all accounts |
| Daily workouts and plan workouts | Up to 10 minutes (3–10) | Up to 45 minutes (3–45) | Client slider cap and workout builder clamp; server plan is the source of truth for Premium |
| Training programs | 2 starter programs: Memory Foundations, Focus Reset | All 12 programs, including all assessments and before/after comparisons | Client gate + Worker rejects a free account that adds a new premium program key in `PUT /api/data` or `POST /api/data/import-local` with HTTP 402 `premium_required`. Existing premium progress is grandfathered after a downgrade. |
| Progress, history, challenges, trophies, lessons, memory decks, two-week analytics, data export, account deletion | Yes | Yes | Open to all accounts |
| Advanced analytics: 28-day accuracy window, change vs earlier 14 days, full skill breakdown weakest first, data-based next steps | No | Yes | Worker `GET /api/premium/insights` returns 403 `premium_required` for free accounts. The server calculates the numbers from the user's saved sessions. |
| Rule-based coach | No | Yes | Client gate on the server-issued plan. The coach reads saved data in the browser. It is rule-based, not an AI coach. |
| Email verification, password reset, optional daily training reminders | Yes | Yes | Reminders are opt-in for any verified account. |

## How the plan is set

- The Worker stores `users.plan` (`free` or `premium`) and returns it from
  `/api/auth/me` and `/api/billing/status`. The client reads the plan; it cannot
  grant itself Premium.
- A Stripe subscription webhook sets `plan` to `premium` for `active` and
  `trialing` statuses. `past_due` keeps Premium during the retry grace period
  with status `past_due`. `canceled`, `unpaid`, `incomplete_expired`, `paused`
  and `incomplete` set `plan` back to `free`. `cancel_at_period_end=true` keeps
  Premium until Stripe sends the final cancellation.
- Admins count as Premium. The WIASTRO team can set any account's plan manually
  with `PATCH /api/admin/users/:id`; manual Premium has no Stripe subscription.

## Upgrade prompts

- Upgrade prompts appear on the Premium page, the Account page, locked program
  pages, the Workouts program list and the Analytics page.
- Prompts never appear inside an active game, workout or assessment, and they
  never block finishing a session or saving progress.
- Every prompt states the real price only when checkout is open. While payments
  are closed, buttons are disabled and labelled "Payments not open yet".

## What is not sold or claimed

- No AI coach is advertised or sold. The coach is labelled rule-based.
- No global leaderboards, friends, IQ gain, brain-age reduction, dementia
  prevention or medical benefit are advertised. See `SCORING.md` and the
  brain-training disclaimer page.

## Stripe configuration (summary)

See `docs/STRIPE_SETUP.md` for the full steps. Required Worker secrets/vars:
`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTHLY`,
`STRIPE_PRICE_YEARLY`, then `PAYMENTS_ENABLED=true` to open checkouts and
`ALLOW_LIVE_PAYMENTS=true` only after approval. A live key without
`ALLOW_LIVE_PAYMENTS=true` is blocked (`mode: live-blocked`).

Pricing: $7.99 USD per month and $59 USD per year (about $4.92 per month).
The Stripe prices must match the display prices in `worker/src/stripe.js`.
