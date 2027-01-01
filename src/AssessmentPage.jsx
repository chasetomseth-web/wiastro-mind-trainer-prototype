import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from './store.jsx';
import { ENGINES, START_LEVEL } from './games.jsx';
import { SKILL_MAP, GAME_MAP } from './data.js';
import {
  ASSESSMENT_DISCLAIMER, ASSESSMENT_MODES, ASSESSMENT_SKILL_EXERCISES, REASSESS_AFTER_DAYS,
  buildAssessmentSteps, summarizeSkillAssessment, assessmentHistory, previousAssessmentFor,
  compareSkillAssessments, skillAssessmentStatus, startingProfile, formatMs, formatSeconds,
} from './skillAssessments.js';

const pct = (x) => `${Math.round((x || 0) * 100)}%`;

function deltaText(pts) {
  if (pts === null || pts === undefined) return '—';
  if (pts > 0) return `+${pts} pts`;
  if (pts < 0) return `${pts} pts`;
  return 'Same';
}

function msDeltaText(delta) {
  if (delta === null || delta === undefined) return '—';
  if (delta < 0) return `${Math.abs(delta)} ms faster`;
  if (delta > 0) return `${delta} ms slower`;
  return 'Same speed';
}

export function SkillAssessmentPage() {
  const { data, recordSkillAssessment, setFocus, noteRecentItem } = useApp();
  const saved = data.skillAssessments || [];
  const history = assessmentHistory(saved);
  const [view, setView] = useState(history.length ? 'results' : 'intro');
  const [selectedId, setSelectedId] = useState(history[0] ? history[0].id : null);
  const [mode, setMode] = useState('short');
  const [steps, setSteps] = useState(null);
  const [index, setIndex] = useState(0);
  const [drills, setDrills] = useState([]);
  const [runStart, setRunStart] = useState(0);
  const [stepStart, setStepStart] = useState(0);
  const [message, setMessage] = useState('');
  const [focusSaved, setFocusSaved] = useState(false);

  const current = history.find((r) => r.id === selectedId) || history[0] || null;
  const previous = current ? previousAssessmentFor(history, current) : null;
  const cmp = current ? compareSkillAssessments(current, previous) : null;
  const profile = current ? startingProfile(current) : null;
  const status = skillAssessmentStatus(history, new Date());
  const deltaBySkill = new Map((cmp && cmp.skills ? cmp.skills : []).map((s) => [s.skill, s]));

  const startCheck = (m) => {
    const plan = buildAssessmentSteps(m);
    setMode(m);
    setSteps(plan);
    setIndex(0);
    setDrills([]);
    const now = Date.now();
    setRunStart(now);
    setStepStart(now);
    setMessage('');
    setFocusSaved(false);
    setView('running');
  };

  const exitCheck = () => {
    setSteps(null);
    setIndex(0);
    setDrills([]);
    setMessage('You left the check before it finished. Nothing was saved.');
    setView(history.length ? 'results' : 'intro');
  };

  const handleFinish = (res) => {
    if (!steps) return;
    const step = steps[index];
    const doneAt = Date.now();
    const seconds = Math.max(1, Math.round((doneAt - stepStart) / 1000));
    const rawMedian = Number(res.medianMs);
    // Some engines do not report per-answer reaction time (for example memory match).
    // For those, use the measured task time divided by trials and mark the source.
    const medianMs = rawMedian > 0 ? Math.round(rawMedian) : Math.max(1, Math.round((doneAt - stepStart) / Math.max(1, Number(res.total) || 1)));
    const drill = {
      slug: step.slug,
      skill: step.skill,
      total: res.total,
      correct: res.correct,
      accuracy: res.accuracy,
      score: res.score,
      medianMs,
      timingSource: rawMedian > 0 ? 'response' : 'task-average',
      finalLevel: res.finalLevel,
      seconds,
    };
    const next = [...drills, drill];
    if (next.length === steps.length) {
      try {
        const completedAt = new Date(doneAt).toISOString();
        const preview = summarizeSkillAssessment({ mode, startedAt: new Date(runStart).toISOString(), completedAt, drills: next });
        const savedRecord = recordSkillAssessment({
          id: preview.id,
          mode,
          startedAt: new Date(runStart).toISOString(),
          completedAt,
          drills: next,
        });
        setSelectedId(savedRecord.id);
        setFocusSaved(false);
        setMessage('');
        setSteps(null);
        setView('results');
      } catch (e) {
        setMessage('The check could not be saved. Please try again. No partial result was kept.');
        setSteps(null);
        setView('intro');
      }
      return;
    }
    setDrills(next);
    setIndex(index + 1);
    setStepStart(Date.now());
  };

  const applyFocus = () => {
    if (!profile || !profile.focusIds.length) return;
    setFocus(profile.focusIds);
    setFocusSaved(true);
  };

  if (view === 'running' && steps && steps[index]) {
    const step = steps[index];
    const Engine = ENGINES[step.engine];
    const progress = Math.round((index / steps.length) * 100);
    return (
      <div className="page">
        <div className="card">
          <div className="cardhead">
            <div>
              <div className="kicker">12-SKILL CHECK · {ASSESSMENT_MODES[mode].label.toUpperCase()}</div>
              <h1 style={{ margin: '4px 0' }}>{step.name}</h1>
            </div>
            <span className="pill">{index + 1} of {steps.length}</span>
          </div>
          <p className="muted small" style={{ marginTop: 0 }}>
            Skill: <strong>{step.skillName}</strong>. Same fixed level ({START_LEVEL}) for everyone. Answer at your normal pace.
          </p>
          <div className="assessbar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={progress} aria-label="Check progress">
            <span style={{ width: `${progress}%` }} />
          </div>
          {Engine ? (
            <div className="gamepage assessment-engine" data-engine={step.engine} data-skill={step.skill}>
              <Engine key={`${runStart}-${step.index}`} game={GAME_MAP[step.slug]} level={step.level} onFinish={handleFinish} recent={data.antiRepetition} onRecent={noteRecentItem} />
            </div>
          ) : (
            <p className="muted">This exercise is not ready. Exit and try again.</p>
          )}
          <div className="row between wrap" style={{ marginTop: 14 }}>
            <p className="muted small" style={{ margin: 0 }}>In-app performance check only. Not a clinical test or an IQ test.</p>
            <button className="btn ghost sm" onClick={exitCheck}>Exit check</button>
          </div>
        </div>
      </div>
    );
  }

  if (view === 'intro') {
    return (
      <div className="page">
        <Link to="/app/analytics" className="backlink">← Back to Analytics</Link>
        <div className="pagehead">
          <div className="kicker">IN-APP PRACTICE CHECK</div>
          <h1>12-skill practice check</h1>
          <p className="lead">Get an in-app practice result across all 12 skills today. Pick a short or an extended check. Both use the same setup for every user. This is practice feedback, not a clinical assessment or a standardized test.</p>
        </div>
        {message && <div className="card" role="status"><p style={{ margin: 0 }}>{message}</p></div>}
        <div className="card notice" role="note">
          <h2>What this is — and what it is not</h2>
          <p style={{ marginTop: 0 }}>{ASSESSMENT_DISCLAIMER}</p>
          <p className="muted small" style={{ marginBottom: 0 }}>
            You get accuracy and response time for each skill, a starting focus for training, and comparisons with your earlier checks.
            A check takes {ASSESSMENT_MODES.short.count} exercises (short) or {ASSESSMENT_MODES.extended.count} exercises (extended).
            Suggested retake interval: {REASSESS_AFTER_DAYS} days. You can stop at any time; only a finished check is saved.
          </p>
        </div>
        <div className="grid cols2 assessmodes">
          {Object.values(ASSESSMENT_MODES).map((m) => (
            <div className="card" key={m.id}>
              <div className="cardhead"><h2>{m.name}</h2><span className="pill">{m.count} exercises</span></div>
              <p className="muted">{m.description}</p>
              <p className="muted small">All 12 skills · level {START_LEVEL} for every exercise · accuracy and response time per skill.</p>
              <button className="btn primary" onClick={() => startCheck(m.id)}>Start {m.name.toLowerCase()}</button>
            </div>
          ))}
        </div>
        <div className="card">
          <div className="cardhead"><h2>Skills covered</h2><span className="muted small">The short check uses the first exercise for each skill.</span></div>
          <div className="assesslist">
            {ASSESSMENT_SKILL_EXERCISES.map((entry) => (
              <div className="historyrow" key={entry.skill}>
                <span>
                  <strong>{SKILL_MAP[entry.skill]?.name || entry.skill}</strong>
                  <div className="muted small">{entry.exercises.join(' · ')}</div>
                </span>
              </div>
            ))}
          </div>
        </div>
        {history.length > 0 && (
          <div className="card">
            <div className="cardhead"><h2>Earlier checks</h2></div>
            <HistoryList history={history} selectedId={current ? current.id : null} onSelect={(id) => { setSelectedId(id); setView('results'); }} />
          </div>
        )}
      </div>
    );
  }

  if (!current) {
    return (
      <div className="page">
        <div className="card">
          <p className="muted">No check is selected.</p>
          <button className="btn primary" onClick={() => setView('intro')}>Take a check</button>
        </div>
      </div>
    );
  }

  const o = current.overall;
  const oc = cmp && cmp.overall;
  return (
    <div className="page">
      <Link to="/app/analytics" className="backlink">← Back to Analytics</Link>
      <div className="pagehead">
        <div className="kicker">IN-APP PRACTICE RESULT</div>
        <h1>Your 12-skill practice result</h1>
        <p className="lead">Saved {new Date(current.completedAt).toLocaleString()} · {current.modeName} · {current.drills.length} exercises · {formatSeconds(current.seconds)} total.</p>
      </div>
      {message && <div className="card" role="status"><p style={{ margin: 0 }}>{message}</p></div>}
      <div className="card notice" role="note">
        <p style={{ margin: 0 }}>{ASSESSMENT_DISCLAIMER}</p>
      </div>

      <div className="statgrid three">
        <div className="stat"><span>OVERALL ACCURACY</span><b>{pct(o.accuracy)}</b><em>{o.correct} of {o.total} correct{oc ? ` · ${deltaText(oc.accuracyDeltaPts)} vs previous` : ''}</em></div>
        <div className="stat"><span>RESPONSE TIME</span><b>{formatMs(o.medianMs)}</b><em>Median per answer{oc ? ` · ${msDeltaText(oc.msDelta)}` : ''}</em></div>
        <div className="stat"><span>NEXT SUGGESTED CHECK</span><b>{status.due ? 'Due now' : status.nextDate || '—'}</b><em>{status.note}</em></div>
      </div>

      <div className="card">
        <div className="cardhead">
          <h2>Practice results by skill</h2>
          <span className="muted small">Accuracy · median response time{previous ? ` · compared with ${previous.mode} check on ${new Date(previous.completedAt).toLocaleDateString()}` : ''}</span>
        </div>
        <div className="assessrow assesshead">
          <span>Skill</span><span>Accuracy</span><span>Response time</span><span>Change</span>
        </div>
        {current.skills.map((s) => {
          const d = deltaBySkill.get(s.skill);
          return (
            <div className="assessrow" key={s.skill}>
              <span><strong>{s.skillName}</strong><div className="muted small">{s.correct} of {s.total} correct · {s.drills} exercise{s.drills === 1 ? '' : 's'}</div></span>
              <span><strong>{pct(s.accuracy)}</strong><div className="assessbar small"><span style={{ width: `${Math.round(s.accuracy * 100)}%` }} /></div></span>
              <span><strong>{formatMs(s.medianMs)}</strong></span>
              <span className="muted small">{d && d.prevAccuracy !== null ? `${deltaText(d.accuracyDeltaPts)} · ${msDeltaText(d.msDelta)}` : 'First result'}</span>
            </div>
          );
        })}
        {previous && !cmp.sameMode && <p className="muted small">The previous check used a different {cmp.sameMode ? '' : 'mode'} ({previous.mode}), so compare changes with care.</p>}
      </div>

      <div className="card">
        <div className="cardhead"><h2>Your starting in-app practice profile</h2></div>
        <p className="muted">{profile.summary}</p>
        <div className="row gap wrap">
          {profile.strengths.map((s) => <span className="pill" key={s.skill}>Higher practice score today: {s.skillName} ({pct(s.accuracy)})</span>)}
          {profile.focus.map((s) => <span className="pill" key={s.skill}>Starting focus: {s.skillName} ({pct(s.accuracy)})</span>)}
        </div>
        <h3>Suggested next exercises</h3>
        {profile.tips.map((t) => (
          <div className="historyrow" key={t.skill}>
            <span><Link to={`/app/games/${t.slug}`}><strong>{t.gameName}</strong></Link><div className="muted small">{t.reason}</div></span>
            <span className="pill">Practice</span>
          </div>
        ))}
        <div className="row gap wrap" style={{ marginTop: 12 }}>
          <button className="btn primary" onClick={applyFocus} disabled={focusSaved}>{focusSaved ? 'Focus areas saved' : 'Use weakest two as my focus'}</button>
          <Link className="btn ghost" to="/app/workouts">Start my next workout</Link>
          <Link className="btn ghost" to="/app/analytics">See Analytics</Link>
          <button className="btn ghost" onClick={() => setView('intro')}>Take a new check</button>
        </div>
        {focusSaved && <p className="muted small">Your focus areas now guide your daily workout. Change them any time on the Personalize page.</p>}
      </div>

      {history.length > 1 && (
        <div className="card">
          <div className="cardhead"><h2>Past checks</h2><span className="muted small">Select a check to see its results and comparison.</span></div>
          <HistoryList history={history} selectedId={current.id} onSelect={(id) => { setSelectedId(id); setFocusSaved(false); }} />
        </div>
      )}
    </div>
  );
}

function HistoryList({ history, selectedId, onSelect }) {
  return (
    <div>
      {history.map((r) => (
        <button
          type="button"
          key={r.id}
          className={`historyrow assesspick${r.id === selectedId ? ' active' : ''}`}
          onClick={() => onSelect(r.id)}
          aria-pressed={r.id === selectedId}
        >
          <span>
            <strong>{new Date(r.completedAt).toLocaleString()}</strong>
            <div className="muted small">{r.modeName} · {r.drills.length} exercises · {formatSeconds(r.seconds)}</div>
          </span>
          <span className="pill">{pct(r.overall.accuracy)} · {formatMs(r.overall.medianMs)}</span>
        </button>
      ))}
    </div>
  );
}
