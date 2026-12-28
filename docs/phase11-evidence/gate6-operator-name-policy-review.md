# WiAstro MindTrainer — Gate 6 operator-name policy review

Prepared: 28 December 2026  
Status: **Proposed policy edits for owner review. Not applied and not published.**  
Companion files: `reviewer-pack.md`, `gate6-owner-decision-review.md`, `gate6-reviewer-outreach.md`, `gate6-operator-name-policy.patch`.  
Scope limit: The live app, public policies, production, payments and backups were not changed. No lawyer has reviewed this wording.

## 1. Owner-confirmed operator details (O2)

| Field | Confirmed value |
|---|---|
| Legal entity | Fitness Boise LLC |
| DBA | Wiastro |
| Business address | 9169 W State St, Garden City, ID 83714, United States |
| Contact | support@wiastro.com |
| Wording standard | **Fitness Boise LLC d/b/a Wiastro** |

**Wording rule:** Use "Fitness Boise LLC d/b/a Wiastro" for the operator (contracting party). Keep "WiAstro Mind Trainer" and "WiAstro" for the product and service names. Keep the website `https://wiastro.com/` unchanged.

## 2. Proposed edits in `src/LegalPages.jsx`

These are the only live policy strings that use the former operator wording. The exact changes are in `gate6-operator-name-policy.patch` (not applied).

| Line | Location | Current text (former wording) | Proposed text |
|---|---|---|---|
| 11 | Shared address block (`ADDRESS_LINES[0]`) | `Fitness Boise — DBA WiAstro Mind Trainer` | `Fitness Boise LLC d/b/a Wiastro` |
| 52 | Shared page header note | `Operated by Fitness Boise, doing business as WiAstro Mind Trainer.` | `Operated by Fitness Boise LLC d/b/a Wiastro.` |
| 57 | Shared general legal contact block | `<b>Fitness Boise</b><br />Doing business as <b>WiAstro Mind Trainer</b><br />` | `<b>Fitness Boise LLC d/b/a Wiastro</b><br />` |
| 119 | Terms 1.1 Agreement | `...operated by Fitness Boise, doing business as WiAstro Mind Trainer.` | `...operated by Fitness Boise LLC d/b/a Wiastro.` |
| 185 | Terms 1.6 Intellectual Property | `...owned by or licensed to Fitness Boise.` | `...owned by or licensed to Fitness Boise LLC d/b/a Wiastro.` |
| 206 | Terms 1.7 User-Generated Content (free members) | `...assigns to Fitness Boise all transferable ownership rights...` | `...assigns to Fitness Boise LLC d/b/a Wiastro all transferable ownership rights...` |
| 212 | Terms 1.7 User-Generated Content (Premium licence) | `...grant Fitness Boise a worldwide, non-exclusive...` | `...grant Fitness Boise LLC d/b/a Wiastro a worldwide, non-exclusive...` |
| 288 | Terms 1.11 Moderation Decisions and Appeals | `Fitness Boise will make the final decision on appeals...` | `Fitness Boise LLC d/b/a Wiastro will make the final decision on appeals...` |
| 360 | Terms 1.18 Limitation of Liability | `...Fitness Boise will not be liable for indirect...` | `...Fitness Boise LLC d/b/a Wiastro will not be liable for indirect...` |
| 374 | Terms 1.19 Indemnification | `...indemnify Fitness Boise for its own negligence...` | `...indemnify Fitness Boise LLC d/b/a Wiastro for its own negligence...` |
| 403 | Privacy 2.1 Introduction | `Fitness Boise, doing business as WiAstro Mind Trainer ("WiAstro," ...), respects your privacy.` | `Fitness Boise LLC d/b/a Wiastro ("WiAstro," ...), respects your privacy.` |
| 525 | Privacy 2.6 User-Generated Content | `...assigned to Fitness Boise to the extent permitted by law.` | `...assigned to Fitness Boise LLC d/b/a Wiastro to the extent permitted by law.` |
| 526 | Privacy 2.6 User-Generated Content | `...subject to the license granted to Fitness Boise.` | `...subject to the license granted to Fitness Boise LLC d/b/a Wiastro.` |
| 728 | Disclaimer 3.8 Contact | `<b>Fitness Boise — DBA WiAstro Mind Trainer</b>` | `<b>Fitness Boise LLC d/b/a Wiastro</b>` |
| 827 | Subscription & Billing Policy 4.10 Contact | `<b>Fitness Boise — DBA WiAstro Mind Trainer</b>` | `<b>Fitness Boise LLC d/b/a Wiastro</b>` |
| 906 | Cookie Policy 5.9 Contact | `<b>Fitness Boise — DBA WiAstro Mind Trainer</b>` | `<b>Fitness Boise LLC d/b/a Wiastro</b>` |
| 946 | Children's Privacy Policy 6.5 Contact | `<b>Fitness Boise — DBA WiAstro Mind Trainer</b>` | `<b>Fitness Boise LLC d/b/a Wiastro</b>` |
| 1032 | Account Deletion Policy 7.9 Contact | `<b>Fitness Boise — DBA WiAstro Mind Trainer</b>` | `<b>Fitness Boise LLC d/b/a Wiastro</b>` |
| 1043 | Accessibility Statement 8.1 Our Commitment | `Fitness Boise, doing business as WiAstro Mind Trainer, is committed...` | `Fitness Boise LLC d/b/a Wiastro is committed...` |
| 1136 | Contact & Support page | `WiAstro Mind Trainer is operated by Fitness Boise, doing business as WiAstro Mind Trainer.` | `WiAstro Mind Trainer is operated by Fitness Boise LLC d/b/a Wiastro.` |

**Note:** contact-block sections are line 728 (Disclaimer 3.8), 827 (Subscription & Billing 4.10), 906 (Cookie 5.9), 946 (Children's Privacy 6.5) and 1032 (Account Deletion 7.9). Confirm labels at apply time if lines shift.

## 3. Other references found in the repository

| File | Line(s) | Reference | Disposition |
|---|---|---|---|
| `src/legal.test.js` | 63 | Expects page HTML to contain `Fitness Boise` | Still passes with the new wording because the new text contains `Fitness Boise`. Recommended when the patch is applied: change the check to `Fitness Boise LLC d/b/a Wiastro`. Not changed now. |
| `LEGAL_REVIEW.md` | 7, 63 | Says operator is Fitness Boise, doing business as WiAstro Mind Trainer; open item about registration details | Update with the confirmed entity when the policy patch is applied. Not changed now. |
| `docs/PHASE9_POLICY_COMPLIANCE.md` | 84 | Record that free-member content is assigned to Fitness Boise | Internal compliance record of the policy text. Add a note when the patch is applied. Not changed now. |
| `docs/PHASE8_FINAL_RELEASE_REPORT.md` | 26, 72 | Historical record of the December 25 operator facts and live check | Historical release record. No change. |
| `DEPLOY.md` | 401 | Historical record of the live Terms check | Historical deploy record. No change. |
| `docs/phase11-evidence/reviewer-pack.md` | 6, 96, 416; source index | Operator line and O2 row | Updated now to the confirmed identity, with a note that the public policy pages are not yet updated. Text quoted from current policy pages (for example lines 99, 100, 306) stays as a finding about current text. |
| `docs/phase11-evidence/gate6-owner-decision-review.md` | O2 rows, sections 3 and 4 | O2 answers and launch blockers | Updated now to the confirmed identity. |
| `docs/phase11-evidence/gate6-reviewer-outreach.md` | none | Uses product name only | No operator reference. No change. |

No other file in the repository contains the former operator name. Product-name uses of "WiAstro Mind Trainer" and "WiAstro MindTrainer" are unchanged.

## 4. What happens when the owner approves the policy changes

1. Review and apply `gate6-operator-name-policy.patch` in a later approved change.
2. Update `UPDATED` in `src/LegalPages.jsx` to the publication date (currently `December 26, 2026`). Decide whether users must re-accept the Terms and Privacy Policy.
3. Strengthen the operator check in `src/legal.test.js` to `Fitness Boise LLC d/b/a Wiastro`.
4. Run the legal tests and confirm all nine legal routes show the new operator wording.
5. Update `LEGAL_REVIEW.md` and `docs/PHASE9_POLICY_COMPLIANCE.md`.
6. Deploy only in a later approved gate. Do not publish from Gate 6.

## 5. Not done

- No change to `src/LegalPages.jsx`, the live app or production.
- No change to payment settings or backup settings (`BACKUP_ENABLED` remains `false`).
- No legal approval exists for this or any policy wording.

**End of operator-name policy review.**
