import { describe, expect, it, vi } from 'vitest';
import { bindHiddenFlush } from './saveFlush.js';

function makeTarget() {
  const map = new Map();
  return {
    visibilityState: 'visible',
    addEventListener(type, fn) {
      if (!map.has(type)) map.set(type, new Set());
      map.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      if (map.has(type)) map.get(type).delete(fn);
    },
    dispatch(type) {
      for (const fn of [...(map.get(type) || [])]) fn();
    },
    count(type) {
      return (map.get(type) || new Set()).size;
    },
  };
}

function setup(pending = true) {
  const win = makeTarget();
  const doc = makeTarget();
  let has = pending;
  const flush = vi.fn();
  const unbind = bindHiddenFlush({ hasPending: () => has, flush, win, doc });
  return { win, doc, flush, unbind, setPending: (v) => { has = v; } };
}

describe('hidden page flush', () => {
  it('flushes a waiting save with keepalive on pagehide', () => {
    const { win, flush } = setup(true);
    win.dispatch('pagehide');
    expect(flush).toHaveBeenCalledTimes(1);
    expect(flush).toHaveBeenCalledWith({ keepalive: true });
  });

  it('does not flush when there is nothing pending', () => {
    const { win, flush, setPending } = setup(false);
    win.dispatch('pagehide');
    expect(flush).not.toHaveBeenCalled();
    setPending(true);
    win.dispatch('pagehide');
    expect(flush).toHaveBeenCalledTimes(1);
  });

  it('flushes when the page becomes hidden, but not when it becomes visible', () => {
    const { doc, flush } = setup(true);
    doc.visibilityState = 'visible';
    doc.dispatch('visibilitychange');
    expect(flush).not.toHaveBeenCalled();
    doc.visibilityState = 'hidden';
    doc.dispatch('visibilitychange');
    expect(flush).toHaveBeenCalledTimes(1);
    expect(flush).toHaveBeenCalledWith({ keepalive: true });
  });

  it('removes both listeners on cleanup', () => {
    const { win, doc, flush, unbind } = setup(true);
    unbind();
    expect(win.count('pagehide')).toBe(0);
    expect(doc.count('visibilitychange')).toBe(0);
    win.dispatch('pagehide');
    doc.visibilityState = 'hidden';
    doc.dispatch('visibilitychange');
    expect(flush).not.toHaveBeenCalled();
  });
});
