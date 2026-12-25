import React from 'react';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import {
  PrivacyPolicyPage, TermsPage, SubscriptionPolicyPage, DisclaimerPage, ContactPage, DataRequestsPage,
  LegalFooterLinks, LEGAL_LINKS,
} from './LegalPages.jsx';

const render = (Component) => renderToStaticMarkup(
  React.createElement(MemoryRouter, null, React.createElement(Component))
);

const PAGES = [
  ['Privacy Policy', PrivacyPolicyPage],
  ['Terms of Service', TermsPage],
  ['Subscription & Cancellation Policy', SubscriptionPolicyPage],
  ['Brain-training Disclaimer', DisclaimerPage],
  ['Contact & Support', ContactPage],
  ['Account Deletion & Data Requests', DataRequestsPage],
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
  it('has six legal links with unique routes', () => {
    expect(LEGAL_LINKS).toHaveLength(6);
    expect(new Set(LEGAL_LINKS.map(([to]) => to)).size).toBe(6);
    for (const [to] of LEGAL_LINKS) expect(to.startsWith('/')).toBe(true);
  });

  it('renders every legal page with accurate provider and contact facts', () => {
    for (const [name, Page] of PAGES) {
      const html = render(Page);
      expect(html.length, `${name} renders`).toBeGreaterThan(1200);
      expect(html, `${name} contact`).toContain('support@wiastro.com');
      expect(html, `${name} legal links`).toContain('href="/privacy"');
      expect(html, `${name} terms link`).toContain('href="/terms"');
      expect(html, `${name} draft note`).toMatch(/Launch draft/);
    }
    const privacy = render(PrivacyPolicyPage);
    for (const fact of ['Cloudflare', 'Resend', 'Stripe', 'PBKDF2', 'localStorage', '13', 'Delete account', 'Export my data']) {
      expect(privacy, `privacy mentions ${fact}`).toContain(fact);
    }
    const terms = render(TermsPage);
    for (const fact of ['13', 'parent or guardian', 'Premium', 'Stripe']) expect(terms, `terms mentions ${fact}`).toContain(fact);
    const sub = render(SubscriptionPolicyPage);
    for (const fact of ['$7.99', '$59', 'Stripe', 'billing portal', 'rule-based', 'not an AI coach', 'payments are not open yet']) {
      expect(sub.toLowerCase(), `subscription policy mentions ${fact}`).toContain(fact.toLowerCase());
    }
    const disclaimer = render(DisclaimerPage);
    for (const fact of ['not a medical device', 'scores describe how you did', 'SCORING.md']) {
      expect(disclaimer.toLowerCase(), `disclaimer mentions ${fact}`).toContain(fact.toLowerCase());
    }
    const data = render(DataRequestsPage);
    for (const fact of ['Delete account', 'Export my data', 'Cloudflare', 'Resend', 'Stripe']) {
      expect(data, `data requests mentions ${fact}`).toContain(fact);
    }
    expect(render(LegalFooterLinks)).toContain('href="/data-requests"');
  });

  it('makes no unsupported medical, IQ, brain-age, cure or certainty claims', () => {
    for (const [name, Page] of PAGES) {
      expect(violations(render(Page)), `${name} has no banned claims`).toEqual([]);
    }
  });

  it('exposes all six legal pages as public routes and links them in signup', () => {
    const app = read('./App.jsx');
    for (const [to] of LEGAL_LINKS) {
      expect(app, `public route ${to}`).toContain(`path="${to}"`);
    }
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
    expect(auth).toMatch(/By creating an account, you agree to our/);
  });
});
