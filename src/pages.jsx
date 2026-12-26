import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp, scheduleCard, intervalLabel, startLevelFor, personalizeWeights, prefScore, dayKeyInTz } from './store.jsx';
import {
  SKILLS, SKILL_MAP, GAMES, GAME_MAP, COLLECTIONS, BRAIN_NOTES,
  COURSES, ALL_LESSONS, ARTICLES, ARTICLE_MAP, TOPICS, ACHIEVEMENTS,
  PROFILE_CARDS, COACH_SUGGESTIONS, CHALLENGES,
} from './data.js';
import { ENGINES, ENGINE_LABELS, ENGINE_META, gameCardText, DemoAnimation, START_LEVEL, MAX_LEVEL, SESSION_TRIALS, pointsForLevel, instructionFor, howFor, scoringFor, sessionFormatFor } from './games.jsx';
import { pauseClock, resumeClock, resetClock } from './clock.js';
import { LegalFooterLinks } from './LegalPages.jsx';
import Icon from './Icon.jsx';
import { api } from './api.js';
import { effectiveSessionMinutes, FREE_MAX_SESSION_MINUTES, PREMIUM_MAX_SESSION_MINUTES, FREE_PROGRAM_IDS } from './entitlements.js';
import { buildAnalyticsReport, speedChangeText } from './analytics.js';
import { compareSkillAssessments, previousAssessmentFor, skillAssessmentStatus, startingProfile, formatMs } from './skillAssessments.js';

const dayKey = (d) => { const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`; };
const fmt = (iso) => new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit', hour: 'numeric', minute: '2-digit' });
const pct = (x) => Math.round((x || 0) * 100) + '%';
const GAME_LEVEL = (data, slug) => (data.gameStats[slug] && data.gameStats[slug].bestLevel) || startLevelFor(data);

/* ================= Layout ================= */
const NAV = [
  ['Home', '/app', true],
  ['Train', '/app/train'],
  ['Community', '/app/community'],
  ['Progress', '/app/progress'],
  ['Learn', '/app/learn'],
  ['Discover', '/app/discover'],
  ['Coach', '/app/coach'],
];

function AccountBanners() {
  const { user, sync, resendVerification, emailConfigured } = useApp();
  const [sent, setSent] = useState('');
  if (!user) return null;
  const resend = async () => {
    const r = await resendVerification();
    setSent(r.error ? r.error : r.devVerifyLink ? `Email delivery is in development mode. Open this link: ${r.devVerifyLink}` : 'Verification email sent. Check your inbox.');
  };
  return (
    <>
      {!user.emailVerified && emailConfigured && (
        <div className="notice verify-notice" role="status">
          <span className="verify-text"><b>Verify your email address.</b> We sent a link to {user.email}.</span>
          <button className="btn ghost sm" onClick={resend}>Send again</button>
          {sent && <p className="small" style={{ margin: '6px 0 0', flexBasis: '100%' }}>{sent}</p>}
        </div>
      )}
      {sync.state === 'error' && <div className="error" role="alert">{sync.error} Your newest changes are still in this tab and will be sent when the connection returns.</div>}
      {sync.notice && <div className="notice" role="status">{sync.notice}</div>}
    </>
  );
}

export function AppLayout() {
  const { user, logout, isPremium } = useApp();
  const [menu, setMenu] = useState(false);
  const [theme, setTheme] = useState(() => localStorage.getItem('wiastro_theme') || 'light');
  const nav = useNavigate();

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem('wiastro_theme', theme);
  }, [theme]);

  useEffect(() => {
    const close = () => setMenu(false);
    if (menu) { window.addEventListener('click', close); return () => window.removeEventListener('click', close); }
  }, [menu]);

  if (!user) return null;

  return (
    <div className="shell">
      <a className="skip-link" href="#main-content">Skip to main content</a>
      <header className="topbar">
        <Link to="/app" className="brandline small" aria-label="Wiastro MindTrainer home"><img className="logoimg" src={`${import.meta.env.BASE_URL}logo.webp`} alt="Wiastro MindTrainer logo" /><span className="brandcaps">WiAstro <em>MindTrainer</em></span></Link>
        <div className="topright">
          <div className="themebtns">
            <button className={theme === 'light' ? 'on' : ''} onClick={() => setTheme('light')} aria-label="Light theme">☀</button>
            <button className={theme === 'dark' ? 'on' : ''} onClick={() => setTheme('dark')} aria-label="Dark theme">☾</button>
          </div>
          <div className="accountwrap" onClick={(e) => e.stopPropagation()}>
            <button className="accountbtn" onClick={() => setMenu((m) => !m)}>
              <span className="avatar"><Icon name="user" size={15} /></span>
              <span>Account</span>
              <span className={'caret' + (menu ? ' up' : '')}>⌄</span>
            </button>
            {menu && (
              <div className="dropdown">
                <div className="ddhead"><strong>{user.name}</strong><span>{user.email}</span><span className="pill">{isPremium ? (user.role === 'admin' ? 'Admin · Premium' : 'Premium') : 'Free plan'}</span></div>
                <Link to="/app/account" onClick={() => setMenu(false)}>Account settings</Link>
                <Link to="/app/profile" onClick={() => setMenu(false)}>Brain profile</Link>
                <Link to="/app/achievements" onClick={() => setMenu(false)}>Trophies</Link>
                <Link to="/app/leaderboards" onClick={() => setMenu(false)}>Leaderboards</Link>
                <Link to="/app/community/settings" onClick={() => setMenu(false)}>Community &amp; privacy</Link>
                {user.role === 'admin' && <Link to="/app/moderation" onClick={() => setMenu(false)}>Moderation</Link>}
                <button onClick={async () => { await logout(); nav('/login'); }}>Log out</button>
              </div>
            )}
          </div>
        </div>
        <nav className="mainnav">
          {NAV.map(([label, to, end]) => (
            <NavLink key={to} to={to} end={!!end} className={({ isActive }) => (isActive ? 'active' : '')}>{label}</NavLink>
          ))}
        </nav>
      </header>
      <main id="main-content" className="content" tabIndex={-1}>
        <AccountBanners />
        <Outlet />
      </main>
      <footer className="footer">
        <p>WIASTRO MIND TRAINER</p>
        <p className="muted small">Train your brain. Strengthen your mind.</p>
        <LegalFooterLinks compact />
      </footer>
    </div>
  );
}

/* ================= Shared bits ================= */
function PageHead({ kicker, title, sub }) {
  return (
    <div className="pagehead">
      {kicker && <div className="kicker">{kicker}</div>}
      <h1>{title}</h1>
      {sub && <p className="lead">{sub}</p>}
    </div>
  );
}

function Bar({ value, color = 'var(--accent)' }) {
  return <div className="bar"><div className="barfill" style={{ width: Math.max(2, Math.round(value * 100)) + '%', background: color }} /></div>;
}

function GameCard({ game, compact }) {
  const { data, toggleFavorite } = useApp();
  const st = data.gameStats[game.slug] || { best: 0, sessions: 0, favorite: false };
  return (
    <div className="gamecard">
      <div className="gamecard-top">
        <span className="tag">{SKILL_MAP[game.skill]?.name}</span>
        <span className="tag soft">{ENGINE_LABELS[game.engine] || 'Playable'}</span>
        <button className={'heart' + (st.favorite ? ' on' : '')} onClick={() => toggleFavorite(game.slug)} aria-label="Toggle favorite">{st.favorite ? '♥' : '♡'}</button>
      </div>
      <Link to={`/app/games/${game.slug}`} className="gamelink">
        <h3>{game.name}</h3>
        {!compact && <p className="muted small">{gameCardText(game)}</p>}
      </Link>
      <div className="gamestats">
        <div><span>PERSONAL BEST</span><b>{st.best}</b></div>
        <div><span>SESSIONS</span><b>{st.sessions}</b></div>
      </div>
      <Link to={`/app/games/${game.slug}`} className="btn ghost full">Enter the arena</Link>
    </div>
  );
}

/* ================= Home ================= */
export function HomePage() {
  const { user, data, derived } = useApp();
  const { summary, skillStats } = derived;
  const today = dayKey(new Date());
  const todayStr = new Date().toLocaleDateString('en-GB', { month: 'long', day: 'numeric', year: 'numeric' }).toUpperCase();

  const { plan } = derived;
  const doneCount = plan.doneCount;
  const upNext = plan.upNext;
  const upNextGame = upNext && upNext.slug ? GAME_MAP[upNext.slug] : null;
  const upNextPath = upNext ? (upNext.type === 'learn' ? `/app/learn/${upNext.courseId}` : `/app/games/${upNext.slug}`) : '/app/train';
  const weakest = skillStats[0];
  const weakestSkill = weakest ? SKILL_MAP[weakest.id] : SKILL_MAP['attention'];
  const nextDrill = GAMES.find((g) => g.skill === weakestSkill.id);
  const note = BRAIN_NOTES[new Date().getDate() % BRAIN_NOTES.length];

  return (
    <div className="page">
      <div className="homehero dash-hero">
        <div className="dash-hero-copy">
          <div className="kicker">{todayStr}</div>
          <h1>Welcome back, {user.name}.</h1>
          <p className="lead">Here is what to train today, and how your brain is responding.</p>
          <div className="row gap wrap dash-hero-actions">
            <Link className="btn primary big" to="/app/workout?source=plan"><Icon name="play" size={17} /> Start training</Link>
            <Link className="btn ghost" to="/app/plan">See today's plan</Link>
            <Link className="btn ghost" to="/app/assessment">Skill check</Link>
          </div>
        </div>
        <div className="streakcard">
          <div className="streakflame"><Icon name="flame" size={24} /></div>
          <div>
            <div className="bignum">{summary.currentStreak}</div>
            <div className="caps">DAY STREAK</div>
            <div className="muted small">{summary.currentStreak ? 'Keep it going today' : 'Train today to start one'}</div>
          </div>
        </div>
      </div>

      <section className="card dash-plan">
        <div className="cardhead"><h2><span className="h2-icon"><Icon name="plan" size={19} /></span>TODAY'S PLAN</h2><span className="muted small">{doneCount} of {plan.items.length} done</span></div>
        <p className="muted dash-plan-copy">
          <strong>Why this plan:</strong> six items today — five drills and one lesson. The order comes from your numbers and your focus areas. <Link to="/app/plan" className="link">See the full plan ›</Link> · <Link to="/app/account" className="link">Settings</Link>
        </p>
        <Bar value={doneCount / Math.max(1, plan.items.length)} />
        <div className="muted small">{doneCount} of {plan.items.length} items done · about {plan.totalMinutes} min in total · daily goal {plan.goal} min</div>
        <div className="upnext">
          {upNext ? (
            <>
              <div className="kicker">{plan.closed ? 'DAY CLOSED' : 'UP NEXT'}</div>
              <div className="row between"><span className="tag soft">{upNext.type === 'learn' ? 'Lesson' : 'Training drill'}</span><span className="muted small">{upNext.minutes} min</span></div>
              <h2>{upNext.label}</h2>
              <p className="muted">{upNext.reason}</p>
              <div className="row gap wrap">
                <Link className="btn primary" to="/app/workout?source=plan">Begin workout ▸</Link>
                <Link className="btn ghost" to={upNextPath}>{upNext.type === 'learn' ? 'Read today’s lesson' : `Open ${upNext.label}`}</Link>
                {upNextGame ? <span className="muted small">You start at level {GAME_LEVEL(data, upNextGame.slug)}</span> : null}
              </div>
              <p className="muted small">Begin workout runs today’s remaining drills one after another, with a progress bar and a summary at the end.</p>
            </>
          ) : (
            <>
              <div className="kicker">DAY CLOSED</div>
              <h2>You finished all six items. Today is closed.</h2>
              <p className="muted">Well done. A new plan is built tomorrow. You can still play any drill if you want more.</p>
              <Link className="btn primary" to="/app/train">Train more ▸</Link>
            </>
          )}
        </div>
      </section>

      <div className="twocol">
        <section className="card">
          <div className="cardhead"><h2><span className="h2-icon"><Icon name="target" size={19} /></span>A good next drill</h2></div>
          <p className="muted">Separate from today's plan — this is the drill that would help your weakest skill most right now.</p>
          <Link to={`/app/games/${nextDrill.slug}`} className="drillcard">
            <div>
              <strong>{nextDrill.name}</strong>
              <p className="muted small">{weakest ? `Accuracy at ${pct(weakest.accuracy)} in ${weakest.name} over ${weakest.sessions} session${weakest.sessions === 1 ? '' : 's'}` : 'You have not tried this one yet'}</p>
            </div>
            <div className="row gap"><span className="pill">Level {GAME_LEVEL(data, nextDrill.slug)}</span><span className="pill">{nextDrill.minutes} min</span><span>›</span></div>
          </Link>
        </section>

        <section className="card">
          <div className="cardhead"><h2><span className="h2-icon"><Icon name="bulb" size={19} /></span>Today's brain note</h2><span className="tag soft">{note.tag}</span></div>
          <h3>{note.title}</h3>
          <p className="muted">{note.body}</p>
          <p className="muted small">{note.source}</p>
        </section>
      </div>

      <section className="card">
        <div className="cardhead"><h2><span className="h2-icon"><Icon name="compass" size={19} /></span>More workouts</h2><Link to="/app/collections" className="link">All collections ›</Link></div>
        <p className="muted">Another way in when the plan is done — pick a shape of session rather than a single exercise.</p>
        <div className="colgrid">
          {COLLECTIONS.map((c) => (
            <Link key={c.id} to={`/app/collections/${c.id}`} className="colcard"><span className="colicon"><Icon name={c.id === 'favorites' ? 'spark' : c.id === 'language' ? 'chat' : c.id === 'math' ? 'chart' : c.id === 'strengthen' ? 'target' : 'play'} size={20} /></span><strong>{c.id === 'strengthen' ? 'Strengthen' : c.id === 'quick' ? 'Quick' : c.name}</strong></Link>
          ))}
        </div>
      </section>

      <div className="twocol">
        <section className="card">
          <div className="cardhead"><h2><span className="h2-icon"><Icon name="layers" size={19} /></span>Today's plan in detail</h2><span className="muted small">{plan.items.length} items · about {plan.totalMinutes} min</span></div>
          <p className="muted small">Five drills and one lesson, each with a reason. A finished item is marked Done. When all six are done, the day closes.</p>
          <ol className="planlist">
            {plan.items.map((item, i) => (
              <li key={i} className={item.done ? 'done' : ''}>
                <span className="plannum">{item.done ? '✓' : i + 1}</span>
                <div>
                  <strong>{item.label}</strong>
                  <div className="muted small">{item.sub}</div>
                  <div className="muted small planreason">{item.reason}</div>
                </div>
                <span className="muted small">{item.done ? 'Done' : item === upNext ? 'Next up' : 'To do'}</span>
              </li>
            ))}
          </ol>
        </section>

        <div className="stack">
          <section className="card levelcard">
            <div className="cardhead"><h2><span className="h2-icon"><Icon name="trophy" size={19} /></span>PLAYER LEVEL</h2><span className="caps">LEVEL {summary.level}</span></div>
            <div className="levelrow">
              <div className="levelnum">{summary.level}</div>
              <div>
                <strong>{summary.levelName}</strong>
                <p className="muted small">{summary.nextLevelName ? `${summary.pointsToNext} points to ${summary.nextLevelName}` : 'Top level reached — keep training'}</p>
              </div>
            </div>
            <Bar value={summary.nextLevelName ? Math.min(1, (summary.points % 100) / 100) : 1} />
            <p className="muted small">{summary.daysTrained} days trained · {summary.skillsTrained} skill{summary.skillsTrained === 1 ? '' : 's'} · {summary.records} personal best{summary.records === 1 ? '' : 's'} beaten</p>
            <p className="muted small">Your level comes from turning up on different days, covering different skills and beating your best — not from minutes logged.</p>
          </section>
          <div className="statgrid two">
            <div className="stat"><span>SESSIONS THIS WEEK</span><b>{summary.sessionsWeek}</b><em>of {summary.sessions} all time</em></div>
            <div className="stat"><span>MINUTES TRAINED</span><b>{summary.minutes}</b><em>in scored sessions</em></div>
            <div className="stat"><span>CORRECT ANSWERS</span><b>{pct(summary.accuracy)}</b><em>right first time</em></div>
            <div className="stat"><span>ACHIEVEMENTS</span><b>{summary.badges}</b><em>earned so far</em></div>
          </div>
        </div>
      </div>

      <section className="card">
        <div className="cardhead"><h2><span className="h2-icon"><Icon name="chart" size={19} /></span>Brain at a glance</h2><Link className="btn ghost sm" to="/app/profile">See all ›</Link></div>
        <p className="muted small">How each brain skill is doing, from every session you have finished. Skills you have not trained yet stay empty rather than guessed at.</p>
        {skillStats.length === 0 ? (
          <div className="empty"><p>No skill scores yet. Finish a session and your first skill will appear here.</p><Link className="btn primary" to="/app/train">Start training</Link></div>
        ) : (
          <div className="skillbars">
            {skillStats.map((s) => (
              <div key={s.id} className="skillrow">
                <div className="row between"><strong>{s.name}</strong><span>{pct(s.accuracy)}</span></div>
                <Bar value={s.accuracy} />
                <div className="muted small">Best {s.best} · {s.sessions} session{s.sessions === 1 ? '' : 's'}</div>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <div className="kicker">CONTINUE WHERE YOU LEFT OFF</div>
        <div className="contgrid">
          <Link to="/app/workouts" className="contcard"><span className="cont-icon"><Icon name="layers" size={20} /></span><div><strong>Workouts</strong><p className="muted small">A balanced set in one sitting</p></div></Link>
          <Link to="/app/memory" className="contcard"><span className="cont-icon"><Icon name="spark" size={20} /></span><div><strong>Memory decks</strong><p className="muted small">{summary.memoryDue.due} cards due today</p></div></Link>
          <Link to="/app/challenges" className="contcard"><span className="cont-icon"><Icon name="trophy" size={20} /></span><div><strong>Challenges</strong><p className="muted small">Today's target and the board</p></div></Link>
          <Link to="/app/coach" className="contcard"><span className="cont-icon"><Icon name="chat" size={20} /></span><div><strong>Brain coach</strong><p className="muted small">Ask about your own numbers</p></div></Link>
        </div>
      </section>
    </div>
  );
}

/* ================= Train ================= */
export function TrainPage() {
  const { data, derived } = useApp();
  const { skillStats, summary } = derived;
  const weak = skillStats.length ? skillStats[0].id : 'number-skills';
  // The Personalize answers rank the drills; then the standing picks fill the strip.
  const weights = personalizeWeights(data.personalize);
  const preferred = GAMES.slice()
    .map((g, i) => ({ g, w: prefScore(g, weights), i }))
    .filter((x) => x.w > 0)
    .sort((a, b) => (b.w - a.w) || (a.i - b.i))
    .slice(0, 2)
    .map((x) => x.g);
  const recommended = [
    ...preferred,
    GAMES.find((g) => g.slug === 'mental-math'),
    GAMES.find((g) => g.slug === 'target-tracker'),
    ...GAMES.filter((g) => g.skill === weak).slice(0, 1),
    GAMES.find((g) => g.slug === 'sequence-recall'),
    GAMES.find((g) => g.slug === 'memory-match'),
  ].filter((g, i, arr) => g && arr.findIndex((x) => x.slug === g.slug) === i);

  return (
    <div className="page">
      <PageHead kicker="TRAIN" title="Train your brain" sub="Choose how you want to train today. Everything you can play lives here." />
      <div className="card">
        <div className="cardhead"><h2>Recommended for you today</h2></div>
        <p className="muted small">Built from your daily plan, your Personalize answers and your focus areas.</p>
        <div className="row gap wrap"><span className="pill">Standard plan</span>{data.personalize && data.personalize.done ? <span className="pill">Personalized</span> : null}{(data.focus || []).length === 0 ? <span className="pill">No focus areas yet</span> : (data.focus || []).map((id) => <span key={id} className="pill">Focus: {SKILL_MAP[id]?.name}</span>)}<Link to="/app/personalize" className="link">Personalize ›</Link></div>
        <div className="gamestrip">
          {recommended.map((g) => {
            const st = data.gameStats[g.slug] || { best: 0, sessions: 0 };
            const lvl = GAME_LEVEL(data, g.slug);
            return (
              <Link key={g.slug} to={`/app/games/${g.slug}`} className="stripcard">
                <span className="tag">{SKILL_MAP[g.skill].name}</span>
                <strong>{g.name}</strong>
                <p className="muted small">{st.sessions ? `Your best is ${st.best} over ${st.sessions} session${st.sessions === 1 ? '' : 's'}` : 'You have not tried this one yet'}</p>
                <div className="row gap"><span className="pill">Level {lvl}</span><span className="pill">{g.minutes} min</span></div>
              </Link>
            );
          })}
        </div>
      </div>
      <div className="fourgrid">
        <Link to="/app/workouts" className="menucard"><span className="menu-icon"><Icon name="plan" size={22} /></span><h3>Daily training</h3><p className="muted small">Your coach's plan for today, built from what you did last time.</p></Link>
        <Link to="/app/games" className="menucard"><span className="menu-icon"><Icon name="grid" size={22} /></span><h3>Exercises</h3><p className="muted small">Browse and play single exercises, grouped by the brain skill they train.</p></Link>
        <Link to="/app/memory" className="menucard"><span className="menu-icon"><Icon name="spark" size={22} /></span><h3>Memory practice</h3><p className="muted small">Review the flashcards that are due, and keep what you have learned.</p></Link>
        <Link to="/app/challenges" className="menucard"><span className="menu-icon"><Icon name="trophy" size={22} /></span><h3>Challenges</h3><p className="muted small">Today's target and your own best scores.</p></Link>
      </div>
      <div className="card row between wrap">
        <p className="muted">Not sure what to work on? Your coach can read your results and tell you.</p>
        <Link to="/app/coach" className="btn primary">Ask your coach</Link>
      </div>
    </div>
  );
}

/* ================= Games library ================= */
export function GamesLibraryPage() {
  return (
    <div className="page">
      <PageHead kicker="EXERCISES" title="Exercise library" sub="Every exercise, grouped by the brain skill it trains. Pick a skill, then pick a drill — each card opens straight into the exercise." />
      {SKILLS.map((skill) => {
        const list = GAMES.filter((g) => g.skill === skill.id);
        return (
          <section key={skill.id} className="card">
            <div className="cardhead"><h2>{skill.name}</h2><span className="muted small">{list.length} EXERCISES</span></div>
            <p className="muted small">{skill.blurb}</p>
            <div className="gamegrid">
              {list.map((g) => <GameCard key={g.slug} game={g} />)}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function GamePage() {
  const { slug } = useParams();
  const game = GAME_MAP[slug];
  const { data, recordSession, user, noteRecentItem } = useApp();
  const [phase, setPhase] = useState('intro');
  const [result, setResult] = useState(null);
  const [roundKey, setRoundKey] = useState(0);
  const [paused, setPaused] = useState(false);
  const [count, setCount] = useState(3);
  const wrapRef = useRef(null);
  const resumeRef = useRef(null);

  useEffect(() => {
    if (wrapRef.current) wrapRef.current.inert = paused;
    if (paused && resumeRef.current) resumeRef.current.focus();
  }, [paused]);

  useEffect(() => () => { resetClock(); }, []);

  useEffect(() => {
    if (phase === 'countdown' || phase === 'play') window.scrollTo(0, 0);
  }, [phase]);

  useEffect(() => {
    if (!paused) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); resumeClock(); setPaused(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused]);

  useEffect(() => {
    if (phase !== 'countdown') return undefined;
    if (count <= 0) {
      const t = setTimeout(() => { resetClock(); setPhase('play'); }, 280);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => setCount((c) => c - 1), 400);
    return () => clearTimeout(t);
  }, [phase, count]);

  if (!game) return <NotFoundPage />;
  const Engine = ENGINES[game.engine];
  const st = data.gameStats[slug] || { best: 0, sessions: 0, bestLevel: 0 };
  // A game opens at its own best level, or at the setup starting level before it is played.
  const level = Math.min(MAX_LEVEL, Math.max(1, st.bestLevel || startLevelFor(data)));
  const skill = SKILL_MAP[game.skill];
  const meta = ENGINE_META[game.engine] || {};
  const secondary = meta.secondary || [];

  const begin = () => { resetClock(); setPaused(false); setResult(null); setRoundKey((k) => k + 1); setCount(3); setPhase('countdown'); };
  const togglePause = () => {
    if (paused) { resumeClock(); setPaused(false); } else { pauseClock(); setPaused(true); }
  };
  const leavePlay = (nextPhase) => {
    resetClock();
    setPaused(false);
    setResult(null);
    setRoundKey((k) => k + 1);
    setPhase(nextPhase);
  };
  const onFinish = (res) => {
    resumeClock();
    setPaused(false);
    const saved = recordSession({ gameSlug: slug, ...res });
    setResult({ ...res, ...saved });
    setPhase('done');
  };

  return (
    <div className="page gamepage" data-skill={game.skill} data-engine={game.engine} data-phase={phase}>
      <div className="cardhead nomargin">
        <Link to="/app/train" className="backlink">← Today's plan</Link>
        <div className="row gap wrap"><span className="tag">{skill.name}</span><span className="tag soft">{ENGINE_LABELS[game.engine]}</span><span className="tag soft">Adaptive training</span></div>
      </div>
      <h1>{game.name}</h1>
      <p className="lead">{gameCardText(game)}</p>
              <div className="statgrid four game-stats">
        <div className="stat"><span>PERSONAL BEST</span><b>{st.best}</b><em>points</em></div>
        <div className="stat"><span>SESSIONS</span><b>{st.sessions}</b></div>
        <div className="stat"><span>LEVEL</span><b>{level} / {MAX_LEVEL}</b><em>next session starts here</em></div>
      </div>

      {phase === 'intro' && (
        <div className="card game-intro">
          <div className="kicker">BEFORE YOU START</div>
          <h2>{game.minutes} MIN · {ENGINE_LABELS[game.engine]} · LEVEL {level} · {sessionFormatFor(game).toUpperCase()}</h2>
          {meta.demo && (
            <div className="demobox">
              <DemoAnimation type={meta.demo} />
              <div className="muted small">Short looping demo · how the game plays</div>
            </div>
          )}
          <h3>How this drill works</h3>
          <p className="muted">{instructionFor(game)}</p>
          <h3>How to play</h3>
          <ol className="howlist">{(howFor(game).length ? howFor(game) : meta.how || []).map((step, i) => <li key={i}>{step}</li>)}</ol>
          <h3>How scoring works</h3>
          <ol className="howlist">
            {(scoringFor(game).length ? scoringFor(game) : [`Each correct answer scores ${pointsForLevel(level)} points — 10 points plus 2 per difficulty level.`, `A session is ${SESSION_TRIALS} trials. Your session score is the total points from your correct answers.`]).map((step, i) => <li key={i}>{step}</li>)}
            <li>Game levels run from 1 to 10. Every player starts at level {START_LEVEL}, and this drill starts at your level {level}. Two correct answers in a row move you up one level; a wrong answer starts the streak again.</li>
            <li>Game points do not raise your Player Level on Home. That level comes from training days, skills covered and personal bests beaten.</li>
          </ol>
          <h3>Skills trained</h3>
          <div className="row gap wrap"><span className="tag">{skill.name}</span>{secondary.map((s) => <span key={s} className="tag soft">{s}</span>)}</div>
          <p className="muted small">The first skill is this task's primary target. The others are engaged but measured less directly.</p>
          <button className="btn primary big game-start-btn" onClick={begin}><Icon name="play" size={17} /> Start drill</button>
          <p className="muted small">About {game.minutes} minutes · {sessionFormatFor(game)}. Your level is kept for the next session, and it adapts while you play.</p>
        </div>
      )}

      {phase === 'countdown' && (
        <div className="card game-countdown" role="status" aria-live="polite">
          <div className="kicker">GET READY</div>
          <div className="countdown-num" key={count}>{count > 0 ? count : 'GO'}</div>
          <h2>{game.name}</h2>
          <p className="muted">Clear your mind. The drill starts in a moment.</p>
          <div className="countdown-dots" aria-hidden="true"><i /><i /><i /></div>
        </div>
      )}

      {phase === 'play' && (
        <div className="card game-play">
          <div className="row between wrap" style={{ marginBottom: 10 }}>
            <span className="muted small">{sessionFormatFor(game)} · this attempt is saved when you finish</span>
            <div className="row gap wrap">
              {!paused && <button className="btn ghost sm" type="button" onClick={togglePause}>Pause drill</button>}
              <button className="btn ghost sm" type="button" onClick={() => leavePlay('play')}>Restart drill</button>
              <button className="btn ghost sm" type="button" onClick={() => leavePlay('intro')}>Exit drill</button>
            </div>
          </div>
          {paused && (
            <div className="pausebox" role="dialog" aria-modal="true" aria-label="Drill paused">
              <div className="kicker">PAUSED</div>
              <h2>Drill paused</h2>
              <p className="muted">The timer, scoring and game state are frozen. Resume when you are ready. Press Escape to resume.</p>
              <div className="row gap wrap">
                <button className="btn primary" type="button" ref={resumeRef} onClick={togglePause}>Resume drill</button>
                <button className="btn ghost" type="button" onClick={() => leavePlay('intro')}>Exit drill</button>
              </div>
            </div>
          )}
          <div ref={wrapRef} className={'engine-wrap' + (paused ? ' paused' : '')} aria-hidden={paused || undefined}>
            <Engine key={roundKey} game={game} level={level} onFinish={onFinish} recent={data.antiRepetition} onRecent={noteRecentItem} />
          </div>
        </div>
      )}

      {phase === 'done' && result && (
        <div className={'card resultcard' + (result.newBest ? ' is-best' : '')}>
          <div className="result-badge"><Icon name="trophy" size={26} /></div>
          <div className="kicker">SESSION COMPLETE</div>
          <h2>{result.newBest ? 'New personal best!' : 'Session recorded'}</h2>
          <div className="resultscore">{result.score}</div>
          <p className="muted">points · {result.correct} of {result.total} correct · {pct(result.accuracy)} accurate · reached level {result.level} of {MAX_LEVEL}{result.medianMs ? ` · median ${result.medianMs} ms` : ''}</p>
          {result.newBest && <p className="pill">Previous best was {result.prevBest} points. You set a new personal best.</p>}
          <div className="row gap wrap">
            <button className="btn primary" onClick={begin}>Play again</button>
            <Link className="btn ghost" to="/app/community?compose=session">Share this result</Link>
            <Link className="btn ghost" to="/app/games">Back to library</Link>
            <Link className="btn ghost" to="/app/analytics">See the numbers</Link>
          </div>
          <p className="muted small">Sharing is optional. Only the result you choose becomes public; your email, assessments and private history stay private.</p>
          <p className="muted small">Scores here measure your performance on this task only. They are not a clinical assessment and do not by themselves show a change in general intelligence.</p>
        </div>
      )}

      {st.sessions > 0 && phase !== 'play' && phase !== 'countdown' && (
        <div className="card">
          <h3>Recent sessions</h3>
          {data.sessions.filter((s) => s.gameSlug === slug).slice(0, 5).map((s) => (
            <div key={s.id} className="historyrow">
              <span>{fmt(s.date)}</span>
              <span className="muted small">Level {s.level} · {pct(s.accuracy)} accurate</span>
              <strong>{s.score} pts</strong>
            </div>
          ))}
          <p className="muted small">Scores here measure your performance on this task only. They are not a clinical assessment and do not by themselves show a change in general intelligence.</p>
        </div>
      )}
    </div>
  );
}

/* ================= Collections ================= */
function collectionGames(col, data, derived) {
  if (col.id === 'favorites') return GAMES.filter((g) => data.gameStats[g.slug] && data.gameStats[g.slug].favorite);
  if (col.id === 'strengthen') {
    const weak = derived.skillStats.length ? derived.skillStats.slice(0, 2).map((s) => s.id) : ['working-memory', 'attention'];
    return GAMES.filter((g) => weak.includes(g.skill));
  }
  return GAMES.filter((g) => col.filter(g, data.gameStats[g.slug]));
}

export function CollectionsPage() {
  const { data, derived } = useApp();
  return (
    <div className="page">
      <PageHead kicker="MORE WORKOUTS" title="Another way in" sub="When today's plan is done and you want more, pick the shape of the session instead of the exercise. Each collection is drawn from the whole 126-game library." />
      <div className="twocol">
        {COLLECTIONS.map((c) => {
          const count = collectionGames(c, data, derived).length;
          return (
            <Link key={c.id} to={`/app/collections/${c.id}`} className="card linkcard">
              <div className="kicker">{c.tagline || c.tag}</div>
              <h2>{c.name}</h2>
              <p className="muted">{c.desc}</p>
              <span className="pill">{count} exercise{count === 1 ? '' : 's'} ›</span>
            </Link>
          );
        })}
        <Link to="/app/games" className="card linkcard">
          <div className="kicker">Everything</div>
          <h2>All exercises</h2>
          <p className="muted">The full library of 126 exercises across 12 brain skills. Some exercises share an engine with a different task or content set; the library audit says which ones.</p>
          <span className="pill">Browse library ›</span>
        </Link>
      </div>
    </div>
  );
}

export function CollectionPage() {
  const { id } = useParams();
  const { data, derived } = useApp();
  const col = COLLECTIONS.find((c) => c.id === id);
  if (!col) return <NotFoundPage />;
  const list = collectionGames(col, data, derived);
  return (
    <div className="page">
      <Link to="/app/collections" className="backlink">← All collections</Link>
      <PageHead kicker={col.tagline || col.tag} title={col.name} sub={col.desc} />
      <div className="muted small">{list.length} exercise{list.length === 1 ? '' : 's'}</div>
      {list.length === 0 ? (
        <div className="card empty"><p>Nothing here yet. Tap the heart on a game to save it to Favorites.</p><Link className="btn primary" to="/app/games">Browse exercises</Link></div>
      ) : (
        <div className="gamegrid">{list.map((g) => <GameCard key={g.slug} game={g} />)}</div>
      )}
    </div>
  );
}

/* ================= Memory ================= */
export function MemoryPage() {
  const { data, derived } = useApp();
  const dueInfo = derived.summary.memoryDue;
  const decks = derived.allDecks;
  const reviewedWeek = data.reviews.filter((r) => new Date(r.date) >= new Date(Date.now() - 6 * 86400000)).length;
  const learned = Object.values(data.cards || {}).reduce((a, deck) => a + Object.values(deck).filter((c) => (c.interval || 0) >= 7).length, 0);
  return (
    <div className="page">
      <Link to="/app/train" className="backlink">← Back to Train</Link>
      <PageHead kicker="MEMORY" title="Your memory library" sub="Decks you write yourself, scheduled the way memory actually works: cards come back just before you would forget them." />
      <div className="row between wrap"><h2>The heart of memory</h2><Link to="/app/memory/new" className="btn ghost sm">+ New deck</Link></div>
      <div className="statgrid three">
        <div className="stat"><span>DUE NOW</span><b>{dueInfo.due}</b><em>cards waiting to be reviewed</em></div>
        <div className="stat"><span>CARDS IN LIBRARY</span><b>{dueInfo.total}</b><em>{decks.length} decks</em></div>
        <div className="stat"><span>REVIEWED THIS WEEK</span><b>{reviewedWeek}</b><em>{learned} cards learned</em></div>
      </div>
      <div className="cardhead"><h2>Your decks</h2><span className="muted small">{decks.length} decks</span></div>
      <div className="deckgrid">
        {decks.map((d) => {
          const map = data.cards[d.id] || {};
          let due = 0;
          d.cards.forEach((_, i) => { const c = map[i]; if (!c || new Date(c.due).getTime() <= Date.now()) due += 1; });
          const started = Object.keys(map).length;
          return (
            <div key={d.id} className="card deckcard">
              <div className="row between"><h3>{d.name}</h3><span className="pill">{due} due</span></div>
              {d.custom && <span className="tag soft">Your deck</span>}
              <p className="muted small">{d.desc}</p>
              <div className="muted small">{started} of {d.cards.length} cards started</div>
              <Link className="btn primary full" to={`/app/memory/${d.id}`}>Open deck</Link>
            </div>
          );
        })}
      </div>
      <div className="card">
        <h3>Recent reviews</h3>
        {data.reviews.length === 0 ? <p className="muted small">No reviews yet.</p> : data.reviews.slice(0, 6).map((r, i) => {
          const deck = decks.find((d) => d.id === r.deckId);
          return (
            <div key={i} className="historyrow">
              <span><strong>{deck ? deck.cards[r.cardIndex]?.[0] : 'Card'}</strong><div className="muted small">{deck ? deck.name : 'Deck'} · {fmt(r.date)}</div></span>
              <span className="muted small">{intervalLabel(r.before || 0)} → {intervalLabel(r.after || 0)}</span>
              <span className="pill">{r.rating}</span>
            </div>
          );
        })}
        <p className="muted small">Each card keeps its own review schedule: the interval before and after a rating is stored, and the card comes back due when that interval ends. Easy cards wait longer; Again cards return in the same session.</p>
      </div>
    </div>
  );
}

export function DeckPage() {
  const { deckId } = useParams();
  const { data, derived, reviewCard } = useApp();
  const deck = derived.allDecks.find((d) => d.id === deckId);
  const map = deck ? (data.cards[deck.id] || {}) : {};
  const dueIndices = deck ? deck.cards.map((_, i) => i).filter((i) => !map[i] || new Date(map[i].due).getTime() <= Date.now()) : [];
  const [queue, setQueue] = useState(dueIndices);
  const [pos, setPos] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [last, setLast] = useState(null);
  useEffect(() => { setQueue(dueIndices); setPos(0); setRevealed(false); }, [deckId]);

  if (!deck) return <NotFoundPage />;
  const current = queue[pos];
  const card = current !== undefined ? map[current] : null;

  const rate = (rating) => {
    const nextCard = reviewCard(deck.id, current, rating);
    setLast({ rating, card: nextCard });
    if (rating === 'again') setQueue((q) => [...q, current]);
    setRevealed(false);
    setPos((p) => p + 1);
  };

  return (
    <div className="page">
      <Link to="/app/memory" className="backlink">← Memory library</Link>
      <PageHead kicker="DECK" title={deck.name} sub={deck.desc} />
      {last && (
        <div className="notice">
          Rated <b>{last.rating}</b> · interval {intervalLabel(last.card.prevInterval)} → <b>{intervalLabel(last.card.interval)}</b> · next review {last.card.interval === 0 ? 'in 10 minutes' : `in ${last.card.interval} day${last.card.interval === 1 ? '' : 's'}`}.
        </div>
      )}
      {pos >= queue.length || current === undefined ? (
        <div className="card empty">
          <h2>Deck finished for now</h2>
          <p className="muted">You reviewed {pos} card{pos === 1 ? '' : 's'}. Each card now waits for its next due date. Come back when more cards are due.</p>
          <Link className="btn primary" to="/app/memory">Back to memory library</Link>
        </div>
      ) : (
        <div className="card reviewcard">
          <div className="muted small">Card {pos + 1} of {queue.length} · {deck.cards.length} in deck{card && card.reps ? ` · ${card.reps} review${card.reps === 1 ? '' : 's'} so far` : ''}</div>
          <h2>{deck.cards[current][0]}</h2>
          {revealed ? (
            <>
              <p className="answer">{deck.cards[current][1]}</p>
              <p className="muted small">How did you do? The button shows the next interval.</p>
              <div className="row gap wrap">
                <button className="btn ghost" onClick={() => rate('again')}>Again · {intervalLabel(scheduleCard(card, 'again').interval)}</button>
                <button className="btn ghost" onClick={() => rate('hard')}>Hard · {intervalLabel(scheduleCard(card, 'hard').interval)}</button>
                <button className="btn primary" onClick={() => rate('good')}>Good · {intervalLabel(scheduleCard(card, 'good').interval)}</button>
                <button className="btn ghost" onClick={() => rate('easy')}>Easy · {intervalLabel(scheduleCard(card, 'easy').interval)}</button>
              </div>
            </>
          ) : (
            <button className="btn primary big" onClick={() => setRevealed(true)}>Show answer</button>
          )}
        </div>
      )}
      <p className="muted small">Spaced repetition schedule: each card keeps its own interval and ease. Again brings the card back in this session (10 min). Hard, Good and Easy multiply the last interval so the gap grows as the card gets easier.</p>
    </div>
  );
}

export function NewDeckPage() {
  const { derived, addDeck } = useApp();
  const [name, setName] = useState('');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [created, setCreated] = useState(null);
  const [error, setError] = useState('');

  const submit = (e) => {
    e.preventDefault();
    if (!name.trim()) { setError('Please enter a deck name.'); return; }
    const cards = question.trim() && answer.trim() ? [[question.trim(), answer.trim()]] : [];
    const deck = addDeck(name, cards);
    if (!deck) { setError('Please enter a deck name.'); return; }
    setCreated(deck);
    setError('');
  };

  return (
    <div className="page">
      <Link to="/app/memory" className="backlink">← Memory library</Link>
      <PageHead kicker="NEW DECK" title="Write a deck" sub="A deck holds cards with a question and an answer. Cards return on a widening schedule once you start reviewing." />
      <div className="card">
        {created ? (
          <div className="notice">
            "{created.name}" is saved in your library with {created.cards.length} card{created.cards.length === 1 ? '' : 's'}. <Link to={`/app/memory/${created.id}`}>Open the deck ›</Link>
            <div className="row gap" style={{ marginTop: 10 }}><button className="btn ghost sm" onClick={() => { setCreated(null); setName(''); setQuestion(''); setAnswer(''); }}>Write another deck</button></div>
          </div>
        ) : (
          <form onSubmit={submit}>
            <label className="field"><span>Deck name <b>*</b></span><input value={name} onChange={(e) => setName(e.target.value)} placeholder="For example: Decision making" required /></label>
            <label className="field"><span>First card — question</span><textarea rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="What is a pre-mortem?" /></label>
            <label className="field"><span>First card — answer</span><textarea rows={3} value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Imagine the plan has failed and ask why." /></label>
            {error && <div className="error">{error}</div>}
            <button className="btn primary" type="submit">Create deck</button>
          </form>
        )}
        <p className="muted small">{derived.summary.memoryDue.due} cards are due across your {derived.allDecks.length} decks right now. New decks are saved with your account data.</p>
      </div>
    </div>
  );
}

/* ================= Challenges ================= */
export function ChallengesPage() {
  const { data, derived } = useApp();
  const [tab, setTab] = useState('open');
  const open = derived.summary.challenges;
  const challengeSlugs = open.map((c) => c.slug);
  const entries = data.sessions.filter((s) => challengeSlugs.includes(s.gameSlug));
  const best = entries.reduce((a, s) => Math.max(a, s.rawScore ?? s.score), 0);
  const met = open.filter((c) => c.met).length;
  return (
    <div className="page">
      <Link to="/app/train" className="backlink">← Back to Train</Link>
      <PageHead kicker="CHALLENGES" title="Something to play for" sub="Short competitions on the drills you already train. Play the game, and your score lands on the board automatically." />
      <div className="statgrid three">
        <div className="stat"><span>LIVE NOW</span><b>{open.length}</b><em>active daily and weekly challenges</em></div>
        <div className="stat"><span>YOUR ENTRIES</span><b>{entries.length}</b><em>rounds you have completed</em></div>
        <div className="stat"><span>TARGETS MET</span><b>{met}</b><em>of {open.length} active challenges</em></div>
      </div>
      <div className="tabs"><button className={tab === 'open' ? 'on' : ''} onClick={() => setTab('open')}>Open challenges</button><button className={tab === 'entries' ? 'on' : ''} onClick={() => setTab('entries')}>Your challenge entries</button></div>
      {tab === 'open' ? (
        <>
          {open.map((o) => (
            <div key={o.id} className="card">
              <div className="row between wrap">
                <div><div className="kicker">{o.window}</div><h3>{o.name}</h3><p className="muted small">{o.desc}</p></div>
                <div className="row gap"><span className="pill">{o.met ? 'Target met' : 'In progress'}</span><Link className="btn primary" to={`/app/games/${o.slug}`}>Play {o.game}</Link></div>
              </div>
              <div className="muted small">Target {o.target} · Your best in this window {o.best}{o.entries ? ` · ${o.entries} round${o.entries === 1 ? '' : 's'}` : ' · no rounds yet'}</div>
            </div>
          ))}
        </>
      ) : (
        <div className="card">
          <p className="muted small">Every finished round on a challenge game is an entry, and the entry score is the score from that round. The board uses your best score inside the challenge window: today for daily challenges, the last 7 days for weekly ones.</p>
          {entries.length === 0 ? <p className="muted">No entries yet. Play Target Tracker, Memory Match, N-Back Challenge or Mental Math to enter.</p> : entries.map((s) => {
            const ch = open.find((c) => c.slug === s.gameSlug);
            return <div key={s.id} className="historyrow"><span>{GAME_MAP[s.gameSlug]?.name}<div className="muted small">{ch ? ch.name : ''}</div></span><span className="muted small">{fmt(s.date)} · {pct(s.accuracy)}</span><strong>{s.score}</strong></div>;
          })}
        </div>
      )}
    </div>
  );
}

/* ================= Progress hub ================= */
export function ProgressPage() {
  const links = [
    ['/app/profile', 'Brain profile', 'See how you are performing across 12 brain skills, and where your strengths are.'],
    ['/app/analytics', 'Performance analytics', 'Your training history, trends, and how your scores change over time.'],
    ['/app/achievements', 'Trophies', 'The fifteen trophies, and which ones you have earned from real training.'],
    ['/app/rankings', 'Challenges', 'Your personal challenge scores, targets and best results.'],
    ['/app/leaderboards', 'Leaderboards', 'See how your validated training sessions rank by period, skill and exercise. Participation is voluntary.'],
    ['/app/community', 'Community', 'Share chosen results and milestones, follow other members and celebrate progress.'],
  ];
  return (
    <div className="page">
      <PageHead kicker="PROGRESS" title="Your progress" sub="Understand how you are doing and what to focus on next." />
      <div className="twocol">
        {links.map(([to, title, desc]) => (
          <Link key={to} to={to} className="card linkcard"><h2>{title}</h2><p className="muted">{desc}</p><span className="link">Open ›</span></Link>
        ))}
      </div>
      <div className="card row between wrap"><p className="muted">Not sure what a number means? Your coach can explain your results in plain words.</p><Link to="/app/coach" className="btn primary">Ask your coach</Link></div>
    </div>
  );
}

/* ================= Profile ================= */
export function ProfilePage() {
  const { data, derived } = useApp();
  const { summary, skillStats } = derived;
  const tz = data.setup && data.setup.timezone;
  const today = new Date();
  const cells = [];
  for (let i = 97; i >= 0; i--) {
    const d = new Date(today); d.setDate(d.getDate() - i);
    const key = dayKeyInTz(d, tz);
    const count = data.sessions.filter((s) => dayKeyInTz(s.completedAt || s.date, tz) === key).length;
    cells.push({ key, day: d.getDate(), count, month: d.getMonth() });
  }
  // Each fact card carries its live unlock type and threshold. Check them on every load.
  // Streak counts today if trained today, else yesterday (summary.currentStreak).
  const unlocked = (c) => {
    const u = c.unlock || { type: 'manual' };
    if (u.type === 'sessions') return summary.sessions >= u.threshold;
    if (u.type === 'streak') return summary.currentStreak >= u.threshold;
    if (u.type === 'domain-sessions') {
      const localSkill = SESSION_DOMAIN_SKILL[u.skill] || u.skill;
      const st = skillStats.find((x) => x.id === localSkill);
      return !!st && st.sessions >= u.threshold;
    }
    return false; // manual: awarded by the team, never earned by playing
  };
  return (
    <div className="page">
      <PageHead kicker="BRAIN PROFILE" title="Brain profile" sub="How your brain skills are doing, and the training you have put in." />
      <div className="card">
        <div className="cardhead"><h2>Skill profile</h2><span className="muted small">{summary.skillsTrained} of 12 skills trained</span></div>
        <div className="skillbars two">
          {SKILLS.map((s) => {
            const st = skillStats.find((x) => x.id === s.id);
            return (
              <div key={s.id} className="skillrow">
                <div className="row between"><strong>{s.name}</strong><span>{st ? pct(st.accuracy) : '—'}</span></div>
                <Bar value={st ? st.accuracy : 0} />
                <div className="muted small">{st ? `Best ${st.best} · ${st.sessions} session${st.sessions === 1 ? '' : 's'}` : 'Not trained yet'}</div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="card">
        <div className="cardhead"><h2>Training calendar</h2><span className="muted small">Longest streak {summary.longestStreak} days · {summary.daysTrained} days trained in total</span></div>
        <div className="heatmap">
          {cells.map((c) => <div key={c.key} className={'heatcell' + (c.count >= 3 ? ' l3' : c.count >= 1 ? ' l1' : '')} title={`${c.key}: ${c.count} session${c.count === 1 ? '' : 's'}`}>{c.count ? c.count : ''}</div>)}
        </div>
        <div className="row gap small muted"><span className="heatkey l0" /> Rest day <span className="heatkey l1" /> 1–2 sessions <span className="heatkey l3" /> 3 or more</div>
      </div>
      <div className="card">
        <div className="cardhead"><h2>Card collection</h2><span className="muted small">{PROFILE_CARDS.filter(unlocked).length} of {PROFILE_CARDS.length} collected</span></div>
        <p className="muted small">Small things worth knowing about the brain, earned by training. Each card unlocks at a milestone — sessions completed, days in a row, or work on a particular skill.</p>
        <div className="cardgrid">
          {PROFILE_CARDS.map((c) => {
            const got = unlocked(c);
            return (
              <div key={c.title} className={'factcard' + (got ? '' : ' locked')}>
                <div className="kicker">{c.cat}</div>
                <h3>{!got && <span className="lockicon" aria-hidden="true">🔒</span>}{c.title}</h3>
                <p className="muted small">{got ? c.body : c.need}</p>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

/* ================= Analytics ================= */
// Fit-test sessions use the live domain keys; map them to our local skill ids.
const SESSION_DOMAIN_SKILL = { 'cognitive-flexibility': 'mental-flexibility', 'quantitative-reasoning': 'number-skills', 'processing-speed': 'thinking-speed' };

function AdvancedInsights({ isPremium }) {
  const [state, setState] = useState({ loading: isPremium, data: null, error: '' });
  useEffect(() => {
    if (!isPremium) return undefined;
    let live = true;
    (async () => {
      const res = await api('/api/premium/insights');
      if (!live) return;
      if (res.ok) setState({ loading: false, data: res.data, error: '' });
      else setState({ loading: false, data: null, error: res.data.error || 'Could not load advanced analytics.' });
    })();
    return () => { live = false; };
  }, [isPremium]);

  if (!isPremium) {
    return (
      <div className="card">
        <div className="cardhead"><h2>Advanced insights</h2><span className="pill">Premium</span></div>
        <p className="muted">Premium adds 28-day accuracy trends, a full skill breakdown and next-step suggestions. The server calculates them from your saved sessions only.</p>
        <Link className="btn primary" to="/premium">See Premium</Link>
      </div>
    );
  }
  if (state.loading) return <div className="card"><h2>Advanced insights</h2><p className="muted">Calculating your 28-day breakdown…</p></div>;
  if (state.error) return <div className="card"><h2>Advanced insights</h2><div className="error" role="alert">{state.error}</div></div>;
  const d = state.data;
  if (!d) return null;
  const zero = d.totals && d.totals.sessions === 0;
  return (
    <div className="card">
      <div className="cardhead"><h2>Advanced insights</h2><span className="pill">Last {d.window.days} days</span></div>
      <div className="statgrid four">
        <div className="stat"><span>SESSIONS · 28 DAYS</span><b>{d.window.sessions}</b><em>{d.window.activeDays} active day{d.window.activeDays === 1 ? '' : 's'}</em></div>
        <div className="stat"><span>ACCURACY · 28 DAYS</span><b>{pct(d.window.accuracy)}</b><em>correct answers</em></div>
        <div className="stat"><span>CHANGE VS EARLIER</span><b>{d.window.previousAccuracy === null ? '—' : `${d.window.accuracyDelta >= 0 ? '+' : ''}${Math.round(d.window.accuracyDelta * 100)} pts`}</b><em>last 14 days vs 14 before</em></div>
        <div className="stat"><span>STRONGEST SKILL</span><b>{d.strongest ? pct(d.strongest.accuracy) : '—'}</b><em>{d.strongest ? d.strongest.name : 'no sessions yet'}</em></div>
      </div>
      {zero ? <p className="muted">Play a session and your skill breakdown will appear here.</p> : (
        <table className="table">
          <thead><tr><th>SKILL</th><th>SESSIONS</th><th>ACCURACY</th><th>CHANGE</th></tr></thead>
          <tbody>
            {d.skills.map((s) => (
              <tr key={s.id || s.name}>
                <td><strong>{s.name}</strong></td>
                <td>{s.sessions}</td>
                <td>{pct(s.accuracy)}</td>
                <td>{s.recentAccuracy === null || s.previousAccuracy === null ? <span className="muted small">needs more sessions</span> : `${s.trend >= 0 ? '+' : ''}${Math.round(s.trend * 100)} pts`}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
      <h3>Next steps from your data</h3>
      <ul className="howlist">{(d.recommendations || []).map((r, i) => <li key={i}>{r.reason}</li>)}</ul>
      <p className="muted small">These numbers come from your own saved sessions. They describe task performance only, not intelligence or health.</p>
    </div>
  );
}

function DeltaLine({ value, unit = 'points', lowerIsBetter = false }) {
  if (value === null || value === undefined) return <span className="muted small">no earlier data to compare</span>;
  if (value === 0) return <span className="muted small">same as the period before</span>;
  const good = lowerIsBetter ? value < 0 : value > 0;
  return <span className="muted small">{good ? '▲' : '▼'} {value > 0 ? '+' : ''}{value} {unit} vs the period before</span>;
}

function SummaryCard({ title, sub, block, period }) {
  const empty = !block || block.sessions === 0;
  return (
    <section className="card">
      <div className="cardhead"><h2>{title}</h2><span className="pill">{period}</span></div>
      {empty ? (
        <p className="muted">No sessions in this period yet. Finish a workout and the summary will fill in from your real results.</p>
      ) : (
        <>
          <div className="statgrid four">
            <div className="stat"><span>SESSIONS</span><b>{block.sessions}</b><em>{block.activeDays} active day{block.activeDays === 1 ? '' : 's'}</em></div>
            <div className="stat"><span>MINUTES</span><b>{block.minutes}</b><em>in scored sessions</em></div>
            <div className="stat"><span>ACCURACY</span><b>{block.accuracy === null ? '—' : pct(block.accuracy)}</b><em><DeltaLine value={block.accuracyDelta === null ? null : Math.round(block.accuracyDelta * 100)} /></em></div>
            <div className="stat"><span>TYPICAL RESPONSE</span><b>{block.medianMs ? `${block.medianMs} ms` : '—'}</b><em>{speedChangeText(block.medianMsDelta)}</em></div>
          </div>
          {block.topSkill && <p className="muted small">Most trained skill: <b>{block.topSkill.name}</b> ({block.topSkill.sessions} session{block.topSkill.sessions === 1 ? '' : 's'}).</p>}
        </>
      )}
      {sub && <p className="muted small">{sub}</p>}
    </section>
  );
}

function SkillAssessmentCard({ data, report }) {
  const records = data.skillAssessments || [];
  const status = skillAssessmentStatus(records, new Date());
  const latest = status.latest;
  const previous = latest ? previousAssessmentFor(records, latest) : null;
  const cmp = latest ? compareSkillAssessments(latest, previous) : null;
  const profile = latest ? startingProfile(latest) : null;
  const deltaBySkill = new Map((cmp && cmp.skills ? cmp.skills : []).map((x) => [x.skill, x]));
  return (
    <section className="card">
      <div className="cardhead">
        <h2>12-skill assessment</h2>
        <span className="pill">{status.hasAssessment ? `${status.latest.modeName} · ${status.daysSince} day${status.daysSince === 1 ? '' : 's'} ago` : 'Not taken yet'}</span>
      </div>
      <p className="muted small">An in-app performance check across all 12 skills. It shows accuracy and response time per skill. It is not a clinical test, an IQ test, a diagnosis or a brain-age measure.</p>
      {!latest ? (
        <>
          <p className="muted">Take the short check (12 exercises, one per skill) or the extended check (24 exercises, two per skill) to get a starting training profile.</p>
          <Link className="btn primary sm" to="/app/assessment">Take the 12-skill check</Link>
        </>
      ) : (
        <>
          <div className="row gap wrap" style={{ marginBottom: 8 }}>
            <span className="pill">Accuracy {Math.round(latest.overall.accuracy * 100)}%</span>
            <span className="pill">Response time {formatMs(latest.overall.medianMs)}</span>
            {cmp && cmp.overall ? <span className="pill">{cmp.overall.accuracyDeltaPts > 0 ? '+' : ''}{cmp.overall.accuracyDeltaPts} pts vs previous</span> : null}
            <span className="pill">{status.due ? 'Reassessment due' : `Next check by ${status.nextDate}`}</span>
          </div>
          {profile && <p className="muted small">{profile.summary}</p>}
          <div className="assesslist">
            {latest.skills.map((s) => {
              const d = deltaBySkill.get(s.skill);
              return (
                <div className="historyrow" key={s.skill}>
                  <span><strong>{s.skillName}</strong><div className="muted small">{Math.round(s.accuracy * 100)}% correct · {formatMs(s.medianMs)} median response time</div></span>
                  <span className="muted small">{d && d.prevAccuracy !== null ? `${d.accuracyDeltaPts > 0 ? '+' : ''}${d.accuracyDeltaPts} pts · ${d.msDelta === null ? '—' : `${d.msDelta < 0 ? '−' : '+'}${Math.abs(d.msDelta)} ms`}` : 'First result'}</span>
                </div>
              );
            })}
          </div>
          <div className="row gap wrap" style={{ marginTop: 10 }}>
            <Link className="btn primary sm" to="/app/assessment">View full results and history</Link>
            <Link className="btn ghost sm" to="/app/assessment">Take a new check</Link>
          </div>
        </>
      )}
    </section>
  );
}

export function AnalyticsPage() {
  const { data, isPremium } = useApp();
  const report = useMemo(() => buildAnalyticsReport(data), [data]);
  const history = data.sessions.slice(0, 20);
  const trained = report.skillTrends.filter((s) => s.sessions > 0);
  return (
    <div className="page">
      <Link to="/app/progress" className="backlink">← Back to Progress</Link>
      <PageHead kicker="ANALYTICS" title="Performance analytics" sub="Trends, response speed, consistency and personal bests. Every number comes from your own saved sessions." />

      {report.empty && (
        <div className="card empty">
          <h2>No training history yet</h2>
          <p className="muted">Your charts, trends and summaries will appear here after your first session. Nothing is filled in or estimated before then.</p>
          <div className="row gap wrap"><Link className="btn primary" to="/app/workouts">Start a workout</Link><Link className="btn ghost" to="/app/assessment">Take the 12-skill check</Link></div>
        </div>
      )}

      <div className="statgrid four">
        <div className="stat"><span>SESSIONS</span><b>{report.totals.sessions}</b><em>all time</em></div>
        <div className="stat"><span>MINUTES</span><b>{report.totals.minutes}</b><em>in scored sessions</em></div>
        <div className="stat"><span>ACCURACY</span><b>{report.totals.accuracy === null ? '—' : pct(report.totals.accuracy)}</b><em>correct answers</em></div>
        <div className="stat"><span>BEST SCORE</span><b>{report.totals.bestScore || '—'}</b><em>single exercise session</em></div>
      </div>

      <div className="twocol">
        <SummaryCard title="This week" period="Last 7 days" block={report.weeklySummary} sub="Compared with the 7 days before that." />
        <SummaryCard title="This month" period="Last 30 days" block={report.monthlySummary} sub="Compared with the 30 days before that." />
      </div>

      <section className="card">
        <div className="cardhead"><h2>Training calendar</h2><span className="pill">Last 12 weeks</span></div>
        <p className="muted small">Each square is one day in your time zone. Darker squares mean more sessions that day. Empty squares mean no session.</p>
        <div className="calgrid" role="img" aria-label={`Training calendar for the last 12 weeks: ${report.calendar.filter((d) => d.sessions > 0).length} active days`}>
          {report.calendar.map((d) => (
            <span key={d.key} className={`calday lvl-${d.level}`} title={`${d.key}: ${d.sessions} session${d.sessions === 1 ? '' : 's'}, ${d.minutes} min${d.accuracy === null ? '' : `, ${pct(d.accuracy)} accurate`}`} />
          ))}
        </div>
        <div className="row gap wrap" style={{ marginTop: 8 }}>
          <span className="muted small">{report.calendar.filter((d) => d.sessions > 0).length} active days in 12 weeks</span>
          <span className="muted small">Current streak: {report.consistency.currentStreak} day{report.consistency.currentStreak === 1 ? '' : 's'}</span>
          <span className="muted small">Last 14 days: {report.consistency.activeDaysLast14} active days ({report.consistency.daysCovered14}%)</span>
        </div>
        <p className="muted small">Practice load today: <b>{report.fatigue.level}</b> ({report.fatigue.sessionsToday} sessions, {report.fatigue.minutesToday} min). {report.fatigue.note}</p>
      </section>

      <section className="card">
        <div className="cardhead"><h2>Weekly accuracy trend</h2><span className="muted small">last 8 weeks, real sessions only</span></div>
        {report.weeklyTrend.every((w) => w.sessions === 0) ? <p className="muted">No sessions yet. Weekly accuracy will appear after your first week of training.</p> : (
          <div className="trendlist">
            {report.weeklyTrend.map((w) => (
              <div key={w.weekStart} className="trendrow">
                <span className="muted small">Week of {w.weekStart}</span>
                <div className="bar" aria-hidden="true"><div className="barfill" style={{ width: `${Math.round((w.accuracy || 0) * 100)}%` }} /></div>
                <strong>{w.accuracy === null ? '—' : pct(w.accuracy)}</strong>
                <span className="muted small">{w.sessions} session{w.sessions === 1 ? '' : 's'}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="card">
        <div className="cardhead"><h2>Skill performance trends</h2><span className="muted small">{trained.length} skill{trained.length === 1 ? '' : 's'} trained</span></div>
        {trained.length === 0 ? <p className="muted">Train any skill and its accuracy, change and response speed will show here.</p> : (
          <table className="table">
            <thead><tr><th>SKILL</th><th>ACCURACY</th><th>CHANGE</th><th>RESPONSE</th><th>STATUS</th></tr></thead>
            <tbody>
              {trained.map((s) => (
                <tr key={s.id}>
                  <td><strong>{s.name}</strong><div className="muted small">{s.sessions} session{s.sessions === 1 ? '' : 's'}</div></td>
                  <td>{pct(s.accuracy)}<div className="muted small">recent 3: {s.recentAccuracy === null ? '—' : pct(s.recentAccuracy)}</div></td>
                  <td>{s.trend === null ? <span className="muted small">needs more sessions</span> : `${s.trend >= 0 ? '+' : ''}${Math.round(s.trend * 100)} pts`}</td>
                  <td>{s.medianMs ? `${s.medianMs} ms` : <span className="muted small">no timed data</span>}{s.speedDeltaPct !== null && s.speedDeltaPct !== 0 ? <div className="muted small">{s.speedDeltaPct < 0 ? 'faster' : 'slower'} by {Math.abs(s.speedDeltaPct)}%</div> : null}</td>
                  <td><span className="pill">{s.status === 'needs-practice' ? 'Needs practice' : s.status === 'building' ? 'Building' : 'Strong'}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="muted small">Response speed only uses exercises that record answer time. Change compares your newest 3 sessions in a skill with the 3 before them. Status uses those same recent results.</p>
      </section>

      <div className="twocol">
        <section className="card">
          <div className="cardhead"><h2>Strengths</h2></div>
          {report.strengths.length === 0 ? <p className="muted">Finish a session to see which skills are currently strongest.</p> : (
            <div className="skillbars">
              {report.strengths.map((s) => (
                <div key={s.id} className="skillrow"><div className="row between"><strong>{s.name}</strong><span>{pct(s.recentAccuracy ?? s.accuracy)}</span></div><Bar value={s.recentAccuracy ?? s.accuracy ?? 0} /></div>
              ))}
            </div>
          )}
        </section>
        <section className="card">
          <div className="cardhead"><h2>Improvement areas</h2></div>
          {report.improvementAreas.length === 0 ? <p className="muted">Finish a session to see where extra practice would help most.</p> : (
            <div className="skillbars">
              {report.improvementAreas.map((s) => (
                <div key={s.id} className="skillrow"><div className="row between"><strong>{s.name}</strong><span>{pct(s.recentAccuracy ?? s.accuracy)}</span></div><Bar value={s.recentAccuracy ?? s.accuracy ?? 0} /></div>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="card">
        <div className="cardhead"><h2>Personal bests</h2><span className="muted small">{report.personalBests.length} exercise{report.personalBests.length === 1 ? '' : 's'} played</span></div>
        {report.personalBests.length === 0 ? <p className="muted">Play a session and your best score for each exercise will appear here.</p> : (
          <table className="table">
            <thead><tr><th>EXERCISE</th><th>BEST SCORE</th><th>TIMES PLAYED</th><th>TOP LEVEL</th></tr></thead>
            <tbody>
              {report.personalBests.slice(0, 12).map((r) => (
                <tr key={r.slug}><td><Link to={`/app/games/${r.slug}`}><strong>{r.name}</strong></Link><div className="muted small">{r.skill}{r.accuracy !== null ? ` · ${pct(r.accuracy)} average correct` : ''}</div></td><td><b>{r.best}</b></td><td>{r.sessions}</td><td>{r.bestLevel}</td></tr>
              ))}
            </tbody>
          </table>
        )}
        {report.personalBests.length > 12 && <p className="muted small">Showing the 12 highest best scores.</p>}
      </div>

      <div className="twocol">
        <section className="card">
          <div className="cardhead"><h2>Difficulty progression</h2></div>
          {report.difficulty.enoughData ? (
            <>
              <p className="muted">Your newest 5 scored sessions with a level average <b>{report.difficulty.recentAverage}</b>. The 5 before that averaged <b>{report.difficulty.previousAverage}</b>.</p>
              <p className="muted small">Change: {report.difficulty.delta > 0 ? '+' : ''}{report.difficulty.delta} levels. Highest level reached: {report.difficulty.highestLevel}.</p>
            </>
          ) : (
            <p className="muted">Not enough leveled sessions yet to compare. You need at least 3 recent and 3 earlier sessions with a saved level. Highest level so far: {report.difficulty.highestLevel ?? '—'}.</p>
          )}
        </section>
        <section className="card">
          <div className="cardhead"><h2>Before and after: programs</h2></div>
          {report.programComparisons.length === 0 ? <p className="muted">Finish a program&apos;s initial and final assessments and its before-and-after result will appear here.</p> : (
            <table className="table">
              <thead><tr><th>PROGRAM</th><th>START</th><th>FINISH</th><th>CHANGE</th></tr></thead>
              <tbody>
                {report.programComparisons.map((c) => (
                  <tr key={c.id}><td><Link to={`/app/programs/${c.id}`}><strong>{c.name}</strong></Link><div className="muted small">{c.difficulty}</div></td><td>{pct(c.preAccuracy)}</td><td>{pct(c.postAccuracy)}</td><td>{c.deltaPoints > 0 ? '+' : ''}{c.deltaPoints} pts</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <section className="card">
        <div className="cardhead"><h2>Recommended next sessions</h2></div>
        {report.recommendations.length === 0 ? <p className="muted">No suggestions yet.</p> : (
          <>
            {report.recommendations.map((r) => (
              <div key={r.slug} className="historyrow"><span><Link to={`/app/games/${r.slug}`}><strong>{r.name}</strong></Link><div className="muted small">{r.skillName} · level {r.level} · {r.reason}</div></span><span className="pill">Next</span></div>
            ))}
            <Link className="btn ghost sm" to="/app/workouts">See your full daily workout</Link>
          </>
        )}
      </section>

      <SkillAssessmentCard data={data} report={report} />

      <section className="card">
        <div className="cardhead"><h2>Quick 3-skill baseline</h2><span className="pill">{report.reassessment.hasBaseline ? `Last taken ${report.reassessment.daysSince} day${report.reassessment.daysSince === 1 ? '' : 's'} ago` : 'Not taken yet'}</span></div>
        <p className="muted">{report.reassessment.note}</p>
        <p className="muted small">The quick baseline is an in-app performance snapshot from three short exercises. It is not an IQ test, a diagnosis or a brain-age measure. Suggested retest interval: {report.reassessment.intervalDays} days.</p>
        <Link className="btn ghost sm" to="/app/fit-test">{report.reassessment.hasBaseline ? 'Retake the baseline check' : 'Take the baseline check'}</Link>
      </section>

      <div className="card">
        <div className="cardhead"><h2>Training history</h2><span className="muted small">your most recent 20 sessions</span></div>
        {history.length === 0 ? <p className="muted">No sessions yet.</p> : history.map((s) => (
          <div key={s.id} className="historyrow">
            <span><strong>{s.gameName || GAME_MAP[s.gameSlug]?.name || s.gameSlug}</strong><div className="muted small">{SKILL_MAP[SESSION_DOMAIN_SKILL[s.primaryDomain] || s.primaryDomain || s.skill]?.name || s.primaryDomain || s.skill} · level {s.level ?? s.endingDifficulty} · {pct(s.accuracy)} · {s.minutes ?? Math.max(1, Math.round((s.durationSeconds || 0) / 60))} min</div></span>
            <span className="muted small">{fmt(s.completedAt || s.date)}</span>
            <strong>{s.rawScore ?? s.score}</strong>
          </div>
        ))}
      </div>
      <AdvancedInsights isPremium={isPremium} />
    </div>
  );
}

/* ================= Trophies ================= */
// Glyphs for the lucide icon names stored on each trophy.
const TROPHY_ICONS = { Flag: 'flag', Repeat: 'repeat', CalendarCheck: 'calendar', Flame: 'flame', Trophy: 'trophy', Target: 'target', Zap: 'zap', Award: 'award', Layers: 'layers', BookOpen: 'book', Medal: 'medal' };
export function AchievementsPage() {
  const { derived, data } = useApp();
  const { summary } = derived;
  const owned = data.trophies || {};
  return (
    <div className="page">
      <Link to="/app/progress" className="backlink">← Back to Progress</Link>
      <PageHead kicker="TROPHIES" title="Trophies" sub="Fifteen trophies. Each one is checked after a session is saved and awarded once only." />
      <div className="muted small">{summary.badges} of {ACHIEVEMENTS.length} earned</div>
      <div className="badgegrid">
        {ACHIEVEMENTS.map((a) => {
          const got = summary.earned.includes(a.id);
          return (
            <div key={a.id} className={'badgecard' + (got ? ' got' : '')}>
              <div className="badgeicon">{got ? <Icon name={TROPHY_ICONS[a.icon] || 'medal'} size={24} /> : <Icon name="lock" size={20} />}</div>
              <div>
                <div className="row between"><h3>{a.name}</h3><span className="pill">{got ? 'Earned' : 'Locked'}</span></div>
                <p className="muted small">{a.desc}</p>
                <p className="muted small">{got ? `Earned ${fmt(owned[a.id])}` : 'Not earned yet'} · {a.threshold}</p>
              </div>
            </div>
          );
        })}
      </div>
      <div className="card row between wrap"><p className="muted">Every trophy comes from real training. Each one fires once, on the session that earns it. The quickest way to the next one is today's plan.</p><Link to="/app/train" className="btn primary">Go to Train</Link></div>
    </div>
  );
}

/* ================= Rankings ================= */
export function RankingsPage() {
  const { data, derived } = useApp();
  const challenges = derived.summary.challenges;
  const entries = data.sessions.filter((s) => challenges.some((c) => c.slug === s.gameSlug));
  const best = challenges.reduce((a, c) => Math.max(a, c.best), 0);
  const met = challenges.filter((c) => c.met).length;
  return (
    <div className="page">
      <Link to="/app/progress" className="backlink">← Back to Progress</Link>
      <PageHead kicker="PROGRESS" title="Challenges" sub="Your own challenge scores and targets, from your saved sessions." />
      <div className="statgrid three">
        <div className="stat"><span>BEST CHALLENGE SCORE</span><b>{best}</b><em>points, your best score in an active window</em></div>
        <div className="stat"><span>CHALLENGE ENTRIES</span><b>{entries.length}</b><em>rounds you have completed</em></div>
        <div className="stat"><span>TARGETS MET</span><b>{met}</b><em>of {challenges.length} active challenges</em></div>
      </div>
      <div className="card">
        <div className="cardhead"><h2>Your challenge record</h2><span className="pill">Rolling windows</span></div>
        <table className="table">
          <thead><tr><th>CHALLENGE</th><th>GAME</th><th>WINDOW</th><th>YOUR BEST</th><th>TARGET</th><th>STATUS</th></tr></thead>
          <tbody>
            {challenges.map((c) => (
              <tr key={c.id}>
                <td><b>{c.name}</b></td>
                <td>{c.game}</td>
                <td>{c.cadence === 'weekly' ? 'Last 7 days' : 'Today'}</td>
                <td>{c.best}</td>
                <td>{c.target}</td>
                <td><span className="pill">{c.met ? 'Target met' : 'In progress'}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted small">Daily challenges use rounds from today. Weekly challenges use rounds from the last 7 days. The best score from the challenge game is compared with the target. Meeting a target earns the Challenge Met trophy.</p>
        <p className="muted small">This page shows your personal challenge results. For rankings against other participating members, open <Link to="/app/leaderboards">Leaderboards</Link>. Participation is opt-in, and no made-up players or positions are shown.</p>
      </div>
    </div>
  );
}

/* ================= Reading text =================
   Renders live body text: '#' heading, '- ' bullets, **bold** and paragraphs.
   Old placeholder bodies are plain paragraph arrays and still render as before. */
function inlineBold(text, keyBase) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => (p.startsWith('**') && p.endsWith('**') ? <strong key={keyBase + '-' + i}>{p.slice(2, -2)}</strong> : p));
}

function RichText({ body }) {
  if (Array.isArray(body)) return <>{body.map((p, i) => <p key={i}>{p}</p>)}</>;
  const lines = String(body || '').replace(/\r\n/g, '\n').split('\n');
  const blocks = [];
  let para = [];
  let list = [];
  const flushPara = () => { if (para.length) { blocks.push({ type: 'p', text: para.join(' ') }); para = []; } };
  const flushList = () => { if (list.length) { blocks.push({ type: 'ul', items: list }); list = []; } };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) { flushPara(); flushList(); continue; }
    if (line.startsWith('# ')) { flushPara(); flushList(); blocks.push({ type: 'h', text: line.slice(2) }); continue; }
    if (line.startsWith('- ')) { flushPara(); list.push(line.slice(2)); continue; }
    flushList(); para.push(line);
  }
  flushPara(); flushList();
  return <>{blocks.map((b, i) => {
    if (b.type === 'h') return <h2 key={i}>{inlineBold(b.text, i)}</h2>;
    if (b.type === 'ul') return <ul key={i}>{b.items.map((it, j) => <li key={j}>{inlineBold(it, i + '-' + j)}</li>)}</ul>;
    return <p key={i}>{inlineBold(b.text, i)}</p>;
  })}</>;
}

function LessonExercise({ exercise }) {
  const [value, setValue] = useState('');
  const [checked, setChecked] = useState(false);
  const norm = (s) => String(s || '').trim().toLowerCase().replace(/[-–—]/g, ' ').replace(/\s+/g, ' ').replace(/[.!?]+$/, '').trim();
  const accepted = [exercise.answer, ...(exercise.accept || [])].map(norm);
  const correct = checked && accepted.includes(norm(value));
  const submit = (e) => { e.preventDefault(); if (!value.trim()) return; setChecked(true); };
  return (
    <div className="card exercise">
      <div className="kicker">EXERCISE</div>
      <p><strong>{exercise.prompt}</strong></p>
      {!checked && <p className="muted small">Hint: {exercise.hint}</p>}
      <form onSubmit={submit} className="row gap wrap">
        <input type="text" aria-label="Your answer" value={value} onChange={(e) => setValue(e.target.value)} placeholder="Type your answer" disabled={checked} style={{ flex: 1, minWidth: 180, width: 'auto' }} />
        {!checked && <button className="btn primary" type="submit">Check answer</button>}
      </form>
      {checked && (
        <div className="notice" style={{ marginTop: 10 }}>
          <b>{correct ? 'Correct.' : 'Not quite.'}</b> The answer is <b>{exercise.answer}</b>. {exercise.explanation}
          <div style={{ marginTop: 8 }}><button className="btn ghost sm" type="button" onClick={() => { setValue(''); setChecked(false); }}>Try again</button></div>
        </div>
      )}
    </div>
  );
}

/* ================= Learn ================= */
export function LearnPage() {
  const { data } = useApp();
  const done = Object.keys(data.lessonsDone || {});
  const recent = done.sort((a, b) => new Date(data.lessonsDone[b]) - new Date(data.lessonsDone[a])).slice(0, 4).map((key) => {
    const [courseId, idx] = key.split(':');
    const lesson = ALL_LESSONS.find((l) => l.courseId === courseId && l.index === Number(idx));
    return lesson ? { ...lesson, date: data.lessonsDone[key] } : null;
  }).filter(Boolean);
  return (
    <div className="page">
      <PageHead kicker="LEARN" title="Learn about your brain" sub="Why each drill works, what it actually measures, and how to read your own results." />
      <div className="muted small">{done.length} of {ALL_LESSONS.length} lessons done</div>
      <div className="courselist">
        {COURSES.map((c) => {
          const doneCount = c.lessons.filter((_, i) => data.lessonsDone[`${c.id}:${i}`]).length;
          return (
            <Link key={c.id} to={`/app/learn/${c.id}`} className="card linkcard coursecard">
              <div><div className="row gap"><h2>{c.name}</h2><span className="pill">{c.level}</span></div></div>
              <div className="courseprog"><div className="kicker">PROGRESS</div><strong>{doneCount} / {c.lessons.length} lessons</strong><Bar value={doneCount / c.lessons.length} /><span className="muted small">{c.minutes} minutes of reading</span></div>
            </Link>
          );
        })}
      </div>
      {recent.length > 0 && (
        <div className="card">
          <h3>Recently finished</h3>
          {recent.map((l) => (<div key={l.courseId + l.index} className="historyrow"><span>{l.title}</span><span className="muted small">{fmt(l.date)}</span></div>))}
        </div>
      )}
      <div className="card">
        <p className="muted small">{ALL_LESSONS.length} lessons. Each one has the full text and a short exercise to check your understanding.</p>
        <p className="muted">Read a lesson, then put it into practice with a drill.</p>
        <Link to="/app/train" className="btn primary">Go to Train</Link>
      </div>
    </div>
  );
}

export function CoursePage() {
  const { courseId } = useParams();
  const { data, markLesson } = useApp();
  const course = COURSES.find((c) => c.id === courseId);
  const [open, setOpen] = useState(null);
  if (!course) return <NotFoundPage />;
  const reading = open !== null ? course.lessons[open] : null;
  return (
    <div className="page">
      <Link to="/app/learn" className="backlink">← All courses</Link>
      {reading ? (
        <div className="card article">
          <div className="kicker">{course.name.toUpperCase()} · LESSON {open + 1} OF {course.lessons.length}</div>
          <h1>{reading.title}</h1>
          <RichText body={reading.body} />
          {!reading.live && <p className="muted small">Placeholder text: this lesson body is written by us until the live wording is added.</p>}
          {reading.exercise && <LessonExercise key={`${course.id}:${open}`} exercise={reading.exercise} />}
          <div className="row gap wrap">
            <button className="btn primary" onClick={() => markLesson(course.id, open)} disabled={!!data.lessonsDone[`${course.id}:${open}`]}>{data.lessonsDone[`${course.id}:${open}`] ? 'Lesson complete ✓' : 'Mark lesson complete'}</button>
            {open + 1 < course.lessons.length && <button className="btn ghost" onClick={() => setOpen(open + 1)}>Next lesson ›</button>}
            <button className="btn ghost" onClick={() => setOpen(null)}>Back to course</button>
          </div>
          <p className="muted small">Put it into practice: <Link to="/app/train">choose a drill in Train</Link>.</p>
        </div>
      ) : (
        <>
          <PageHead kicker={course.level.toUpperCase()} title={course.name} />
          <div className="muted small">{course.lessons.filter((_, i) => data.lessonsDone[`${course.id}:${i}`]).length} of {course.lessons.length} lessons done · {course.minutes} minutes of reading</div>
          <div className="card">
            {course.lessons.map((l, i) => {
              const done = !!data.lessonsDone[`${course.id}:${i}`];
              return (
                <button key={i} className="lessonrow" onClick={() => setOpen(i)}>
                  <span className="plannum">{done ? '✓' : i + 1}</span>
                  <div><strong>{l.title}</strong><div className="muted small">Lesson {i + 1} · {Math.round(course.minutes / course.lessons.length)} min read</div></div>
                  <span className="muted small">{done ? 'Done' : 'Read ›'}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

/* ================= Discover ================= */
export function DiscoverPage() {
  const { data } = useApp();
  const [params] = useSearchParams();
  const [topic, setTopic] = useState(params.get('topic') || 'All');
  useEffect(() => { setTopic(params.get('topic') || 'All'); }, [params]);
  const list = topic === 'All' ? ARTICLES : ARTICLES.filter((a) => a.category === topic);
  const uniqueCats = ['All', ...TOPICS];
  return (
    <div className="page">
      <PageHead kicker="DISCOVER" title="Read your way into a sharper mind" sub="Short, practical pieces on how memory, attention and reasoning actually work, and what to do about it. Filter by the skill you want to understand." />
      <div className="twocol">
        <Link to="/app/for-you" className="card linkcard"><div className="kicker">For you</div><h2>Reading and drills picked for you</h2><p className="muted">Picked from the areas you are weakest at right now.</p><span className="link">Open your feed ›</span></Link>
        <Link to="/app/discover/topics" className="card linkcard"><div className="kicker">Topics</div><h2>Browse collections</h2><p className="muted">Twelve topics: memory, attention, brain basics, brain health, thinking speed, mental flexibility, myths, reasoning, language, lifespan, real life and research.</p><span className="link">Browse collections ›</span></Link>
      </div>
      <div className="cardhead"><h2>BROWSE BY TOPIC</h2></div>
      <div className="chips">
        {uniqueCats.map((t) => <button key={t} className={'chip' + (topic === t ? ' on' : '')} onClick={() => setTopic(t)}>{t === 'All' ? `All articles (${ARTICLES.length})` : t}</button>)}
      </div>
      <div className="articlegrid">
        {list.map((a) => (
          <Link key={a.slug} to={`/app/discover/${a.slug}`} className="card articlecard">
            <div className="kicker">{a.category.toUpperCase()}</div>
            <h2>{a.title}</h2>
            <p className="muted small">{a.summary}</p>
            <div className="row between"><span className="muted small">{a.read}</span><span className="link">{data.articlesRead[a.slug] ? 'Read again ›' : 'Read ›'}</span></div>
          </Link>
        ))}
      </div>
      <p className="muted small">Everything here is general reading, not medical advice. If something you read raises a question about your own health, take it to a professional.</p>
    </div>
  );
}

export function TopicsPage() {
  const topics = TOPICS;
  return (
    <div className="page">
      <Link to="/app/discover" className="backlink">← Discover</Link>
      <PageHead kicker="TOPICS" title="Browse collections" sub="Twelve topics that cover the brain from different angles." />
      <div className="twocol">
        {topics.map((t) => {
          const list = ARTICLES.filter((a) => a.category === t);
          return (
            <Link key={t} to={`/app/discover/topics/${encodeURIComponent(t)}`} className="card linkcard">
              <h2>{t}</h2>
              <p className="muted">{list.length} article{list.length === 1 ? '' : 's'} · {list.slice(0, 2).map((a) => a.title).join(' · ')}</p>
              <span className="link">{list.length} to read ›</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export function ForYouPage() {
  const { derived } = useApp();
  const map = { attention: 'Attention', 'thinking-speed': 'Thinking speed', 'mental-flexibility': 'Mental flexibility', 'long-term-memory': 'Memory', 'working-memory': 'Memory', 'logical-reasoning': 'Reasoning', 'verbal-intelligence': 'Language', 'number-skills': 'Reasoning' };
  const weak = derived.skillStats.slice(0, 2).map((s) => map[s.id]).filter(Boolean);
  let list = weak.length ? ARTICLES.filter((a) => weak.includes(a.category)) : [];
  if (list.length < 3) list = [...list, ...ARTICLES.filter((a) => !list.includes(a)).slice(0, 6)];
  return (
    <div className="page">
      <Link to="/app/discover" className="backlink">← Discover</Link>
      <PageHead kicker="FOR YOU" title="Your reading feed" sub="Picked from the areas you are weakest at right now." />
      <div className="articlegrid">
        {list.map((a) => (
          <Link key={a.slug} to={`/app/discover/${a.slug}`} className="card articlecard">
            <div className="kicker">{a.category.toUpperCase()}</div><h2>{a.title}</h2><p className="muted small">{a.summary}</p><span className="link">Read ›</span>
          </Link>
        ))}
      </div>
    </div>
  );
}

export function ArticlePage() {
  const { slug } = useParams();
  const { markArticle } = useApp();
  const article = ARTICLE_MAP[slug];
  useEffect(() => { if (article) markArticle(article.slug); }, [slug]);
  if (!article) return <NotFoundPage />;
  const related = ARTICLES.filter((a) => a.category === article.category && a.slug !== article.slug).slice(0, 3);
  return (
    <div className="page">
      <Link to="/app/discover" className="backlink">← Discover</Link>
      <div className="card article">
        <div className="row gap"><span className="tag">{article.category}</span><span className="muted small">{article.read}</span></div>
        <h1>{article.title}</h1>
        <p className="lead">{article.summary}</p>
        <RichText body={article.body} />
        {!article.live && <p className="muted small">Placeholder text: this article body is written by us until the live wording is added.</p>}
        <hr />
        <div className="kicker">PUT IT INTO PRACTICE</div>
        <p className="muted">Try a short drill that trains this skill.</p>
        <Link to="/app/train" className="btn primary">Go to Train</Link>
      </div>
      {related.length > 0 && (
        <div className="card"><h3>More in {article.category}</h3>
          {related.map((a) => <Link key={a.slug} to={`/app/discover/${a.slug}`} className="relatedrow"><strong>{a.title}</strong><span className="muted small">{a.read}</span></Link>)}
        </div>
      )}
    </div>
  );
}

/* ================= Coach ================= */
function coachReply(question, derived) {
  const { summary, skillStats } = derived;
  if (summary.sessions === 0) {
    return 'You have not finished a session yet, so there are no numbers to read. Start with one short drill, such as Mental Math or Selective Attention. Two minutes is enough to get a first reading. Then ask me again and I will compare your skills. These scores only reflect how you did on those specific tasks.';
  }
  const weak = skillStats[0];
  const strong = [...skillStats].sort((a, b) => b.accuracy - a.accuracy)[0];
  const game = GAMES.find((g) => g.skill === weak.id);
  const q = question.toLowerCase();
  let body;
  if (q.includes('back') || q.includes('holding') || q.includes('weak')) {
    body = `${weak.name} is your lowest brain skill right now at ${pct(weak.accuracy)} over ${weak.sessions} session${weak.sessions === 1 ? '' : 's'}. ${skillStats.length > 1 && strong.id !== weak.id ? `${strong.name} is your strongest at ${pct(strong.accuracy)}.` : 'You have only trained one skill so far, so try one session in a second skill to get a comparison.'} Do one ${weak.name} session of about ${game.minutes} minutes. Go slowly and aim for correct answers, not speed. After that, add one short session in a different skill.`;
  } else if (q.includes('trend') || q.includes('accuracy')) {
    body = `Your overall accuracy is ${pct(summary.accuracy)} across ${summary.sessions} session${summary.sessions === 1 ? '' : 's'} and ${summary.minutes} minutes. ${summary.accuracy < 0.5 ? 'That is early days. Short careful sessions will give a cleaner reading than long ones.' : 'That is a solid base. Keep sessions short and accurate.'} ${skillStats.length > 1 ? `Your weakest skill is ${weak.name} at ${pct(weak.accuracy)}; your strongest is ${strong.name} at ${pct(strong.accuracy)}.` : ''}`;
  } else if (q.includes('next') || q.includes('what should')) {
    body = `Train ${weak.name} next. It is your lowest skill at ${pct(weak.accuracy)} over ${weak.sessions} session${weak.sessions === 1 ? '' : 's'}${skillStats.length > 1 && strong.id !== weak.id ? `, against ${pct(strong.accuracy)} for ${strong.name}` : ''}. Do one ${weak.name} session of about ${game.minutes} minutes, such as ${game.name}. Focus on correct answers rather than speed.${summary.memoryDue.due > 0 ? ` You also have ${summary.memoryDue.due} memory cards due today.` : ''}`;
  } else {
    body = `Here is what your numbers say right now. You have ${summary.sessions} scored session${summary.sessions === 1 ? '' : 's'} and ${summary.minutes} minutes trained, with ${pct(summary.accuracy)} correct answers overall. ${weak ? `Your weakest brain skill is ${weak.name} at ${pct(weak.accuracy)}. A short ${weak.name} drill would help most.` : ''} Keep sessions short and regular. These scores only reflect how you did on those specific tasks.`;
  }
  return body + ' These scores only reflect how you did on those specific tasks.';
}

const COACH_PROMISES = [
  ['It reads your real record', 'Your sessions, accuracy, badges and weakest brain skill, fetched fresh every time you ask, so the advice points at your numbers rather than a generic plan.'],
  ['It answers in plain words', 'No jargon about answers and domains. It explains what your numbers mean and what has changed since last week.'],
  ['It ends with your next move', 'Every reply points at the drill or lesson that fits today, so you always know where to start.'],
];

export function CoachPage() {
  const { data, derived, addCoach, isPremium } = useApp();
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef(null);
  const weakest = derived.skillStats[0];
  const weakestGame = weakest ? GAMES.find((g) => g.skill === weakest.id) : null;
  const pastQuestions = [...new Set((data.coach || []).filter((m) => m.role === 'you').map((m) => m.text))];

  useEffect(() => { if (listRef.current) listRef.current.scrollTop = listRef.current.scrollHeight; }, [data.coach.length, busy]);

  const ask = (text) => {
    const question = (text ?? q).trim();
    if (!question || busy) return;
    const now = new Date().toISOString();
    const reply = coachReply(question, derived);
    addCoach({ role: 'you', text: question, date: now });
    setQ('');
    setBusy(true);
    setTimeout(() => { addCoach({ role: 'coach', text: reply, date: now }); setBusy(false); }, 650);
  };

  return (
    <div className="page">
      <PageHead kicker="Coach" title="Ask about your training" sub="Your coach reads your real sessions before answering, so the advice points at your numbers rather than at a generic plan. It is included with Premium." />
      <div className="notice">This is a rule-based coach. It reads your saved training numbers and answers from fixed rules. An AI coach is not built yet.</div>
      {!isPremium ? (
        <div className="card">
          <h2>The coach is part of Premium</h2>
          <p className="muted">The coach is the one part of WIASTRO that thinks on your behalf. It reads your record the moment you ask, then tells you what to do next. It comes with Premium membership.</p>
          {COACH_PROMISES.map(([t, d]) => (
            <div key={t} style={{ margin: '12px 0' }}>
              <h3>{t}</h3>
              <p className="muted small">{d}</p>
            </div>
          ))}
          <div className="row gap wrap"><Link to="/premium" className="btn primary">See Premium</Link></div>
          <p className="muted small" style={{ marginTop: 10 }}>Card payments are not open yet. Premium is switched on by the WIASTRO team for selected accounts. You are not charged.</p>
        </div>
      ) : (
        <div className="coachtwocol">
          <div className="card coachchat">
            <div className="row between">
            <span className="pill">Rule-based coach</span><span className="muted small">Reads your own numbers · AI coach not built yet</span></div>
            <div className="chatlist" ref={listRef}>
              {data.coach.length === 0 && !busy && (
                <div>
                  <h3>Nothing asked yet</h3>
                  <p className="muted">Tap a question to put it in the box, then press Send.</p>
                  {COACH_SUGGESTIONS.map((s) => <button type="button" key={s} className="suggest" onClick={() => setQ(s)}>{s}</button>)}
                </div>
              )}
              {data.coach.map((m, i) => (
                <div key={i} className={'bubble ' + m.role}>
                  <div className="kicker">{m.role === 'you' ? 'YOU' : 'COACH'}</div>
                  <p>{m.text}</p>
                  <div className="muted small">{fmt(m.date)}</div>
                </div>
              ))}
              {busy && (
                <div className="bubble coach">
                  <div className="kicker">COACH</div>
                  <p className="muted">Reading your last sessions…</p>
                </div>
              )}
            </div>
            <form className="askrow" onSubmit={(e) => { e.preventDefault(); ask(); }}>
              <label className="field" style={{ flex: 1 }}>
                <span>Your question</span>
                <textarea value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); ask(); } }} rows={2} placeholder="e.g. My working memory scores are flat. What should change?" />
              </label>
              <button className="btn primary" type="submit" disabled={busy}>Send</button>
            </form>
            <p className="muted small">Ctrl + Enter sends</p>
          </div>
          <div className="stack">
            <div className="card">
              <div className="kicker">Take the next step</div>
              <Link to={weakestGame ? `/app/games/${weakestGame.slug}` : '/app/train'} className="relatedrow"><strong>Train the suggested drill</strong><span>›</span></Link>
              <Link to="/app/learn" className="relatedrow"><strong>Open Learn</strong><span>›</span></Link>
              <Link to="/app/analytics" className="relatedrow"><strong>Open Analytics</strong><span>›</span></Link>
            </div>
            <div className="card">
              <div className="kicker">What your coach knows</div>
              <div className="knowgrid">
                <div><b>{derived.summary.sessions}</b><span>sessions</span></div>
                <div><b>{pct(derived.summary.accuracy)}</b><span>correct answers</span></div>
                <div><b>{derived.summary.minutes}</b><span>minutes trained</span></div>
                <div><b>{derived.summary.badges}</b><span>badges</span></div>
              </div>
              <p className="muted small">{derived.summary.reviews} card reviews, {derived.summary.lessonsDone} lessons finished</p>
              <p className="muted small">{weakest ? `Weakest brain skill: ${weakest.name} at ${pct(weakest.accuracy)}` : 'Weakest brain skill: none yet — finish a session'}</p>
            </div>
            <div className="card">
              <div className="kicker">Ask that again</div>
              {pastQuestions.length === 0
                ? <p className="muted small">Questions you have asked before will appear here, ready to ask again.</p>
                : pastQuestions.map((s) => <button type="button" key={s} className="suggest" onClick={() => setQ(s)}>{s}</button>)}
            </div>
            <p className="muted small">Only your own training numbers are shared with the coach, and the conversation is stored on your account. Nothing is compared with other players here.</p>
          </div>
        </div>
      )}
    </div>
  );
}

/* ================= Account ================= */
export function AccountPage() {
  const { user, isPremium, logout, derived, data, updateSettings, updateName, changePassword, deleteAccount, exportData, resendVerification, sync, emailConfigured, updateReminders } = useApp();
  const nav = useNavigate();
  const settings = { dailyGoal: 20, sessionLength: 8, ...(data.settings || {}) };
  const maxLen = isPremium ? PREMIUM_MAX_SESSION_MINUTES : FREE_MAX_SESSION_MINUTES;
  const shownLen = effectiveSessionMinutes(settings.sessionLength, isPremium);
  const [billing, setBilling] = useState(null);
  const [billingError, setBillingError] = useState('');
  const [billingBusy, setBillingBusy] = useState(false);
  const [remBusy, setRemBusy] = useState(false);
  const [remMsg, setRemMsg] = useState('');
  const [remErr, setRemErr] = useState('');

  useEffect(() => {
    let live = true;
    (async () => {
      const res = await api('/api/billing/status');
      if (!live) return;
      if (res.ok) setBilling(res.data);
    })();
    return () => { live = false; };
  }, [user.id, user.plan]);

  const openPortal = async () => {
    if (billingBusy) return;
    setBillingError(''); setBillingBusy(true);
    const res = await api('/api/billing/portal', { method: 'POST', body: {} });
    if (res.ok && res.data && res.data.url) { window.location.assign(res.data.url); return; }
    setBillingBusy(false);
    setBillingError((res.data && res.data.error) || 'Could not open the billing portal. Try again later.');
  };

  const toggleReminders = async (enabled) => {
    if (remBusy) return;
    setRemErr(''); setRemMsg(''); setRemBusy(true);
    const err = await updateReminders(enabled);
    setRemBusy(false);
    if (err) setRemErr(err);
    else setRemMsg(enabled ? 'Daily training reminders are on. We will email you on days you have not trained yet.' : 'Daily training reminders are off.');
  };
  const plan = derived.plan;
  const [name, setName] = useState(user.name);
  const [nameMsg, setNameMsg] = useState('');
  const [nameErr, setNameErr] = useState('');
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [newPass2, setNewPass2] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [passErr, setPassErr] = useState('');
  const [delPass, setDelPass] = useState('');
  const [delOpen, setDelOpen] = useState(false);
  const [delErr, setDelErr] = useState('');
  const [exportErr, setExportErr] = useState('');
  const [verifyMsg, setVerifyMsg] = useState('');

  useEffect(() => { setName(user.name); }, [user.name]);

  const saveName = async (e) => {
    e.preventDefault();
    setNameMsg(''); setNameErr('');
    const err = await updateName(name);
    if (err) setNameErr(err); else setNameMsg('Your name is saved.');
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPassMsg(''); setPassErr('');
    if (newPass !== newPass2) { setPassErr('The two new passwords do not match.'); return; }
    const err = await changePassword(curPass, newPass);
    if (err) setPassErr(err);
    else { setPassMsg('Your password is changed. Other devices are signed out.'); setCurPass(''); setNewPass(''); setNewPass2(''); }
  };

  const doExport = async () => {
    setExportErr('');
    const err = await exportData();
    if (err) setExportErr(err);
  };

  const doDelete = async (e) => {
    e.preventDefault();
    setDelErr('');
    const err = await deleteAccount(delPass);
    if (err) setDelErr(err);
    else nav('/login', { replace: true });
  };

  const resend = async () => {
    const r = await resendVerification();
    setVerifyMsg(r.error ? r.error : r.devVerifyLink ? `Email delivery is in development mode. Open this link: ${r.devVerifyLink}` : 'Verification email sent. Check your inbox.');
  };

  return (
    <div className="page">
      <PageHead kicker="ACCOUNT" title="Account settings" sub="Your details, password, training settings and plan." />

      <div className="card">
        <div className="cardhead"><h2>Age and policy acceptance</h2></div>
        <p className="muted small">WiAstro is for adults aged 18 and older. Age confirmation is self-reported, not independently verified.</p>
        <div className="kvlist">
          <div><span>Age confirmation</span><strong>{user.ageConfirmed ? `Confirmed 18+ on ${fmt(user.ageConfirmedAt)} (self-reported)` : 'Not confirmed'}</strong></div>
          <div><span>Terms accepted</span><strong>{user.termsAcceptedAt ? `Version ${user.termsVersion || 'current'} on ${fmt(user.termsAcceptedAt)}` : 'Not accepted'}</strong></div>
          <div><span>Privacy Policy accepted</span><strong>{user.privacyAcceptedAt ? `Version ${user.privacyVersion || 'current'} on ${fmt(user.privacyAcceptedAt)}` : 'Not accepted'}</strong></div>
        </div>
        {user.needsPolicyAcceptance && <p><Link className="btn primary sm" to="/age-confirmation">Review and confirm</Link></p>}
        <p className="muted small">Control your public display name, profile visibility, leaderboard participation and optional marketing permission in <Link to="/app/community/settings">Community &amp; privacy settings</Link>. Your email and private training data are never shown publicly.</p>
      </div>

      <div className="card">
        <div className="cardhead"><h2>Your details</h2><span className="muted small">{sync.state === 'saving' ? 'Saving…' : 'All changes saved'}</span></div>
        <form onSubmit={saveName}>
          <label className="field">
            <span>Name</span>
            <input type="text" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} aria-label="Your name" required />
          </label>
          {nameErr && <div className="error">{nameErr}</div>}
          {nameMsg && <p className="muted small">{nameMsg}</p>}
          <button className="btn primary sm" type="submit">Save name</button>
        </form>
        <table className="table" style={{ marginTop: 12 }}>
          <tbody>
            <tr><td>Email</td><td><b>{user.email}</b> · {user.emailVerified ? <span className="pill">Verified</span> : emailConfigured ? <><span className="pill">Not verified</span> <button className="btn ghost sm" onClick={resend}>Send link</button></> : <span className="pill">Verification email is not switched on yet</span>}</td></tr>
            <tr><td>Role</td><td><b>{user.role === 'admin' ? 'Admin' : 'User'}</b></td></tr>
            <tr><td>Plan</td><td><b>{isPremium ? 'Premium' : 'Free'}</b>{user.role === 'admin' && <> · <span className="muted small">Admin counts as Premium</span></>}</td></tr>
            <tr><td>Training sessions</td><td><b>{derived.summary.sessions}</b></td></tr>
          </tbody>
        </table>
        {verifyMsg && <p className="muted small" style={{ marginTop: 6 }}>{verifyMsg}</p>}
        <div className="row gap wrap" style={{ marginTop: 10 }}>
          <button className="btn ghost" onClick={async () => { await logout(); nav('/login'); }}>Log out</button>
          <Link className="btn primary" to="/app">Back to Home</Link>
        </div>
      </div>

      <div className="card">
        <div className="cardhead"><h2>Plan and billing</h2><span className="pill">{isPremium ? (user.role === 'admin' ? 'Admin · Premium' : 'Premium') : 'Free plan'}</span></div>
        {billing && billing.subscription ? (
          <p className="muted small">
            Subscription status: <b>{billing.subscription.status}</b>
            {billing.subscription.interval ? ` · ${billing.subscription.interval === 'year' ? 'yearly' : 'monthly'}` : ''}
            {billing.subscription.currentPeriodEnd ? ` · ${billing.subscription.cancelAtPeriodEnd ? 'access ends' : 'renews'} ${new Date(billing.subscription.currentPeriodEnd).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}` : ''}.
          </p>
        ) : isPremium && user.role !== 'admin' ? (
          <p className="muted small">Premium was switched on by the WIASTRO team. No paid subscription is linked to this account.</p>
        ) : !isPremium ? (
          <p className="muted small">You are on the Free plan: all 126 exercises, workouts up to {FREE_MAX_SESSION_MINUTES} minutes, and two starter programs. Premium adds all 12 programs, longer workouts, advanced analytics and the coach.</p>
        ) : null}
        {billing && !billing.configured && <p className="muted small">Card payments are not open yet. You cannot be charged here.</p>}
        {billingError && <div className="error" role="alert">{billingError}</div>}
        <div className="row gap wrap" style={{ marginTop: 8 }}>
          {billing && billing.canManage && <button className="btn primary sm" type="button" onClick={openPortal} disabled={billingBusy}>{billingBusy ? 'Opening…' : 'Manage billing'}</button>}
          {!isPremium && <Link className="btn ghost sm" to="/premium">See Premium</Link>}
          <Link className="btn ghost sm" to="/subscription-policy">Subscription policy</Link>
        </div>
      </div>

      <div className="card">
        <h2>Email reminders</h2>
        <p className="muted small">Optional. Turn this on and we will send one reminder email on a day when you have not trained yet. We send it from support@wiastro.com. You can turn it off here or use the link in the email. This is separate from account emails and marketing.</p>
        <label className="row gap" style={{ alignItems: 'center', gap: 8 }}>
          <input type="checkbox" checked={!!user.remindersEnabled} disabled={remBusy || !emailConfigured} onChange={(e) => toggleReminders(e.target.checked)} aria-label="Email me a training reminder on days I have not trained" />
          <span>Email me a training reminder on days I have not trained yet</span>
        </label>
        {!emailConfigured && <p className="muted small">Email sending is not configured, so reminders cannot be sent.</p>}
        {remErr && <div className="error" role="alert">{remErr}</div>}
        {remMsg && <p className="muted small" role="status">{remMsg}</p>}
      </div>

      <div className="card">
        <div className="cardhead"><h2>Training settings</h2><span className="muted small">today's plan is {plan.goal} min</span></div>
        <p className="muted small">Your daily plan is built from these two numbers. Change them and the plan on Home updates right away.</p>
        <label className="field">
          <span>Daily goal: <b>{settings.dailyGoal} minutes</b> (5 to 180)</span>
          <input type="range" min="5" max="180" step="5" value={settings.dailyGoal} onChange={(e) => updateSettings({ dailyGoal: e.target.value })} aria-label="Daily goal in minutes" />
        </label>
        <label className="field">
          <span>Session length: <b>{shownLen} minutes</b> (3 to {maxLen})</span>
          <input type="range" min="3" max={maxLen} step="1" value={shownLen} onChange={(e) => updateSettings({ sessionLength: effectiveSessionMinutes(e.target.value, isPremium) })} aria-label={`Session length in minutes, up to ${maxLen}`} />
        </label>
        {!isPremium && <p className="muted small">Free workouts are capped at {FREE_MAX_SESSION_MINUTES} minutes. <Link to="/premium" style={{ textDecoration: 'underline' }}>Premium</Link> raises the cap to {PREMIUM_MAX_SESSION_MINUTES} minutes.</p>}
        <p className="muted small">Today's plan: {plan.items.length} item{plan.items.length === 1 ? '' : 's'}, {plan.totalMinutes} minutes in total. Each item states its reason on Home.</p>
      </div>

      <div className="card">
        <h2>Change password</h2>
        <form onSubmit={savePassword}>
          <label className="field"><span>Current password</span><input type="password" value={curPass} onChange={(e) => setCurPass(e.target.value)} autoComplete="current-password" required /></label>
          <label className="field"><span>New password (8 characters or more)</span><input type="password" value={newPass} onChange={(e) => setNewPass(e.target.value)} autoComplete="new-password" required /></label>
          <label className="field"><span>Repeat new password</span><input type="password" value={newPass2} onChange={(e) => setNewPass2(e.target.value)} autoComplete="new-password" required /></label>
          {passErr && <div className="error">{passErr}</div>}
          {passMsg && <p className="muted small">{passMsg}</p>}
          <button className="btn primary sm" type="submit">Change password</button>
        </form>
      </div>

      <div className="card">
        <h2>Your data</h2>
        <p className="muted small">Your progress is saved to your WIASTRO account on the server, so it follows you to any device.</p>
        <h3>Export my data</h3>
        <p className="muted small">Download a JSON file with your account details, consent records, community content you created and all your training progress.</p>
        {exportErr && <div className="error">{exportErr}</div>}
        <button className="btn ghost sm" onClick={doExport}>Download my data</button>
        <h3 style={{ marginTop: 18 }}>Beta feedback</h3>
        <p className="muted small">Taking part in the beta? Tell us what felt useful, confusing or broken. This opens your email app to support@wiastro.com with a short subject. Do not include your password.</p>
        <a className="btn ghost sm" href="mailto:support@wiastro.com?subject=WIASTRO%20beta%20feedback" style={{ textDecoration: 'none' }}>Send beta feedback</a>
        <h3 style={{ marginTop: 18 }}>Delete my account</h3>
        <p className="muted small">This removes your account, your progress, your sessions and your saved data from the server. It cannot be undone. If you have a paid subscription, it is canceled at Stripe before deletion so you will not be charged again. If Stripe cannot confirm the cancellation, we do not delete the account and tell you to try again.</p>
        {isPremium && user.role !== 'admin' && !(billing && billing.subscription && ['canceled', 'incomplete_expired'].includes(billing.subscription.status)) && <p className="muted small"><b>Note:</b> you have an active subscription. Deleting your account cancels it now and ends any paid time you have left.</p>}
        {!delOpen ? (
          <button className="btn ghost sm" onClick={() => setDelOpen(true)}>Delete account…</button>
        ) : (
          <form onSubmit={doDelete}>
            <label className="field"><span>Enter your password to confirm</span><input type="password" value={delPass} onChange={(e) => setDelPass(e.target.value)} autoComplete="current-password" required /></label>
            {delErr && <div className="error">{delErr}</div>}
            <div className="row gap wrap">
              <button className="btn primary sm" type="submit">Delete my account</button>
              <button className="btn ghost sm" type="button" onClick={() => { setDelOpen(false); setDelPass(''); setDelErr(''); }}>Cancel</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* ================= 404 ================= */
export function NotFoundPage() {
  return (
    <div className="page">
      <PageHead kicker="404" title="Page not found" sub="The page you're looking for doesn't exist or has moved." />
      <Link to="/app" className="btn primary">Go to the home page</Link>
    </div>
  );
}
