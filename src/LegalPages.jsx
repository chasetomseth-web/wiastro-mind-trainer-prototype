import React from 'react';
import { Link } from 'react-router-dom';

/* Public legal and support pages. The owner supplied and adopted the full
   WIASTRO MIND TRAINER legal policies on 25 December 2026. They are not legal
   advice. See LEGAL_REVIEW.md for the open review items. */

const UPDATED = 'December 26, 2026';
const SUPPORT_EMAIL = 'support@wiastro.com';
const WEBSITE = 'https://wiastro.com/';
const ADDRESS_LINES = ['Fitness Boise — DBA WiAstro Mind Trainer', '9169 W State St', 'Garden City, ID 83714', 'United States'];

const LINK_STYLE = { textDecoration: 'underline' };

export const LEGAL_LINKS = [
  ['/terms', 'Terms of Service'],
  ['/privacy', 'Privacy Policy'],
  ['/disclaimer', 'Medical & Cognitive Disclaimer'],
  ['/subscription-policy', 'Subscription & Billing Policy'],
  ['/cookies', 'Cookie Policy'],
  ['/childrens-privacy', "Children's Privacy Policy"],
  ['/data-requests', 'Account Deletion Policy'],
  ['/accessibility', 'Accessibility Statement'],
  ['/contact', 'Contact & Support'],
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
            <img className="logoimg" src={`${import.meta.env.BASE_URL}logo.webp`} alt="WIASTRO Mind Trainer logo" style={{ height: 30 }} />
            <span className="brandcaps">MIND TRAINER</span>
          </Link>
          <Link to="/login" className="backlink" style={{ marginBottom: 0 }}>← Back to WIASTRO</Link>
        </div>
        <header className="pagehead">
          {kicker && <div className="kicker">{kicker}</div>}
          <h1>{title}</h1>
          {sub && <p className="muted">{sub}</p>}
          <p className="muted small">Operated by Fitness Boise, doing business as WiAstro Mind Trainer. Effective date: {UPDATED}. Last updated: {UPDATED}.</p>
        </header>
        {children}
        <div className="card">
          <h2>General legal contact information</h2>
          <p><b>Fitness Boise</b><br />Doing business as <b>WiAstro Mind Trainer</b><br />9169 W State St<br />Garden City, ID 83714<br />United States</p>
          <p><b>Website:</b> <a href={WEBSITE} style={LINK_STYLE}>{WEBSITE}</a><br /><b>Email:</b> <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a></p>
          <p>Nothing in these policies is intended to waive, restrict, or exclude consumer, privacy, or other legal rights that cannot be waived, restricted, or excluded under applicable law.</p>
        </div>
        <LegalFooterLinks />
        <p className="muted small">Questions? Email <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a>.</p>
      </div>
    </div>
  );
}

function P({ children }) {
  return <p>{children}</p>;
}

function H3({ children }) {
  return <h3 style={{ margin: '14px 0 4px' }}>{children}</h3>;
}

function Bullets({ items }) {
  return (
    <ul style={{ margin: '6px 0', paddingLeft: 22 }}>
      {items.map((item, i) => <li key={i} style={{ margin: '4px 0' }}>{item}</li>)}
    </ul>
  );
}

function AddressBlock() {
  return (
    <p>
      <b>{ADDRESS_LINES[0]}</b><br />
      {ADDRESS_LINES[1]}<br />
      {ADDRESS_LINES[2]}<br />
      {ADDRESS_LINES[3]}<br />
      Email: <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a>
    </p>
  );
}

function PolicyPage({ kicker, title, sections }) {
  return (
    <LegalShell kicker={kicker} title={title}>
      {sections.map((s) => (
        <section className="card" key={s.title}>
          <h2>{s.title}</h2>
          {s.body.map((block, i) => {
            if (Array.isArray(block)) return <Bullets key={i} items={block} />;
            if (React.isValidElement(block)) return React.cloneElement(block, { key: block.key == null ? i : block.key });
            return <P key={i}>{block}</P>;
          })}
        </section>
      ))}
    </LegalShell>
  );
}

/* ================= 1. Terms of Service ================= */

const TERMS = [
  {
    title: '1.1 Agreement',
    body: [
      'Welcome to WiAstro Mind Trainer ("WiAstro," "we," "us," or "our"), operated by Fitness Boise, doing business as WiAstro Mind Trainer.',
      'These Terms of Service govern your use of the WiAstro website, application, exercises, games, educational materials, coaching features, leaderboards, community features, subscriptions, and related services (collectively, the "Services").',
      'By creating an account, accessing, or using WiAstro, you agree to these Terms. If you do not agree, do not use the Services.',
    ],
  },
  {
    title: '1.2 Eligibility',
    body: [
      'WiAstro is intended exclusively for individuals aged 18 or older who access the Services from the United States or Canada.',
      'By using WiAstro, you represent that:',
      [
        'You are at least 18 years old.',
        'You have the legal capacity to agree to these Terms.',
        'Your registration information is accurate.',
        'Your use of WiAstro complies with applicable laws.',
      ],
      'Accounts belonging to individuals under 18 may be suspended or terminated.',
    ],
  },
  {
    title: '1.3 Accounts',
    body: [
      'You must create an account to access certain features.',
      'You agree to:',
      [
        'Provide accurate registration information.',
        'Maintain the security of your login credentials.',
        'Keep your account information current.',
        'Notify us of suspected unauthorized access.',
        'Accept responsibility for activity conducted through your account.',
      ],
      'One account is permitted per person. Account sharing, selling, transferring, or allowing another individual to use your account is prohibited.',
      'You may not create multiple accounts to manipulate scores, obtain additional benefits, or circumvent restrictions.',
    ],
  },
  {
    title: '1.4 Free and Premium Services',
    body: [
      'WiAstro offers free brain-training features and optional paid Premium subscriptions.',
      'The free experience provides access to the free training features and exercise library.',
      'Premium may provide additional features, benefits, and functionality described on the website or within the application.',
      'We may introduce, improve, modify, or discontinue features, subject to applicable law and existing contractual obligations.',
    ],
  },
  {
    title: '1.5 Acceptable Use',
    body: [
      'You agree not to:',
      [
        'Cheat, manipulate, falsify, or artificially inflate scores.',
        'Exploit software bugs or vulnerabilities.',
        'Reverse engineer, copy, reproduce, or redistribute the Services without permission.',
        "Attempt to access another person's account or private information.",
        'Interfere with the operation, security, or availability of WiAstro.',
        'Use bots, scripts, automation, or unauthorized methods to manipulate results.',
        'Harass, threaten, bully, or abuse others through available community features.',
        'Publish illegal, deceptive, fraudulent, or infringing content.',
        'Use WiAstro for unauthorized commercial purposes.',
        'Circumvent account restrictions, subscription controls, or security measures.',
      ],
      'We reserve the right to investigate suspected violations.',
    ],
  },
  {
    title: '1.6 Intellectual Property',
    body: [
      'WiAstro and its underlying materials are owned by or licensed to Fitness Boise.',
      'This includes:',
      [
        'Software and application code.',
        'Games, exercises, and training systems.',
        'Exercise instructions and educational materials.',
        'Articles and other written content.',
        'Branding, logos, graphics, and designs.',
        'Website content and user interfaces.',
        'Scoring systems and proprietary methods.',
      ],
      'You receive a limited, personal, non-exclusive, non-transferable, revocable license to use the Services for personal, noncommercial purposes.',
      'You may not copy, distribute, sell, modify, reverse engineer, or commercially exploit WiAstro materials without prior written permission, except where applicable law permits otherwise.',
    ],
  },
  {
    title: '1.7 User-Generated Content and Ownership',
    body: [
      'WiAstro may allow members to publish posts, share training results, and contribute other content.',
      "Ownership depends on the member's subscription status when the content is published.",
      <H3 key="h1">Free members</H3>,
      'When a free member voluntarily publishes content through WiAstro, the member assigns to Fitness Boise all transferable ownership rights in that published content, to the extent permitted by applicable law.',
      'This assignment applies only to content the member chooses to publish.',
      'It does not transfer ownership of private account information, private training records, unpublished content, or information that is not voluntarily published.',
      'By publishing content, free members represent that they have the rights necessary to make this assignment.',
      <H3 key="h2">Premium members</H3>,
      'Premium members retain ownership of content they publish while their Premium subscription is active.',
      'By publishing content, Premium members grant Fitness Boise a worldwide, non-exclusive, royalty-free, transferable, sublicensable license to host, store, reproduce, display, distribute, adapt, and otherwise use that content to operate, promote, improve, and provide WiAstro.',
      'This license continues after a Premium subscription ends, to the extent reasonably necessary to maintain previously published content and exercise rights already granted.',
      <H3 key="h3">Subscription changes</H3>,
      'Ownership is determined when content is originally published.',
      [
        'Upgrading to Premium does not change ownership of content published previously as a free member.',
        'Downgrading from Premium does not transfer ownership of content published while the member was Premium.',
        'New content published after a subscription change is governed by the ownership rules applicable at the time of publication.',
      ],
      <H3 key="h4">Marketing use</H3>,
      'We may use public content in accordance with these ownership and license provisions.',
      "We will obtain separate, explicit permission before using a member's identifiable testimonial or identifiable personal content in advertising or promotional materials.",
      'Public content may be used in anonymized form for marketing when the member cannot reasonably be identified.',
      'We will not use private training records or private account information as public marketing content without appropriate permission.',
      'When content is deleted, we will stop using it in new marketing materials, subject to applicable law and limited rights needed to maintain existing materials, records, or previously distributed publications.',
    ],
  },
  {
    title: '1.8 Public Sharing and Community Features',
    body: [
      'WiAstro may allow members to publish posts, share results, or participate in leaderboards.',
      'You are responsible for the content you choose to publish publicly.',
      "Do not publish another person's private information, confidential information, or copyrighted material without permission.",
      "WiAstro does not provide direct member-to-member messaging or access to other members' detailed training histories.",
    ],
  },
  {
    title: '1.9 Leaderboards and Scores',
    body: [
      'WiAstro may provide competitive leaderboards for members in the United States and Canada.',
      'Leaderboards may include:',
      [
        'All-time cumulative scores.',
        'Highest individual scores.',
        'Individual brain-skill rankings.',
        'Training levels.',
        'Number of completed exercises.',
      ],
      'Scores are intended to update immediately after completed exercises.',
      'Members may choose whether their leaderboard identity displays a username or an anonymous identity. Members may change this preference at any time.',
      'Leaderboards are opt-in. Any member may choose to participate or opt out at any time. Premium members keep viewing access when they opt out.',
      'We may use automated and manual anti-cheat measures to identify suspicious or manipulated scores.',
      'Suspicious scores may be temporarily hidden while reviewed. A flagged score does not automatically mean the member has violated these Terms.',
      'We may permanently remove scores confirmed to be fraudulent or manipulated. Repeated or intentional manipulation may result in account suspension or termination.',
      'Members may report suspicious leaderboard results through available in-app reporting features.',
      'We may publish explanations of scoring and ranking rules while keeping security-sensitive anti-cheat methods confidential.',
    ],
  },
  {
    title: '1.10 Community Standards and Moderation',
    body: [
      'You may not publish content that:',
      [
        'Harasses, bullies, threatens, or targets another person.',
        'Promotes hatred or discrimination.',
        'Contains explicit sexual material.',
        'Encourages violence or illegal activity.',
        'Contains spam or unauthorized advertising.',
        'Makes deceptive or misleading medical claims.',
        'Impersonates another person or organization.',
        "Exposes another person's private information.",
        'Infringes intellectual property rights.',
        'Is fraudulent, unlawful, or otherwise abusive.',
      ],
      'We may review, restrict, remove, or disable access to content that violates these Terms or creates legal, security, or safety concerns.',
      'Content removal does not automatically result in account suspension.',
    ],
  },
  {
    title: '1.11 Moderation Decisions and Appeals',
    body: [
      'If we remove content or suspend an account, we will notify the affected member by email when reasonably possible.',
      'The notification will include the reason for the decision and instructions for submitting an appeal.',
      'Members have 30 days from receiving the notification to appeal.',
      <>Appeals may be submitted to <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a>.</>,
      'We aim to respond to appeals within 30 days of receiving them. We are not required to send a separate delay notification if an appeal takes longer.',
      'Fitness Boise will make the final decision on appeals, subject to applicable law.',
    ],
  },
  {
    title: '1.12 Account Suspension and Termination',
    body: [
      'We may suspend, restrict, or terminate an account when we reasonably believe a member has:',
      [
        'Violated these Terms.',
        'Cheated or manipulated scores.',
        'Engaged in fraud or abuse.',
        'Shared or misused an account.',
        'Copied or improperly exploited WiAstro materials.',
        'Compromised the security or operation of the Services.',
        'Engaged in unlawful conduct.',
        'Created a legal, security, or operational risk.',
      ],
      'Where appropriate, we may provide notice and an opportunity to appeal.',
      'Termination does not eliminate payment obligations already incurred or rights and obligations that by their nature survive termination.',
    ],
  },
  {
    title: '1.13 Account Deletion',
    body: [
      'You may request deletion of your account and associated personal data through the in-app account deletion feature.',
      'You will be asked to confirm your request before deletion proceeds.',
      'Certain information may be retained where reasonably necessary or legally required for billing, tax, accounting, fraud prevention, security, legal claims, disputes, or compliance with applicable laws.',
      <>See our <Link to="/data-requests" style={LINK_STYLE}>Account Deletion Policy</Link>.</>,
    ],
  },
  {
    title: '1.14 Educational and Medical Limitations',
    body: [
      'WiAstro provides general brain-training, educational, and entertainment services.',
      'WiAstro is not a medical provider and does not diagnose, treat, cure, or prevent medical conditions.',
      'Our exercises, scores, assessments, and coaching features are not medical diagnoses or clinical evaluations.',
      <>See our <Link to="/disclaimer" style={LINK_STYLE}>Medical and Cognitive Disclaimer</Link>.</>,
    ],
  },
  {
    title: '1.15 Third-Party Services',
    body: [
      'Some features may rely on third-party providers, including payment processors, hosting providers, database providers, security services, and email delivery services.',
      'Third-party services may have separate terms and privacy policies.',
      'We are not responsible for independent third-party services to the extent permitted by law.',
    ],
  },
  {
    title: '1.16 Availability and Changes',
    body: [
      'We aim to maintain reliable access to WiAstro but do not guarantee uninterrupted or error-free operation.',
      'We may modify, update, suspend, or discontinue parts of the Services for maintenance, security, business, or operational reasons.',
      'Nothing in this section limits rights that cannot legally be excluded.',
    ],
  },
  {
    title: '1.17 Disclaimers',
    body: [
      'To the fullest extent permitted by law, WiAstro is provided on an "as available" and "as is" basis.',
      'We do not guarantee that:',
      [
        'Every exercise will be available at all times.',
        'Training results will meet individual expectations.',
        'Scores will predict real-world cognitive performance.',
        'Use of WiAstro will produce particular educational, professional, or health outcomes.',
      ],
      'Mandatory consumer rights and warranties that cannot legally be excluded remain unaffected.',
    ],
  },
  {
    title: '1.18 Limitation of Liability',
    body: [
      'To the fullest extent permitted by applicable law, Fitness Boise will not be liable for indirect, incidental, special, consequential, exemplary, or punitive damages, including loss of profits, data, goodwill, or business opportunities arising from use of WiAstro.',
      'To the fullest extent permitted by applicable law, our total liability for claims arising from the Services will not exceed the greater of:',
      [
        'The amounts you paid to WiAstro during the 12 months preceding the event giving rise to the claim; or',
        'US$100.',
      ],
      'This limitation does not apply where prohibited by law, including liability that cannot legally be limited or excluded.',
      'Nothing in these Terms limits statutory consumer rights.',
    ],
  },
  {
    title: '1.19 Indemnification',
    body: [
      'To the extent permitted by law, you agree to be responsible for claims, damages, losses, and reasonable expenses arising from your unlawful use of WiAstro, your violation of these Terms, or your infringement of another person\'s rights.',
      'This provision does not require you to indemnify Fitness Boise for its own negligence, unlawful conduct, or liability that cannot legally be transferred.',
    ],
  },
  {
    title: '1.20 Governing Law and Disputes',
    body: [
      'These Terms are governed by the laws of the State of Idaho, United States, without regard to conflict-of-law principles.',
      'Where legally permitted, courts located in Boise, Idaho will have jurisdiction over disputes arising from these Terms.',
      'Nothing in this section removes mandatory consumer protections or rights that apply under the laws of your place of residence.',
      'We do not require mandatory arbitration as a condition of using WiAstro.',
    ],
  },
  {
    title: '1.21 Changes to These Terms',
    body: [
      'We may update these Terms from time to time.',
      'We will update the effective date when changes are made. For material changes, we will provide notice through the Services or by email where appropriate.',
      'Your continued use of WiAstro after revised Terms take effect constitutes acceptance where permitted by law.',
    ],
  },
  { title: '1.22 Contact', body: [<AddressBlock key="contact" />] },
];

/* ================= 2. Privacy Policy ================= */

const PRIVACY = [
  {
    title: '2.1 Introduction',
    body: [
      'Fitness Boise, doing business as WiAstro Mind Trainer ("WiAstro," "we," "us," or "our"), respects your privacy.',
      'This Privacy Policy explains how we collect, use, disclose, retain, and protect information when you use our website, application, games, exercises, leaderboards, and related services.',
      'WiAstro is intended for adults aged 18 and older in the United States and Canada.',
    ],
  },
  {
    title: '2.2 Information We Collect',
    body: [
      'We follow a data-minimization approach: we collect information reasonably necessary to provide, secure, and improve the Services.',
      'Depending on how you use WiAstro, we may collect the following categories of information.',
      <H3 key="h1">Account information</H3>,
      [
        'Email address.',
        'Username or display name.',
        'Password credentials in appropriately protected form.',
        'Account preferences.',
        'Subscription status.',
        'Account creation and verification information.',
      ],
      <H3 key="h2">Training and performance information</H3>,
      [
        'Exercise results and scores.',
        'Training levels.',
        'Exercise completion history.',
        'Training frequency and streaks.',
        'Assessment results.',
        'Progress and performance statistics.',
        'Selected training goals and preferences.',
      ],
      <H3 key="h3">Publicly shared information</H3>,
      'If you choose to publish content or participate in public features, we may collect and display:',
      [
        'Posts and other published content.',
        'Shared training results.',
        'Leaderboard scores.',
        'Username or anonymous display identity.',
        'Other information you intentionally make public.',
      ],
      <H3 key="h4">Transaction information</H3>,
      'If you purchase Premium, we may receive:',
      [
        'Subscription type.',
        'Billing status.',
        'Purchase and renewal dates.',
        'Payment transaction identifiers.',
        'Refund and cancellation history.',
      ],
      'Payment card details should be processed directly by our payment provider. WiAstro should not store complete payment card numbers or security codes.',
      <H3 key="h5">Technical information</H3>,
      'We may collect:',
      [
        'IP address.',
        'Browser type and version.',
        'Device type and operating system.',
        'Session and diagnostic information.',
        'Access dates and times.',
        'Error reports and performance information.',
        'Security and fraud-prevention logs.',
        'Cookie and similar technology information.',
      ],
      <H3 key="h6">Communications</H3>,
      'We may retain messages sent to support, account-related correspondence, and records of requests or complaints.',
      'We do not intentionally request sensitive personal information unless it is necessary for a specific lawful purpose.',
    ],
  },
  {
    title: '2.3 How We Use Information',
    body: [
      'We use information for purposes including:',
      [
        'Creating and maintaining accounts.',
        'Providing brain-training exercises and features.',
        'Calculating scores and tracking progress.',
        'Personalizing training recommendations.',
        'Operating leaderboards.',
        'Processing subscriptions and payments.',
        'Sending verification and password-reset emails.',
        'Providing customer support.',
        'Responding to complaints and appeals.',
        'Detecting cheating, fraud, and abuse.',
        'Maintaining security and preventing unauthorized access.',
        'Improving functionality and user experience.',
        'Understanding application performance and usage.',
        'Meeting legal, regulatory, and accounting obligations.',
        'Promoting WiAstro using public or appropriately anonymized content as described in our Terms.',
      ],
      'We use personal information only for legitimate purposes consistent with this Policy and applicable law.',
    ],
  },
  {
    title: '2.4 Training Data and Personalization',
    body: [
      'WiAstro uses training results and related information to provide progress tracking, adaptive exercise levels, and personalized recommendations.',
      'Our coaching feature is rule-based. It uses predefined logic and training information to generate recommendations.',
      'WiAstro does not currently rely on third-party generative AI to operate its coaching feature.',
      'Training information is not intended to be a medical record or clinical diagnosis.',
    ],
  },
  {
    title: '2.5 Public Information and Leaderboards',
    body: [
      'Certain features allow you to share information publicly.',
      'If you publish a post or participate in a leaderboard, information you choose to share may be visible to other registered WiAstro members, depending on the feature.',
      'Leaderboard settings allow you to:',
      [
        'Display a username.',
        'Display an anonymous identity.',
        'Change your display preference.',
        'Opt in to or out of leaderboard participation at any time.',
      ],
      'Leaderboard participation is optional for all members. Premium members keep viewing access when they opt out.',
      'Leaderboards may show all-time cumulative scores, highest individual scores, skill rankings, training levels, and exercise completion totals.',
      "Leaderboard entries do not provide access to another member's detailed training history or private account information.",
      'Information shared publicly may be copied or redistributed by others.',
    ],
  },
  {
    title: '2.6 User-Generated Content',
    body: [
      'The ownership and permitted use of published user-generated content depend on subscription status at the time of publication.',
      'As described in the Terms of Service:',
      [
        'Published content from free members is assigned to Fitness Boise to the extent permitted by law.',
        'Premium members retain ownership of content they publish while Premium is active, subject to the license granted to Fitness Boise.',
        'Upgrading does not change ownership of previously published free-member content.',
        'Downgrading does not transfer ownership of content published while Premium was active.',
      ],
      'Private training records and private account information are not automatically made public by these ownership provisions.',
      'We may use eligible public content for marketing in accordance with the Terms. We obtain separate, explicit permission before using identifiable testimonials or identifiable personal content in advertising.',
    ],
  },
  {
    title: '2.7 How We Share Information',
    body: [
      'We do not sell personal information to advertisers.',
      'We may disclose information in the following circumstances.',
      <H3 key="h1">Service providers</H3>,
      'We may share information with providers that help operate WiAstro, including:',
      [
        'Website and application hosting providers.',
        'Database and cloud infrastructure providers.',
        'Payment processors.',
        'Transactional email delivery providers.',
        'Security and fraud-prevention providers.',
        'Analytics and diagnostic providers, where enabled.',
        'Customer support and operational providers.',
      ],
      'Service providers may process information on our behalf to perform contracted services. They should be given only the information reasonably necessary for their assigned functions and must be subject to appropriate confidentiality and security obligations.',
      <H3 key="h2">Public sharing</H3>,
      'Information you intentionally publish through public features may be visible to others.',
      <H3 key="h3">Legal requirements</H3>,
      'We may disclose information when reasonably necessary to comply with applicable law, respond to lawful requests, protect rights or safety, investigate fraud or abuse, or enforce our agreements.',
      <H3 key="h4">Business transactions</H3>,
      'Information may be transferred as part of a merger, acquisition, restructuring, financing, or sale of business assets, subject to applicable law and appropriate safeguards.',
    ],
  },
  {
    title: '2.8 Cookies and Similar Technologies',
    body: [
      'We use essential cookies and similar technologies where necessary for core application functionality, including authentication, session management, and security.',
      'Non-essential analytics and advertising technologies should remain disabled unless and until any consent required by applicable law has been obtained.',
      'We do not use advertising cookies to sell personal information to advertisers.',
      'You may control cookies through browser settings. Disabling essential technologies may affect functionality.',
      <>See our <Link to="/cookies" style={LINK_STYLE}>Cookie Policy</Link>.</>,
    ],
  },
  {
    title: '2.9 Data Retention',
    body: [
      'We follow defined retention practices:',
      [
        <><b>Active accounts:</b> Account and training information is retained while the account remains active and as needed to provide the Services.</>,
        <><b>Deleted accounts:</b> We aim to delete or de-identify personal account data within 30 days after a confirmed deletion request, except for information that must be retained.</>,
        <><b>Backups:</b> Protected backups may retain deleted information for up to 90 days before being overwritten or securely removed.</>,
        <><b>Financial records:</b> Transaction and accounting records may be retained for up to seven years where needed for tax, accounting, fraud prevention, or legal compliance.</>,
        <><b>Security records:</b> Security and fraud-prevention logs may be retained for up to 12 months, or longer where reasonably necessary to investigate an incident or meet a legal obligation.</>,
        <><b>Support records:</b> Support correspondence may be retained for up to 24 months after resolution, unless a longer period is required for legal or operational reasons.</>,
      ],
      'These are target retention periods. Applicable legal requirements, disputes, fraud investigations, or security incidents may require different retention.',
      'When information is no longer needed, we will delete it, anonymize it, or securely dispose of it as appropriate.',
    ],
  },
  {
    title: '2.10 Account Deletion',
    body: [
      'You may request deletion of your account and associated personal data through the in-app account deletion process.',
      'Deletion requires confirmation.',
      'Some information may be retained for legal, tax, accounting, billing, fraud-prevention, security, or dispute-resolution purposes.',
      'Public content, previously distributed marketing materials, and content subject to ownership or licensing provisions may be handled as described in the Terms and applicable law.',
      <>See our <Link to="/data-requests" style={LINK_STYLE}>Account Deletion Policy</Link>.</>,
    ],
  },
  {
    title: '2.11 Data Security',
    body: [
      'We use reasonable administrative, technical, and organizational measures intended to protect personal information, including:',
      [
        'Encrypted connections using HTTPS/TLS.',
        'Secure password hashing rather than storing readable passwords.',
        'Access controls and restricted administrative permissions.',
        'Reasonable protection of production systems and databases.',
        'Security monitoring and incident investigation.',
        'Secure handling of payment information through payment providers.',
        'Backups and recovery procedures.',
        'Appropriate retention and deletion practices.',
      ],
      'No online service, transmission method, or storage system can be guaranteed to be completely secure.',
      'You are responsible for maintaining the confidentiality of your account credentials.',
    ],
  },
  {
    title: '2.12 United States Privacy Rights',
    body: [
      'Depending on your state of residence and applicable law, you may have rights to:',
      [
        'Know what personal information is collected.',
        'Access personal information.',
        'Correct inaccurate personal information.',
        'Request deletion.',
        'Obtain a copy of certain information.',
        'Opt out of certain forms of targeted advertising, sale, or profiling where applicable.',
        'Appeal certain privacy-request decisions.',
      ],
      'We do not sell personal information for money. If any activity qualifies as a regulated sale, sharing, or targeted advertising under applicable law, we will provide the required disclosures and controls.',
      <>To submit a privacy request, contact <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a>.</>,
      'We may need to verify your identity before fulfilling certain requests.',
      'We aim to respond within the time required by applicable law.',
    ],
  },
  {
    title: '2.13 Canadian Privacy Rights',
    body: [
      'If you reside in Canada, applicable federal or provincial privacy laws may provide rights to access, correct, or request deletion of personal information and to withdraw consent in certain circumstances.',
      <>You may contact <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a> with a privacy request or concern.</>,
      'You may also have the right to complain to the applicable privacy regulator.',
    ],
  },
  {
    title: '2.14 International Processing',
    body: [
      'WiAstro is operated from the United States.',
      'Your information may be processed or stored in the United States or other locations where our service providers operate.',
      'Where information is transferred across borders, we will use appropriate safeguards and provide disclosures where required by applicable law.',
    ],
  },
  {
    title: "2.15 Children's Privacy",
    body: [
      'WiAstro is intended only for individuals aged 18 and older.',
      'We do not knowingly permit individuals under 18 to create accounts or use the Services.',
      'If we learn that an account belongs to someone under 18, we may suspend or terminate the account and take appropriate steps to delete associated personal information, subject to legal obligations.',
    ],
  },
  {
    title: '2.16 Changes to This Policy',
    body: [
      'We may update this Privacy Policy periodically.',
      'We will revise the effective date when changes are made and provide additional notice for material changes where required.',
    ],
  },
  { title: '2.17 Contact', body: [<AddressBlock key="contact" />] },
];

/* ================= 3. Medical and Cognitive Disclaimer ================= */

const DISCLAIMER = [
  {
    title: '3.1 General Information Only',
    body: [
      'WiAstro Mind Trainer provides brain-training exercises, games, educational materials, assessments, progress tracking, and related features for general educational and entertainment purposes.',
      'WiAstro is not a healthcare provider, medical service, psychological service, or clinical assessment platform.',
      'The information and features provided by WiAstro are not intended to diagnose, treat, cure, or prevent any disease, medical condition, or mental health condition.',
    ],
  },
  {
    title: '3.2 Not Medical Advice',
    body: [
      'Nothing in WiAstro should be interpreted as medical advice, psychological advice, a medical diagnosis, a clinical cognitive assessment, a treatment recommendation, or a substitute for professional healthcare.',
      'Consult a qualified healthcare professional regarding medical or cognitive concerns.',
      'Do not delay seeking professional care because of a score, result, recommendation, or statement provided by WiAstro.',
    ],
  },
  {
    title: '3.3 Training Results and Cognitive Performance',
    body: [
      'WiAstro exercises measure performance within the exercises themselves.',
      'Scores may be affected by familiarity with an exercise, practice and repetition, attention, sleep, fatigue, stress, environmental distractions, device performance, input speed, and individual differences.',
      'Improvement in an exercise does not necessarily mean improvement in general intelligence, everyday cognitive functioning, or performance in unrelated tasks.',
      'WiAstro does not guarantee improvements in memory, attention, intelligence, processing speed, academic performance, professional performance, or any other specific outcome.',
    ],
  },
  {
    title: '3.4 Assessments and Scores',
    body: [
      'WiAstro may provide baseline assessments, progress tests, skill scores, levels, and performance summaries.',
      'These are designed to help members understand their performance within WiAstro.',
      'They are not standardized clinical tests and should not be used to diagnose cognitive impairment, neurological conditions, learning disabilities, or other medical conditions.',
      'WiAstro does not provide an IQ diagnosis, brain-age diagnosis, or clinical determination of cognitive health.',
    ],
  },
  {
    title: '3.5 Coaching and Recommendations',
    body: [
      "WiAstro's coaching feature uses predefined, rule-based logic to provide training suggestions based on available training information.",
      'Recommendations are educational and informational only.',
      'They are not individualized medical recommendations and should not be relied on for healthcare decisions.',
    ],
  },
  {
    title: '3.6 Individual Results Vary',
    body: [
      'People may experience different results from using the Services.',
      'We do not guarantee that regular use will produce a particular improvement or measurable real-world benefit.',
    ],
  },
  {
    title: '3.7 When to Seek Professional Help',
    body: [
      'If you are concerned about memory loss, concentration difficulties, cognitive changes, or another health-related issue, consult a qualified healthcare professional.',
      'WiAstro is not designed to identify or rule out medical conditions.',
    ],
  },
  {
    title: '3.8 Contact',
    body: [
      <p key="c"><b>Fitness Boise — DBA WiAstro Mind Trainer</b><br />9169 W State St, Garden City, ID 83714<br />Email: <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a></p>,
    ],
  },
];

/* ================= 4. Subscription and Billing Policy ================= */

const SUBSCRIPTION = [
  {
    title: '4.1 Premium Membership',
    body: [
      'WiAstro offers optional Premium subscriptions that provide additional features and benefits.',
      'The free version remains available without a paid subscription.',
      'Current Premium pricing:',
      [
        <><b>Monthly Premium:</b> US$7.99 per month.</>,
        <><b>Annual Premium:</b> US$59 per year.</>,
      ],
      'The price displayed at checkout controls if pricing changes or taxes apply.',
    ],
  },
  {
    title: '4.2 Automatic Renewal',
    body: [
      'Premium subscriptions automatically renew unless canceled before the next renewal date.',
      'By purchasing Premium, you authorize the applicable payment provider to charge your selected payment method at the beginning of each subscription period.',
      'Monthly subscriptions renew monthly. Annual subscriptions renew annually.',
      'Before completing a purchase, we will disclose the subscription price, billing frequency, automatic renewal terms, and cancellation method.',
    ],
  },
  {
    title: '4.3 No Free Trial',
    body: [
      'WiAstro Premium does not include a free trial unless a specific offer expressly states otherwise.',
      'Your paid subscription begins when your purchase is completed.',
    ],
  },
  {
    title: '4.4 Cancellation',
    body: [
      'You may cancel your Premium subscription at any time.',
      'Cancellation stops future automatic renewals.',
      'After cancellation, Premium access remains available until the end of the already-paid billing period.',
      'Canceling does not ordinarily create an immediate refund for the unused portion of the current billing period, except where required by law or covered by our money-back guarantee.',
      'Where subscriptions are purchased directly through WiAstro, the account settings or subscription management area will provide a cancellation option.',
      'Where subscriptions are purchased through a third-party platform, you may need to cancel through that platform.',
      'We will not require you to contact support merely to cancel a subscription where a direct cancellation method is legally required.',
    ],
  },
  {
    title: '4.5 30-Day Money-Back Guarantee',
    body: [
      'We offer a 30-day money-back guarantee for first-time Premium subscribers.',
      'Eligible first-time subscribers may request a refund within 30 days of their initial Premium purchase.',
      'The guarantee:',
      [
        'Applies to the first Premium subscription purchase by an individual.',
        'Begins on the date of the initial purchase.',
        'Does not apply to recurring renewals.',
        'Does not provide a new guarantee period each time a subscription renews.',
        'Does not limit any refund or cancellation rights provided by applicable law.',
      ],
      <>To request a refund, contact <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a> or use the available in-app support process.</>,
      'Include the email address associated with your WiAstro account and relevant purchase information.',
      'We may verify eligibility and the transaction before processing a refund.',
    ],
  },
  {
    title: '4.6 Refunds Required by Law',
    body: [
      'Nothing in this Policy removes consumer rights that cannot legally be excluded.',
      'Where applicable law provides additional cancellation or refund rights, those rights continue to apply.',
    ],
  },
  {
    title: '4.7 Failed Payments',
    body: [
      'If a payment fails, we or our payment provider may attempt to process the payment again.',
      'We may temporarily restrict Premium features if payment cannot be completed.',
      'You are responsible for maintaining valid payment information.',
    ],
  },
  {
    title: '4.8 Price Changes',
    body: [
      'We may change subscription prices.',
      'If a price change affects an existing recurring subscription, we will provide notice and obtain any consent required by applicable law before charging the new amount.',
    ],
  },
  {
    title: '4.9 Subscription Benefits',
    body: [
      'Premium features are described on the WiAstro website or within the application.',
      'We may improve, update, or modify Premium features over time, subject to applicable law and specific contractual commitments.',
    ],
  },
  {
    title: '4.10 Contact',
    body: [
      <p key="c"><b>Fitness Boise — DBA WiAstro Mind Trainer</b><br />9169 W State St, Garden City, ID 83714<br />Email: <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a></p>,
    ],
  },
];

/* ================= 5. Cookie Policy ================= */

const COOKIES = [
  {
    title: '5.1 Introduction',
    body: [
      'This Cookie Policy explains how WiAstro Mind Trainer uses cookies and similar technologies.',
      'Cookies are small files stored on your device when you visit a website. Similar technologies may include local storage, pixels, tags, and device identifiers.',
      'We use these technologies to support the operation, security, and functionality of WiAstro.',
    ],
  },
  {
    title: '5.2 Essential Technologies',
    body: [
      'Essential technologies are necessary for core functions such as:',
      [
        'Account authentication.',
        'Session management.',
        'Security.',
        'Fraud prevention.',
        'Application functionality.',
        'Maintaining essential user preferences.',
      ],
      'Essential technologies may be used without consent where permitted by law because they are necessary to provide a service you request.',
    ],
  },
  {
    title: '5.3 Preference Technologies',
    body: [
      'Preference technologies may remember display preferences, application settings, selected options, and other user preferences.',
      'Where required by law, we will obtain consent before using non-essential preference technologies.',
    ],
  },
  {
    title: '5.4 Analytics Technologies',
    body: [
      'Analytics technologies may help us understand which features are used, how members navigate the Services, application performance, technical errors, and general usage trends.',
      'Our standard practice is to keep non-essential analytics disabled until the user provides consent where consent is required.',
      'We will not treat continued browsing alone as consent where affirmative consent is legally required.',
    ],
  },
  {
    title: '5.5 Advertising Technologies',
    body: [
      'WiAstro does not authorize advertising cookies or tracking technologies for the sale of personal information to advertisers.',
      'If advertising technologies are introduced in the future, we will update this Policy and provide applicable disclosures and consent controls.',
    ],
  },
  {
    title: '5.6 Local Storage',
    body: [
      'WiAstro may use browser local storage or similar technologies to maintain application settings, preferences, or other functionality.',
      'Local storage is not technically identical to a cookie but may serve similar purposes.',
    ],
  },
  {
    title: '5.7 Managing Cookies',
    body: [
      'You can manage or delete cookies through your browser settings.',
      'You may be able to block certain cookies or configure your browser to notify you when cookies are being used.',
      'Blocking essential technologies may prevent some WiAstro features from working properly.',
      'Where required by law, WiAstro will provide a consent mechanism for non-essential technologies.',
    ],
  },
  {
    title: '5.8 Third-Party Technologies',
    body: [
      'Certain third-party providers may use cookies or similar technologies when providing services to WiAstro.',
      'We will review these technologies and update this Policy as needed to reflect material changes.',
    ],
  },
  {
    title: '5.9 Contact',
    body: [
      <p key="c"><b>Fitness Boise — DBA WiAstro Mind Trainer</b><br />9169 W State St, Garden City, ID 83714<br />Email: <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a></p>,
    ],
  },
];

/* ================= 6. Children's Privacy Policy ================= */

const CHILDRENS = [
  {
    title: '6.1 Age Restriction',
    body: [
      'WiAstro Mind Trainer is designed exclusively for adults aged 18 and older.',
      'Individuals under 18 are not permitted to create accounts, subscribe, or use the Services.',
    ],
  },
  {
    title: '6.2 Information From Minors',
    body: [
      'We do not knowingly collect personal information from individuals under 18 for the purpose of providing an account or Services to them.',
      'If we become aware that an individual under 18 has created an account or submitted personal information, we may suspend or terminate the account and take reasonable steps to delete associated information.',
      'Certain information may be retained where required by law or necessary for legitimate legal, security, or fraud-prevention purposes.',
    ],
  },
  {
    title: "6.3 Reporting a Minor's Account",
    body: [
      'If you believe that an individual under 18 has created an account or provided personal information to WiAstro, contact:',
      <p key="m"><a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a></p>,
      'Please provide enough information for us to investigate without unnecessarily disclosing additional personal information.',
    ],
  },
  {
    title: "6.4 No Children's Accounts",
    body: [
      'WiAstro does not offer children\'s accounts, parental accounts, or a child-directed version of the Services.',
    ],
  },
  {
    title: '6.5 Contact',
    body: [
      <p key="c"><b>Fitness Boise — DBA WiAstro Mind Trainer</b><br />9169 W State St, Garden City, ID 83714<br />Email: <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a></p>,
    ],
  },
];

/* ================= 7. Account Deletion Policy ================= */

const DELETION = [
  {
    title: '7.1 Your Right to Delete Your Account',
    body: [
      'You may request deletion of your WiAstro account and associated personal information through the account deletion feature within the application.',
      'We provide a confirmation step to help prevent accidental deletion.',
    ],
  },
  {
    title: '7.2 How to Delete Your Account',
    body: [
      'To request deletion:',
      [
        'Sign in to your WiAstro account.',
        'Open your account or settings area.',
        'Select the account deletion option.',
        'Review the deletion information.',
        'Confirm your request.',
      ],
      <>If you cannot access your account or the in-app deletion feature is unavailable, contact <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a>.</>,
    ],
  },
  {
    title: '7.3 What Happens After Deletion',
    body: [
      'After a valid deletion request is processed, we will take reasonable steps to delete or de-identify personal information associated with your account.',
      'Our target is to complete deletion from active systems within 30 days after confirmation of the request, except for information that must be retained.',
      'This may include account profile information, login credentials, personal training history, assessment information, account preferences, and other personal information associated with your account.',
    ],
  },
  {
    title: '7.4 Information We May Retain',
    body: [
      'We may retain limited information where reasonably necessary or legally required for:',
      [
        'Payment and transaction records.',
        'Tax and accounting obligations.',
        'Fraud prevention.',
        'Security investigations.',
        'Legal claims and disputes.',
        'Compliance with applicable law.',
        'Enforcement of our agreements.',
      ],
      'Financial records may be retained for up to seven years where needed for accounting, tax, or legal compliance.',
      'Retained information will be handled in accordance with applicable law and our Privacy Policy.',
    ],
  },
  {
    title: '7.5 Subscriptions and Deletion',
    body: [
      'If you delete your WiAstro account while you have an active Premium subscription bought directly through WiAstro, we cancel that subscription before the account is deleted.',
      'If a subscription was purchased through a third-party platform, cancel it through that platform as well.',
      'Any applicable refund rights remain subject to our Subscription and Billing Policy and applicable law.',
    ],
  },
  {
    title: '7.6 Published Content',
    body: [
      'Publicly published content may be subject to the ownership and licensing provisions in our Terms of Service.',
      'We will stop using deleted content in new marketing materials, subject to applicable law.',
      'Previously distributed materials, legally required records, and limited archival copies may remain where permitted by law.',
    ],
  },
  {
    title: '7.7 Backups',
    body: [
      'Information may remain in protected backups for up to 90 days before being overwritten or securely removed through normal retention procedures.',
      'We will not use retained backup information for ordinary active account operations after deletion.',
    ],
  },
  {
    title: '7.8 Confirmation',
    body: [
      'Where reasonably practicable, we will provide confirmation when the deletion request has been processed.',
    ],
  },
  {
    title: '7.9 Contact',
    body: [
      <p key="c"><b>Fitness Boise — DBA WiAstro Mind Trainer</b><br />9169 W State St, Garden City, ID 83714<br />Email: <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a></p>,
    ],
  },
];

/* ================= 8. Accessibility Statement ================= */

const ACCESSIBILITY = [
  {
    title: '8.1 Our Commitment',
    body: [
      'Fitness Boise, doing business as WiAstro Mind Trainer, is committed to making WiAstro accessible and usable for as many people as reasonably possible.',
      'We believe people should have the opportunity to access brain-training and educational tools regardless of ability.',
    ],
  },
  {
    title: '8.2 Accessibility Goals',
    body: [
      'We aim to improve accessibility across our website and application, including:',
      [
        'Clear and understandable navigation.',
        'Readable text and appropriate contrast.',
        'Keyboard accessibility where practical.',
        'Compatibility with commonly used assistive technologies.',
        'Meaningful labels and instructions.',
        'Clear feedback for interactive exercises.',
        'Responsive layouts across supported devices.',
      ],
      'We use the Web Content Accessibility Guidelines (WCAG) as a reference for improving accessibility.',
      'Our target is WCAG 2.2 Level AA where reasonably practicable.',
      'We do not claim that every part of WiAstro currently meets every WCAG requirement.',
    ],
  },
  {
    title: '8.3 Known Limitations',
    body: [
      'Some brain-training exercises involve visual, auditory, timing, or interaction-based tasks that may present accessibility challenges for certain users.',
      'We aim to identify and improve accessibility barriers as the application develops.',
      'Some exercises may not be suitable for every user or assistive technology.',
    ],
  },
  {
    title: '8.4 Feedback and Assistance',
    body: [
      'We welcome feedback about accessibility barriers.',
      'If you experience difficulty using WiAstro or need assistance accessing a feature, contact:',
      <p key="m"><a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a></p>,
      'Please describe the page or feature involved and the difficulty you encountered.',
      'We will make reasonable efforts to review accessibility concerns and identify possible improvements.',
    ],
  },
  {
    title: '8.5 Updates',
    body: [
      "We may update this Accessibility Statement as WiAstro's accessibility features and practices evolve.",
    ],
  },
];

/* ================= Page components ================= */

export function TermsPage() {
  return <PolicyPage kicker="Legal" title="Terms of Service" sections={TERMS} />;
}

export function PrivacyPolicyPage() {
  return <PolicyPage kicker="Legal" title="Privacy Policy" sections={PRIVACY} />;
}

export function DisclaimerPage() {
  return <PolicyPage kicker="Science" title="Medical and Cognitive Disclaimer" sections={DISCLAIMER} />;
}

export function SubscriptionPolicyPage() {
  return <PolicyPage kicker="Billing" title="Subscription and Billing Policy" sections={SUBSCRIPTION} />;
}

export function CookiePolicyPage() {
  return <PolicyPage kicker="Legal" title="Cookie Policy" sections={COOKIES} />;
}

export function ChildrensPrivacyPage() {
  return <PolicyPage kicker="Privacy" title="Children's Privacy Policy" sections={CHILDRENS} />;
}

export function DataRequestsPage() {
  return <PolicyPage kicker="Privacy" title="Account Deletion Policy" sections={DELETION} />;
}

export function AccessibilityPage() {
  return <PolicyPage kicker="Accessibility" title="Accessibility Statement" sections={ACCESSIBILITY} />;
}

export function ContactPage() {
  return (
    <LegalShell
      kicker="Help"
      title="Contact & Support"
      sub="How to reach the WiAstro Mind Trainer team, send a privacy request, or appeal a moderation decision."
    >
      <section className="card">
        <h2>Support</h2>
        <AddressBlock />
        <p>Website: <a href={WEBSITE} style={LINK_STYLE}>{WEBSITE}</a></p>
        <p>WiAstro Mind Trainer is operated by Fitness Boise, doing business as WiAstro Mind Trainer. Support is available by email at <a href={`mailto:${SUPPORT_EMAIL}`} style={LINK_STYLE}>{SUPPORT_EMAIL}</a>.</p>
      </section>
      <section className="card">
        <h2>What we can help with</h2>
        <Bullets items={[
          'Signing in, email verification and password-reset problems.',
          'Access, correction, export or deletion of your personal data.',
          'Privacy requests and questions about this website or application.',
          'Moderation decisions and appeals, within 30 days of the notice.',
          'Billing, subscriptions, cancellation and payment problems.',
          'Bug reports, exercise problems, scoring questions and accessibility feedback.',
        ]} />
      </section>
      <section className="card">
        <h2>What not to send by email</h2>
        <p>Never send your password or one-time links. WiAstro staff will not ask for your password. Do not send full card numbers by email; card payments are handled by our payment provider on its own pages.</p>
      </section>
      <section className="card">
        <h2>Legal policies</h2>
        <p>Read our <Link to="/terms" style={LINK_STYLE}>Terms of Service</Link>, <Link to="/privacy" style={LINK_STYLE}>Privacy Policy</Link>, <Link to="/disclaimer" style={LINK_STYLE}>Medical and Cognitive Disclaimer</Link>, <Link to="/subscription-policy" style={LINK_STYLE}>Subscription and Billing Policy</Link>, <Link to="/cookies" style={LINK_STYLE}>Cookie Policy</Link>, <Link to="/childrens-privacy" style={LINK_STYLE}>Children's Privacy Policy</Link>, <Link to="/data-requests" style={LINK_STYLE}>Account Deletion Policy</Link> and <Link to="/accessibility" style={LINK_STYLE}>Accessibility Statement</Link>.</p>
      </section>
    </LegalShell>
  );
}
