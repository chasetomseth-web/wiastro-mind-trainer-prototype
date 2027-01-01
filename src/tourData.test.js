import { describe, it, expect } from 'vitest';
import { TOURS, FEATURE_TOURS, shouldAutoStartTour } from './tourData.js';

describe('guided tour definitions', () => {
  it('has the full tour and an individual tour for each major feature', () => {
    expect(Object.keys(TOURS)).toEqual(expect.arrayContaining(['full', 'dashboard', 'daily-plan', 'library', 'progress', 'coach', 'discover']));
    for (const tour of Object.values(TOURS)) {
      expect(tour.steps.length).toBeGreaterThan(0);
      for (const step of tour.steps) {
        expect(step.route.startsWith('/app')).toBe(true);
        expect(step.target.startsWith('[data-tour=')).toBe(true);
        expect(step.title.length).toBeGreaterThan(2);
        expect(step.text.length).toBeGreaterThan(10);
      }
    }
  });

  it('full tour covers each feature and ends with Discover', () => {
    const targets = TOURS.full.steps.map((s) => s.target);
    for (const t of FEATURE_TOURS) {
      expect(targets.some((x) => t.steps.some((s) => s.target === x))).toBe(true);
    }
    expect(targets.at(-1)).toBe('[data-tour="discover-articles"]');
    expect(new Set(targets).size).toBe(targets.length);
  });

  it('individual feature tours stay on one feature route', () => {
    const progressRoutes = new Set(TOURS.progress.steps.map((s) => s.route));
    expect(progressRoutes).toEqual(new Set(['/app/progress', '/app/analytics']));
    for (const t of FEATURE_TOURS.filter((x) => x.id !== 'progress')) {
      expect(new Set(t.steps.map((s) => s.route)).size, t.id).toBe(1);
    }
  });

  it('auto-starts only for a signed-in user with setup done and no completed tour', () => {
    const base = { status: 'ready', user: { id: 'u1' }, data: { setup: { done: true }, onboarding: { completed: false } }, pathname: '/app' };
    expect(shouldAutoStartTour(base)).toBe(true);
    expect(shouldAutoStartTour({ ...base, pathname: '/app/account' })).toBe(false);
    expect(shouldAutoStartTour({ ...base, user: null })).toBe(false);
    expect(shouldAutoStartTour({ ...base, status: 'loading' })).toBe(false);
    expect(shouldAutoStartTour({ ...base, data: { setup: { done: false } } })).toBe(false);
    expect(shouldAutoStartTour({ ...base, data: { setup: { done: true }, onboarding: { completed: true } } })).toBe(false);
    expect(shouldAutoStartTour({ ...base, data: {} })).toBe(false);
  });
});
