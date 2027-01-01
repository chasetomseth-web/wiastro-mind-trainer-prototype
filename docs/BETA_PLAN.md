# Controlled beta launch plan — WIASTRO Mind Trainer

Status: ready-to-run plan for a small, invited beta. No beta users have been recruited and no beta data exists yet. Do not invent users, testimonials, reviews, quotes or engagement numbers. Beta feedback alone cannot approve live payments or a public launch.

Date: 1 January 2027. Payments stay **off**. This plan spends **US$0**.

## 1. Goal

Learn four things before asking the owner for public-launch approval:

1. Can invited users understand the product and finish a first workout with little or no help?
2. Do they come back for a second session in the first week and keep using it in week two?
3. Is the interface easy to use on a phone for real testers?
4. Does the Premium offer feel worth paying for once payments open?

## 2. Prerequisites (owner approval needed)

- [ ] The owner approves the beta start and the tester list.
- [ ] The GitHub Actions workflow is green for `main` and the GitHub Pages mirror deploy is green.
- [ ] Production `/api/health` shows `paymentsConfigured:false`, `paymentsEnabled:false`, `paymentsMode:"off"`.
- [ ] Production `/api/billing/config` shows `mode:"off"`.
- [ ] The owner mailbox `support@wiastro.com` is checked for beta replies and reports.
- [ ] The owner confirms who answers beta email (owner) and who triages aggregate feedback (owner + assistant).
- [ ] The owner decides how to handle the untested Safari (macOS/iOS) and Edge (Windows/macOS) risk before invites go out.

## 3. Who to invite

- 10–20 adults (18+), mixed comfort with technology and mixed experience with brain-training apps.
- Include at least two people who use a screen reader or keyboard only, and at least two who mostly use a phone.
- Exclude anyone seeking a diagnosis, treatment or medical advice. Say clearly that WiAstro is practice and in-app feedback only, not a clinical test or medical device.
- Invite by personal email only. Do not post a public sign-up link. Do not invite minors.
- Keep the list small enough for the owner to answer every message within 2 business days.

## 4. Owner-side tester tracker (outside the app)

Keep one simple spreadsheet in the owner's own workspace. Do not put personal data in the public repo. Delete the tracker after the beta closes.

Columns: tester code (`T01`…), name, email, invite date, consent date, invited wave (1 or 2), device and browser (from Day 1), setup done date, first workout date, Day 3 check-in, Day 7 check-in, Day 14 survey, open issues, status.

## 5. How to invite testers

Send invites in two waves so a blocker is caught early: wave 1 has 5–6 testers, wave 2 has the rest after 2–3 days if wave 1 has no blocker.

Plain-text invite email template:

> Subject: Invitation to try WiAstro MindTrainer for free (2-week beta)
>
> Hi [first name],
>
> I am inviting a small group of adults (18+) to try WiAstro MindTrainer. It is a daily brain-training app with short games for focus, memory and reasoning. The beta is free and runs for 2 weeks.
>
> What to expect:
> - Create your own account at https://app.wiastro.com/login?mode=register with an email address you can access.
> - You must be 18 or older. You will confirm your age and accept the Terms of Service and Privacy Policy when you register.
> - Use it 3–5 short sessions a week, about 10 minutes or less per session. The first visit takes about 15–20 minutes.
> - Optional: a 30-minute first-session call where you think out loud while you use it.
> - No payment details are needed. Payments are not open in this beta.
>
> What I will ask you:
> - A short check-in on Day 3 and Day 7, and a short survey on Day 14.
> - Tell me about bugs, confusing parts and anything that feels misleading or unsafe by replying to this email or using the in-app "Send beta feedback" link in Account settings.
>
> Your feedback will be summarized in aggregate. I will not publish your name, email or quotes without your permission. You can ask me to delete your data at any time.
>
> Reply "yes" if you want to join. I will send the start date with the link.
>
> Thanks,
> [Owner name], WiAstro MindTrainer

Notes:
- Do not include passwords, secrets or payment links in any message.
- One reminder only if there is no reply. Do not send marketing emails.

## 6. Beta schedule (two weeks)

### Before Day 1 (owner + assistant)
1. Owner confirms prerequisites in section 2 and sends the final tester list.
2. Assistant runs the read-only production health check and records it.
3. Assistant prepares the feedback log (owner workspace) and the Day 3, Day 7 and Day 14 message templates.
4. Owner sends wave 1 invites.

### Day 1–2 — first visit
Each tester:
1. Opens the beta link and registers (name, email, password, 18+ box, Terms/Privacy boxes).
2. Confirms the account email and signs in.
3. Finishes setup and the guided tours (can skip and replay them later in Account settings).
4. Starts and finishes one workout or drill from Home.
5. Opens Progress and explains what they see.

Optional 30-minute think-aloud call (first visit):
1. Register. Ask them to say what they expect.
2. Finish setup. Ask: "What do you think these questions are for?"
3. Start the first workout. Ask: "Why do you think these exercises were chosen?"
4. Finish the workout. Ask: "What do the results mean to you? What would you do next?"
5. Open Progress. Ask them to find their saved result.

Assistant checks activation on Day 2: testers who registered but did not finish setup or a first workout. Owner sends one short help offer to those testers (no pressure).

### Days 1–14 — normal use
- Testers use WiAstro 3–5 times a week for 10 minutes or less per session.
- Day 3: short check-in by email — what felt useful, what felt confusing, any bug.
- Day 7: ask them to try one starter program or take a new 12-skill practice check if due.
- Day 14: final survey and optional 15-minute call.
- Day 15: owner closes invites; assistant writes the beta report with real counts only.

## 7. How to collect feedback

Use only free tools: email, the existing in-app "Send beta feedback" link (Account settings), and the owner's spreadsheet. Do not add trackers or paid survey tools.

Channels:
1. In-app "Send beta feedback" link: opens an email to `support@wiastro.com` with a subject prefix. The user writes their own message.
2. Replies to the invite email.
3. Day 3, Day 7 and Day 14 structured questions.
4. Optional first-visit think-aloud call.

What to ask testers to include in a bug report:
- What they tried.
- What they expected to happen.
- What happened instead.
- Device, browser and rough time.
- Whether it happens again.
- Never send passwords, verification links or card details.

Day 3 check-in (3 questions):
1. What felt useful in the last few days?
2. What felt confusing or slow?
3. Did anything break or look wrong?

Day 7 check-in (3 questions):
1. Did you try a program or a new practice check? How did it go?
2. Did the daily workout feel right for you? Why or why not?
3. Any new bug or confusing part?

Day 14 final survey (6 questions):
1. What made you come back, or stop coming back?
2. Did the recommended workouts feel relevant? Why?
3. What was confusing, slow or hard to find?
4. On a scale of 1 to 7, how easy was WiAstro to use? (1 = very hard, 7 = very easy)
5. Would you pay US$7.99 per month or US$59 per year? What would make that a clear yes or no?
6. Did anything feel misleading or unsafe?

Triage categories and response targets:
- **Blocker** (stuck, cannot sign in, data loss, wrong score, privacy issue): same-day attention. Pause wider invites until fixed.
- **Safety or privacy report**: same-day attention. Record only what is needed; do not share personal details.
- **Confusion** (did not understand a step, label or result): log for the top-theme list; reply within 2 business days.
- **Polish** (layout, wording, speed): log; reply within 2 business days.
- **Feature request**: log; no promise to build.

Keep the feedback log in the owner's workspace with tester code only (for example `T04 – Day 7 – confusion – result wording`). Do not paste personal data into the public repo or docs.

## 8. What to measure

Use aggregate data from the product and the surveys. Do not add hidden tracking. Owner and assistant may read aggregate counts only. Do not put per-tester data or emails in reports.

### Usability

| Signal | Definition | Source | Target for beta |
|---|---|---|---|
| Activation | Registered testers who finish setup within 48 hours | D1 `users` and `user_data` aggregate count | At least 8 of 12 active testers |
| First workout | Testers who finish one workout within 48 hours of registering | `user_data` aggregate count | At least 8 of 12 |
| Task success | Testers who can register, finish setup, finish a drill and find their result with no help | Day 1 observation and survey | At least 80% |
| Comprehension | Testers who can explain why their daily workout was chosen | Day 1 call or Day 3 reply | At least 70% |
| Ease rating | Average score on the 1–7 ease question | Day 14 survey | Average 5 or higher |
| Confusion themes | Number of distinct confusion themes and how many testers raised each | Feedback log | Top two themes documented |
| Open blocker bugs | Open blocker issues at Day 14 | Feedback log | 0 |

### Engagement

| Signal | Definition | Source | Target for beta |
|---|---|---|---|
| Second-day return | Testers with a session on a second day in week 1 | `sessions` aggregate count | At least half of active testers |
| Day 7 return | Testers with at least one session on Day 6–8 | `sessions` aggregate count | At least 40% |
| Sessions per active tester | Completed sessions ÷ active testers over 14 days | `sessions` aggregate count | At least 5 over 14 days |
| Workout completion rate | Completed workouts ÷ started workouts | `user_data` workout records | At least 70% |
| Program or assessment use | Testers who start a program or take a new 12-skill practice check | `user_data` aggregate count | At least half |
| Subscription interest | Count of "yes", "maybe", "no" answers and reasons from the Day 14 question | Survey only | Reported, not a target |

Note: small numbers (10–20 testers) mean percentages are rough. Report raw counts and percentages together, for example "8 of 14 testers (57%)". Do not claim statistical proof.

## 9. Exit criteria for the beta

The beta is complete when:
- No blocker bugs are open.
- At least 8 of 12 active testers finished a first workout within 48 hours, or the gap is documented with reasons.
- At least half of active testers returned on a second day in week 1, or the gap is documented with reasons.
- Most testers can explain why their daily workout was chosen, or the gap is documented.
- The top two confusion themes and all bugs are listed with a fix or a reason to wait.
- The beta report is written with real aggregate counts and anonymized quotes only where permission was given.
- The owner decides: open public launch, extend the free beta, or stop.

Payments and public launch stay blocked until the owner gives separate written approvals. Beta results alone do not approve live payments.

## 10. After the beta

1. Write a beta report in `docs/phase11-evidence/` with dates, tester count, raw counts, targets met or missed, top themes, bugs and actions. No invented numbers. No emails or names.
2. Fix blocker bugs and the top two confusion themes with tests. Any production change needs the normal test and deploy routine plus owner approval.
3. Delete tester tracker and any feedback with personal data within 30 days after the beta closes, unless a tester asks for support records to be kept. Delete tester accounts on request.
4. Update `LAUNCH_READINESS.md`, Gate 8 status and the owner checklist.
5. Ask the owner for the next written decision: public launch, longer beta, or stop. Keep payments off unless separately approved.

## 11. Risks and controls

| Risk | Control |
|---|---|
| A serious bug blocks testers | Invite in two waves; pause invites on any blocker; fix with tests before wider invites. |
| Low response or drop-off | Keep the ask small (10 minutes a day); one reminder; report the real drop-off instead of hiding it. |
| Privacy complaint | Stop invites, delete or correct data on request, tell the owner same day, record only aggregate facts. |
| Tester asks to pay | Explain payments are not open; record interest in the survey only; never take payment outside Stripe. |
| Untested Safari/Edge | Record the risk; ask testers to report device and browser; add a Safari/Edge check if a tester has that device. |
| Confusing results as medical advice | Keep the in-app disclaimer; testers who seek diagnosis are excluded; remind testers it is practice feedback only. |
| Cost | Use only email, the app and a spreadsheet. No paid tools, ads, incentives or testing services without owner approval. |

## 12. What is not in place yet

- No in-app survey form or embedded feedback box. Feedback uses the "Send beta feedback" email link and email replies.
- No automated click tracking for recommendation engagement or subscription interest. These come from questionnaires and observation.
- No beta invite system, coupon codes or trial period in the app.
- No dedicated beta status page. The owner answers by email.
