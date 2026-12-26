import React, { Suspense, lazy } from 'react';
import { Route, Routes } from 'react-router-dom';
import { AppProvider } from './store.jsx';
import { LoginPage, ForgotPasswordPage, AgeConfirmationPage } from './AuthPages.jsx';
import Loading from './Loading.jsx';
import './appTheme.css';
import './appThemeAudit.css';
import {
  PrivacyPolicyPage, TermsPage, SubscriptionPolicyPage, DisclaimerPage, ContactPage, DataRequestsPage,
  CookiePolicyPage, ChildrensPrivacyPage, AccessibilityPage,
} from './LegalPages.jsx';

// The authenticated app (dashboard, library, 16 game engines, assessment and
// secondary pages) is a separate chunk, loaded only when a protected URL opens.
const AppShell = lazy(() => import('./AppShell.jsx'));
const ResetPasswordPage = lazy(() => import('./extraPages.jsx').then((m) => ({ default: m.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => import('./extraPages.jsx').then((m) => ({ default: m.VerifyEmailPage })));

// Everything except the public landing page lives here, behind the app store
// and the app theme styles. The landing page loads without this chunk.
export default function AppRoutes() {
  return (
    <AppProvider>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/age-confirmation" element={<AgeConfirmationPage />} />
        <Route path="/app/age-confirmation" element={<AgeConfirmationPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<Suspense fallback={<Loading />}><ResetPasswordPage /></Suspense>} />
        <Route path="/verify-email" element={<Suspense fallback={<Loading />}><VerifyEmailPage /></Suspense>} />

        {/* Public legal and support pages. These must work without login. */}
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/subscription-policy" element={<SubscriptionPolicyPage />} />
        <Route path="/disclaimer" element={<DisclaimerPage />} />
        <Route path="/cookies" element={<CookiePolicyPage />} />
        <Route path="/childrens-privacy" element={<ChildrensPrivacyPage />} />
        <Route path="/accessibility" element={<AccessibilityPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/data-requests" element={<DataRequestsPage />} />

        <Route path="/*" element={<Suspense fallback={<Loading />}><AppShell /></Suspense>} />
      </Routes>
    </AppProvider>
  );
}
