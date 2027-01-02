import React from 'react';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import {
  PrivacyPolicyPage, TermsPage, SubscriptionPolicyPage, DisclaimerPage, ContactPage, DataRequestsPage,
  CookiePolicyPage, ChildrensPrivacyPage, AccessibilityPage,
  LegalFooterLinks, LEGAL_LINKS,
} from './LegalPages.jsx';

const render = (Component) => renderToStaticMarkup(
  React.createElement(MemoryRouter, null, React.createElement(Component))
);

const PAGES = [
  ['Terms of Service', TermsPage],
  ['Privacy Policy', PrivacyPolicyPage],
  ['Medical and Cognitive Disclaimer', DisclaimerPage],
  ['Subscription and Billing Policy', SubscriptionPolicyPage],
  ['Cookie Policy', CookiePolicyPage],
  ["Children's Privacy Policy", ChildrensPrivacyPage],
  ['Account Deletion Policy', DataRequestsPage],
  ['Accessibility Statement', AccessibilityPage],
  ['Contact & Support', ContactPage],
];

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');

const NEGATION = /\b(not|no|never|without|cannot|nothing)\b|n['’]t\b/i;
const BANNED = [
  { name: 'IQ claim', re: /\bIQ\b/i },
  { name: 'brain age claim', re: /brain[- ]age/i },
  { name: 'dementia claim', re: /\b(dementia|alzheimer'?s?)\b/i },
  { name: 'cure claim', re: /\bcures?\b/i },
  { name: 'clinical proof claim', re: /clinically (proven|validated|effective|tested)/i },
  { name: 'certainty claim', re: /\b(100%|guaranteed)\b/i },
];

function violations(html) {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"');
  const out = [];
  for (const sentence of text.split(/(?<=[.!?])\s+|\n+/)) {
    for (const rule of BANNED) {
      if (rule.re.test(sentence) && !NEGATION.test(sentence)) out.push(`${rule.name}: ${sentence.trim().slice(0, 120)}`);
    }
  }
  return out;
}

describe('legal and support pages', () => {
  it('has nine legal links with unique routes', () => {
    expect(LEGAL_LINKS).toHaveLength(9);
    expect(new Set(LEGAL_LINKS.map(([to]) => to)).size).toBe(9);
    for (const [to] of LEGAL_LINKS) expect(to.startsWith('/')).toBe(true);
  });

  it('renders every legal page with accurate operator and contact facts', () => {
    for (const [name, Page] of PAGES) {
      const html = render(Page);
      expect(html.length, `${name} renders`).toBeGreaterThan(1200);
      expect(html, `${name} contact`).toContain('support@wiastro.com');
      expect(html, `${name} operator`).toContain('Fitness Boise d/b/a WiAstro');
      expect(html, `${name} old operator name`).not.toContain('Fitness Boise LLC');
      expect(html, `${name} address`).toContain('9169 W State St');
      expect(html, `${name} date`).toContain('December 31, 2026');
      expect(html, `${name} legal links`).toContain('href="/privacy"');
      expect(html, `${name} terms link`).toContain('href="/terms"');
    }
    const terms = render(TermsPage);
    for (const fact of ['18 years old', 'United States or Canada', 'Idaho', 'Boise, Idaho', '30 days', 'Premium', 'US$100', 'Account Deletion Policy']) {
      expect(terms, `terms mentions ${fact}`).toContain(fact);
    }
    const privacy = render(PrivacyPolicyPage);
    for (const fact of ['18 and older', 'password', 'Cookie Policy', '30 days', 'operational events older than 90 days', 'seven years', 'Canada', 'Account Deletion Policy']) {
      expect(privacy, `privacy mentions ${fact}`).toContain(fact);
    }
    const disclaimer = render(DisclaimerPage);
    for (const fact of ['not a healthcare provider', 'medical advice', 'IQ diagnosis', 'rule-based']) {
      expect(disclaimer.toLowerCase(), `disclaimer mentions ${fact}`).toContain(fact.toLowerCase());
    }
    const sub = render(SubscriptionPolicyPage);
    for (const fact of ['$7.99', '$59', '30-day money-back guarantee', 'renew', 'cancel']) {
      expect(sub.toLowerCase(), `subscription policy mentions ${fact}`).toContain(fact.toLowerCase());
    }
    const cookies = render(CookiePolicyPage);
    for (const fact of ['Essential technologies', 'Analytics technologies', 'local storage']) {
      expect(cookies.toLowerCase(), `cookie policy mentions ${fact}`).toContain(fact.toLowerCase());
    }
    const children = render(ChildrensPrivacyPage);
    for (const fact of ['18 and older', 'under 18', 'child-directed version']) {
      expect(children.toLowerCase(), `children's privacy mentions ${fact}`).toContain(fact.toLowerCase());
    }
    const data = render(DataRequestsPage);
    for (const fact of ['How to Delete Your Account', '30 days', 'Backup copies are limited and time-bound', 'seven years']) {
      expect(data, `account deletion mentions ${fact}`).toContain(fact);
    }
    const a11y = render(AccessibilityPage);
    for (const fact of ['WCAG 2.2 Level AA', 'Known Limitations', 'support@wiastro.com']) {
      expect(a11y, `accessibility mentions ${fact}`).toContain(fact);
    }
    expect(render(LegalFooterLinks)).toContain('href="/accessibility"');
    expect(render(LegalFooterLinks)).toContain('href="/data-requests"');
  });

  it('makes no unsupported medical, IQ, brain-age, cure or certainty claims', () => {
    for (const [name, Page] of PAGES) {
      expect(violations(render(Page)), `${name} has no banned claims`).toEqual([]);
    }
  });

  it('exposes all legal pages as public routes and links them in signup', () => {
    const app = read('./AppRoutes.jsx');
    for (const [to] of LEGAL_LINKS) {
      expect(app, `public route ${to}`).toContain(`path="${to}"`);
    }
    expect(read('./App.jsx')).toContain('LandingPage');
    const shell = read('./AppShell.jsx');
    expect(shell, 'protected routes live in the lazy app shell').toContain('<Protected>');
    const legalRouteStart = app.indexOf('<Route path="/privacy"');
    const appCatchAllStart = app.indexOf('<Route path="/*"');
    expect(legalRouteStart).toBeGreaterThan(-1);
    expect(appCatchAllStart).toBeGreaterThan(-1);
    expect(legalRouteStart).toBeLessThan(appCatchAllStart);
    const auth = read('./AuthPages.jsx');
    expect(auth).toContain('to="/terms"');
    expect(auth).toContain('to="/privacy"');
    expect(auth).toContain('LegalFooterLinks');
    expect(auth).toContain('I confirm that I am 18 years of age or older');
    expect(auth).toMatch(/I have read and accept the/);
  });
});
