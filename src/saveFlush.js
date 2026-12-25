// Flush a pending progress save when the page is hidden or unloaded.
// pagehide and visibilitychange (hidden) are the reliable events on mobile
// browsers, where beforeunload may not fire. The caller flushes with
// keepalive so the request can finish after the page goes away.

export function bindHiddenFlush({ hasPending, flush, win = globalThis, doc = globalThis.document } = {}) {
  const onHide = () => {
    if (hasPending()) flush({ keepalive: true });
  };
  const onVisibility = () => {
    if (doc && doc.visibilityState === 'hidden') onHide();
  };
  if (win && typeof win.addEventListener === 'function') {
    win.addEventListener('pagehide', onHide);
  }
  if (doc && typeof doc.addEventListener === 'function') {
    doc.addEventListener('visibilitychange', onVisibility);
  }
  return () => {
    if (win && typeof win.removeEventListener === 'function') {
      win.removeEventListener('pagehide', onHide);
    }
    if (doc && typeof doc.removeEventListener === 'function') {
      doc.removeEventListener('visibilitychange', onVisibility);
    }
  };
}
