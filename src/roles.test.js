import { describe, it, expect } from 'vitest';
import { canAccessModeration } from './roles.js';

describe('moderation access helper', () => {
  it('allows only accounts with the admin role', () => {
    expect(canAccessModeration({ role: 'admin' })).toBe(true);
    expect(canAccessModeration({ role: 'user' })).toBe(false);
    expect(canAccessModeration({ role: 'premium' })).toBe(false);
    expect(canAccessModeration({ role: 'ADMIN' })).toBe(false);
    expect(canAccessModeration({})).toBe(false);
    expect(canAccessModeration(null)).toBe(false);
    expect(canAccessModeration(undefined)).toBe(false);
  });
});
