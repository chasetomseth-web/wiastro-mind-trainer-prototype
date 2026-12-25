import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from './store.jsx';
import { GAME_MAP, SKILL_MAP } from './data.js';
import { ENGINES } from './games.jsx';
import { pauseClock, resumeClock, resetClock } from './clock.js';
import { buildDailyWorkout, buildPlanWorkout, currentDateKey, sessionLengthOf, targetStepsForLength } from './workouts.js';
import { effectiveSessionMinutes, programNeedsPremium, FREE_MAX_SESSION_MINUTES, PREMIUM_MAX_SESSION_MINUTES, FREE_PROGRAM_IDS } from './entitlements.js';
import { nextSessionSuggestions } from './personalization.js';
import {
  PROGRAMS, PROGRAM_MAP, DIFFICULTIES, DIFFICULTY_KEYS,
  programProgress, programRecommendation, completionCriteria,
} from './programs.js';

const fmt = (iso) => (iso ? new Date(iso).toLocaleString('en-GB', { day: '2-digit', month: '2-digit', year: '2-digit', hour: 'numeric', minute: '2-digit' }) : '—');
const pct = (x) => Math.round((x || 0) * 100) + '%';

const SOURCE_LABEL = {
  daily: 'Daily workout',
  plan: "Today's plan",
  program: 'Program session',
  repeat: 'Repeat',
  'program-pre': 'Initial assessment',
  'program-post': 'Final assessment',
};

function Head({ kicker, title, sub }) {
  return (
    <div className="pagehead">
      <div className="kicker">{kicker}</div>
      <h1>{title}</h1>
      {sub ? <p className="lead">{sub}</p> : null}
    </div>
  );
}

function ProgressBar({ value }) {
  return <div className="bar" style={{ margin: '10px 0' }}><div className="barfill" style={{ width: Math.round(Math.min(1, Math.max(0, value || 0)) * 100) + '%' }} /></div>;
}

function StepMeta({ step }) {
  return (
    <span className="row gap wrap">
      <span className="pill">Level {step.level}</span>
      <span className="muted small">{step.minutes} min</span>
    </span>
  );
}

/* ================= /workouts — today's workout, programs, history ================= */
export function WorkoutsPage() {
  const { data, isPremium, updateSettings, startDailyWorkout, startPlanWorkout, discardWorkout, repeatWorkout } = useApp();
  const nav = useNavigate();
  const [tab, setTab] = useState('today');
  const [error, setError] = useState('');

  const tz = data.setup && data.setup.timezone;
  const todayKey = currentDateKey(new Date(), tz);
  const sessionLength = effectiveSessionMinutes(sessionLengthOf(data), isPremium);
  const maxLen = isPremium ? PREMIUM_MAX_SESSION_MINUTES : FREE_MAX_SESSION_MINUTES;
  const active = data.activeWorkout;
  const history = data.workouts || [];
  const programStates = data.programs || {};
  const daily = useMemo(() => buildDailyWorkout(isPremium ? data : { ...data, settings: { ...(data.settings || {}), sessionLength: effectiveSessionMinutes(sessionLengthOf(data), false) } }), [data, isPremium]);
  const planWorkout = useMemo(() => buildPlanWorkout(data), [data]);
  const planDrills = data.plan && Array.isArray(data.plan.items)
    ? data.plan.items.filter((it) => it.type === 'drill' && GAME_MAP[it.slug])
    : [];
  const dailyDoneToday = history.filter((w) => w.date === todayKey && w.source === 'daily' && w.status === 'completed');
  const target = targetStepsForLength(sessionLength);

  const confirmReplace = () => !active || window.confirm('You have a workout in progress. Starting a new one replaces it. Finished exercises stay in your history. Continue?');

  const startDaily = () => {
    if (!confirmReplace()) return;
    setError('');
    const w = startDailyWorkout();
    if (!w || !w.steps || !w.steps.length) { setError('Could not build your workout yet. Try again.'); return; }
    nav('/app/workout');
  };

  const startPlan = () => {
    if (!confirmReplace()) return;
    setError('');
    const w = startPlanWorkout();
    if (!w || !w.steps || !w.steps.length) { setError('Could not build your plan workout yet. Try again.'); return; }
    nav('/app/workout');
  };

  const discard = () => {
    if (!window.confirm('Discard the unfinished workout? Exercises you already finished stay in your history.')) return;
    discardWorkout();
  };

  const repeat = (record) => {
    if (!confirmReplace()) return;
    const w = repeatWorkout(record);
    if (w) nav('/app/workout');
  };

  const enrolledPrograms = PROGRAMS.filter((p) => programStates[p.id]);
  const otherPrograms = PROGRAMS.filter((p) => !programStates[p.id]);

  return (
    <div className="page">
      <Head
        kicker="WORKOUTS"
        title="Workouts and programs"
        sub="A full workout runs your exercises one after another and saves each one as you go. Today's set is built from your real results: weak and neglected skills first, spread across different brain skills."
      />

      {active && (
        <div className="notice" role="status">
          <div className="row between wrap">
            <div>
              <b>Workout in progress:</b> {active.title} · {active.steps.filter((s) => s.status === 'done').length} of {active.steps.length} exercises done.
              <div className="small muted">Saved on your account. You can leave and resume it on any device.</div>
            </div>
            <div className="row gap wrap">
              <Link className="btn primary sm" to="/app/workout">Resume workout</Link>
              <button className="btn ghost sm" type="button" onClick={discard}>Discard</button>
            </div>
          </div>
        </div>
      )}

      <div className="tabs">
        <button className={tab === 'today' ? 'on' : ''} onClick={() => setTab('today')}>Today's workout</button>
        <button className={tab === 'programs' ? 'on' : ''} onClick={() => setTab('programs')}>Programs</button>
        <button className={tab === 'history' ? 'on' : ''} onClick={() => setTab('history')}>History</button>
      </div>

      {tab === 'today' && (
        <>
          <div className="card">
            <div className="cardhead"><h2>{daily.title}</h2><span className="pill">{daily.steps.length} exercises · about {daily.totalMinutes} min</span></div>
            <p className="muted small">
              Built {daily.date}. One exercise for each of your neediest brain skills. Skills you score low on, skills you have not trained for a few days, and your focus areas come first. The set changes each day.
            </p>
            {daily.personalization && (
              <div className="notice" role="note">
                <b>Why this set:</b> {daily.personalization.summary}
                <div className="small" style={{ marginTop: 4 }}>{daily.personalization.fatigue.note}</div>
                <div className="small" style={{ marginTop: 4 }}>Consistency: {daily.personalization.consistency.activeDaysLast14} active day{daily.personalization.consistency.activeDaysLast14 === 1 ? '' : 's'} in the last 14. Each exercise also states how its starting level was chosen.</div>
              </div>
            )}
            <label className="field">
              <span>Workout length: <b>{sessionLength} minutes</b> (3 to {maxLen})</span>
              <input
                type="range" min="3" max={maxLen} step="1" value={sessionLength}
                onChange={(e) => updateSettings({ sessionLength: effectiveSessionMinutes(e.target.value, isPremium) })}
                aria-label={`Workout length in minutes, up to ${maxLen}`}
              />
              <em className="muted small">At {sessionLength} minutes your daily workout has {target} exercise{target === 1 ? '' : 's'}. Longer sessions add more exercises from other skills. Free workouts are capped at {FREE_MAX_SESSION_MINUTES} minutes; <Link to="/premium" style={{ textDecoration: 'underline' }}>Premium</Link> raises the cap to {PREMIUM_MAX_SESSION_MINUTES}.</em>
            </label>
            {error && <div className="error">{error}</div>}
            <div className="setlist">
              {daily.steps.map((step, i) => (
                <div key={step.slug} className="setitem">
                  <span className="plannum">{i + 1}</span>
                  <div>
                    <strong>{step.name}</strong>
                    <div className="muted small">{step.skillName} · {step.minutes} min</div>
                    <div className="muted small planreason">{step.reason}</div>
                  </div>
                  <StepMeta step={step} />
                </div>
              ))}
            </div>
            <div className="row gap wrap">
              <button className="btn primary" type="button" onClick={startDaily}>{dailyDoneToday.length ? 'Start another daily workout' : "Start today's workout"}</button>
              <button className="btn ghost" type="button" onClick={startPlan}>
                {planDrills.length ? `Start today's plan drills (${planDrills.length})` : "Start today's plan workout"}
              </button>
              {active && <Link className="btn ghost" to="/app/workout">Resume the workout in progress</Link>}
            </div>
            <p className="muted small" style={{ marginTop: 10 }}>
              You can skip an exercise or leave at any time. Your place is saved after every exercise. {dailyDoneToday.length > 0 ? `You finished ${dailyDoneToday.length} daily workout${dailyDoneToday.length === 1 ? '' : 's'} today.` : 'No daily workout finished yet today.'}
            </p>
          </div>

          <div className="card">
            <div className="cardhead"><h2>Today's plan workout</h2><span className="pill">{planWorkout.steps.length} exercises · about {planWorkout.totalMinutes} min</span></div>
            <p className="muted small">Runs every drill in today's plan from Home, in plan order, as one session. The lesson stays in Learn.</p>
            <div className="setlist">
              {planWorkout.steps.map((step, i) => (
                <div key={step.slug} className="setitem">
                  <span className="plannum">{i + 1}</span>
                  <div>
                    <strong>{step.name}</strong>
                    <div className="muted small">{step.skillName} · {step.minutes} min</div>
                    <div className="muted small planreason">{step.reason}</div>
                  </div>
                  <StepMeta step={step} />
                </div>
              ))}
            </div>
            <button className="btn ghost" type="button" onClick={startPlan}>Start today's plan workout</button>
          </div>
        </>
      )}

      {tab === 'programs' && (
        <>
          <div className="card">
            <div className="cardhead"><h2>Structured training programs</h2><span className="pill">12 programs</span></div>
            <p className="muted small">Each program has a goal, an initial assessment, a scheduled set of sessions, a final assessment and a before-and-after comparison from real exercises. Memory Foundations and Focus Reset are free. The other ten programs are part of Premium.</p>
          </div>
          <div className="twocol">
            {[...enrolledPrograms, ...otherPrograms].map((p) => {
              const st = programStates[p.id] || null;
              const prog = st ? programProgress(p, st) : null;
              return (
                <div key={p.id} className="card">
                  <div className="row between wrap">
                    <h2 style={{ margin: 0 }}>{p.name}</h2>
                    <span className="row gap wrap">
                      {!isPremium && !FREE_PROGRAM_IDS.includes(p.id) && !st && <span className="pill">Premium</span>}
                      {prog ? <span className="pill">{prog.completed ? 'Completed' : `${prog.completedCount} of ${prog.required} sessions`}</span> : <span className="pill">{p.weeks} weeks</span>}
                    </span>
                  </div>
                  <p className="muted" style={{ marginTop: 6 }}>{p.tagline}</p>
                  <div className="row gap wrap">
                    {p.skills.map((s) => <span key={s} className="tag soft">{SKILL_MAP[s] ? SKILL_MAP[s].name : s}</span>)}
                    <span className="muted small">{p.sessionsPerWeek} sessions a week · {p.assessment.pre.length} drills per assessment</span>
                  </div>
                  {prog && <ProgressBar value={prog.percent} />}
                  {prog && (
                    <p className="muted small">
                      {prog.difficultyLabel} level · {prog.completedCount} of {prog.required} sessions done{st.baseline ? ` · initial score ${pct(st.baseline.accuracy)}` : ' · initial assessment not taken yet'}.
                    </p>
                  )}
                  <Link className="btn primary sm" to={`/app/programs/${p.id}`}>{st ? (prog.completed ? 'View results' : 'Continue program') : 'View program'}</Link>
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === 'history' && (
        history.length === 0 ? (
          <div className="card empty">
            <p>No workouts yet. Start today's workout to record your first one.</p>
            <button className="btn primary" type="button" onClick={startDaily}>Start today's workout</button>
          </div>
        ) : (
          <>
            {history.slice(0, 30).map((w) => (
              <div key={w.id} className="card">
                <div className="row between wrap">
                  <div>
                    <strong>{w.title}</strong>
                    <div className="muted small">{fmt(w.completedAt)} · {SOURCE_LABEL[w.source] || w.source} · {w.doneCount} of {w.totalSteps} exercises done · {w.minutes} min</div>
                  </div>
                  <div className="row gap wrap">
                    <span className="pill">{w.status === 'completed' ? 'Completed' : 'Partial'}</span>
                    <strong>{w.totalScore} pts</strong>
                  </div>
                </div>
                {w.steps.map((s, i) => (
                  <div key={i} className="historyrow">
                    <span><strong>{s.name}</strong><div className="muted small">{s.skillName} · level {s.level}</div></span>
                    <span className="muted small">{s.result ? `${pct(s.result.accuracy)} accurate · ${s.result.correct} of ${s.result.total}` : s.status === 'skipped' ? 'Skipped' : 'Not done'}</span>
                    <strong>{s.result ? `${s.result.score} pts` : '—'}</strong>
                  </div>
                ))}
                <div className="row gap wrap" style={{ marginTop: 10 }}>
                  <button className="btn ghost sm" type="button" onClick={() => repeat(w)}>Repeat as a workout</button>
                </div>
              </div>
            ))}
            {history.length > 30 && <p className="muted small">Showing the 30 most recent workouts.</p>}
          </>
        )
      )}
    </div>
  );
}

/* ================= /workout — run a workout or assessment ================= */
export function WorkoutSessionPage() {
  const {
    status, data, completeWorkoutStep, skipWorkoutStep, startPlanWorkout, startDailyWorkout,
    repeatWorkout, discardWorkout, noteRecentItem,
  } = useApp();
  const [params] = useSearchParams();
  const nav = useNavigate();
  const [summary, setSummary] = useState(null);
  const [roundKey, setRoundKey] = useState(0);
  const [error, setError] = useState('');
  const [paused, setPaused] = useState(false);
  const wrapRef = useRef(null);
  const resumeRef = useRef(null);
  const autoRef = useRef(false);
  const active = data.activeWorkout;
  const source = params.get('source');
  const setupDone = !!(data.setup && data.setup.done);

  useEffect(() => {
    if (wrapRef.current) wrapRef.current.inert = paused;
    if (paused && resumeRef.current) resumeRef.current.focus();
  }, [paused]);

  useEffect(() => () => { resetClock(); }, []);

  useEffect(() => {
    if (!paused) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); resumeClock(); setPaused(false); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused]);

  // The Home page button opens /app/workout?source=plan. Build the plan workout once.
  useEffect(() => {
    if (status !== 'ready' || !setupDone) return;
    if (active) {
      if (source) nav('/app/workout', { replace: true });
      return;
    }
    if (source === 'plan' && !autoRef.current) {
      autoRef.current = true;
      const w = startPlanWorkout();
      if (w) nav('/app/workout', { replace: true });
    }
  }, [status, setupDone, active, source, nav, startPlanWorkout]);

  const togglePause = () => {
    if (paused) { resumeClock(); setPaused(false); } else { pauseClock(); setPaused(true); }
  };

  const exitActive = () => { resetClock(); setPaused(false); nav('/app/workouts'); };

  const discardActive = () => {
    if (!window.confirm('Discard this unfinished workout? Exercises you already finished stay in your history.')) return;
    resetClock();
    setPaused(false);
    discardWorkout();
    nav('/app/workouts');
  };

  const restartExercise = () => { resetClock(); setPaused(false); setRoundKey((k) => k + 1); };

  const skipExercise = () => {
    if (!active || active.kind === 'assessment') return;
    if (!window.confirm('Skip this exercise? Skipped exercises do not count, and a program session with a skipped exercise is saved as partial.')) return;
    setError('');
    resetClock();
    setPaused(false);
    const rec = skipWorkoutStep();
    if (rec) setSummary(rec);
  };

  const onFinish = (res) => {
    setError('');
    resumeClock();
    setPaused(false);
    const rec = completeWorkoutStep(res);
    if (rec) setSummary(rec);
  };

  const repeatSummary = () => {
    if (!summary) return;
    const w = repeatWorkout(summary);
    if (w) { resetClock(); setPaused(false); setSummary(null); setRoundKey((k) => k + 1); }
  };

  if (status === 'loading') {
    return <div className="page"><div className="card"><p className="muted">Loading your workout…</p></div></div>;
  }

  if (summary) {
    const isAssessment = summary.kind === 'assessment';
    const isProgram = summary.source === 'program';
    const partial = summary.status !== 'completed';
    return (
      <div className="page">
        <div className="kicker">{isAssessment ? 'ASSESSMENT COMPLETE' : partial ? 'WORKOUT ENDED' : 'WORKOUT COMPLETE'}</div>
        <h1>{summary.title}</h1>
        {partial && !isAssessment && (
          <div className="notice">One or more exercises were skipped, so this workout is saved as partial and does not count toward a program.</div>
        )}
        <div className="card resultcard">
          <div className="resultscore">{summary.totalScore}</div>
          <p className="muted">points · {summary.totalCorrect} of {summary.totalTrials} correct · {pct(summary.accuracy)} accurate · {summary.minutes} min</p>
          {summary.steps.map((s, i) => (
            <div key={i} className="historyrow">
              <span><strong>{s.name}</strong><div className="muted small">{s.skillName} · level {s.level}</div></span>
              <span className="muted small">{s.result ? `${s.result.correct} of ${s.result.total} correct · ${pct(s.result.accuracy)}` : s.status === 'skipped' ? 'Skipped' : 'Not done'}</span>
              <strong>{s.result ? `${s.result.score} pts` : '—'}</strong>
            </div>
          ))}
          <div className="row gap wrap" style={{ marginTop: 14 }}>
            {isAssessment && summary.programId && <Link className="btn primary" to={`/app/programs/${summary.programId}`}>Back to program</Link>}
            {isProgram && summary.programId && <Link className="btn primary" to={`/app/programs/${summary.programId}`}>Back to program</Link>}
            {!isAssessment && !isProgram && <button className="btn primary" type="button" onClick={repeatSummary}>Repeat workout</button>}
            <Link className="btn ghost" to="/app/workouts">Back to workouts</Link>
          </div>
          <p className="muted small" style={{ marginTop: 10 }}>Scores measure performance on these tasks only. They are not a clinical assessment.</p>
        </div>
        {!isAssessment && (() => {
          const nextUp = nextSessionSuggestions(data, new Date(), 2);
          if (!nextUp.length) return null;
          return (
            <div className="card">
              <div className="cardhead"><h2>Recommended next sessions</h2><span className="pill">From your results</span></div>
              <p className="muted small">Your next short sessions, chosen from weak, falling or neglected skills after this workout was saved.</p>
              {nextUp.map((r) => (
                <div key={r.slug} className="historyrow">
                  <span><Link to={`/app/games/${r.slug}`}><strong>{r.name}</strong></Link><div className="muted small">{r.skillName} · level {r.level} · {r.reason}</div></span>
                  <Link className="btn ghost sm" to={`/app/games/${r.slug}`}>Open</Link>
                </div>
              ))}
              <Link className="btn primary sm" to="/app/workouts" style={{ marginTop: 8 }}>Back to today&apos;s workout</Link>
            </div>
          );
        })()}
      </div>
    );
  }

  if (!active) {
    if (source === 'plan') {
      return <div className="page"><div className="card"><p className="muted">Building your plan workout…</p></div></div>;
    }
    return (
      <div className="page">
        <div className="cardhead nomargin"><Link to="/app/workouts" className="backlink">← Workouts</Link></div>
        <Head kicker="WORKOUT" title="No workout in progress" sub="Start today's workout to begin. Each exercise is saved as you finish it." />
        <div className="card empty">
          <p className="muted">You can stop at any time and resume from where you left off, on this device or another one.</p>
          <div className="row gap wrap">
            <button className="btn primary" type="button" onClick={() => { const w = startDailyWorkout(); if (w) nav('/app/workout', { replace: true }); }}>Start today's workout</button>
            <Link className="btn ghost" to="/app/workouts">Choose a workout</Link>
          </div>
        </div>
      </div>
    );
  }

  const total = active.steps.length;
  const step = active.steps[active.currentIndex];
  const game = step ? GAME_MAP[step.slug] : null;
  const Engine = game ? ENGINES[game.engine] : null;
  const doneCount = active.steps.filter((s) => s.status === 'done').length;
  const isAssessment = active.kind === 'assessment';

  return (
    <div className="page gamepage">
      <div className="cardhead nomargin">
        <Link to="/app/workouts" className="backlink">← Workouts</Link>
        <div className="row gap wrap">
          <span className="tag">{SOURCE_LABEL[active.source] || 'Workout'}</span>
          <span className="tag soft">{isAssessment ? 'Assessment' : `${doneCount} of ${total} done`}</span>
        </div>
      </div>
      <h1>{active.title}</h1>
      <p className="lead">
        {step ? `Exercise ${Math.min(active.currentIndex + 1, total)} of ${total}: ${step.name}` : 'Workout step'}
      </p>
      <ProgressBar value={total ? active.currentIndex / total : 0} />

      {step && (
        <div className="card">
          <div className="row between wrap">
            <div className="row gap wrap">
              <span className="tag soft">{step.skillName}</span>
              <span className="pill">Level {step.level}</span>
              <span className="muted small">{step.minutes} min</span>
            </div>
            <div className="row gap wrap">
              {!paused && <button className="btn ghost sm" type="button" onClick={togglePause}>Pause exercise</button>}
              <button className="btn ghost sm" type="button" onClick={restartExercise}>Restart exercise</button>
              {!isAssessment && <button className="btn ghost sm" type="button" onClick={skipExercise}>Skip exercise</button>}
              <button className="btn ghost sm" type="button" onClick={exitActive}>Exit and save</button>
            </div>
          </div>
          {isAssessment && (
            <div className="notice">Assessment drills use a fixed level. They are saved to this program only and do not change your game stats.</div>
          )}
          {step.reason && <p className="muted small">{step.reason}</p>}
          {error && <div className="error" role="alert">{error}</div>}
          {paused && (
            <div className="pausebox" role="dialog" aria-modal="true" aria-label="Exercise paused">
              <div className="kicker">PAUSED</div>
              <h2>Exercise paused</h2>
              <p className="muted">The timer, scoring and game state are frozen. Resume when you are ready. Press Escape to resume.</p>
              <div className="row gap wrap">
                <button className="btn primary" type="button" ref={resumeRef} onClick={togglePause}>Resume exercise</button>
                <button className="btn ghost" type="button" onClick={exitActive}>Exit and save</button>
              </div>
            </div>
          )}
          <div ref={wrapRef} className={'engine-wrap' + (paused ? ' paused' : '')} aria-hidden={paused || undefined} style={{ marginTop: 14 }}>
            {Engine ? (
              <Engine
                key={`${active.id}:${active.currentIndex}:${roundKey}`}
                game={game}
                level={step.level}
                onFinish={onFinish}
                recent={data.antiRepetition}
                onRecent={noteRecentItem}
              />
            ) : (
              <div className="error">This exercise could not be loaded. Go back to Workouts and start a new session.</div>
            )}
          </div>
        </div>
      )}

      {!step && (
        <div className="card">
          <p className="muted">This workout has no pending exercises.</p>
          <button className="btn primary" type="button" onClick={discardActive}>End workout</button>
        </div>
      )}

      <div className="card">
        <div className="cardhead"><h2>Workout steps</h2><span className="muted small">{doneCount} of {total} finished</span></div>
        {active.steps.map((s, i) => (
          <div key={i} className="historyrow">
            <span><strong>{i + 1}. {s.name}</strong><div className="muted small">{s.skillName} · {s.minutes} min</div></span>
            <span className="pill">{s.status === 'done' ? 'Done' : s.status === 'skipped' ? 'Skipped' : i === active.currentIndex ? 'Now' : 'Next'}</span>
          </div>
        ))}
      </div>

      <div className="row gap wrap">
        <button className="btn ghost sm" type="button" onClick={discardActive}>Discard workout</button>
        <span className="muted small">Exit and save keeps your place. Discard ends this workout and records finished exercises as partial work.</span>
      </div>
    </div>
  );
}

/* ================= /programs/:programId ================= */
export function ProgramPage() {
  const { programId } = useParams();
  const program = PROGRAM_MAP[programId];
  const {
    data, derived, isPremium, enrollProgram, setProgramDifficulty, resetProgram,
    startProgramSession, startProgramAssessment, discardWorkout,
  } = useApp();
  const nav = useNavigate();
  const [selected, setSelected] = useState('standard');
  const [error, setError] = useState('');
  const state = (data.programs || {})[programId] || null;
  const active = data.activeWorkout;
  const premiumOnly = programNeedsPremium(programId, isPremium, !!state);

  if (!program) {
    return (
      <div className="page">
        <Link to="/app/workouts" className="backlink">← Workouts</Link>
        <Head kicker="PROGRAM" title="Program not found" sub="That program does not exist. Go back to Workouts to see all twelve programs." />
        <Link className="btn primary" to="/app/workouts">See all programs</Link>
      </div>
    );
  }

  const prog = state ? programProgress(program, state) : null;
  const chosenDifficulty = prog ? prog.difficulty : selected;
  const diff = DIFFICULTIES[chosenDifficulty] || DIFFICULTIES.standard;
  const criteria = completionCriteria(program, chosenDifficulty);
  const rec = programRecommendation(program, state, derived.skillStats);
  const locked = !!(state && (state.baseline || state.final || (state.completedSessions || []).length));
  const activeHere = active && active.programId === programId;

  const enroll = () => {
    setError('');
    const err = enrollProgram(programId, selected);
    if (err) setError(err);
  };

  const pickDifficulty = (key) => {
    setError('');
    if (!state) { setSelected(key); return; }
    if (locked) { setError('Reset the program before you change its level.'); return; }
    const err = setProgramDifficulty(programId, key);
    if (err) setError(err);
  };

  const beginSession = (index) => {
    setError('');
    const err = startProgramSession(programId, index);
    if (err) { setError(err); return; }
    nav('/app/workout');
  };

  const beginAssessment = (phase) => {
    setError('');
    const err = startProgramAssessment(programId, phase);
    if (err) { setError(err); return; }
    nav('/app/workout');
  };

  const reset = () => {
    if (!window.confirm('Reset this program? Its sessions and assessments will be cleared. Your game history and stats stay.')) return;
    setError('');
    resetProgram(programId);
  };

  const discardHere = () => {
    if (!window.confirm('Discard the unfinished session? Finished exercises stay in your history.')) return;
    discardWorkout();
  };

  let comparison = null;
  if (state && state.baseline && state.final) {
    const rows = state.baseline.games.map((b) => {
      const f = state.final.games.find((x) => x.slug === b.slug);
      return { name: b.name, before: b.accuracy, after: f ? f.accuracy : null };
    });
    const overallDelta = Math.round((state.final.accuracy - state.baseline.accuracy) * 100);
    comparison = { rows, overallDelta };
  }

  const baselineDone = !!(state && state.baseline);
  const sessionsDone = !!(prog && prog.completedCount >= prog.required);
  const finalDone = !!(state && state.final);

  return (
    <div className="page">
      <Link to="/app/workouts" className="backlink">← All programs</Link>
      <Head kicker="TRAINING PROGRAM" title={program.name} sub={program.tagline} />
      {error && <div className="error" role="alert">{error}</div>}

      <div className="card">
        <h2>Objective</h2>
        <p className="muted">{program.objective}</p>
        <div className="row gap wrap">
          {program.skills.map((s) => <span key={s} className="tag soft">{SKILL_MAP[s] ? SKILL_MAP[s].name : s}</span>)}
          <span className="pill">{program.weeks} weeks</span>
          <span className="pill">{program.sessionsPerWeek} sessions a week</span>
          <span className="pill">{diff.label} level</span>
        </div>
      </div>

      {!premiumOnly && (
      <div className="card">
        <div className="cardhead"><h2>Difficulty level</h2><span className="muted small">{state ? 'Saved with your program' : 'Choose before you enroll'}</span></div>
        <div className="row gap wrap">
          {DIFFICULTY_KEYS.map((key) => (
            <button
              key={key}
              type="button"
              className={'btn ' + (chosenDifficulty === key ? 'primary' : 'ghost')}
              disabled={state ? locked : false}
              onClick={() => pickDifficulty(key)}
            >
              {DIFFICULTIES[key].label} · level {DIFFICULTIES[key].baseLevel} · {DIFFICULTIES[key].sessionsRequired} sessions
            </button>
          ))}
        </div>
        <p className="muted small" style={{ marginTop: 8 }}>{diff.desc}</p>
        {state && locked && <p className="muted small">Level is locked while this program has progress. Use Reset program below to start it again at another level.</p>}
      </div>
      )}

      {activeHere && (
        <div className="notice" role="status">
          <div className="row between wrap">
            <div>
              <b>Unfinished session:</b> {active.title} · {active.steps.filter((s) => s.status === 'done').length} of {active.steps.length} exercises done.
              <div className="small muted">Saved on your account. Resume it here or on another device.</div>
            </div>
            <div className="row gap wrap">
              <Link className="btn primary sm" to="/app/workout">Resume</Link>
              <button className="btn ghost sm" type="button" onClick={discardHere}>Discard</button>
            </div>
          </div>
        </div>
      )}

      {!state ? (
        <div className="card">
          {premiumOnly ? (
            <>
              <div className="row between wrap"><h2>This program is part of Premium</h2><span className="pill">Premium</span></div>
              <p className="muted">Free accounts can use Memory Foundations and Focus Reset. Premium unlocks all 12 programs, including {program.name}, with every assessment and before/after comparison.</p>
              <div className="row gap wrap"><Link className="btn primary" to="/premium">See Premium</Link><Link className="btn ghost" to="/app/workouts">Back to Workouts</Link></div>
              <p className="muted small" style={{ marginTop: 10 }}>Card payments are not open yet. Premium is switched on by the WIASTRO team for selected accounts.</p>
            </>
          ) : (
            <>
              <h2>How this program works</h2>
              <ol className="howlist">
                <li>Take the <b>initial assessment</b>: {program.assessment.pre.length} short drills at level {diff.baseLevel}. It sets your starting score.</li>
                <li>Complete <b>{diff.sessionsRequired} scheduled sessions</b>, one at a time. Each session runs {program.perSession} exercises at your program level, and the level rises as you go.</li>
                <li>Take the <b>final assessment</b>: the same {program.assessment.pre.length} drills at the same level, so the before-and-after comparison is fair.</li>
                <li>See your real scores side by side, plus a suggested next step.</li>
              </ol>
              <p className="muted small">{program.assessment.description} The assessment results belong to this program and do not change your normal game statistics.</p>
              <button className="btn primary" type="button" onClick={enroll}>Enroll in {program.name} ({diff.label})</button>
            </>
          )}
        </div>
      ) : (
        <>
          <div className="card">
            <div className="cardhead">
              <h2>Your progress</h2>
              {prog.completed ? <span className="pill">Completed{state.completedAt ? ` · ${fmt(state.completedAt)}` : ''}</span> : <span className="pill">{prog.completedCount} of {prog.required} sessions</span>}
            </div>
            <ProgressBar value={prog.percent} />
            <p className="muted small">{diff.label} level · started {fmt(state.enrolledAt)} · {prog.completedCount} of {prog.required} sessions done.</p>
            <h3>Completion criteria</h3>
            {criteria.map((c) => {
              const done = c.key === 'baseline' ? baselineDone : c.key === 'sessions' ? sessionsDone : finalDone;
              return (
                <div key={c.key} className="historyrow">
                  <span>{c.label}</span>
                  <span className="pill">{done ? 'Done' : 'Not yet'}</span>
                </div>
              );
            })}
          </div>

          <div className="twocol">
            <div className="card">
              <div className="cardhead"><h2>Initial assessment</h2><span className="pill">{baselineDone ? pct(state.baseline.accuracy) : 'Not taken'}</span></div>
              <p className="muted small">{program.assessment.description}</p>
              {baselineDone ? (
                <>
                  <p className="muted small">{fmt(state.baseline.date)} · {state.baseline.score} points · {state.baseline.correct} of {state.baseline.total} correct.</p>
                  {state.baseline.games.map((g, i) => (
                    <div key={i} className="historyrow"><span>{g.name}</span><span className="muted small">{g.correct} of {g.total}</span><strong>{pct(g.accuracy)}</strong></div>
                  ))}
                </>
              ) : (
                <button className="btn primary" type="button" onClick={() => beginAssessment('pre')}>Start initial assessment</button>
              )}
            </div>

            <div className="card">
              <div className="cardhead"><h2>Final assessment</h2><span className="pill">{finalDone ? pct(state.final.accuracy) : prog.finalUnlocked ? 'Unlocked' : 'Locked'}</span></div>
              {finalDone ? (
                <>
                  <p className="muted small">{fmt(state.final.date)} · {state.final.score} points · {state.final.correct} of {state.final.total} correct.</p>
                  {state.final.games.map((g, i) => (
                    <div key={i} className="historyrow"><span>{g.name}</span><span className="muted small">{g.correct} of {g.total}</span><strong>{pct(g.accuracy)}</strong></div>
                  ))}
                </>
              ) : prog.finalUnlocked ? (
                <>
                  <p className="muted small">All {prog.required} sessions are done. Take the same {program.assessment.post.length} drills at level {diff.baseLevel} to finish the program.</p>
                  <button className="btn primary" type="button" onClick={() => beginAssessment('post')}>Start final assessment</button>
                </>
              ) : (
                <p className="muted small">Finish the initial assessment and all {prog.required} scheduled sessions to unlock the final assessment. {prog.completedCount} of {prog.required} sessions done.</p>
              )}
            </div>
          </div>

          {comparison && (
            <div className="card">
              <div className="cardhead"><h2>Before and after</h2><span className="pill">{comparison.overallDelta >= 0 ? '+' : ''}{comparison.overallDelta} points accuracy</span></div>
              <table className="table">
                <thead><tr><th>EXERCISE</th><th>INITIAL</th><th>FINAL</th><th>CHANGE</th></tr></thead>
                <tbody>
                  {comparison.rows.map((row, i) => {
                    const d = row.after === null ? null : Math.round((row.after - row.before) * 100);
                    return (
                      <tr key={i}>
                        <td><b>{row.name}</b></td>
                        <td>{pct(row.before)}</td>
                        <td>{row.after === null ? '—' : pct(row.after)}</td>
                        <td>{d === null ? '—' : `${d >= 0 ? '+' : ''}${d} points`}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="muted small" style={{ marginTop: 8 }}>
                Overall accuracy: {pct(state.baseline.accuracy)} at the start, {pct(state.final.accuracy)} at the end. Both assessments use the same exercises and the same level.
              </p>
            </div>
          )}

          <div className="card">
            <div className="cardhead"><h2>Recommendation</h2><span className="tag soft">From your results</span></div>
            <p className="muted">{rec}</p>
          </div>

          <div className="card">
            <div className="cardhead"><h2>Schedule</h2><span className="muted small">{prog.required} sessions at {diff.label} level</span></div>
            <p className="muted small">Sessions run in order. Each one is about {program.perSession} exercises and takes a few minutes. Leave at any time; your place is saved.</p>
            {program.sessions.slice(0, prog.required).map((session, i) => {
              const done = prog.completedSessions.includes(i);
              const isNext = !done && prog.nextSession === i && baselineDone && !prog.completed;
              return (
                <div key={i} className="historyrow">
                  <span>
                    <strong>{session.title}</strong>
                    <div className="muted small">{session.steps.map((s) => s.name).join(' · ')}</div>
                  </span>
                  <span className="row gap wrap">
                    {done ? <span className="pill">Done</span> : isNext ? <button className="btn primary sm" type="button" onClick={() => beginSession(i)}>Start session</button> : <span className="pill">{baselineDone ? 'Locked' : 'Assessment first'}</span>}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="row gap wrap">
            <button className="btn ghost sm" type="button" onClick={reset}>Reset program</button>
            <span className="muted small">Reset clears this program's sessions and assessments. Your game history and stats stay.</span>
          </div>
        </>
      )}
    </div>
  );
}
