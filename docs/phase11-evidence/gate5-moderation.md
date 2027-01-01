# WiAstro MindTrainer — Gate 5 moderation and age-assurance record

Date: 31 December 2026. Status: **closed.** The production admin role was set with owner approval, and the live moderation test passed. No deploy was made. Payments stay off.

## Owner decisions

- **Initial administrator:** `wiastromindtrainer@gmail.com`.
- **Initial moderator:** the owner of WiAstro (Fitness Boise LLC d/b/a Wiastro). No other moderator is named.
- **Moderation contact:** `support@wiastro.com`.
- **No additional moderator hiring is authorized.**
- **Age assurance:** 18+ self-attestation. The sign-up UI says age is self-reported and not an identity check. No ID, date of birth or selfie is collected.
- **Moderation reports:** acknowledge within **2 business days**.
- **Underage accounts:** review reports and restrict access as set out below.

## Production setup (31 December 2026)

The owner gave explicit approval for the production account change and the live moderation test.

- Production D1 had 0 accounts before this step. The owner account `wiastromindtrainer@gmail.com` was registered through the production API, then set to `role = 'admin'` with the SQL in `DEPLOY.md`.
- The account was registered under the current production policy version `2026-12-26` and `age_method = self_attestation`. Source policies dated `2026-12-31` are not deployed yet.
- The account was registered with a random password that was not recorded or shared. The owner must verify the email (verification email sent; `ops_events` shows `email` / `verify` / `sent`) and set a password with **Forgot password** on `https://app.wiastro.com`.
- No shared login was created.

## Live moderation test results

All **28 checks passed** on the production Worker.

- Admin endpoints: `GET /api/admin/ops` returned 200. `GET /api/admin/users` returned 200 and showed the owner account with role `admin`.
- Four throwaway accounts were registered with plus-addresses of the owner inbox (one author, three reporters).
- The author created a post. Two reports returned 201 and the post stayed visible. A third report returned 201 and the post was auto-hidden from the feed.
- Admin queue `GET /api/admin/moderation?status=open` returned the 3 open reports.
- Admin `remove_content` returned 200 and resolved the report. Two duplicate reports were dismissed (200 each). The reporter saw status `resolved`, and the post was gone from the feed and the author's public profile.
- Admin `restrict_user` returned 200 and set `communitySuspended: true`. The restricted author got 403 with code `community_suspended` and the message to appeal to `support@wiastro.com`. Admin `unrestrict_user` returned 200.
- `GET /api/admin/moderation/actions` returned the action history. D1 `moderation_actions` has 5 rows with opaque ids only.
- Moderation notices: `ops_events` shows 2 rows for `email` / `moderation` / `sent` (content removed and posting restricted).

## Cleanup and final production state

- All 4 throwaway accounts were deleted through `DELETE /api/account` (200 each).
- Final D1 counts: 1 user (the owner, `admin`, active, age confirmed), 0 profiles, 0 posts, 0 comments, 0 reports, 1 active session and 5 retained `moderation_actions` rows.
- Final `/api/health`: `{"ok":true,"env":"production","emailConfigured":true,"paymentsConfigured":false,"paymentsEnabled":false,"paymentsMode":"off"}`.
- Payments stayed disabled. No deploy was made.

## Underage-account report process

1. **Receive.** An underage report comes to `support@wiastro.com` or through an in-app report. Treat it as urgent.
2. **Acknowledge.** Reply within 2 business days to confirm receipt. Do not ask a minor for a government ID or photo.
3. **Check.** The moderator reviews the account and the report details with the admin tools (`GET /api/admin/users`, admin dashboard at `/app/moderation`). Use only the information needed for the decision.
4. **Restrict.** If the report is credible, restrict community posting or suspend the account. Suspension blocks login, revokes sessions and hides the user's public content. Remove any content that breaks the Community Standards.
5. **Close the account when appropriate.** Tell the account holder (or a parent or guardian who contacts support) that the service is for adults aged 18 and older. Explain the account deletion route (`/data-requests` or account settings). Delete the account when the report is confirmed or when the person asks for deletion.
6. **Record.** Log the decision and reason in `moderation_actions` with opaque identifiers only. Do not copy report details or emails into public docs.
7. **Escalate when unsure.** If the report involves a child under 13, a legal request, or unclear facts, pause and get legal advice before deleting or sharing any data.
8. **Appeal.** Tell the person how to appeal to `support@wiastro.com`. The policy appeal window is 30 days.

## Gate 5 status

| Gate 5 item | Status |
|---|---|
| Named administrator and moderator | **Done:** owner account is `admin`; owner is initial moderator. No additional hiring authorized. |
| Moderation contact | **Done:** `support@wiastro.com`. |
| Age assurance decision | **Done:** 18+ self-attestation with clear disclosure. Lawyer review stays open under Gate 6. |
| Report acknowledgement target | **Done:** acknowledge within 2 business days. Policy appeal reply aim stays 30 days. |
| Underage-account process | **Done:** documented above and in `docs/RUNBOOK.md`. |
| Production admin promotion and live test | **Done 31 Dec 2026:** role set; admin endpoints and 28-check moderation flow passed; throwaway accounts deleted. |

## Owner follow-up

- Verify the email address from the verification message.
- Use **Forgot password** to set a password you control.
- After the next app deploy updates policy versions to `2026-12-31`, accept the current policies when the app asks.

## Limits

- This is an internal owner decision and test record. It is not legal advice or a lawyer's approval of the age-assurance posture.
- No deploy was made. Live payments stay off.
