import { describe, expect, it } from 'vitest';
import { readLocalProgress, clearLocalProgress, LOCAL_DATA_PREFIX } from './migrate.js';

function fakeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    dump: () => Object.fromEntries(map),
  };
}

describe('local progress migration', () => {
  it('returns saved progress for the matching email, ignoring case and spaces', () => {
    const store = fakeStorage({ [LOCAL_DATA_PREFIX + 'ada@example.com']: JSON.stringify({ sessions: [{ id: 's1' }], records: 2 }) });
    const got = readLocalProgress('  Ada@Example.com ', store);
    expect(got).toEqual({ sessions: [{ id: 's1' }], records: 2 });
  });

  it('returns null when there is nothing saved for that email', () => {
    const store = fakeStorage({ [LOCAL_DATA_PREFIX + 'other@example.com']: '{"sessions":[]}' });
    expect(readLocalProgress('ada@example.com', store)).toBeNull();
  });

  it('returns null for broken or non-object local data', () => {
    expect(readLocalProgress('a@b.co', fakeStorage({ [LOCAL_DATA_PREFIX + 'a@b.co']: '{not json' }))).toBeNull();
    expect(readLocalProgress('a@b.co', fakeStorage({ [LOCAL_DATA_PREFIX + 'a@b.co']: '[1,2,3]' }))).toBeNull();
    expect(readLocalProgress('a@b.co', fakeStorage({ [LOCAL_DATA_PREFIX + 'a@b.co']: '"text"' }))).toBeNull();
  });

  it('returns null with no storage or no email', () => {
    expect(readLocalProgress('a@b.co', null)).toBeNull();
    expect(readLocalProgress('', fakeStorage({ [LOCAL_DATA_PREFIX + 'a@b.co']: '{}' }))).toBeNull();
  });

  it('clears only the progress of the given email', () => {
    const store = fakeStorage({ [LOCAL_DATA_PREFIX + 'a@b.co']: '{}', [LOCAL_DATA_PREFIX + 'keep@b.co']: '{}' });
    clearLocalProgress('A@B.CO', store);
    expect(store.dump()).toEqual({ [LOCAL_DATA_PREFIX + 'keep@b.co']: '{}' });
  });
});
