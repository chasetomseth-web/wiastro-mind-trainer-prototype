import React from 'react';
import { Link } from 'react-router-dom';

/* Public legal and support pages. These are launch drafts and must be reviewed
   by a qualified lawyer before paid public launch. See LEGAL_REVIEW.md. */

const UPDATED = '24 December 2026';
const SUPPORT_EMAIL = 'support@wiastro.com';

const LINK_STYLE = { textDecoration: 'underline' };

export const LEGAL_LINKS = [
  ['/privacy', 'Privacy Policy'],
  ['/terms', 'Terms of Service'],
  ['/subscription-policy', 'Subscription & Cancellation Policy'],
  ['/disclaimer', 'Brain-training Disclaimer'],
  ['/contact', 'Contact & Support'],
  ['/data-requests', 'Account Deletion & Data Requests'],
];

export function LegalFooterLinks({ compact = false }) {
  return (
    <nav aria-label="Legal and support" className={compact ? 'small' : ''} style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 14px', justifyContent: compact ? 'center' : 'flex-start', marginTop: compact ? 10 : 16 }}>
      {LEGAL_LINKS.map(([to, label]) => (
        <Link key={to} to={to} style={{ ...LINK_STYLE, color: 'var(--muted)', fontSize: compact ? 12 : 13.5 }}>{label}</Link>
      ))}
    </nav>
  );
}

function LegalShell({ kicker, title, sub, children }) {
  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg)' }}>
      <div className="page" style={{ maxWidth: 900, margin: '0 auto', padding: '24px 18px 60px' }}>
        <div className="row between wrap" style={{ alignItems: 'center' }}>
          <Link to="/login" className="brandline" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <img className="logoimg" src={`${import.meta.env.BASE_URL}logo.png`} alt="WIASTRO Mind Trainer logo" style={{ height: 30 }} />
            <span className="brandcaps">MIND TRAINER</span>
          </Link>
          <Link to="/login" className="backlink" style={{ marginBottom: 0 }}>← Back to WIASTRO</Link>
        </div>
        <header className="pagehead">
          {kicker && <div className="kicker">{kicker}</div>}
          <h1>{title}</h1>
          {sub && <p className="muted">{sub}</p>}
          <p className="muted small">Last updated: {UPDATED}</p>
        </header>
        {children}
        <div className="notice small" role="note">
          <b>Launch draft.</b> This page describes the real WIASTRO Mind Trainer service as built today. It needs review by a qualified lawyer before paid public launch. It is not legal advice. See <code>LEGAL_REVIEW.md</code> in the project for the open review items.
        </div>
        <LegalFooterLinks />
        <p className="muted small">Questions? Email <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a>.</p>
      </div>
    </div>
  );
}

function Section({ title, children }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function Bullets({ items }) {
  return (
    <ul style={{ margin: '6px 0', paddingLeft: 22 }}>
      {items.map((item, i) => <li key={i} style={{ margin: '4px 0' }}>{item}</li>)}
    </ul>
  );
}

/* ================= Privacy Policy ================= */

export function PrivacyPolicyPage() {
  return (
    <LegalShell
      kicker="Legal"
      title="Privacy Policy"
      sub="What WIASTRO Mind Trainer collects, why we collect it, who processes it, and how you can get a copy or delete it."
    >
      <Section title="1. Who we are">
        <p>WIASTRO Mind Trainer (“WIASTRO”, “we”, “us”) provides brain-training exercises, workouts, programs and progress tracking at app.wiastro.com. We are the controller of the personal data described on this page. You can contact us about privacy at <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a>.</p>
        <p>This policy covers the WIASTRO web app and the WIASTRO API that serves it. It does not cover other sites that we do not run.</p>
      </Section>

      <Section title="2. What we collect">
        <p><b>Account data:</b> your name, email address, password (stored only as a salted PBKDF2 hash, never as plain text), email verification status, account role, plan (free or premium) and account dates.</p>
        <p><b>Profile data:</b> your date of birth, if you choose to enter it during setup. That step is optional. Setup answers such as your goals, starting level, timezone and preferences are also saved.</p>
        <p><b>Training data:</b> your training history and progress. This includes session records, scores, accuracy, levels, the choices and answers you give inside exercises, workout and program history, memory decks and card ratings, lesson and article answers, and your signal or focus answers. We use this data to show your progress, build your plan and run the coach you have access to.</p>
        <p><b>Technical data:</b> a truncated user-agent string and session dates for active login sessions. We use your IP address to limit repeated tries on sign-up, login and email routes. The rate-limit table stores the action, the IP address and a short reset time. Our servers also keep short operational logs with request paths, status codes, error messages and timestamps.</p>
        <p><b>Emails:</b> when you register, verify your email or reset your password, we send you a service email through Resend. Resend processes your email address and the message content for delivery. You can also turn on optional daily training reminders in Account settings. We store that choice, the date you turned it on, and send one reminder email on days when you have not saved a session. Turn reminders off in Account settings or with the unsubscribe link in the email. The unsubscribe link carries a signed token tied to your account ID.</p>
        <p><b>Operational events and error reports:</b> the API stores sanitized event records for failures and app errors: event type, level, route, and a short message. We remove email addresses, session tokens and long token-like strings before storing or logging them. This data is used only to keep the service secure and working.</p>
        <p><b>Payments:</b> card payments are not open yet, so we do not collect card details today. When card payments open, Stripe will host the checkout and billing pages. WIASTRO will receive and store a Stripe customer ID, a subscription ID, the subscription status, the billing interval and period end dates. WIASTRO does not receive or store full card numbers. Stripe handles card data under its own privacy policy.</p>
        <p><b>What we do not collect today:</b> we do not load advertising trackers or third-party analytics scripts, and we do not sell or rent personal data.</p>
      </Section>

      <Section title="3. How we use data">
        <Bullets items={[
          'To create and secure your account, sign you in, verify your email and reset your password.',
          'To save and sync your training progress across your devices, and to calculate scores, records, streaks and recommendations from your real answers.',
          'To build daily workouts, personalized plans and the rule-based coach. The current coach reads your record with fixed rules; an AI coach is not built.',
          'To send account and security emails through Resend, such as verification and password-reset links.',
          'To process subscriptions, invoices and billing support through Stripe, once card payments open.',
          'To prevent abuse, limit repeated requests and keep the service reliable through short operational logs.',
          'To answer support and privacy requests.',
        ]} />
      </Section>

      <Section title="4. Why we are allowed to use it">
        <p>Depending on where you live, we rely on these legal bases: we need the data to provide the service you signed up for (your account, training record and emails); we have a legitimate interest in keeping the service secure and reliable; we ask for consent where the law requires it; and we keep billing and tax records where the law requires us to.</p>
      </Section>

      <Section title="5. Who else processes data">
        <Bullets items={[
          <><b>Cloudflare</b> hosts the website and the API on Cloudflare Pages, Workers and D1 (database). Cloudflare processes data on our behalf and keeps backups and logs under its own terms and privacy policy.</>,
          <><b>Resend</b> delivers account emails from support@wiastro.com and processes delivery logs under its own privacy policy.</>,
          <><b>Stripe</b> will process checkout, card payments, invoices and the billing portal once payments open, under its own privacy policy.</>,
          'Service providers we must use by law, or when needed to protect rights, safety and security.',
        ]} />
        <p>We do not sell your personal data. We do not share it for advertising. Our providers may process data in other countries; Cloudflare, Resend and Stripe use their own safeguards for those transfers.</p>
      </Section>

      <Section title="6. Browser storage and cookies">
        <p>Signed-in use needs a session. When the app and API are on different sites, the browser stores a session token in localStorage and sends it in an Authorization header. The API can also set an HttpOnly session cookie. Older local progress may still sit in localStorage until it migrates to your account. We use these items to keep you signed in and to save your progress, not to track you across other sites. We do not use advertising cookies or third-party analytics today.</p>
      </Section>

      <Section title="7. How long we keep data and how deletion works">
        <p>We keep your account and training data while your account is open. You can delete your account at any time in Account → Delete account. This removes your user row and associated rows in our database: sessions, email tokens, progress data and any subscription link we store. If an active Stripe subscription is linked to the account, we cancel it at Stripe first. Stripe keeps billing and tax records under its own rules.</p>
        <p>Some copies can remain outside our live database for a limited time. Cloudflare may keep backups and logs under its own retention rules. Resend may keep delivery logs under its own policy. If you used paid features, Stripe keeps billing records and tax invoices as long as the law requires. We do not keep your training data for marketing after deletion.</p>
      </Section>

      <Section title="8. Your rights">
        <Bullets items={[
          'Access and export: use Account → Export my data to get a JSON file with your account details and progress.',
          'Correction: change your name and password in the Account page. For other corrections, email support from your account email.',
          'Deletion: delete your account in the app, or email support if you cannot log in.',
          'Object or restrict certain uses, or ask a question about how we use your data.',
          'Complain to your local data protection authority if the law where you live gives you that right.',
        ]} />
        <p>To make a request, email <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a> from the email address on your account. We may ask for enough information to confirm that the account is yours. We do not ask for your password by email.</p>
      </Section>

      <Section title="9. Security">
        <p>We protect accounts with hashed passwords, random session tokens, HTTPS, rate limits and server-side checks. No system is fully secure. Keep your password private and tell us at once if you think someone else has access to your account.</p>
      </Section>

      <Section title="10. Children and teens">
        <p>WIASTRO is intended for people aged 13 and older. If you are under 18, use it only with permission from a parent or guardian. We do not knowingly collect personal data from children under 13. If you believe a child under 13 has an account, email us and we will delete it.</p>
      </Section>

      <Section title="11. Changes to this policy">
        <p>We may update this policy when the service changes. We will post the new date at the top of this page. If a change is significant, we will tell account holders by email or in the app before it takes effect.</p>
      </Section>

      <Section title="12. Contact">
        <p>Privacy questions and requests: <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a>. See also our <Link to="/data-requests" style={LINK_STYLE}>Account Deletion & Data Requests</Link> page.</p>
      </Section>
    </LegalShell>
  );
}

/* ================= Terms of Service ================= */

export function TermsPage() {
  return (
    <LegalShell
      kicker="Legal"
      title="Terms of Service"
      sub="The rules for using WIASTRO Mind Trainer."
    >
      <Section title="1. Agreement">
        <p>These Terms are an agreement between you and WIASTRO Mind Trainer (“WIASTRO”, “we”, “us”). By creating an account or using app.wiastro.com, you agree to these Terms and to our <Link to="/privacy" style={LINK_STYLE}>Privacy Policy</Link>. If you do not agree, do not use the service.</p>
      </Section>

      <Section title="2. Who can use it">
        <p>You must be at least 13 years old to use WIASTRO. If you are under 18, you need permission from a parent or guardian. You must give accurate account details and keep your password private. You are responsible for what happens under your account.</p>
      </Section>

      <Section title="3. The service">
        <p>WIASTRO provides cognitive exercises, a library of 126 exercises across 16 game engines, daily workouts, training programs, memory decks, lessons, progress records and a rule-based coach. Some features are free. Premium features are listed on the <Link to="/subscription-policy" style={LINK_STYLE}>Subscription & Cancellation Policy</Link> page. An AI coach and global leaderboards are not built yet, and we do not present them as available.</p>
        <p>We work to keep the service available and accurate, but we do not guarantee that it will always run without errors or interruption. We may add, change or remove features, and we will give reasonable notice of significant changes that affect paid features.</p>
      </Section>

      <Section title="4. Training content is not medical advice">
        <p>WIASTRO is a general practice and education tool. It does not provide medical, psychological, diagnostic or professional advice. Your scores describe how you did on a task; they are not a measure of intelligence, mental health or a medical condition. We make no promise of a higher IQ, prevention of memory loss or dementia, or any clinical result. Read our <Link to="/disclaimer" style={LINK_STYLE}>Brain-training Disclaimer</Link>.</p>
        <p>Stop using an exercise if it hurts or makes you feel unwell. Talk to a qualified health professional about any concern about your memory, attention or mental health.</p>
      </Section>

      <Section title="5. Acceptable use">
        <Bullets items={[
          'Use WIASTRO for your own personal training, or in a setting where you are allowed to do so.',
          'Do not try to break, overload, probe or bypass the service, its rate limits or its security.',
          'Do not create accounts by automated means, scrape other users’ data, or send spam.',
          'Do not copy, resell or redistribute the exercise library, lessons, content or code without written permission.',
          'Do not use the service in a way that breaks the law or harms other people.',
        ]} />
        <p>We may suspend or close accounts that break these rules, and we may remove content that breaks them.</p>
      </Section>

      <Section title="6. Premium and payments">
        <p>Card payments are not open yet. Today, Premium is switched on by the WIASTRO team for selected accounts, and no one is charged. When payments open, Stripe will host the checkout and billing pages, and Premium will be offered on a monthly or yearly subscription. Prices, billing, renewal, cancellation, failed payments and refunds are explained in the <Link to="/subscription-policy" style={LINK_STYLE}>Subscription & Cancellation Policy</Link>, which forms part of these Terms.</p>
      </Section>

      <Section title="7. Third-party services">
        <p>We use Cloudflare for hosting and the database, Resend for account emails, and Stripe for payments when they open. Their services have their own terms and privacy policies. We are not responsible for third-party sites that we do not control.</p>
      </Section>

      <Section title="8. Your content and our content">
        <p>You keep ownership of the answers, notes and memory-deck content you enter. You give us permission to store and process that content only as needed to run the service for you. The WIASTRO name, logo, exercises, lessons, text, design and software belong to WIASTRO or its licensors. These Terms do not give you a licence to copy or resell them.</p>
      </Section>

      <Section title="9. Ending your use">
        <p>You can stop using WIASTRO at any time and delete your account in the Account page. Deleting your account cancels access and removes your account and training data as described in our <Link to="/data-requests" style={LINK_STYLE}>Account Deletion & Data Requests</Link> page. If you have an active paid subscription, deleting your account cancels it at Stripe before your data is removed, so future charges stop. If Stripe cannot confirm the cancellation, we do not delete the account and ask you to try again or contact support. We may close accounts that break these Terms or that we must close by law.</p>
      </Section>

      <Section title="10. Disclaimers and liability">
        <p>To the extent permitted by law, WIASTRO is provided “as is” and without warranties of any kind, whether express or implied. We do not promise that the service will meet your goals or produce any particular result. To the extent permitted by law, WIASTRO is not liable for indirect or consequential loss, or for loss of data that you did not export, and our total liability for any claim is limited to the amount you paid us in the 12 months before the claim. Nothing in these Terms limits rights that the law does not allow us to limit, including consumer rights.</p>
      </Section>

      <Section title="11. Changes to these Terms">
        <p>We may update these Terms when the service or the law changes. We will post the new date at the top of this page. If the change is significant, we will tell account holders by email or in the app before it takes effect. If you keep using WIASTRO after a change takes effect, you accept the updated Terms.</p>
      </Section>

      <Section title="12. Contact">
        <p>Questions about these Terms: <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a>.</p>
      </Section>
    </LegalShell>
  );
}

/* ================= Subscription & Cancellation Policy ================= */

export function SubscriptionPolicyPage() {
  return (
    <LegalShell
      kicker="Billing"
      title="Subscription & Cancellation Policy"
      sub="What Premium is planned to cost, how billing will work through Stripe, and how to cancel."
    >
      <Section title="1. Current status: payments are not open yet">
        <p>Card payments are not open yet. No one can be charged today. The Premium buttons in the app are disabled, and WIASTRO collects no card details. Premium is currently switched on by the WIASTRO team for selected accounts at no charge. This policy explains how billing will work when payments open.</p>
      </Section>

      <Section title="2. Plans and prices">
        <p>When payments open, Premium is planned at these prices in US dollars, plus any tax that applies:</p>
        <Bullets items={[
          <><b>Monthly:</b> $7.99 USD per month.</>,
          <><b>Yearly:</b> $59 USD per year. That works out at about $4.92 per month.</>,
        ]} />
        <p>The price shown at checkout is the price you pay. We will show the total, the billing period and any tax before you confirm. The final prices must be approved and set in Stripe before checkout opens.</p>
      </Section>

      <Section title="3. What Premium includes">
        <Bullets items={[
          'All 12 training programs, instead of the two free starter programs.',
          'Daily workouts longer than 10 minutes, up to 45 minutes.',
          'Advanced progress analytics and a detailed skill breakdown.',
          'The rule-based coach. The coach reads your record with fixed rules. It is not an AI coach, and an AI coach is not built.',
        ]} />
        <p>Everything else stays free: all 126 exercises across 16 game engines, the core daily workout up to 10 minutes, lessons, memory decks, challenges, trophies, cloud sync and data export. We may add or adjust Premium features over time. If we remove a feature that was a main reason you subscribed, you may cancel and we will apply any remedy the law requires.</p>
      </Section>

      <Section title="4. How billing and renewal work">
        <p>Payments are handled by Stripe on hosted checkout pages. WIASTRO does not receive or store your full card number. After checkout, Premium starts when Stripe confirms the payment. Subscriptions renew automatically at the end of each billing period until you cancel, and Stripe charges the payment method you saved. Each receipt is sent by Stripe or listed in the billing portal.</p>
      </Section>

      <Section title="5. How to cancel">
        <p>You can cancel at any time in Account → Manage billing. That opens the Stripe billing portal, where you can cancel or change your subscription. You can also email <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a> from your account email and ask us to cancel.</p>
        <p>Cancellation stops future charges. Your Premium access stays until the end of the period you have already paid for. After that, your account returns to the free plan. Your training history stays on your account.</p>
      </Section>

      <Section title="6. Reactivation">
        <p>After a subscription ends, you can subscribe again from the Premium page. Premium restarts when Stripe confirms the new payment.</p>
      </Section>

      <Section title="7. Failed payments">
        <p>If a renewal payment fails, Stripe may retry the charge. We will show the payment problem by email and in the app, and you can update your card in the billing portal. Your Premium access may stay active for a short grace period while Stripe retries. If payment stays unpaid, Stripe cancels the subscription and your account returns to the free plan. Your training history stays on your account.</p>
      </Section>

      <Section title="8. Refunds">
        <p>Except where the law requires, we do not provide refunds for a period that has already started. If you cancel, you keep access until the end of the paid period. If the law where you live gives you a cancellation or refund right, you can use it. Contact <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a> for billing help.</p>
      </Section>

      <Section title="9. Price changes">
        <p>We may change subscription prices. We will tell you before a price change applies to you. The new price applies to your next billing period only if the law allows it and you do not cancel before then.</p>
      </Section>

      <Section title="10. Need help?">
        <p>Email <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a> from your account email. Do not send card numbers by email. See also our <Link to="/terms" style={LINK_STYLE}>Terms of Service</Link> and <Link to="/contact" style={LINK_STYLE}>Contact & Support</Link> pages.</p>
      </Section>
    </LegalShell>
  );
}

/* ================= Brain-training Disclaimer ================= */

export function DisclaimerPage() {
  return (
    <LegalShell
      kicker="Science"
      title="Brain-training Disclaimer"
      sub="What WIASTRO can and cannot tell you about your mind."
    >
      <Section title="1. Practice, not treatment">
        <p>WIASTRO is a general brain-training and education tool. It is not a medical device, a psychological test, or a treatment for any condition. It does not diagnose, prevent, treat or cure any disease or disorder.</p>
        <p>WIASTRO does not claim that training raises IQ, prevents dementia or memory loss, reduces brain age, or produces clinically proven benefits. We do not make those promises.</p>
      </Section>

      <Section title="2. What your scores mean">
        <p>Your scores describe how you did on a specific task in a specific session. They can show whether your accuracy or speed on that task is improving. They are not a measure of intelligence, mental health, academic ability or job performance. A high score does not mean you are “smart”. A low score does not mean you have a health problem.</p>
        <p>Exercise levels are set to keep the task at a useful challenge. They adapt to your recent answers inside the game. They are not a clinical evaluation.</p>
      </Section>

      <Section title="3. What can affect your scores">
        <Bullets items={[
          'Sleep, fatigue, stress, mood and time of day.',
          'Medicines, alcohol, illness, pain or vision and hearing problems.',
          'Your device, screen size, touch input, keyboard, browser speed and connection.',
          'Practice with the specific task and how well you understand the instructions.',
        ]} />
        <p>Single sessions are noisy. Look at your trend over several sessions before you read anything into a change.</p>
      </Section>

      <Section title="4. When to get help">
        <p>If you notice changes in your memory, attention, language or thinking that worry you, or if they affect daily life, talk to a qualified doctor or health professional. Do not use WIASTRO to decide whether you have a health condition or to replace advice or treatment. If you feel unwell during an exercise, stop and rest.</p>
      </Section>

      <Section title="5. Children, teens and health conditions">
        <p>WIASTRO is intended for people aged 13 and older. Young people should use it with the guidance of a parent, guardian or teacher. People with a health condition, or who are pregnant, should follow the advice of their health professional about screen use and mental activity.</p>
      </Section>

      <Section title="6. How scoring is documented">
        <p>We document how each score is calculated in the project file <code>SCORING.md</code>. Our numbers come from your real answers and saved sessions. We do not use made-up opponents, fake rankings or invented results. Global leaderboards are not built. Where an exercise shares a game engine with another exercise, the exercise page and the audit say so.</p>
      </Section>
    </LegalShell>
  );
}

/* ================= Contact & Support ================= */

export function ContactPage() {
  return (
    <LegalShell
      kicker="Help"
      title="Contact & Support"
      sub="How to reach the WIASTRO team and solve common problems yourself."
    >
      <Section title="1. Email us">
        <p>Support email: <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a>. Email us from the address on your WIASTRO account when your question is about that account. That helps us find your record and keep your data safe.</p>
        <p>We reply as soon as we can. We do not promise a fixed response time.</p>
      </Section>

      <Section title="2. What we can help with">
        <Bullets items={[
          'Signing in, email verification and password-reset problems.',
          'Exporting a copy of your data, or asking for corrections.',
          'Account deletion, including when you cannot log in.',
          'Billing, subscriptions, cancellation and payment problems once payments open.',
          'Bug reports, exercise problems, scoring questions and accessibility feedback.',
          'Privacy questions and data requests.',
        ]} />
      </Section>

      <Section title="3. What not to send by email">
        <p>Never send your WIASTRO password, one-time links, full card numbers, or a photo of a payment card. WIASTRO staff will not ask for your password. Stripe handles card details on its own pages once payments open.</p>
      </Section>

      <Section title="4. Fix it yourself in the app">
        <Bullets items={[
          <>Forgotten password: use <Link to="/forgot-password" style={LINK_STYLE}>Forgotten your password?</Link> on the login page.</>,
          'Email verification: open the banner in the app and choose Send again.',
          'Export data and delete account: open Account in the app.',
          'Change name or password: open Account in the app.',
          'Cancel or change a paid plan (once payments open): Account → Manage billing.',
        ]} />
      </Section>

      <Section title="5. More pages">
        <p>Read our <Link to="/privacy" style={LINK_STYLE}>Privacy Policy</Link>, <Link to="/data-requests" style={LINK_STYLE}>Account Deletion & Data Requests</Link>, <Link to="/disclaimer" style={LINK_STYLE}>Brain-training Disclaimer</Link>, <Link to="/terms" style={LINK_STYLE}>Terms of Service</Link> and <Link to="/subscription-policy" style={LINK_STYLE}>Subscription & Cancellation Policy</Link>.</p>
      </Section>
    </LegalShell>
  );
}

/* ================= Account Deletion & Data Requests ================= */

export function DataRequestsPage() {
  return (
    <LegalShell
      kicker="Privacy"
      title="Account Deletion & Data Requests"
      sub="How to export a copy of your data, delete your account, or ask us for help."
    >
      <Section title="1. Export a copy of your data">
        <Bullets items={[
          'Sign in and open Account.',
          'Choose Export my data.',
          'Your browser downloads a JSON file with your account details and your saved training progress.',
          'Store that file safely. It can contain your personal training history and profile data.',
        ]} />
        <p>If you cannot sign in, email <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a> from your account email and ask for a copy.</p>
      </Section>

      <Section title="2. Delete your account in the app">
        <Bullets items={[
          'Sign in and open Account.',
          'Choose Delete account… and enter your password to confirm.',
          'The account closes at once and you are signed out. Your email can register again later as a new account with empty progress.',
        ]} />
        <p>If you have a paid subscription, you do not need to cancel it first. When you confirm account deletion, WIASTRO asks Stripe to cancel the subscription immediately before removing your data. If Stripe cannot confirm the cancellation, the deletion stops, your account stays open, and you can try again or email support. Deleting the account ends any paid time left on the subscription.</p>
      </Section>

      <Section title="3. What is deleted">
        <p>Deleting your account removes your user record and related rows in our live database: your name, email, password hash, profile answers, roles and plan, login sessions, email tokens and training progress. It also removes any subscription link we store. You cannot restore a deleted account.</p>
      </Section>

      <Section title="4. What can remain after deletion">
        <Bullets items={[
          'Cloudflare may keep database backups and operational logs for a limited time under its own retention rules. Backups are not used to restore a deleted user into the live service.',
          'Resend may keep email delivery logs for a limited time under its own policy.',
          'If you paid for Premium, Stripe keeps invoices and billing records as long as tax and accounting law requires. Those records are held by Stripe under its own policies.',
          'We do not keep your training data for marketing after deletion.',
        ]} />
      </Section>

      <Section title="5. Ask us for a data request">
        <p>Email <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a> from the email address on your account. Tell us what you need: access, correction, deletion, export, or a question about our use of data. If you cannot use your account email, explain why and we will tell you what we need to confirm your identity. We may ask for enough details to protect your account, but we will never ask for your password by email.</p>
        <p>We handle requests as soon as we can and within any time limit that the law where you live requires.</p>
      </Section>

      <Section title="6. Re-registering after deletion">
        <p>After deletion, the same email address can create a new account. The new account starts with no training history, unless you kept your export file. Updates, programs, memory decks and lessons from another account cannot be imported through sign-up.</p>
      </Section>

      <Section title="7. More information">
        <p>See our <Link to="/privacy" style={LINK_STYLE}>Privacy Policy</Link> for the full list of data we collect and how we use it, or our <Link to="/contact" style={LINK_STYLE}>Contact & Support</Link> page for help.</p>
      </Section>
    </LegalShell>
  );
}
