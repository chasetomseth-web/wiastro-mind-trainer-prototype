import { describe, expect, it } from 'vitest';
import {
  FREE_PROGRAM_IDS, FREE_MAX_SESSION_MINUTES, PREMIUM_MAX_SESSION_MINUTES,
  isFreeProgram, programNeedsPremium, effectiveSessionMinutes,
  FREE_FEATURES, PREMIUM_FEATURES,
} from './entitlements.js';
import workerSource from '../worker/src/index.js?raw';

describe('free and premium entitlements', () => {
  it('keeps Memory Foundations and Focus Reset free and locks the other ten programs for free accounts', () => {
    expect(FREE_PROGRAM_IDS).toEqual(['memory-foundations', 'focus-reset']);
    expect(isFreeProgram('memory-foundations')).toBe(true);
    expect(isFreeProgram('focus-reset')).toBe(true);
    expect(programNeedsPremium('clear-logic', false, false)).toBe(true);
    expect(programNeedsPremium('memory-foundations', false, false)).toBe(false);
    expect(programNeedsPremium('clear-logic', true, false)).toBe(false);
  });

  it('grandfathers existing progress when a Premium account drops to Free', () => {
    expect(programNeedsPremium('clear-logic', false, true)).toBe(false);
  });

  it('caps free workouts at 10 minutes and premium workouts at 45 minutes', () => {
    expect(FREE_MAX_SESSION_MINUTES).toBe(10);
    expect(PREMIUM_MAX_SESSION_MINUTES).toBe(45);
    expect(effectiveSessionMinutes(20, false)).toBe(10);
    expect(effectiveSessionMinutes(20, true)).toBe(20);
    expect(effectiveSessionMinutes(99, true)).toBe(45);
    expect(effectiveSessionMinutes(2, true)).toBe(3);
    expect(effectiveSessionMinutes('abc', false)).toBe(8);
  });

  it('advertises only features the app implements', () => {
    const all = [...FREE_FEATURES, ...PREMIUM_FEATURES].join(' ');
    expect(all).toContain('126 exercises');
    expect(all).toContain('Two starter programs');
    expect(all).toContain('All 12 training programs');
    expect(all).toContain('Advanced analytics');
    expect(all).toContain('rule-based coach');
    expect(all).toContain('not an AI coach');
  });

  it('keeps the worker server-side free program list in step with the frontend list', () => {
    for (const id of FREE_PROGRAM_IDS) expect(workerSource).toContain(`'${id}'`);
    expect(workerSource).toContain('/api/premium/insights');
  });
});
