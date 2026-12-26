import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api.js';
import './landing.css';

const LOGO = `${import.meta.env.BASE_URL}logo.webp`;
const ASSETS = {
  hero: `${import.meta.env.BASE_URL}assets/hero-woman.webp`,
  comic: `${import.meta.env.BASE_URL}assets/how-it-works-comic.webp`,
  lifestyle: `${import.meta.env.BASE_URL}assets/lifestyle-phone.webp`,
  horizon: `${import.meta.env.BASE_URL}assets/morning-horizon.webp`,
};

const FREE_GUEST_ROUNDS = 10;

// One figure per step for the two-column step grid on tablet and mobile widths.
const STEP_ART = [
  { src: `${import.meta.env.BASE_URL}assets/how-step-1.webp`, width: 158 },
  { src: `${import.meta.env.BASE_URL}assets/how-step-2.webp`, width: 210 },
  { src: `${import.meta.env.BASE_URL}assets/how-step-3.webp`, width: 274 },
  { src: `${import.meta.env.BASE_URL}assets/how-step-4.webp`, width: 275 },
];

const STEPS = [
  ['Discover your starting point', 'Get a personalized snapshot of your cognitive strengths and weaknesses.'],
  ['Play your daily workout', 'Train 12 cognitive skills with 126 engaging brain exercises.'],
  ['Challenge your mind', 'Adaptive training adjusts to your performance as you progress.'],
  ['See your growth', 'Track your performance, celebrate milestones, and build a stronger daily habit.'],
];

const LEVEL_PREVIEW = [
  { level: 1, size: 3, grid: '3 × 3', tiles: 3, speed: '1.05s' },
  { level: 2, size: 3, grid: '3 × 3', tiles: 4, speed: '0.95s' },
  { level: 3, size: 3, grid: '3 × 3', tiles: 5, speed: '0.86s' },
  { level: 4, size: 3, grid: '3 × 3', tiles: 5, speed: '0.80s' },
  { level: 5, size: 4, grid: '4 × 4', tiles: 5, speed: '0.75s' },
  { level: 6, size: 4, grid: '4 × 4', tiles: 6, speed: '0.71s' },
  { level: 7, size: 4, grid: '4 × 4', tiles: 6, speed: '0.67s' },
  { level: 8, size: 4, grid: '4 × 4', tiles: 7, speed: '0.63s' },
  { level: 9, size: 5, grid: '5 × 5', tiles: 7, speed: '0.59s' },
  { level: 10, size: 5, grid: '5 × 5', tiles: 8, speed: '0.55s' },
];
const TILE_ORDER = [4, 0, 8, 2, 6, 1, 3, 5, 7, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24];

const WORKOUT_ITEMS = [
  { name: 'Pattern Recall', meta: 'Memory · Drill 1 of 5', done: true },
  { name: 'Focus drill', meta: 'Focus · Drill 2 of 5', done: true },
  { name: 'Speed drill', meta: 'Processing Speed · Drill 3 of 5', done: true },
  { name: 'Reasoning drill', meta: 'Reasoning · Drill 4 of 5', done: false },
  { name: 'Sequence drill', meta: 'Memory · Drill 5 of 5', done: false },
  { name: 'Daily lesson', meta: 'One short lesson', done: false },
];

const WEEKLY = [
  { day: 'Mon', value: 78, height: 56, tone: 1 },
  { day: 'Tue', value: 81, height: 64, tone: 2 },
  { day: 'Wed', value: 79, height: 59, tone: 1 },
  { day: 'Thu', value: 84, height: 72, tone: 3 },
  { day: 'Fri', value: 83, height: 69, tone: 3 },
  { day: 'Sat', value: 88, height: 86, tone: 5, highlight: true },
  { day: 'Sun', value: 86, height: 79, tone: 4 },
];

const SKILL_PROFILE = [
  { name: 'Memory', value: 88, tone: 'memory' },
  { name: 'Focus', value: 84, tone: 'focus' },
  { name: 'Speed', value: 79, tone: 'speed' },
  { name: 'Reasoning', value: 82, tone: 'reasoning' },
];

const HEATMAP = Array.from({ length: 98 }, (_, i) => {
  const v = (i * 7 + Math.floor(i / 14) * 5 + 3) % 11;
  return v < 2 ? 0 : v < 5 ? 1 : v < 8 ? 2 : 3;
});

const HISTORY = [
  { name: 'Daily workout', meta: 'Today · 14 min', score: '86%' },
  { name: 'Pattern Recall', meta: 'Yesterday · 4 min', score: '92%' },
  { name: 'Reasoning drill', meta: 'Yesterday · 5 min', score: '71%' },
  { name: 'Daily workout', meta: '2 days ago · 15 min', score: '83%' },
];

const FAQS = [
  {
    q: 'Is WiAstro MindTrainer really free?',
    a: 'Yes. Core daily brain training is $0 forever with no credit card required. Optional Premium features are planned, but paid plans are not open yet. The planned price is $7.99/mo or $59/yr.',
  },
  {
    q: 'How long does it take each day?',
    a: 'A daily workout takes about 10 minutes or less. Free workouts can be set from 3 to 10 minutes, and Premium workouts can go up to 45 minutes.',
  },
  {
    q: 'What makes it different from other free brain games?',
    a: 'Core daily training stays free, so the essentials are not locked behind a surprise paywall. Exercises adapt to your level across 10 difficulty levels, and one short session fits easily into a morning routine.',
  },
  {
    q: 'Is this a medical product?',
    a: 'No. WiAstro MindTrainer offers exercises for practice and enjoyment. It is not a medical product and makes no claims about diagnosing, treating or preventing any condition.',
  },
];

function Brand() {
  return (
    <Link to="/" className="lp-brand" aria-label="WiAstro MindTrainer home">
      <img src={LOGO} alt="" className="lp-brand-logo" />
      <span className="lp-brand-name">WiAstro <span>MindTrainer</span></span>
    </Link>
  );
}

// Check for a signed-in session without loading the full app store and catalog.
function useLandingUser() {
  const [user, setUser] = useState(null);
  useEffect(() => {
    let live = true;
    (async () => {
      const res = await api('/api/auth/me');
      if (live && res.ok && res.data && res.data.user) setUser(res.data.user);
    })();
    return () => { live = false; };
  }, []);
  return user;
}

function useReveal(rootRef) {
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;
    const els = Array.from(root.querySelectorAll('.reveal'));
    if (!('IntersectionObserver' in window)) {
      els.forEach((el) => el.classList.add('is-visible'));
      return undefined;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.08, rootMargin: '0px 0px -30px 0px' });
    els.forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (rect.top < window.innerHeight && rect.bottom > 0) el.classList.add('is-visible');
      else io.observe(el);
    });
    return () => io.disconnect();
  }, [rootRef]);
}

function PlayGate({ open, onClose, score, best, registerTo }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const previous = document.activeElement;
    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 30);
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab' || !dialogRef.current) return;
      const nodes = Array.from(dialogRef.current.querySelectorAll('a[href], button:not([disabled])'));
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKeyDown);
      if (previous && typeof previous.focus === 'function') previous.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="lp-modal-backdrop"
      onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div className="lp-modal" role="dialog" aria-modal="true" aria-labelledby="lp-gate-title" ref={dialogRef}>
        <button type="button" className="lp-modal-close" aria-label="Close sign-up prompt" onClick={onClose} ref={closeRef}>×</button>
        <div className="lp-modal-icon" aria-hidden="true">✦</div>
        <h2 id="lp-gate-title">Keep playing free.</h2>
        <p>
          You&apos;ve played 10 free rounds. Create a free account to save your training progress and unlock all 12 skills. You can also close this and keep playing.
        </p>
        <div className="lp-modal-score">
          <span>Preview score</span>
          <strong>{score} points</strong>
          <span>Preview best on this device</span>
          <strong>{best} points</strong>
        </div>
        <div className="lp-modal-actions">
          <Link to={registerTo} className="cta-primary lp-modal-primary">Create free account</Link>
          <Link to="/login" className="lp-btn-outline lp-modal-secondary">Log in</Link>
          <button type="button" className="lp-modal-later" onClick={onClose}>Keep playing without an account</button>
        </div>
        <p className="lp-modal-fine">No card required. Preview scores stay on this device.</p>
      </div>
    </div>
  );
}

function PatternGame({ user }) {
  const [phase, setPhase] = useState('idle');
  const [level, setLevel] = useState(1);
  const [score, setScore] = useState(0);
  const [seq, setSeq] = useState([]);
  const [picked, setPicked] = useState(0);
  const [active, setActive] = useState(-1);
  const [tapped, setTapped] = useState(-1);
  const [wrong, setWrong] = useState(-1);
  const [guestRounds, setGuestRounds] = useState(0);
  const [gateOpen, setGateOpen] = useState(false);
  const [status, setStatus] = useState('Tap Play to start your free round.');
  const [best, setBest] = useState(() => {
    try { return Number(window.localStorage.getItem('wiastro_best_v1')) || 0; } catch (error) { return 0; }
  });
  const timers = useRef([]);
  const clearTimers = useCallback(() => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current = [];
  }, []);
  useEffect(() => clearTimers, [clearTimers]);

  const saveBest = (value) => {
    setBest((previous) => {
      if (value <= previous) return previous;
      try { window.localStorage.setItem('wiastro_best_v1', String(value)); } catch (error) { /* private mode */ }
      return value;
    });
  };

  const playSequence = (nextSeq, nextLevel) => {
    clearTimers();
    setPhase('show');
    setPicked(0);
    setActive(-1);
    setTapped(-1);
    setWrong(-1);
    setStatus(`Level ${nextLevel}. Watch the pattern…`);
    const showMs = Math.max(380, 600 - nextLevel * 22);
    timers.current.push(window.setTimeout(() => {
      let index = 0;
      const step = () => {
        if (index >= nextSeq.length) {
          setActive(-1);
          setPhase('input');
          setStatus('Your turn. Tap the squares in the same order.');
          return;
        }
        const tile = nextSeq[index];
        setActive(tile);
        timers.current.push(window.setTimeout(() => {
          setActive(-1);
          index += 1;
          timers.current.push(window.setTimeout(step, 140));
        }, showMs));
      };
      step();
    }, 480));
  };

  const randomTile = () => Math.floor(Math.random() * 9);

  const startRound = () => {
    clearTimers();
    setScore(0);
    setLevel(1);
    setWrong(-1);
    setPicked(0);
    setGateOpen(false);
    const next = [randomTile(), randomTile()];
    setSeq(next);
    playSequence(next, 1);
  };

  const finishAsGuest = (finalStatus) => {
    const nextRound = guestRounds + 1;
    setGuestRounds(nextRound);
    setStatus(finalStatus);
    timers.current.push(window.setTimeout(() => {
      setPhase('done');
      if (nextRound === FREE_GUEST_ROUNDS) setGateOpen(true);
    }, 720));
  };

  const tap = (idx) => {
    if (phase !== 'input') return;
    const expected = seq[picked];
    if (idx !== expected) {
      setWrong(idx);
      setPhase('fail');
      if (!user) {
        finishAsGuest(`Good try! ${score} points this round. Tap Play to try again.`);
      } else {
        setStatus('Not quite. Watch the pattern again.');
        timers.current.push(window.setTimeout(() => {
          setWrong(-1);
          playSequence(seq, level);
        }, 1100));
      }
      return;
    }

    const nextScore = score + 10 * level;
    const nextPicked = picked + 1;
    setScore(nextScore);
    saveBest(nextScore);
    setTapped(idx);
    timers.current.push(window.setTimeout(() => setTapped(-1), 180));

    if (nextPicked === seq.length) {
      setPhase('clear');
      if (!user) {
        finishAsGuest(`Round ${guestRounds + 1} complete — ${nextScore} points! Tap Play to play again.`);
      } else {
        setStatus(`Level ${level} cleared! Next level…`);
        timers.current.push(window.setTimeout(() => {
          const nextLevel = Math.min(10, level + 1);
          const nextSeq = [...seq, randomTile()];
          setLevel(nextLevel);
          setSeq(nextSeq);
          playSequence(nextSeq, nextLevel);
        }, 950));
      }
      return;
    }

    setPicked(nextPicked);
    setStatus(`${nextPicked} of ${seq.length} tiles matched. Keep going.`);
  };

  const closeGate = useCallback(() => setGateOpen(false), []);
  const busy = phase === 'show' || phase === 'input' || phase === 'clear' || phase === 'fail';
  let buttonLabel = 'Play Free Round →';
  if (!user && guestRounds > 0 && (phase === 'idle' || phase === 'done')) buttonLabel = 'Play Again →';
  else if (phase === 'show') buttonLabel = 'Watch closely…';
  else if (phase === 'input') buttonLabel = 'Your turn…';
  else if (phase === 'clear') buttonLabel = 'Round complete…';
  else if (phase === 'fail') buttonLabel = 'Get ready…';

  return (
    <div className="lp-game-wrap">
      {user && (
        <div className="lp-player-bar">
          <div className="lp-player-id">
            <span className="lp-player-dot" aria-hidden="true" />
            <span>{user.name || user.email || 'Signed in'}</span>
          </div>
          <Link to="/app">Open app →</Link>
        </div>
      )}

      <div className="lp-game-scores" role="group" aria-label="Game scoreboard">
        <div className="lp-score-tile">
          <span>Level</span>
          <strong>{level}</strong>
        </div>
        <div className="lp-score-tile">
          <span>Score</span>
          <strong className="is-purple">{score}</strong>
        </div>
        <div className="lp-score-tile">
          <span>Best</span>
          <strong className="is-green">{best}</strong>
        </div>
      </div>

      <div className="lp-game-card" id="play-card">
        <p className="lp-game-status" role="status" aria-live="polite">{status}</p>
        <div className="lp-pattern-grid" role="group" aria-label="Pattern Recall game board">
          {Array.from({ length: 9 }, (_, i) => (
            <button
              key={i}
              type="button"
              className={'lp-tile' + (active === i ? ' is-lit' : '') + (tapped === i ? ' is-tapped' : '') + (wrong === i ? ' is-wrong' : '')}
              aria-label={`Square ${i + 1}`}
              disabled={phase !== 'input'}
              onClick={() => tap(i)}
            />
          ))}
        </div>
        <button type="button" className="cta-primary lp-game-start" onClick={startRound} disabled={busy}>
          {buttonLabel}
        </button>
        <p className="lp-guest-note">
          {user ? 'Unlimited preview rounds. Open the app to save your real progress.' : 'Play free rounds with no login. We suggest signing up after 10 rounds. Preview scores stay on this device.'}
        </p>
      </div>

      <PlayGate open={gateOpen} onClose={closeGate} score={score} best={best} registerTo={user ? '/app' : '/login?mode=register'} />
    </div>
  );
}

function AnalyticsPreview() {
  return (
    <div className="lp-exp-block reveal">
      <div className="lp-exp-head">
        <p className="lp-kicker">Progress and analytics</p>
        <h3>See your progress take shape.</h3>
        <p className="lp-exp-lead">Every session adds to your training record. Track your accuracy, training time, personal bests, and cognitive skill performance from one dashboard.</p>
      </div>

      <div className="lp-analytics">
        <div className="lp-example-strip">
          <strong>Example preview</strong>
          <span>Sample data shown here. Your dashboard uses your own training sessions.</span>
        </div>
        <div className="lp-kpis">
          <div className="lp-kpi"><p>Total sessions</p><strong>86</strong></div>
          <div className="lp-kpi"><p>Training minutes</p><strong>412</strong></div>
          <div className="lp-kpi"><p>Current streak</p><strong className="is-purple">12 days</strong></div>
          <div className="lp-kpi"><p>Average accuracy</p><strong className="is-green">84%</strong></div>
        </div>

        <div className="lp-chart-row">
          <div className="lp-insight-card">
            <h4>Weekly accuracy</h4>
            <div className="lp-week-bars">
              {WEEKLY.map((item) => (
                <div className="lp-day" key={item.day}>
                  <span className={'lp-day-value' + (item.highlight ? ' is-highlight' : '')}>{item.value}%</span>
                  <div className="lp-bar-track" aria-hidden="true">
                    <div className={'lp-bar-fill lp-bar-' + item.tone} style={{ height: `${item.height}%` }} />
                  </div>
                  <span className="lp-day-name">{item.day}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lp-insight-card">
            <h4>Cognitive skill profile</h4>
            <div className="lp-skill-bars">
              {SKILL_PROFILE.map((skill) => (
                <div className="lp-skill-row" key={skill.name}>
                  <div className="lp-skill-label"><span>{skill.name}</span><strong>{skill.value}%</strong></div>
                  <div className="lp-skill-track" role="progressbar" aria-label={`${skill.name} example score`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={skill.value}>
                    <div className={'lp-skill-fill lp-skill-' + skill.tone} style={{ width: `${skill.value}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="lp-activity-row">
          <div className="lp-insight-card">
            <div className="lp-card-title-row">
              <h4>98-day activity</h4>
              <div className="lp-heat-legend" aria-hidden="true">
                <span>Less</span>
                <i className="lp-heat-0" /><i className="lp-heat-1" /><i className="lp-heat-2" /><i className="lp-heat-3" />
                <span>More</span>
              </div>
            </div>
            <div className="lp-heatmap" role="img" aria-label="Example 98-day activity heatmap showing training days at different intensities">
              {HEATMAP.map((value, index) => <span key={index} className={`lp-heat lp-heat-${value}`} />)}
            </div>
          </div>

          <div className="lp-insight-card">
            <h4>Personal bests</h4>
            <ul className="lp-best-list">
              <li><span>Pattern Recall</span><strong>Round 9</strong></li>
              <li><span>Digit Span Forward</span><strong>8 digits</strong></li>
              <li><span>Longest streak</span><strong>19 days</strong></li>
            </ul>
          </div>

          <div className="lp-insight-card">
            <h4>Training history</h4>
            <ul className="lp-history-list">
              {HISTORY.map((item, index) => (
                <li key={`${item.name}-${index}`}>
                  <span className="lp-history-info">
                    <strong>{item.name}</strong>
                    <small>{item.meta}</small>
                  </span>
                  <em className={parseInt(item.score, 10) >= 80 ? 'is-green' : 'is-purple'}>{item.score}</em>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </div>
  );
}

function DailyWorkout({ registerTo }) {
  const [items, setItems] = useState(WORKOUT_ITEMS);
  const done = items.filter((item) => item.done).length;
  const pct = Math.round((done / items.length) * 100);
  const nextIndex = items.findIndex((item) => !item.done);
  const toggle = (index) => setItems((list) => list.map((item, i) => (i === index ? { ...item, done: !item.done } : item)));

  return (
    <div className="lp-exp-block reveal">
      <div className="lp-exp-split">
        <div>
          <p className="lp-kicker">Personalized daily workouts</p>
          <h3>Your daily workout, ready when you are.</h3>
          <p className="lp-exp-lead">Skip the guesswork. Five recommended drills and one lesson give you a clear place to start every day.</p>
          <p className="lp-preview-note">Example view · Tap items to check them off</p>
        </div>

        <div className="lp-workout-card">
          <div className="lp-workout-top">
            <span>{done} of {items.length} complete</span>
            <strong>{pct}%</strong>
          </div>
          <div className="lp-workout-progress" role="progressbar" aria-label="Daily workout completion" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={done}>
            <i style={{ width: `${pct}%` }} />
          </div>
          <ul className="lp-workout-list">
            {items.map((item, index) => {
              const statusLabel = item.done ? 'Completed' : index === nextIndex ? 'Up next' : 'Not completed';
              return (
                <li key={item.name}>
                  <button
                    type="button"
                    className={'lp-workout-item' + (item.done ? ' is-done' : '')}
                    aria-pressed={item.done}
                    onClick={() => toggle(index)}
                  >
                    <span className="lp-workout-check" aria-hidden="true">{item.done ? '✓' : ''}</span>
                    <span className="lp-workout-info">
                      <strong>{item.name}</strong>
                      <small>{item.meta}</small>
                    </span>
                    <em className={'lp-workout-status ' + (item.done ? 'is-done' : index === nextIndex ? 'is-next' : 'is-todo')}>{statusLabel}</em>
                  </button>
                </li>
              );
            })}
          </ul>
          <Link to={registerTo} className="lp-btn-outline lp-workout-start">Start My Daily Workout →</Link>
        </div>
      </div>
    </div>
  );
}

function AdaptiveExplorer() {
  const [level, setLevel] = useState(3);
  const current = LEVEL_PREVIEW[level - 1];
  const litTiles = new Set(TILE_ORDER.slice(0, current.tiles).map((n) => n % (current.size * current.size)));

  return (
    <div className="lp-exp-block reveal">
      <div className="lp-exp-split">
        <div>
          <p className="lp-kicker">Adaptive training</p>
          <h3>Training that grows with you.</h3>
          <p className="lp-exp-lead">With 10 difficulty levels, every exercise adjusts to your performance so you always have room to progress.</p>
          <div className="lp-bullets">
            <div className="lp-bullet"><span>01</span> Start at your own level.</div>
            <div className="lp-bullet"><span>02</span> Progress as you improve.</div>
            <div className="lp-bullet"><span>03</span> Stay challenged.</div>
            <div className="lp-bullet"><span>04</span> Train at your own pace.</div>
          </div>
        </div>

        <div className="lp-level-card">
          <div className="lp-level-head">
            <div>
              <p className="lp-level-game">Pattern Recall</p>
              <h4>Level {level} of 10</h4>
            </div>
            <span className="lp-level-badge">Example preview</span>
          </div>
          <div className="lp-level-stats">
            <div><span>Grid</span><strong>{current.grid}</strong></div>
            <div><span>Tiles</span><strong>{current.tiles}</strong></div>
            <div><span>Per tile</span><strong>{current.speed}</strong></div>
          </div>
          <div
            className="lp-level-preview"
            style={{ gridTemplateColumns: `repeat(${current.size}, minmax(0, 1fr))` }}
            aria-hidden="true"
          >
            {Array.from({ length: current.size * current.size }, (_, i) => (
              <span key={i} className={litTiles.has(i) ? 'is-lit' : ''} />
            ))}
          </div>
          <p className="lp-level-label">Tap a level to preview:</p>
          <div className="lp-level-buttons" role="group" aria-label="Difficulty levels 1 to 10">
            {LEVEL_PREVIEW.map((item) => (
              <button
                key={item.level}
                type="button"
                className={level === item.level ? 'is-active' : ''}
                aria-pressed={level === item.level}
                onClick={() => setLevel(item.level)}
              >
                {item.level}
              </button>
            ))}
          </div>
          <p className="lp-level-foot">Start easy and watch the pace rise naturally with every win.</p>
        </div>
      </div>
    </div>
  );
}

function Flashcard() {
  const [flipped, setFlipped] = useState(false);
  return (
    <button
      type="button"
      className={'lp-flashcard' + (flipped ? ' is-flipped' : '')}
      aria-pressed={flipped}
      aria-label={flipped
        ? 'Spaced repetition example card, answer shown: Reviewing ideas right before you forget them so they stick long term. Tap to show the question.'
        : 'Spaced repetition example card, question shown: What is spaced repetition? Tap to reveal the answer.'}
      onClick={() => setFlipped((value) => !value)}
    >
      <span className="lp-flashcard-inner">
        <span className="lp-flashcard-face lp-flashcard-front" aria-hidden={flipped}>
          <small>Example card · tap to flip</small>
          <strong>What is spaced repetition?</strong>
        </span>
        <span className="lp-flashcard-face lp-flashcard-back" aria-hidden={!flipped}>
          <span>Reviewing ideas right before you forget them so they stick long term.</span>
        </span>
      </span>
    </button>
  );
}

function CompleteExperience() {
  return (
    <div className="lp-exp-block reveal">
      <div className="lp-exp-head">
        <p className="lp-kicker">The complete experience</p>
        <h3>Everything you need to train your mind.</h3>
        <p className="lp-exp-lead">A complete brain-training experience, built around practice, personalization, and progress.</p>
        <p className="lp-preview-note">Interface previews below use example data</p>
      </div>

      <div className="lp-exp-grid">
        <article className="lp-exp-card">
          <div>
            <p className="lp-card-num">01 / 07</p>
            <h4>Personalized training</h4>
            <p>Daily recommendations shaped by your goals, starting level, and performance.</p>
          </div>
          <div className="lp-chip-row">
            <span className="lp-chip">Memory</span>
            <span className="lp-chip">Focus</span>
            <span className="lp-chip">Reasoning</span>
            <span className="lp-chip lp-chip-purple">Today · 5 + 1</span>
          </div>
        </article>

        <article className="lp-exp-card">
          <div>
            <p className="lp-card-num">02 / 07</p>
            <h4>Adaptive difficulty</h4>
            <p>Progress through 10 levels as you complete exercises and build experience.</p>
          </div>
          <div className="lp-mini-levels" role="group" aria-label="Ten difficulty levels, with level 3 highlighted">
            {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
              <span key={n} className={n === 3 ? 'is-active' : ''}>{n}</span>
            ))}
          </div>
        </article>

        <article className="lp-exp-card">
          <div>
            <p className="lp-card-num">03 / 07</p>
            <h4>Memory training</h4>
            <p>Practice spaced repetition with three built-in flashcard decks, 24 cards, and custom decks.</p>
          </div>
          <Flashcard />
        </article>

        <article className="lp-exp-card">
          <div>
            <p className="lp-card-num">04 / 07</p>
            <h4>Cognitive assessments</h4>
            <ul className="lp-bullet-list">
              <li>Trail Making A and B</li>
              <li>Digit Span Forward and Backward</li>
              <li>Digit Symbol Coding</li>
            </ul>
          </div>
          <div className="lp-assess-visual">
            <div className="lp-trail" role="img" aria-label="Example trail making sequence: 1, A, 2, B, 3, C">
              {['1', 'A', '2', 'B', '3', 'C'].map((label, i) => (
                <React.Fragment key={label}>
                  {i > 0 && <span className="lp-trail-arrow" aria-hidden="true">→</span>}
                  <span className={'lp-trail-dot' + (i % 2 === 0 ? ' is-solid' : '')}>{label}</span>
                </React.Fragment>
              ))}
            </div>
            <div className="lp-digit-span">
              <span>Digit span</span>
              <strong>7 2 9 4 1</strong>
            </div>
          </div>
        </article>

        <article className="lp-exp-card">
          <div>
            <p className="lp-card-num">05 / 07</p>
            <h4>Progress analytics</h4>
            <p>Review accuracy, sessions, training minutes, personal bests, your cognitive profile, and activity history.</p>
          </div>
          <div className="lp-accuracy-box">
            <p>84%</p>
            <span>Example average accuracy</span>
          </div>
        </article>

        <article className="lp-exp-card">
          <div>
            <p className="lp-card-num">06 / 07</p>
            <h4>Challenges and achievements</h4>
            <p>Stay motivated with daily and weekly challenges, 15 trophies, streaks, and player levels.</p>
          </div>
          <div className="lp-challenges">
            <div>
              <div className="lp-challenge-label"><span>Daily challenge</span><strong>2 of 3 drills</strong></div>
              <div className="lp-challenge-track" aria-hidden="true"><i style={{ width: '66%' }} /></div>
            </div>
            <div>
              <div className="lp-challenge-label"><span>Weekly challenge</span><strong>2 of 5 workouts</strong></div>
              <div className="lp-challenge-track" aria-hidden="true"><i className="is-light" style={{ width: '40%' }} /></div>
            </div>
          </div>
        </article>

        <article className="lp-exp-card lp-exp-card-wide">
          <div>
            <p className="lp-card-num">07 / 07</p>
            <h4>Courses and discovery</h4>
            <p>Explore five courses with 15 lessons and 24 educational articles covering 12 topics.</p>
          </div>
          <div className="lp-course-stats">
            <div><strong>5</strong><span>Courses</span></div>
            <div><strong>15</strong><span>Lessons</span></div>
            <div><strong>24</strong><span>Articles</span></div>
          </div>
        </article>
      </div>
    </div>
  );
}

function ExperienceSection({ registerTo }) {
  const [open, setOpen] = useState(false);
  const toggle = () => setOpen((value) => !value);

  return (
    <section id="experience" className="lp-section lp-experience reveal">
      <div className="lp-container">
        <div className="lp-peek">
          <p className="lp-kicker">Curious how it works inside?</p>
          <h2>Want to see the full dashboard?</h2>
          <p className="lp-peek-lead">Explore the progress tracker, daily workout view, adaptive levels, and everything included inside WiAstro.</p>
          <button
            type="button"
            className="lp-toggle-btn"
            aria-expanded={open}
            aria-controls="experience-body"
            onClick={toggle}
          >
            <span>{open ? 'Hide details' : 'See inside the app'}</span>
            <span aria-hidden="true">{open ? '↑' : '↓'}</span>
          </button>
        </div>

        <div id="experience-body" className="lp-exp-body" hidden={!open}>
          <AnalyticsPreview />
          <DailyWorkout registerTo={registerTo} />
          <AdaptiveExplorer />
          <CompleteExperience />
          <div className="lp-exp-hide">
            <button type="button" className="lp-hide-btn" onClick={toggle}>Hide details ↑</button>
          </div>
        </div>
      </div>
    </section>
  );
}

function Faq() {
  const [open, setOpen] = useState(-1);
  return (
    <div className="lp-faq-list">
      {FAQS.map((item, index) => {
        const isOpen = open === index;
        return (
          <div className={'lp-faq-item' + (isOpen ? ' is-open' : '')} key={item.q}>
            <button
              type="button"
              className="lp-faq-trigger"
              aria-expanded={isOpen}
              aria-controls={`lp-faq-${index}`}
              onClick={() => setOpen(isOpen ? -1 : index)}
            >
              <span>{item.q}</span>
              <span className="lp-faq-icon" aria-hidden="true">+</span>
            </button>
            <div className="lp-faq-body" id={`lp-faq-${index}`} hidden={!isOpen}>
              <p>{item.a}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function LandingPage() {
  const user = useLandingUser();
  const pageRef = useRef(null);
  const progressRef = useRef(null);
  const registerTo = user ? '/app' : '/login?mode=register';

  useReveal(pageRef);

  useEffect(() => {
    const updateProgress = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      const value = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      if (progressRef.current) progressRef.current.style.transform = `scaleX(${value})`;
    };
    updateProgress();
    window.addEventListener('scroll', updateProgress, { passive: true });
    window.addEventListener('resize', updateProgress);
    return () => {
      window.removeEventListener('scroll', updateProgress);
      window.removeEventListener('resize', updateProgress);
    };
  }, []);

  return (
    <div className="lp" ref={pageRef}>
      <div className="lp-progressbar" aria-hidden="true"><span ref={progressRef} /></div>

      <header className="lp-header">
        <div className="lp-container lp-header-inner">
          <Brand />
          <div className="lp-header-actions">
            <Link to={registerTo} className="cta-primary lp-header-cta">
              {user ? 'Open WiAstro' : 'Try WiAstro for Free'}
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="lp-hero">
          <div className="lp-container lp-hero-grid">
            <div className="lp-hero-copy">
              <h1>Train your brain.<br /><span className="lp-grad">Play every day.</span></h1>
              <p className="lp-hero-lead">A fun 10-minute brain-training habit. Play quick memory, focus and reasoning games that adapt to your pace. Free to play right now.</p>
              <div className="lp-cta-row">
                <Link to={registerTo} className="cta-primary lp-btn-hero">Try WiAstro for Free</Link>
                <a href="#play" className="lp-btn-outline">Try sample game now</a>
              </div>
              <a href="#experience" className="lp-explore">Explore the experience <span aria-hidden="true">↓</span></a>
              <p className="lp-trust"><span aria-hidden="true">✓</span> $0 forever · No credit card · Play in seconds</p>
            </div>
            <div className="lp-hero-art">
              <img
                src={ASSETS.hero}
                alt="Smiling woman enjoying morning coffee by a sunlit window with a glowing purple brain illustration"
                className="lp-photo-hero"
                width="900"
                height="900"
                fetchpriority="high"
                decoding="async"
              />
            </div>
          </div>
        </section>

        <section id="how" className="lp-section lp-how reveal">
          <div className="lp-container lp-center">
            <h2>How it works.</h2>
            <p className="lp-section-sub">Four simple steps. Zero learning curve.</p>
            <div className="lp-comic-wrap">
              <img
                src={ASSETS.comic}
                alt="Stick figure comic showing the four steps of WiAstro MindTrainer: discover your starting point, play your daily workout, challenge your mind, and see your growth"
                className="lp-comic"
                width="1200"
                height="428"
                loading="lazy"
                decoding="async"
              />
            </div>
            <div className="lp-steps-grid">
              {STEPS.map(([title, body], index) => (
                <div className="lp-step" key={title}>
                  <img
                    src={STEP_ART[index].src}
                    alt=""
                    className="lp-step-art"
                    width={STEP_ART[index].width}
                    height="408"
                    loading="lazy"
                    decoding="async"
                  />
                  <h3>{index + 1}. {title}</h3>
                  <p>{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="play" className="lp-section lp-play reveal">
          <div className="lp-container lp-center">
            <h2>Try it right now.</h2>
            <p className="lp-section-sub">Watch the purple squares flash, then tap them in order.</p>
            <PatternGame user={user} />
          </div>
        </section>

        <ExperienceSection registerTo={registerTo} />

        <section className="lp-section lp-dream reveal">
          <div className="lp-container lp-dream-grid">
            <div className="lp-dream-copy">
              <h2>A calm habit you actually look forward to.</h2>
              <ul className="lp-benefits">
                <li>
                  <span className="lp-benefit-num" aria-hidden="true">1</span>
                  <span><strong>A clear routine.</strong> Start the morning with a short workout before your coffee gets cold.</span>
                </li>
                <li>
                  <span className="lp-benefit-num" aria-hidden="true">2</span>
                  <span><strong>Adaptive challenge.</strong> Ten levels adjust to your pace, so each session gives you a next step.</span>
                </li>
                <li>
                  <span className="lp-benefit-num" aria-hidden="true">3</span>
                  <span><strong>Zero guilt.</strong> Short, varied rounds fit a busy day and build a steady habit.</span>
                </li>
              </ul>
              <div className="lp-cta-row lp-dream-actions">
                <Link to={registerTo} className="cta-primary lp-btn-hero">Try WiAstro for Free</Link>
                <a href="#play" className="lp-btn-outline">Try sample game now</a>
              </div>
            </div>
            <div className="lp-dream-media">
              <img
                src={ASSETS.lifestyle}
                alt="Calm smiling woman enjoying a bright morning moment with her phone"
                className="lp-photo-lifestyle"
                width="900"
                height="900"
                loading="lazy"
                decoding="async"
              />
            </div>
          </div>
        </section>

        <section id="pricing" className="lp-section lp-offer reveal">
          <div className="lp-container lp-offer-inner">
            <div className="lp-center">
              <h2>Start free. Stay free.</h2>
              <p className="lp-offer-lead">No surprise paywalls. No credit card required.</p>
            </div>

            <div className="lp-price-grid">
              <div className="lp-price-free">
                <div>
                  <span className="lp-badge-green">Available Now</span>
                  <p className="lp-free-price">$0 <span>forever</span></p>
                  <ul className="lp-free-list">
                    <li><span aria-hidden="true">✓</span> All 126 exercises across 12 skills</li>
                    <li><span aria-hidden="true">✓</span> Daily workouts up to 10 minutes</li>
                    <li><span aria-hidden="true">✓</span> Two starter programs, progress, and streaks</li>
                    <li><span aria-hidden="true">✓</span> Zero ads. Zero credit card.</li>
                  </ul>
                </div>
                <Link to={registerTo} className="cta-primary lp-offer-cta">Try WiAstro for Free</Link>
              </div>

              <div className="lp-price-coach">
                <div>
                  <span className="lp-badge-purple">Coming Soon</span>
                  <h3>Training Coach</h3>
                  <p className="lp-coach-sub">Optional Premium add-on for guided check-ins from your own stats. Paid plans are not open yet.</p>
                  <p className="lp-coach-price">$7.99<span>/mo</span> <span>or $59/yr</span></p>
                  <p className="lp-coach-note">The rule-based coach is already built into Premium. Premium also adds more programs, longer workouts and deeper analytics. It is not a human coach and not a generative AI system.</p>
                </div>
                <Link to="/contact?topic=premium-coach" className="lp-coach-btn" title="Ask about Premium and the Training Coach">Ask About the Coach</Link>
              </div>
            </div>
          </div>
        </section>

        <section id="faq" className="lp-section lp-faq reveal">
          <div className="lp-container lp-faq-inner">
            <h2>Quick answers.</h2>
            <Faq />
          </div>
        </section>

        <section className="lp-section lp-final reveal">
          <div className="lp-container lp-center">
            <div className="lp-horizon">
              <img
                src={ASSETS.horizon}
                alt="Peaceful sunlit terrace overlooking a calm morning lake"
                className="lp-horizon-img"
                width="1400"
                height="600"
                loading="lazy"
                decoding="async"
              />
            </div>
            <h2>Give your brain ten minutes today.</h2>
            <p className="lp-final-lead">One quick round right now. No card. No catch.</p>
            <div className="lp-final-actions">
              <Link to={registerTo} className="cta-primary lp-btn-hero">Try WiAstro for Free</Link>
              <a href="#play" className="lp-btn-outline">Try sample game now</a>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-container">
          <div className="lp-footer-brand"><Brand /></div>
          <p className="lp-footer-tag">A fun 10-minute daily brain-training habit.</p>
          <nav className="lp-footer-links" aria-label="Legal and support">
            <Link to="/privacy">Privacy Policy</Link>
            <Link to="/terms">Terms of Service</Link>
            <Link to="/subscription-policy">Subscription &amp; Billing</Link>
            <Link to="/disclaimer">Medical &amp; Cognitive Disclaimer</Link>
            <Link to="/cookies">Cookie Policy</Link>
            <Link to="/childrens-privacy">Children&apos;s Privacy</Link>
            <Link to="/accessibility">Accessibility</Link>
            <Link to="/contact">Contact</Link>
            <Link to="/data-requests">Account Deletion</Link>
          </nav>
          <p className="lp-footer-disclaimer">WiAstro MindTrainer is a general practice and education tool. It is not a medical device, a psychological test, or a treatment for any condition. It does not make claims about diagnosing, treating or preventing any condition.</p>
          <p className="lp-footer-copy">© {new Date().getFullYear()} WiAstro MindTrainer · Official website: <a href="https://wiastro.com">wiastro.com</a></p>
        </div>
      </footer>

      <div className="lp-mobile-cta">
        <Link to={registerTo} className="cta-primary">
          {user ? 'Open WiAstro' : 'Try WiAstro for Free'}
        </Link>
      </div>
    </div>
  );
}
