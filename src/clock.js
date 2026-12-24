// Shared play clock for game engines. Pausing freezes pending timers and frame
// callbacks, and removes paused time from reaction measurements. Game state,
// scores and levels stay in the mounted engine, so Resume continues exactly
// where the player stopped.

let paused = false;
let pausedAt = 0;
let pausedTotal = 0;
let nextId = 1;
const timers = new Map();
const frames = new Map();

export const isPaused = () => paused;

// Active performance time: paused intervals are removed.
export const now = () => (paused ? pausedAt : performance.now()) - pausedTotal;

export function setTimeoutPaused(fn, ms) {
  const id = nextId++;
  const entry = {
    fn,
    remaining: Math.max(0, Number(ms) || 0),
    startedAt: paused ? null : performance.now(),
    handle: null,
  };
  if (!paused) {
    entry.handle = globalThis.setTimeout(() => {
      timers.delete(id);
      fn();
    }, entry.remaining);
  }
  timers.set(id, entry);
  return id;
}

export function clearTimeoutPaused(id) {
  const entry = timers.get(id);
  if (!entry) return;
  if (entry.handle !== null) globalThis.clearTimeout(entry.handle);
  timers.delete(id);
}

function scheduleFrame(id, entry) {
  entry.handle = globalThis.requestAnimationFrame(() => {
    if (paused) return;
    frames.delete(id);
    entry.fn(now());
  });
}

export function requestFrame(cb) {
  const id = nextId++;
  const entry = { fn: cb, handle: null };
  frames.set(id, entry);
  if (!paused) scheduleFrame(id, entry);
  return id;
}

export function cancelFrame(id) {
  const entry = frames.get(id);
  if (!entry) return;
  if (entry.handle !== null) globalThis.cancelAnimationFrame(entry.handle);
  frames.delete(id);
}

export function pauseClock() {
  if (paused) return;
  paused = true;
  pausedAt = performance.now();
  for (const entry of timers.values()) {
    if (entry.handle === null) continue;
    globalThis.clearTimeout(entry.handle);
    entry.handle = null;
    entry.remaining = Math.max(0, entry.remaining - (pausedAt - entry.startedAt));
    entry.startedAt = null;
  }
  for (const entry of frames.values()) {
    if (entry.handle !== null) {
      globalThis.cancelAnimationFrame(entry.handle);
      entry.handle = null;
    }
  }
}

export function resumeClock() {
  if (!paused) return;
  const p = performance.now();
  pausedTotal += p - pausedAt;
  paused = false;
  for (const [id, entry] of [...timers]) {
    if (entry.handle !== null) continue;
    entry.startedAt = p;
    entry.handle = globalThis.setTimeout(() => {
      timers.delete(id);
      entry.fn();
    }, entry.remaining);
  }
  for (const [id, entry] of [...frames]) {
    if (entry.handle === null) scheduleFrame(id, entry);
  }
}

// Leave the play surface: drop anything still pending and unfreeze the clock.
export function resetClock() {
  resumeClock();
  for (const entry of timers.values()) {
    if (entry.handle !== null) globalThis.clearTimeout(entry.handle);
  }
  for (const entry of frames.values()) {
    if (entry.handle !== null) globalThis.cancelAnimationFrame(entry.handle);
  }
  timers.clear();
  frames.clear();
}
