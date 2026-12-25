import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AppProvider, useApp } from './store.jsx';
import { LoginPage, ForgotPasswordPage } from './AuthPages.jsx';
import LandingPage from './LandingPage.jsx';
import {
  AppLayout, HomePage, TrainPage, GamesLibraryPage, GamePage, CollectionsPage, CollectionPage,
  MemoryPage, DeckPage, NewDeckPage, ChallengesPage, ProgressPage, ProfilePage,
  AnalyticsPage, AchievementsPage, RankingsPage, LearnPage, CoursePage, DiscoverPage, TopicsPage,
  ForYouPage, ArticlePage, CoachPage, AccountPage, NotFoundPage,
} from './pages.jsx';
import { WorkoutsPage, WorkoutSessionPage, ProgramPage } from './TrainingPages.jsx';
import { SkillAssessmentPage } from './AssessmentPage.jsx';
import {
  WelcomePage, PlanPage, PersonalizePage, PremiumPage, PremiumThanksPage, FitTestPage,
  TrailMakingPage, SpanTestPage, DigitSymbolTestPage, TestsReportPage, TopicDetailPage, ResetPasswordPage, VerifyEmailPage,
} from './extraPages.jsx';
import {
  PrivacyPolicyPage, TermsPage, SubscriptionPolicyPage, DisclaimerPage, ContactPage, DataRequestsPage,
} from './LegalPages.jsx';

const SETUP_OPEN = ['/welcome', '/app/welcome', '/account', '/app/account'];

function Loading() {
  return (
    <div className="app-loading" role="status" aria-live="polite">
      <div className="app-loading-card">
        <img className="logoimg big" src={`${import.meta.env.BASE_URL}logo.png`} alt="Wiastro MindTrainer logo" />
        <div className="app-loading-brand">WiAstro <em>MindTrainer</em></div>
        <div className="app-loading-ring" aria-hidden="true" />
        <p className="muted">Loading your account…</p>
      </div>
    </div>
  );
}

function Protected({ children }) {
  const { user, data, status } = useApp();
  const loc = useLocation();
  if (status === 'loading') return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  // /welcome stays visible while the quick setup is unfinished.
  if (!(data.setup && data.setup.done) && !SETUP_OPEN.includes(loc.pathname)) {
    return <Navigate to="/welcome" replace />;
  }
  return children;
}

const PAGES = [
  ['welcome', <WelcomePage />],
  ['plan', <PlanPage />],
  ['personalize', <PersonalizePage />],
  ['premium', <PremiumPage />],
  ['premium/thank-you', <PremiumThanksPage />],
  ['fit-test', <FitTestPage />],
  ['assessment', <SkillAssessmentPage />],
  ['tests', <TrailMakingPage />],
  ['tests/span', <SpanTestPage />],
  ['tests/digit-symbol', <DigitSymbolTestPage />],
  ['tests/report', <TestsReportPage />],
  ['train', <TrainPage />],
  ['games', <GamesLibraryPage />],
  ['games/:slug', <GamePage />],
  ['collections', <CollectionsPage />],
  ['collections/:id', <CollectionPage />],
  ['workouts', <WorkoutsPage />],
  ['workout', <WorkoutSessionPage />],
  ['programs/:programId', <ProgramPage />],
  ['memory', <MemoryPage />],
  ['memory/new', <NewDeckPage />],
  ['memory/:deckId', <DeckPage />],
  ['challenges', <ChallengesPage />],
  ['progress', <ProgressPage />],
  ['profile', <ProfilePage />],
  ['analytics', <AnalyticsPage />],
  ['achievements', <AchievementsPage />],
  ['rankings', <RankingsPage />],
  ['learn', <LearnPage />],
  ['learn/:courseId', <CoursePage />],
  ['discover', <DiscoverPage />],
  ['discover/topics', <TopicsPage />],
  ['discover/topics/:slug', <TopicDetailPage />],
  ['discover/:slug', <ArticlePage />],
  ['for-you', <ForYouPage />],
  ['coach', <CoachPage />],
  ['account', <AccountPage />],
];

export default function App() {
  return (
    <AppProvider>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />

        {/* Public legal and support pages. These must work without login. */}
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route path="/subscription-policy" element={<SubscriptionPolicyPage />} />
        <Route path="/disclaimer" element={<DisclaimerPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/data-requests" element={<DataRequestsPage />} />

        {/* /app/... routes */}
        <Route path="/app" element={<Protected><AppLayout /></Protected>}>
          <Route index element={<HomePage />} />
          {PAGES.map(([path, el]) => <Route key={path} path={path} element={el} />)}
          <Route path="*" element={<NotFoundPage />} />
        </Route>

        {/* Root aliases with the same paths as the live app: /train, /welcome, /premium, /tests ... */}
        <Route element={<Protected><AppLayout /></Protected>}>
          {PAGES.map(([path, el]) => <Route key={'root-' + path} path={path} element={el} />)}
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </AppProvider>
  );
}
