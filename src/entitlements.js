// Free and Premium entitlements. The account plan comes from the server
// (/api/auth/me). These helpers decide what the interface shows.
// The Worker enforces the same program list in PUT /api/data and
// POST /api/data/import-local, and serves advanced insights only to Premium.

export const FREE_PROGRAM_IDS = ['memory-foundations', 'focus-reset'];
export const FREE_MAX_SESSION_MINUTES = 10;
export const PREMIUM_MAX_SESSION_MINUTES = 45;

export const isFreeProgram = (programId) => FREE_PROGRAM_IDS.includes(programId);

// A program needs Premium only when it is not a starter program and the account
// has no existing progress in it (existing progress is grandfathered).
export const programNeedsPremium = (programId, isPremium, hasExistingState = false) =>
  !isPremium && !isFreeProgram(programId) && !hasExistingState;

export const effectiveSessionMinutes = (minutes, isPremium) => {
  const n = Number.isFinite(Number(minutes)) ? Number(minutes) : 8;
  const cap = isPremium ? PREMIUM_MAX_SESSION_MINUTES : FREE_MAX_SESSION_MINUTES;
  return Math.max(3, Math.min(cap, Math.round(n)));
};

export const FREE_FEATURES = [
  'All 126 exercises and 16 game types',
  'Daily and plan workouts up to 10 minutes',
  'Two starter programs: Memory Foundations and Focus Reset',
  'Progress, history, challenges, trophies, lessons and memory decks',
  'Two-week progress analytics and data export',
];

export const PREMIUM_FEATURES = [
  'All 12 training programs with assessments and before/after comparisons',
  'Workouts up to 45 minutes long',
  'Advanced analytics: 28-day trends, skill breakdown and next-step suggestions',
  'The rule-based coach (not an AI coach)',
];
