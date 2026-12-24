# Controlled beta plan — WIASTRO Mind Trainer

Status: draft plan for a small, invited beta. No beta users have been recruited and no beta data exists yet. Do not invent users, testimonials, reviews or engagement numbers.

## 1. Goal

Learn three things before taking payments:

1. Do invited users understand the product and finish a first workout without help?
2. Do they come back for a second and third session in the first two weeks?
3. Does the Premium offer feel worth paying for once payments open?

## 2. Who to invite

- 10–20 adults (18+), mixed comfort with technology, mixed experience with brain-training apps.
- Include at least two people who use a screen reader or keyboard only, and at least two who mostly use a phone.
- Exclude anyone seeking a diagnosis or treatment for a medical condition. Tell them WIASTRO is practice and in-app measurement only.
- Invite by email with a short plain-English note and the beta link. Do not use public sign-up yet.

## 3. Beta setup

- Use the production site only after the Phase 5 deployment is verified. Payments stay disabled, so every beta account is on the free plan unless manually granted Premium for the Premium-feedback test (label it as a test grant and remove it afterward).
- Ask each tester to create their own account with a real mailbox they can access, so verification and reset links work.
- Keep a simple owner-side list of tester emails, invite date and consent, stored outside the app. Delete it after the beta.
- No advertising trackers are loaded. Client error reports are already sanitized (no emails or tokens).

## 4. What to measure (privacy-conscious)

Use only data the product already stores, plus a short feedback form. Do not add hidden tracking.

| Signal | How to read it | Where |
|---|---|---|
| Registration completed | Unique new accounts from invited emails | D1 `users` count during beta (owner query only) |
| Setup completed | Accounts with `data.setup.done = true` | `user_data` |
| First workout completed | First `workouts` record with status `completed` per account | `user_data` (owner query only, aggregate counts) |
| Session completion | Completed sessions ÷ started sessions | `sessions` vs active workout records |
| Workout abandonment | Active workout left unfinished at end of day, or `partial` history records | `user_data` |
| Assessment completion | Accounts with `fitTest` saved, and before/after completion of a program | `user_data` |
| Recommendation engagement | Daily workout started from Home/Workouts after viewing "Why this set"; compare next day return | Manual observation + user questionnaire; no click tracker yet |
| Subscription interest | Short question in the feedback form: "Would you pay $7.99/month or $59/year? Why or why not?" | Feedback form responses only |
| Comprehension | Can the tester explain what the daily set is for? | Interview / feedback form |

Owner queries must return aggregate counts only and must not be pasted into public docs or tickets. Delete per-tester data when a tester asks.

## 5. Feedback and bug reporting

- In-app: Account → "Send beta feedback" opens an email to `support@wiastro.com` with a subject prefix. The user writes their own message. No form data is stored by the app.
- Ask testers to include: what they tried, what they expected, what happened, device/browser, and whether it happens again. Never send passwords or card details.
- Triage feedback into: blocker (stuck, data loss, wrong score), confusion (did not understand), polish (looks or feels rough), feature request. Keep a simple table in the owner's own workspace.
- Safety or privacy reports get same-day attention. A login or data problem pauses wider invites until fixed.

## 6. Beta script (two weeks)

**Day 0 — first visit (30 minutes, think aloud):**
1. Open the beta link and register.
2. Complete setup and say out loud what the questions are for.
3. Take or skip the baseline check.
4. Start the first personalized workout. Before starting, ask: "Why do you think these exercises were chosen?"
5. Finish the workout. Ask: "What do the results mean to you? What would you do next?"
6. Open Analytics and explain what they see.

**Days 1–14 — normal use:**
- Ask for 3–5 short sessions a week, 10 minutes or less.
- Day 3: one short check-in (3 questions: what felt useful, what felt confusing, any bug).
- Day 7: ask them to try one program or the baseline retake if due.
- Day 14: final questionnaire and a 15-minute call if they agree.

**Final questionnaire (keep it short):**
1. What made you come back, or stop coming back?
2. Did the recommendations feel relevant? Why?
3. What was confusing or slow?
4. Would you pay $7.99/month or $59/year? What would make that a clear yes or no?
5. Anything that felt misleading or unsafe?

## 7. Exit criteria for moving to paid launch

- No open blocker bugs from beta testers.
- At least 8 of 12 active testers complete a first workout within 48 hours of registering.
- At least half of active testers return on a second day in week one.
- Most testers can explain the reason for their daily workout without prompting.
- Payment and legal approvals are complete. Beta feedback alone cannot approve live payments.

## 8. After the beta

- Summarize real counts and quotes (with permission, anonymized) in a beta report. Never make up numbers.
- Fix blockers and the top two confusion themes, or document why they wait.
- Delete tester feedback that contains personal data when the beta closes, unless a tester asks to keep it for support.
- Decide with the owner whether to open paid sign-up, extend the free beta, or stop.

## 9. What is not in place yet

- No in-app feedback form or survey tool. Feedback uses email only.
- No automated click tracking for recommendation engagement or subscription interest. Those are collected by questionnaire and manual observation.
- No beta invite system, coupon codes or trial period in the app.
