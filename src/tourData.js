// Guided tour definitions. Each step names a page route and a target element.
// The same definitions drive the full first-time tour and the replay buttons in Settings.

const DASHBOARD_STEPS = [
  {
    route: '/app',
    target: '[data-tour="dashboard-welcome"]',
    title: 'Your dashboard',
    text: 'This is your home base. It shows what to do next and how your training is going.',
  },
  {
    route: '/app',
    target: '[data-tour="start-training"]',
    title: 'Start today\'s training',
    text: 'Start today\'s training is your main action. It opens today\'s workout in one click.',
  },
  {
    route: '/app',
    target: '[data-tour="today-plan"]',
    title: 'Daily training plan',
    text: 'Your plan shows what is done, what is next, and why. Open Today\'s plan for the full list of today\'s items.',
  },
  {
    route: '/app',
    target: '[data-tour="progress-snapshot"]',
    title: 'Your progress',
    text: 'This snapshot sums up your real training. Select Progress for details, trends and analytics.',
  },
];

const LIBRARY_STEPS = [
  {
    route: '/app/games',
    target: '[data-tour="library-head"]',
    title: 'Exercise library',
    text: 'Every exercise lives here. Exercises are grouped by the brain skill they train.',
  },
  {
    route: '/app/games',
    target: '[data-tour="library-skills"]',
    title: 'Pick a skill, then a drill',
    text: 'Each card shows the skill, the game type and your personal best. Select a card to open that exercise.',
  },
];

const PROGRESS_STEPS = [
  {
    route: '/app/progress',
    target: '[data-tour="progress-head"]',
    title: 'Progress and analytics',
    text: 'Progress is your hub for results. Open any card to see a fuller view of your training.',
  },
  {
    route: '/app/progress',
    target: '[data-tour="progress-links"]',
    title: 'Your progress tools',
    text: 'See your practice profile, performance analytics, trophies, challenges, leaderboards and community.',
  },
  {
    route: '/app/analytics',
    target: '[data-tour="analytics-stats"]',
    title: 'Performance analytics',
    text: 'These totals come from your saved sessions. Scroll down for weekly trends, skill trends and personal bests.',
  },
];

const COACH_STEPS = [
  {
    route: '/app/coach',
    target: '[data-tour="coach-head"]',
    title: 'Coach',
    text: 'Coach reads your own training numbers and suggests the next step. It is a rule-based helper, not an AI coach.',
  },
  {
    route: '/app/coach',
    target: '[data-tour="coach-panel"]',
    title: 'Ask about your training',
    text: 'Ask a question or choose a suggested question. Coach answers in plain words and links to the next drill or lesson.',
  },
];

const DISCOVER_STEPS = [
  {
    route: '/app/discover',
    target: '[data-tour="discover-head"]',
    title: 'Discover',
    text: 'Discover holds short, practical articles about memory, attention and reasoning.',
  },
  {
    route: '/app/discover',
    target: '[data-tour="discover-featured"]',
    title: 'Find your reading',
    text: 'Open your personal reading feed or browse articles by topic. You can also filter the article list below.',
  },
  {
    route: '/app/discover',
    target: '[data-tour="discover-articles"]',
    title: 'Read an article',
    text: 'Select any article card to read it. Your finished articles are saved to your progress.',
  },
];

const DAILY_PLAN_STEPS = [
  {
    route: '/app',
    target: '[data-tour="today-plan"]',
    title: 'Your daily training plan',
    text: 'Your plan is built from your focus areas, weakest skills and next lesson. It stays the same for the whole day.',
  },
  {
    route: '/app',
    target: '[data-tour="start-training"]',
    title: 'One clear next step',
    text: 'Select Start today\'s training to begin. Your progress and streak save as you finish each session.',
  },
];

export const FEATURE_TOURS = [
  { id: 'dashboard', label: 'Dashboard', description: 'Home, daily training and your progress snapshot.', steps: DASHBOARD_STEPS },
  { id: 'daily-plan', label: 'Daily training plan', description: 'How today\'s plan works and how to start.', steps: DAILY_PLAN_STEPS },
  { id: 'library', label: 'Exercise library', description: 'Browse exercises by skill and open a drill.', steps: LIBRARY_STEPS },
  { id: 'progress', label: 'Progress and analytics', description: 'Your results hub and performance analytics.', steps: PROGRESS_STEPS },
  { id: 'coach', label: 'Coach', description: 'Ask Coach about your own training numbers.', steps: COACH_STEPS },
  { id: 'discover', label: 'Discover', description: 'Find and read short articles.', steps: DISCOVER_STEPS },
];

export const TOURS = {
  full: {
    label: 'Full tour',
    description: 'A guided walk through every main feature.',
    steps: [
      ...DASHBOARD_STEPS,
      ...LIBRARY_STEPS,
      ...PROGRESS_STEPS,
      ...COACH_STEPS,
      ...DISCOVER_STEPS,
    ],
  },
  ...Object.fromEntries(FEATURE_TOURS.map((t) => [t.id, t])),
};

export function shouldAutoStartTour({ status, user, data, pathname }) {
  return !!(
    status === 'ready'
    && user
    && pathname === '/app'
    && data
    && data.setup
    && data.setup.done
    && !(data.onboarding && data.onboarding.completed)
  );
}
