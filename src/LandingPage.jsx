import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api.js';
import { LANDING_SKILLS } from './landingData.js';
import './landing.css';

const LOGO = `${import.meta.env.BASE_URL}logo.webp`;

const NAV_LINKS = [
  ['Why WiAstro', '#why'],
  ['Try a drill', '#play'],
  ['How it works', '#how'],
  ['Skills', '#skills'],
  ['FAQ', '#faq'],
];

const DAILY_PLAN = [
  { name: 'Pattern Recall', skill: 'Memory', done: true },
  { name: 'Focus Finder', skill: 'Attention', done: true },
  { name: 'Speed Match', skill: 'Thinking Speed', done: true },
  { name: 'Logic Grid', skill: 'Logical Reasoning', done: false },
  { name: 'Vocabulary Builder', skill: 'Verbal Intelligence', done: false },
  { name: 'Daily Lesson', skill: 'One short concept lesson', done: false },
];

const LEVEL_PREVIEW = [
  { level: 1, grid: '3 × 3', tiles: 3, speed: '1.05s' },
  { level: 2, grid: '3 × 3', tiles: 4, speed: '0.95s' },
  { level: 3, grid: '3 × 3', tiles: 5, speed: '0.86s' },
  { level: 4, grid: '3 × 3', tiles: 5, speed: '0.80s' },
  { level: 5, grid: '4 × 4', tiles: 5, speed: '0.75s' },
  { level: 6, grid: '4 × 4', tiles: 6, speed: '0.71s' },
  { level: 7, grid: '4 × 4', tiles: 6, speed: '0.67s' },
  { level: 8, grid: '4 × 4', tiles: 7, speed: '0.63s' },
  { level: 9, grid: '5 × 5', tiles: 7, speed: '0.59s' },
  { level: 10, grid: '5 × 5', tiles: 8, speed: '0.55s' },
];

const FAQS = [
  {
    q: 'Is it really free? What is the catch?',
    a: 'The core training is free: the 126 exercises, adaptive levels, daily workouts, assessments and progress history. No credit card is needed. Optional premium features are separate, and payments stay off until they are ready.',
  },
  {
    q: 'How much time do I need each day?',
    a: 'A typical daily plan takes about 10 to 15 minutes. It mixes short drills with one quick lesson, so it fits into a normal morning or coffee break.',
  },
  {
    q: 'Is this a medical product or a cure?',
    a: 'No. WiAstro MindTrainer offers exercises for practice and enjoyment. It is not a medical product and makes no claims about diagnosing, treating, or preventing any condition.',
  },
  {
    q: 'Will the exercises get too easy or too hard?',
    a: 'The app starts at a balanced level and adapts as you play. Two correct answers in a row move you up one level. A wrong answer keeps your current level. There are 10 levels in each exercise.',
  },
  {
    q: 'Why are there no star ratings or user counts on this page?',
    a: 'We do not invent reviews or inflated numbers. Try the Pattern Recall preview above to judge the training yourself before you create an account.',
  },
  {
    q: 'What happens to my training history?',
    a: 'Your account keeps your scores, sessions, skill profile and anti-repetition history so you can see progress and pick up on another device. You can export or delete your data from Account.',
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

function Arrow() {
  return <span aria-hidden="true" className="lp-arrow">→</span>;
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true" className="lp-check">
      <circle cx="10" cy="10" r="10" fill="currentColor" opacity="0.14" />
      <path d="M5.8 10.2l2.7 2.7 5.8-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CognitiveMark() {
  return (
    <svg viewBox="0 0 420 360" className="lp-mark" role="img" aria-label="Four connected training pillars: memory, attention, speed and reasoning">
      <defs>
        <linearGradient id="lp-g1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#22d3ee" />
          <stop offset="1" stopColor="#6d28d9" />
        </linearGradient>
        <linearGradient id="lp-g2" x1="1" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#8b5cf6" />
          <stop offset="1" stopColor="#f59e0b" />
        </linearGradient>
        <radialGradient id="lp-glow" cx="50%" cy="50%" r="50%">
          <stop offset="0" stopColor="#8b5cf6" stopOpacity="0.22" />
          <stop offset="1" stopColor="#8b5cf6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="210" cy="180" r="165" fill="url(#lp-glow)" />
      <g fill="none" strokeWidth="2">
        <circle cx="210" cy="180" r="126" stroke="#ddd6fe" strokeDasharray="5 9" />
        <circle cx="210" cy="180" r="92" stroke="#cffafe" />
        <ellipse cx="170" cy="180" rx="122" ry="56" stroke="url(#lp-g1)" opacity="0.75" transform="rotate(-28 170 180)" />
        <ellipse cx="250" cy="180" rx="122" ry="56" stroke="url(#lp-g2)" opacity="0.8" transform="rotate(28 250 180)" />
      </g>
      <g fontFamily="Inter, sans-serif" textAnchor="middle">
        <circle cx="210" cy="180" r="62" fill="#0f172a" />
        <text x="210" y="173" fill="#ffffff" fontSize="13" fontWeight="700" letterSpacing="1.4">DAILY</text>
        <text x="210" y="196" fill="#a5f3fc" fontSize="23" fontWeight="800">5 + 1</text>
        <g>
          <rect x="48" y="84" width="112" height="42" rx="21" fill="#ffffff" stroke="#e7e2f2" />
          <circle cx="72" cy="105" r="8" fill="#06b6d4" />
          <text x="88" y="110" fill="#0f172a" fontSize="12" fontWeight="700">Memory</text>
        </g>
        <g>
          <rect x="266" y="56" width="112" height="42" rx="21" fill="#ffffff" stroke="#e7e2f2" />
          <circle cx="290" cy="77" r="8" fill="#8b5cf6" />
          <text x="306" y="82" fill="#0f172a" fontSize="12" fontWeight="700">Focus</text>
        </g>
        <g>
          <rect x="276" y="256" width="118" height="42" rx="21" fill="#ffffff" stroke="#e7e2f2" />
          <circle cx="300" cy="277" r="8" fill="#f59e0b" />
          <text x="316" y="282" fill="#0f172a" fontSize="12" fontWeight="700">Speed</text>
        </g>
        <g>
          <rect x="34" y="244" width="130" height="42" rx="21" fill="#ffffff" stroke="#e7e2f2" />
          <circle cx="58" cy="265" r="8" fill="#10b981" />
          <text x="74" y="270" fill="#0f172a" fontSize="12" fontWeight="700">Reasoning</text>
        </g>
        <g fill="#0f172a">
          <circle cx="210" cy="38" r="6" />
          <circle cx="367" cy="180" r="6" />
          <circle cx="210" cy="326" r="6" />
          <circle cx="53" cy="180" r="6" />
        </g>
      </g>
    </svg>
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

function PatternGame({ user }) {
  const [phase, setPhase] = useState('idle');
  const [seq, setSeq] = useState([]);
  const [round, setRound] = useState(0);
  const [picked, setPicked] = useState([]);
  const [active, setActive] = useState(-1);
  const [wrongTile, setWrongTile] = useState(-1);
  const [status, setStatus] = useState('Press Start and watch the tiles.');
  const [best, setBest] = useState(() => {
    try { return Number(window.localStorage.getItem('wiastro_landing_best')) || 0; } catch (e) { return 0; }
  });
  const timers = useRef([]);
  const clearTimers = () => {
    timers.current.forEach((t) => clearTimeout(t));
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const updateBest = (score) => {
    if (score > best) {
      setBest(score);
      try { window.localStorage.setItem('wiastro_landing_best', String(score)); } catch (e) { /* private mode */ }
    }
  };

  const playSequence = (next, nextRoundNo) => {
    setPhase('show');
    setPicked([]);
    setWrongTile(-1);
    setActive(-1);
    setStatus(`Round ${nextRoundNo}. Watch the tiles…`);
    let i = 0;
    const step = () => {
      if (i >= next.length) {
        setActive(-1);
        timers.current.push(setTimeout(() => {
          setPhase('input');
          setStatus('Your turn. Tap the tiles in the same order.');
        }, 260));
        return;
      }
      const tile = next[i];
      setActive(tile);
      timers.current.push(setTimeout(() => {
        setActive(-1);
        i += 1;
        timers.current.push(setTimeout(step, 130));
      }, 470));
    };
    timers.current.push(setTimeout(step, 360));
  };

  const start = () => {
    clearTimers();
    const next = Array.from({ length: 3 }, () => Math.floor(Math.random() * 9));
    setSeq(next);
    setRound(1);
    playSequence(next, 1);
  };

  const tap = (idx) => {
    if (phase !== 'input') return;
    const expected = seq[picked.length];
    if (idx !== expected) {
      setWrongTile(idx);
      setPhase('done');
      setStatus(`Not quite. That round had ${seq.length} tiles. Try again or keep training in the app.`);
      return;
    }
    const nextPicked = [...picked, idx];
    setPicked(nextPicked);
    if (nextPicked.length === seq.length) {
      updateBest(seq.length);
      setPhase('between');
      setStatus(`Round ${round} clear — ${seq.length} tiles. Adding one more…`);
      timers.current.push(setTimeout(() => {
        const next = [...seq, Math.floor(Math.random() * 9)];
        setSeq(next);
        setRound((r) => r + 1);
        playSequence(next, round + 1);
      }, 850));
    }
  };

  const registerTo = user ? '/app' : '/login?mode=register';
  const playing = phase === 'show' || phase === 'input' || phase === 'between';

  return (
    <div className="lp-game-card" id="play-card">
      <div className="lp-game-stats">
        <div><span>Round</span><strong>{round}</strong></div>
        <div><span>Tiles</span><strong className="cyan">{seq.length}</strong></div>
        <div><span>Best</span><strong className="amber">{best}</strong></div>
      </div>
      <p className="lp-game-status" role="status" aria-live="polite">{status}</p>
      <div className="lp-pattern-grid" role="group" aria-label="Pattern recall preview grid">
        {Array.from({ length: 9 }, (_, i) => (
          <button
            key={i}
            type="button"
            className={'lp-tile' + (active === i ? ' is-active' : '') + (wrongTile === i ? ' is-wrong' : '') + (picked.includes(i) && phase !== 'show' ? ' is-picked' : '')}
            aria-label={`Tile ${i + 1}`}
            onClick={() => tap(i)}
            disabled={phase !== 'input'}
          />
        ))}
      </div>
      <div className="lp-player-bar">
        <span>{user ? 'Progress is saved to your account in the app.' : '1 free preview game ready. Sign in free to keep going.'}</span>
        <Link to={user ? '/app' : '/login'}>{user ? 'Open app' : 'Sign in'}</Link>
      </div>
      {phase === 'done' || phase === 'idle' ? (
        <button type="button" className="lp-btn lp-btn-primary lp-btn-block" onClick={start}>
          {phase === 'done' ? 'Play preview again' : 'Start Free Game'} <Arrow />
        </button>
      ) : (
        <button type="button" className="lp-btn lp-btn-primary lp-btn-block" disabled>
          {phase === 'show' ? 'Watch closely…' : phase === 'input' ? 'Your turn…' : 'Next round…'}
        </button>
      )}
      <p className="lp-fineprint">Play a free preview instantly. Create a free account to keep playing, save your streak and track progress.</p>
      {phase === 'done' && (
        <Link to={registerTo} className="lp-btn lp-btn-soft lp-btn-block">Create free account <Arrow /></Link>
      )}
      <span className="lp-sr-only">{playing ? 'Preview game in progress' : ''}</span>
    </div>
  );
}

function DailyPlanCard() {
  const [items, setItems] = useState(DAILY_PLAN);
  const done = items.filter((x) => x.done).length;
  const pct = Math.round((done / items.length) * 100);
  const toggle = (idx) => setItems((list) => list.map((x, i) => (i === idx ? { ...x, done: !x.done } : x)));
  return (
    <div className="lp-panel lp-workout">
      <div className="lp-panel-head">
        <div>
          <span className="lp-mini-label cyan">Example view · Tap to check off</span>
          <h3>Today&apos;s Workout</h3>
        </div>
        <strong className="lp-pct">{pct}%</strong>
      </div>
      <div className="lp-progress" aria-hidden="true"><i style={{ width: `${pct}%` }} /></div>
      <ul className="lp-workout-list">
        {items.map((item, i) => (
          <li key={item.name}>
            <button
              type="button"
              className={'lp-workout-item' + (item.done ? ' is-done' : '')}
              onClick={() => toggle(i)}
              aria-pressed={item.done}
            >
              <span>
                <strong>{item.name}</strong>
                <small>{item.skill} · {i < 5 ? `Drill ${i + 1} of 5` : 'Short lesson'}</small>
              </span>
              <em>{item.done ? 'Done' : i === done ? 'Up Next' : 'To Do'}</em>
            </button>
          </li>
        ))}
      </ul>
      <p className="lp-panel-note">{done} of {items.length} complete. A real daily plan adapts to your level and recent answers.</p>
    </div>
  );
}

function LevelCard() {
  const [level, setLevel] = useState(3);
  const cur = LEVEL_PREVIEW[level - 1];
  const labels = {
    1: 'gentle start with short patterns.',
    2: 'short patterns, a little more room.',
    3: 'balanced starter pace.',
    4: 'longer patterns, same calm pace.',
    5: 'bigger grid adds a new challenge.',
    6: 'more tiles and a quicker reveal.',
    7: 'faster pace rewards steady focus.',
    8: 'seven tiles demands strong recall.',
    9: 'a larger grid tests flexible attention.',
    10: 'the full challenge. Smooth, not stressful.',
  };
  return (
    <div className="lp-panel lp-levels">
      <div>
        <span className="lp-mini-label violet">Illustrative · Adaptive Difficulty</span>
        <h3>10 levels that match your pace</h3>
        <p className="lp-panel-lead">Tap a level to see how <strong>Pattern Recall</strong> scales as you improve.</p>
        <div className="lp-level-buttons" role="group" aria-label="Difficulty levels 1 to 10">
          {LEVEL_PREVIEW.map((x) => (
            <button
              key={x.level}
              type="button"
              className={level === x.level ? 'is-active' : ''}
              onClick={() => setLevel(x.level)}
              aria-pressed={level === x.level}
            >
              {x.level}
            </button>
          ))}
        </div>
        <div className="lp-level-stats">
          <div><span>Grid</span><strong>{cur.grid}</strong></div>
          <div><span>Tiles</span><strong className="cyan">{cur.tiles}</strong></div>
          <div><span>Per tile</span><strong className="violet">{cur.speed}</strong></div>
        </div>
        <p className="lp-level-note"><strong>Level {level} of 10</strong>: {labels[level]}</p>
      </div>
      <div className="lp-level-visual" aria-hidden="true">
        <div className="lp-mini-grid">
          {Array.from({ length: 9 }, (_, i) => (
            <span key={i} className={i === (level * 3) % 8 ? 'is-lit' : ''} />
          ))}
        </div>
        <div>
          <span className="lp-mini-label">Live in the app</span>
          <p>Two correct answers in a row move you up. A wrong answer keeps your level.</p>
        </div>
      </div>
    </div>
  );
}

function Faq() {
  const [open, setOpen] = useState(0);
  return (
    <div className="lp-faq-list">
      {FAQS.map((item, i) => {
        const isOpen = open === i;
        return (
          <div className={'lp-faq-item' + (isOpen ? ' is-open' : '')} key={item.q}>
            <button
              type="button"
              className="lp-faq-trigger"
              aria-expanded={isOpen}
              aria-controls={`lp-faq-${i}`}
              onClick={() => setOpen(isOpen ? -1 : i)}
            >
              <span>{item.q}</span>
              <span className="lp-faq-icon" aria-hidden="true">{isOpen ? '−' : '+'}</span>
            </button>
            {isOpen && <div className="lp-faq-body" id={`lp-faq-${i}`}><p>{item.a}</p></div>}
          </div>
        );
      })}
    </div>
  );
}

export default function LandingPage() {
  const user = useLandingUser();
  const [menuOpen, setMenuOpen] = useState(false);
  const registerTo = user ? '/app' : '/login?mode=register';
  const accountLabel = user ? 'Open app' : 'Log in';
  const accountTo = user ? '/app' : '/login';

  return (
    <div className="lp">
      <header className="lp-header">
        <div className="lp-wrap lp-header-inner">
          <Brand />
          <nav className="lp-nav" aria-label="Homepage sections">
            {NAV_LINKS.map(([label, href]) => <a key={href} href={href}>{label}</a>)}
          </nav>
          <div className="lp-header-actions">
            <Link to={accountTo} className="lp-link">{accountLabel}</Link>
            <Link to={registerTo} className="lp-btn lp-btn-primary lp-btn-sm">Start free <Arrow /></Link>
            <button
              type="button"
              className="lp-menu-btn"
              aria-label={menuOpen ? 'Close menu' : 'Open menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
            >
              <span /><span /><span />
            </button>
          </div>
        </div>
        {menuOpen && (
          <nav className="lp-mobile-nav" aria-label="Mobile homepage sections">
            {NAV_LINKS.map(([label, href]) => <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>)}
            <Link to={accountTo} onClick={() => setMenuOpen(false)}>{accountLabel}</Link>
          </nav>
        )}
      </header>

      <main id="top">
        <section className="lp-hero">
          <div className="lp-hero-bg" aria-hidden="true" />
          <div className="lp-wrap lp-hero-grid">
            <div className="lp-hero-copy">
              <div className="lp-rule"><span>00 · For busy minds tired of scattered focus</span></div>
              <h1>
                Build a daily brain habit in 10 minutes,
                <span className="lp-serif">without paying a dime.</span>
              </h1>
              <p className="lp-hero-lead">
                A calm, guided training ritual that meets you where you are. Sharper focus, quicker recall and real momentum — with a plan that adapts to your pace. Core training is free.
              </p>
              <div className="lp-cta-row">
                <Link to={registerTo} className="lp-btn lp-btn-primary lp-btn-lg">Start training free <Arrow /></Link>
                <a href="#play" className="lp-btn lp-btn-ghost lp-btn-lg">Try a 30-second drill</a>
              </div>
              <ul className="lp-trust-row">
                <li><strong>$0 forever</strong> core training</li>
                <li>126 exercises</li>
                <li>No credit card needed</li>
              </ul>
            </div>
            <div className="lp-hero-art">
              <div className="lp-art-card">
                <div className="lp-art-top">
                  <div>
                    <span className="lp-mini-label cyan">Your daily brain ritual</span>
                    <strong>5 targeted drills + 1 lesson</strong>
                  </div>
                  <span className="lp-live-dot">Adaptive</span>
                </div>
                <CognitiveMark />
                <div className="lp-art-foot">
                  <span><i className="dot cyan" /> 12 cognitive skills</span>
                  <span><i className="dot violet" /> 16 game types</span>
                  <span><i className="dot amber" /> 10 levels</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="lp-stats-strip" aria-label="Product facts">
          <div className="lp-wrap lp-stats-grid">
            <div><strong>126</strong><span>Exercises across 12 skills</span></div>
            <div><strong>16</strong><span>Distinct playable game types</span></div>
            <div><strong>5</strong><span>Difficulty tiers, 10 game levels</span></div>
            <div><strong>12</strong><span>Skill checks in the assessment</span></div>
            <div><strong>$0</strong><span>Free to start and keep training</span></div>
          </div>
        </section>

        <section id="why" className="lp-section lp-problem">
          <div className="lp-wrap">
            <div className="lp-rule"><span className="violet">01 · Sound familiar?</span></div>
            <div className="lp-problem-grid">
              <div>
                <h2>Most brain-training apps waste your time, <span className="lp-serif">then lock the good stuff.</span></h2>
                <p className="lp-side-quote"><strong>WiAstro flips that script:</strong> you get the full core experience from day one, with a calm, guided plan that keeps you moving forward.</p>
              </div>
              <div className="lp-problem-list">
                {[
                  ['No clear plan', 'You open a game app, tap random puzzles for three minutes, and never know if you are getting better.'],
                  ['Too easy or brutal', 'Flat levels bore you on day two or frustrate you on day one. Your streak dies before it starts.'],
                  ['Surprise paywalls', 'You build a small habit, then hit a screen demanding a yearly subscription just to unlock tomorrow\'s drills.'],
                ].map(([title, body], i) => (
                  <div className="lp-problem-item" key={title}>
                    <span>{String(i + 1).padStart(2, '0')}</span>
                    <div><h3>{title}</h3><p>{body}</p></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="play" className="lp-section lp-play">
          <div className="lp-wrap lp-center">
            <span className="lp-mini-label cyan">02 · Live product preview</span>
            <h2>See what your mind can do in 30 seconds.</h2>
            <p className="lp-section-lead">Watch the tiles light up. Tap them back in the same order. Each round you pass adds one more tile.</p>
            <PatternGame user={user} />
          </div>
        </section>

        <section id="how" className="lp-section lp-how">
          <div className="lp-wrap">
            <div className="lp-center lp-narrow">
              <span className="lp-mini-label violet">03 · How WiAstro works</span>
              <h2>Your daily workout, built to grow with you.</h2>
              <p className="lp-section-lead">Skip the guesswork. Every day gives you <strong>5 targeted drills + 1 short lesson</strong> across 10 difficulty levels.</p>
            </div>
            <div className="lp-two-col">
              <DailyPlanCard />
              <LevelCard />
            </div>
            <div className="lp-steps">
              {[
                ['01', 'Check your starting point', 'The optional 12-skill assessment shows which skills are strong and which need practice. It is a training check, not an IQ test.'],
                ['02', 'Follow your daily plan', 'A short mix of memory, focus, speed, reasoning and language drills. One quick lesson keeps the habit interesting.'],
                ['03', 'Train at your level', 'Each exercise has 10 levels. Two correct answers in a row move you up. The app avoids questions you just saw.'],
                ['04', 'See real progress', 'Accuracy, streaks, personal bests and skill profiles live in one honest record of your own work.'],
              ].map(([n, title, body]) => (
                <div className="lp-step" key={n}>
                  <span>{n}</span>
                  <h3>{title}</h3>
                  <p>{body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="skills" className="lp-section lp-skills">
          <div className="lp-wrap">
            <div className="lp-center lp-narrow">
              <span className="lp-mini-label cyan">04 · More than memory</span>
              <h2>12 cognitive skills. 126 exercises. One connected system.</h2>
              <p className="lp-section-lead">Strong recall feeds steady focus. Quick reactions sharpen clear thinking. WiAstro blends playful variety every day so you stay curious, challenged and never bored.</p>
            </div>
            <div className="lp-skills-grid">
              {LANDING_SKILLS.map((skill, i) => (
                <article className="lp-skill-card" key={skill.id}>
                  <div className="lp-skill-top">
                    <span className="lp-skill-icon" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                    <span className="lp-skill-count">{skill.count} exercises</span>
                  </div>
                  <h3>{skill.name}</h3>
                  <p>{skill.blurb}</p>
                </article>
              ))}
            </div>
            <div className="lp-system-band">
              <div>
                <span className="lp-mini-label violet">One connected system</span>
                <h3>Four core pillars working together every day.</h3>
                <p>Memory, attention, speed and reasoning share one training record. As you practice, your profile shows which skills are growing and where to focus next.</p>
                <div className="lp-pill-row">
                  <span>Daily milestones</span><span>Quick lessons</span><span>Fresh insights</span>
                </div>
              </div>
              <div className="lp-progress-preview" aria-label="Example progress card">
                <div className="lp-preview-head">
                  <div><span>Example progress view</span><strong>This week</strong></div>
                  <em>+18%</em>
                </div>
                <div className="lp-bars" aria-hidden="true">
                  {[42, 58, 51, 74, 68, 86, 78].map((h, i) => <i key={i} style={{ height: `${h}%` }} />)}
                </div>
                <div className="lp-preview-foot"><span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span><span>Sat</span><span>Sun</span></div>
                <div className="lp-preview-row">
                  <div><small>Strongest</small><strong>Logical Reasoning</strong></div>
                  <div><small>Next focus</small><strong>Thinking Speed</strong></div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section id="pricing" className="lp-section lp-pricing">
          <div className="lp-wrap">
            <div className="lp-center lp-narrow">
              <span className="lp-mini-label emerald">05 · Zero-risk promise</span>
              <h2>All the core training. No paywall.</h2>
              <p className="lp-section-lead">The complete core experience is free today. Optional premium features only add to it. Nothing gets taken away from free training.</p>
            </div>
            <div className="lp-price-grid">
              <div className="lp-price-free">
                <div className="lp-price-tags"><span className="green">Available now</span><span>No credit card</span></div>
                <div className="lp-price"><strong>$0</strong><span>forever for core training</span></div>
                <ul className="lp-free-list">
                  {[
                    ['126 exercises across 12 cognitive skills', 'Play single drills, daily workouts and skill checks.'],
                    ['A calm daily routine', 'Five short drills and one lesson, adapted to your level.'],
                    ['Real progress tracking', 'Streaks, accuracy, personal bests and skill profiles.'],
                    ['Smart practice', 'Recent-question history lowers repeats, and flashcards use spaced repetition.'],
                    ['No surprise walls', 'No ads, no card stored, no automatic renewals for free training.'],
                  ].map(([title, body]) => (
                    <li key={title}><CheckIcon /><span><strong>{title}</strong><small>{body}</small></span></li>
                  ))}
                </ul>
                <Link to={registerTo} className="lp-btn lp-btn-primary lp-btn-lg lp-btn-block">Start training free now <Arrow /></Link>
                <p className="lp-fineprint">No card stored. No surprise renewals. Core training stays free.</p>
              </div>
              <aside className="lp-price-optional">
                <span className="lp-badge-soft">Optional add-on</span>
                <h3>Premium &amp; Training Coach</h3>
                <p>Extra tools are being prepared separately. Current availability and pricing are shown on the Premium page. Payments stay switched off until they are ready.</p>
                <div className="lp-optional-box">
                  <strong>Core training</strong>
                  <span>Free — all 126 exercises and progress tracking</span>
                </div>
                <div className="lp-optional-box">
                  <strong>Optional premium</strong>
                  <span>Shown on the Premium page when available</span>
                </div>
                <Link to={user ? '/premium' : '/login'} className="lp-btn lp-btn-outline lp-btn-block">See Premium details <Arrow /></Link>
                <p className="lp-fineprint">The coach uses fixed rules and your own training record. It is not a human coach or a generative AI system.</p>
              </aside>
            </div>
          </div>
        </section>

        <section id="faq" className="lp-section lp-faq">
          <div className="lp-wrap lp-narrow">
            <div className="lp-center">
              <span className="lp-mini-label cyan">06 · Quick answers</span>
              <h2>Questions before you start?</h2>
            </div>
            <Faq />
          </div>
        </section>

        <section className="lp-final">
          <div className="lp-wrap">
            <div className="lp-final-card">
              <div className="lp-final-glow" aria-hidden="true" />
              <span className="lp-mini-label cyan">Your next step</span>
              <h2>Ten minutes today. A sharper routine tomorrow.</h2>
              <p>Start with one free exercise preview. Create an account when you are ready to save your progress, build a streak and follow a plan that adapts to you.</p>
              <div className="lp-cta-row lp-center-row">
                <Link to={registerTo} className="lp-btn lp-btn-light lp-btn-lg">Create free account <Arrow /></Link>
                <a href="#play" className="lp-btn lp-btn-on-dark lp-btn-lg">Play the preview</a>
              </div>
              <p className="lp-final-small">126 exercises · 12 skills · 16 game types · $0 core training</p>
            </div>
          </div>
        </section>
      </main>

      <footer className="lp-footer">
        <div className="lp-wrap">
          <div className="lp-footer-grid">
            <div>
              <Brand />
              <p>Practical brain-training exercises for memory, focus, speed, reasoning and more. Train at your own pace and keep an honest record of your progress.</p>
            </div>
            <div>
              <h3>Explore</h3>
              <a href="#how">How it works</a>
              <a href="#skills">Cognitive skills</a>
              <a href="#play">Try Pattern Recall</a>
              <Link to={accountTo}>{accountLabel}</Link>
            </div>
            <div>
              <h3>Trust &amp; legal</h3>
              <Link to="/privacy">Privacy Policy</Link>
              <Link to="/terms">Terms of Service</Link>
              <Link to="/subscription-policy">Subscription &amp; Billing</Link>
              <Link to="/disclaimer">Medical &amp; Cognitive Disclaimer</Link>
              <Link to="/cookies">Cookie Policy</Link>
              <Link to="/childrens-privacy">Children&apos;s Privacy</Link>
              <Link to="/accessibility">Accessibility</Link>
              <Link to="/contact">Contact</Link>
              <Link to="/data-requests">Account Deletion</Link>
            </div>
          </div>
          <div className="lp-footer-bottom">
            <p>WiAstro MindTrainer is a general practice and education tool. It is not a medical device, a psychological test, or a treatment for any condition. It does not diagnose, prevent, treat or cure any disease or disorder.</p>
            <p>© {new Date().getFullYear()} WiAstro MindTrainer</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
