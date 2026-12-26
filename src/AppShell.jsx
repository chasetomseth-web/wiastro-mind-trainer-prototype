import React from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useApp } from './store.jsx';
import Loading from './Loading.jsx';
import {
  AppLayout, HomePage, TrainPage, GamesLibraryPage, GamePage, CollectionsPage, CollectionPage,
  MemoryPage, DeckPage, NewDeckPage, ChallengesPage, ProgressPage, ProfilePage,
  AnalyticsPage, AchievementsPage, RankingsPage, LearnPage, CoursePage, DiscoverPage, TopicsPage,
  ForYouPage, ArticlePage, CoachPage, AccountPage, NotFoundPage,
} from './pages.jsx';
import { WorkoutsPage, WorkoutSessionPage, ProgramPage } from './TrainingPages.jsx';
import { CommunityPage, LeaderboardsPage, PublicProfilePage, CommunitySettingsPage, ModerationPage, CommunityGuidelinesPage } from './CommunityPages.jsx';
import { SkillAssessmentPage } from './AssessmentPage.jsx';
import {
  WelcomePage, PlanPage, PersonalizePage, PremiumPage, PremiumThanksPage, FitTestPage,
  TrailMakingPage, SpanTestPage, DigitSymbolTestPage, TestsReportPage, TopicDetailPage,
  ResetPasswordPage, VerifyEmailPage,
} from './extraPages.jsx';

const SETUP_OPEN = ['/welcome', '/app/welcome', '/account', '/app/account'];

function Protected({ children }) {
  const { user, data, status } = useApp();
  const loc = useLocation();
  if (status === 'loading') return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  // Adults must confirm age and accept current policies before any app feature,
  // including existing accounts created before age confirmation existed.
  if (user.needsPolicyAcceptance) return <Navigate to="/age-confirmation" replace />;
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
  ['community', <CommunityPage />],
  ['community/settings', <CommunitySettingsPage />],
  ['community/guidelines', <CommunityGuidelinesPage />],
  ['community/u/:userId', <PublicProfilePage />],
  ['leaderboards', <LeaderboardsPage />],
  ['moderation', <ModerationPage />],
  ['account', <AccountPage />],
];

// Authenticated app routes, loaded as a separate chunk after sign-in so the
// public landing and login pages do not download the game engines and app shell.
export default function AppShell() {
  return (
    <Routes>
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
  );
}
