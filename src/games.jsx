import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QUIZ_BANK } from './data.js';

/* ================= Scoring rules =================
   Every correct answer scores 10 points + 2 per difficulty level.
   Game levels run from 1 to 10. Every player starts at level 3.
   Two correct answers in a row move the game level up one.
   A wrong answer resets the streak but keeps the current level.
   These game points do not raise the Player Level on Home. */
export const START_LEVEL = 3;
export const MAX_LEVEL = 10;
export const SESSION_TRIALS = 12;
export const pointsForLevel = (level) => 10 + 2 * level;
const clampLevel = (l) => Math.min(MAX_LEVEL, Math.max(1, Number(l) || START_LEVEL));

function createScorer(startLevel) {
  const st = { level: clampLevel(startLevel), maxLevel: clampLevel(startLevel), streak: 0, points: 0, correct: 0, total: 0 };
  return {
    state: st,
    record(ok) {
      st.total += 1;
      if (ok) {
        st.correct += 1;
        st.points += pointsForLevel(st.level);
        st.streak += 1;
        if (st.streak >= 2 && st.level < MAX_LEVEL) {
          st.level += 1;
          st.maxLevel = st.level;
          st.streak = 0;
        }
      } else {
        st.streak = 0;
      }
      return ok;
    },
  };
}

function useScorer(level) {
  const ref = useRef(null);
  if (!ref.current) ref.current = createScorer(level);
  const [hud, setHud] = useState({ level: ref.current.state.level, points: 0, streak: 0 });
  const record = (ok) => {
    ref.current.record(ok);
    const s = ref.current.state;
    setHud({ level: s.level, points: s.points, streak: s.streak });
    return ok;
  };
  return { scorer: ref.current, record, hud };
}

export const shuffle = (arr) => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const rnd = (n) => Math.floor(Math.random() * n);
const pick = (arr) => arr[rnd(arr.length)];
const uniq = (arr) => arr.filter((v, i) => arr.indexOf(v) === i);
const median = (arr) => {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

const finish = (onFinish, scorer, times, minutes, extra) => {
  const st = scorer.state;
  onFinish({
    correct: st.correct,
    total: st.total,
    accuracy: st.total ? st.correct / st.total : 0,
    score: st.points,
    level: st.maxLevel,
    finalLevel: st.level,
    medianMs: times && times.length ? Math.round(median(times)) : 0,
    minutes: minutes || 2,
    ...(extra || {}),
  });
};

function useMeasure() {
  const ref = useRef(0);
  return {
    reset: () => { ref.current = performance.now(); },
    lap: () => { const t = performance.now() - ref.current; ref.current = performance.now(); return t; },
  };
}

function Hud({ hud }) {
  return <span className="hudpill">Level {hud.level} · {hud.points} pts</span>;
}

function Shape({ shape, color, size = 48 }) {
  const style = { background: color.c, width: size, height: size };
  if (shape === 'circle') return <span className="shape circle" style={style} />;
  if (shape === 'square') return <span className="shape square" style={style} />;
  if (shape === 'triangle') return <span className="shape triangle" style={{ borderBottomColor: color.c, borderLeftWidth: size * 0.58, borderRightWidth: size * 0.58, borderBottomWidth: size }} />;
  return <span className="shape diamond" style={style} />;
}

/* ================= 1. Sequence recall (5 exercises) ================= */
function SequenceEngine({ game, level, onFinish }) {
  const isNum = game.slug === 'number-recall';
  const isLetter = game.slug === 'letter-recall';
  const startLen = Math.min(7, 3 + Math.min(3, Math.floor((level - 1) / 2)));
  const totalRuns = 8;
  const labels = isNum ? ['1', '2', '3', '4', '5', '6', '7', '8', '9'] : isLetter ? 'ABCDEFGHI'.split('') : Array.from({ length: 9 }, () => '');
  const [runNo, setRunNo] = useState(0);
  const [runLen, setRunLen] = useState(startLen);
  const [bestRun, setBestRun] = useState(0);
  const [phase, setPhase] = useState('show');
  const [seq, setSeq] = useState([]);
  const [active, setActive] = useState(-1);
  const [input, setInput] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const bestRef = useRef(0);
  const m = useMeasure();

  useEffect(() => {
    const s = Array.from({ length: runLen }, () => rnd(9));
    setSeq(s);
    setInput([]);
    setFeedback(null);
    setPhase('show');
    let k = 0;
    const timers = [];
    const step = () => {
      if (k > 0) setActive(-1);
      if (k >= s.length) {
        timers.push(setTimeout(() => { m.reset(); setPhase('input'); }, 320));
        return;
      }
      const idx = s[k];
      timers.push(setTimeout(() => { setActive(idx); k += 1; timers.push(setTimeout(step, 560)); }, 380));
    };
    step();
    return () => timers.forEach(clearTimeout);
  }, [runNo]);

  const nextRun = () => {
    if (runNo + 1 >= totalRuns) {
      const st = scorer.state;
      finish(onFinish, scorer, timesRef.current, 3, { score: bestRef.current * pointsForLevel(st.maxLevel) });
    } else {
      setRunNo(runNo + 1);
    }
  };

  const tap = (i) => {
    if (phase !== 'input') return;
    const next = [...input, i];
    setInput(next);
    setActive(i);
    setTimeout(() => setActive(-1), 160);
    const target = seq;
    if (next.length >= target.length) {
      const ok = next.every((v, idx) => v === target[idx]);
      record(ok);
      timesRef.current.push(m.lap());
      setPhase('feedback');
      if (ok) {
        const run = Math.max(bestRef.current, target.length);
        bestRef.current = run;
        setBestRun(run);
        setRunLen(Math.min(9, runLen + 1));
        setFeedback(`Correct — longest run: ${run} tiles`);
      } else {
        setRunLen(Math.max(2, runLen - 1));
        setFeedback('Not quite — the next run is one tile shorter');
      }
      setActive(-1);
      setTimeout(nextRun, 700);
    } else if (next.some((v, idx) => v !== target[idx])) {
      record(false);
      timesRef.current.push(m.lap());
      setPhase('feedback');
      setRunLen(Math.max(2, runLen - 1));
      setFeedback('Wrong tile — the next run is one tile shorter');
      setActive(-1);
      setTimeout(nextRun, 750);
    }
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Run {runNo + 1} of {totalRuns} · Longest {bestRun} tiles</span><Hud hud={hud} /><span>{phase === 'show' ? `Watch ${runLen} tiles…` : phase === 'input' ? 'Tap them in the same order' : feedback}</span></div>
      <div className="seqgrid">
        {labels.map((lab, i) => (
          <button key={i} className={'seqtile' + (active === i ? ' active' : '')} onClick={() => tap(i)} disabled={phase !== 'input'} aria-label={lab ? 'Tile ' + lab : 'Tile ' + (i + 1)}>
            {lab || (active === i ? '●' : '')}
          </button>
        ))}
      </div>
    </div>
  );
}

/* ================= 2. N-back (3 exercises) ================= */
function NBackEngine({ game, level, onFinish }) {
  const n = level >= 6 ? 3 : 2;
  const total = SESSION_TRIALS;
  const letters = useMemo(() => 'BDFHKLNPRTVX'.split(''), []);
  const [stream] = useState(() => Array.from({ length: total }, () => pick(letters)));
  const [step, setStep] = useState(0);
  const [responded, setResponded] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();
  const respondedRef = useRef(false);
  const caughtRef = useRef(0);

  useEffect(() => {
    if (step >= total) { finish(onFinish, scorer, timesRef.current, 2, { score: caughtRef.current * pointsForLevel(scorer.state.maxLevel) }); return; }
    respondedRef.current = false;
    setResponded(false);
    setFeedback(null);
    m.reset();
    const t = setTimeout(() => {
      const isMatch = step >= n && stream[step] === stream[step - n];
      const ok = respondedRef.current === isMatch;
      if (isMatch && respondedRef.current) caughtRef.current += 1;
      record(ok);
      timesRef.current.push(m.lap());
      setFeedback(isMatch ? (respondedRef.current ? 'Correct match' : 'You missed a match') : (respondedRef.current ? 'False alarm' : 'Correct, no match'));
      const t2 = setTimeout(() => setStep((s) => s + 1), 480);
      return () => clearTimeout(t2);
    }, 1400);
    return () => clearTimeout(t);
  }, [step]);

  const match = () => {
    if (respondedRef.current) return;
    respondedRef.current = true;
    setResponded(true);
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Step {Math.min(step + 1, total)} of {total}</span><Hud hud={hud} /><span>Tap MATCH when the letter repeats {n} steps back (N = {n})</span></div>
      {step < total && (
        <>
          <div className="nback-letter">{stream[step]}</div>
          <button className={'btn primary big' + (responded ? ' done' : '')} onClick={match} disabled={responded}>MATCH</button>
          <p className="muted small">{feedback || ' '}</p>
        </>
      )}
    </div>
  );
}

/* ================= 3. Memory matrix (7 exercises) ================= */
// Growing grid: each cleared pattern brings a bigger grid with more dots. Score = patterns completed.
function makeGridRound(gridN, level) {
  const count = Math.min(gridN * gridN - 2, 3 + Math.min(3, Math.floor((level - 1) / 2)) + Math.max(0, gridN - 4));
  return { n: gridN, count };
}
function GridEngine({ game, level, onFinish }) {
  const [round, setRound] = useState(() => makeGridRound(4, level));
  const [patterns, setPatterns] = useState(0);
  const [phase, setPhase] = useState('show');
  const [target, setTarget] = useState([]);
  const [chosen, setChosen] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const patternsRef = useRef(0);
  const m = useMeasure();
  const { n, count } = round;

  useEffect(() => {
    const cells = shuffle(Array.from({ length: n * n }, (_, i) => i)).slice(0, count);
    setTarget(cells);
    setChosen([]);
    setFeedback(null);
    setPhase('show');
    const t1 = setTimeout(() => { m.reset(); setPhase('input'); }, 600 + count * 190);
    return () => clearTimeout(t1);
  }, [round]);

  const finishGrid = () => {
    const st = scorer.state;
    const done = patternsRef.current;
    finish(onFinish, scorer, timesRef.current, 2, {
      score: done * pointsForLevel(st.maxLevel),
      correct: done,
      total: done + 1,
      accuracy: done / (done + 1),
    });
  };

  const tap = (i) => {
    if (phase !== 'input' || chosen.includes(i)) return;
    const next = [...chosen, i];
    setChosen(next);
    const wrong = !target.includes(i);
    if (next.length >= count || wrong) {
      const ok = !wrong && next.every((c) => target.includes(c));
      record(ok);
      timesRef.current.push(m.lap());
      setPhase('feedback');
      if (ok) {
        patternsRef.current += 1;
        setPatterns(patternsRef.current);
        setFeedback('Cleared — the next grid is bigger with more dots');
        const nextN = Math.min(6, n + 1);
        setTimeout(() => {
          if (patternsRef.current >= 8) finishGrid();
          else setRound(makeGridRound(nextN, level));
        }, 650);
      } else {
        setFeedback('Not quite');
        setTimeout(finishGrid, 750);
      }
    }
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Patterns cleared: {patterns}</span><Hud hud={hud} /><span>{phase === 'show' ? 'Memorise the lit cells…' : phase === 'input' ? `Tap all ${count} cells you saw` : feedback}</span></div>
      <div className="cellgrid" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {Array.from({ length: n * n }, (_, i) => {
          const lit = phase === 'show' ? target.includes(i) : phase === 'input' ? chosen.includes(i) : target.includes(i);
          return <button key={i} className={'cell' + (lit ? ' active' : '') + (phase === 'feedback' && !target.includes(i) && chosen.includes(i) ? ' wrong' : '')} onClick={() => tap(i)} disabled={phase !== 'input'} aria-label={'Cell ' + (i + 1)} />;
        })}
      </div>
    </div>
  );
}

/* ================= 4. Memory match (10 exercises) ================= */
// Growing board: each cleared board brings a bigger one. Fewer turns scores higher.
function matchDeck(pool, pairs) {
  return shuffle([...pool.slice(0, pairs), ...pool.slice(0, pairs)].map((face, i) => ({ face, id: i })));
}
function MatchEngine({ game, level, onFinish }) {
  const pool = game.skill === 'long-term-memory' || game.skill === 'social-cognition' ? ['🧠', '📚', '🗺️', '🔑', '🕯️', '🎯', '🌙', '🧩'] : ['🔴', '🔵', '🟢', '🟡', '🟣', '🟠', '⚪', '⚫'];
  const boardsTarget = 3;
  const startPairs = level >= 6 ? 4 : 3;
  const [board, setBoard] = useState(0);
  const [pairs, setPairs] = useState(startPairs);
  const [cards, setCards] = useState(() => matchDeck(pool, startPairs));
  const [flipped, setFlipped] = useState([]);
  const [matched, setMatched] = useState([]);
  const [turns, setTurns] = useState(0);
  const [busy, setBusy] = useState(false);
  const scoreRef = useRef(0);
  const boardRef = useRef(0);
  const turnsRef = useRef(0);
  const { scorer, record, hud } = useScorer(level);

  const startBoard = (pairsCount, boardIdx) => {
    setCards(matchDeck(pool, pairsCount));
    setPairs(pairsCount);
    setFlipped([]);
    setMatched([]);
    setTurns(0);
    turnsRef.current = 0;
    setBusy(false);
    setBoard(boardIdx);
    boardRef.current = boardIdx;
  };

  const flip = (idx) => {
    if (busy || flipped.includes(idx) || matched.includes(idx)) return;
    const next = [...flipped, idx];
    setFlipped(next);
    if (next.length === 2) {
      setBusy(true);
      const isMatch = cards[next[0]].face === cards[next[1]].face;
      setTimeout(() => {
        record(isMatch);
        turnsRef.current += 1;
        setTurns(turnsRef.current);
        let newMatched = matched;
        if (isMatch) { newMatched = [...matched, next[0], next[1]]; setMatched(newMatched); }
        setFlipped([]);
        setBusy(false);
        if (newMatched.length === cards.length) {
          const extra = Math.max(0, turnsRef.current - pairs);
          scoreRef.current += Math.max(0, pairs * pointsForLevel(scorer.state.level) - extra * 4);
          const nextBoard = boardRef.current + 1;
          if (nextBoard >= boardsTarget) {
            finish(onFinish, scorer, [], 3, { score: scoreRef.current });
          } else {
            setTimeout(() => startBoard(Math.min(pool.length, pairs + 1), nextBoard), 650);
          }
        }
      }, isMatch ? 400 : 780);
    }
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Board {board + 1} of {boardsTarget} · Pairs {matched.length / 2} of {pairs}</span><Hud hud={hud} /><span>Turns this board: {turns} · fewer turns scores higher</span></div>
      <div className="matchgrid">
        {cards.map((c, i) => {
          const open = flipped.includes(i) || matched.includes(i);
          return <button key={c.id} className={'matchcard' + (open ? ' open' : '') + (matched.includes(i) ? ' matched' : '')} onClick={() => flip(i)}>{open ? c.face : '?'}</button>;
        })}
      </div>
    </div>
  );
}

/* ================= 5. Target tracker (5 exercises) ================= */
// One continuous block: dots keep moving. A correct click marks a new target straight away. Score = targets caught.
function TrackEngine({ game, level, onFinish }) {
  const totalAttempts = SESSION_TRIALS;
  const dotsCount = 4 + Math.min(3, Math.floor((level - 1) / 2));
  const canvasRef = useRef(null);
  const [phase, setPhase] = useState('run');
  const [msg, setMsg] = useState('Watch the highlighted dot.');
  const [caught, setCaught] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const stateRef = useRef({ dots: [], target: 0, raf: 0, highlightAt: 0 });
  const attemptsRef = useRef(0);
  const caughtRef = useRef(0);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();

  const W = 480, H = 280, R = 16;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const dots = Array.from({ length: dotsCount }, () => ({
      x: 40 + Math.random() * (W - 80), y: 40 + Math.random() * (H - 80),
      vx: (Math.random() - 0.5) * 220 + (Math.random() < 0.5 ? 70 : -70), vy: (Math.random() - 0.5) * 220 + (Math.random() < 0.5 ? 70 : -70),
    }));
    stateRef.current = { dots, target: rnd(dotsCount), raf: 0, highlightAt: performance.now() };
    m.reset();
    let last = performance.now();
    let raf = 0;
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      for (const d of dots) {
        d.x += d.vx * dt; d.y += d.vy * dt;
        if (d.x < R || d.x > W - R) { d.vx *= -1; d.x = Math.max(R, Math.min(W - R, d.x)); }
        if (d.y < R || d.y > H - R) { d.vy *= -1; d.y = Math.max(R, Math.min(H - R, d.y)); }
      }
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ff';
      ctx.fillRect(0, 0, W, H);
      const since = now - stateRef.current.highlightAt;
      dots.forEach((d, i) => {
        ctx.beginPath();
        ctx.arc(d.x, d.y, R, 0, Math.PI * 2);
        ctx.fillStyle = i === stateRef.current.target ? (since < 1000 ? '#f59e0b' : '#6d28d9') : '#a78bfa';
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      });
      raf = requestAnimationFrame(draw);
      stateRef.current.raf = raf;
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, []);

  const onClick = (e) => {
    if (phase !== 'run') return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    const { dots } = stateRef.current;
    let best = -1, bestD = Infinity;
    dots.forEach((d, i) => { const dist = Math.hypot(d.x - x, d.y - y); if (dist < bestD) { bestD = dist; best = i; } });
    const ok = best === stateRef.current.target && bestD < 40;
    record(ok);
    timesRef.current.push(m.lap());
    attemptsRef.current += 1;
    setAttempts(attemptsRef.current);
    if (ok) { caughtRef.current += 1; setCaught(caughtRef.current); }
    if (attemptsRef.current >= totalAttempts) {
      setPhase('done');
      const st = scorer.state;
      setMsg(ok ? 'Caught it — session complete' : 'Session complete');
      finish(onFinish, scorer, timesRef.current, 3, { score: caughtRef.current * pointsForLevel(st.maxLevel) });
      return;
    }
    let next = rnd(dots.length);
    if (next === stateRef.current.target && dots.length > 1) next = (next + 1) % dots.length;
    stateRef.current.target = next;
    stateRef.current.highlightAt = performance.now();
    m.reset();
    setMsg(ok ? 'Caught it — new target marked. Follow it.' : 'Missed — new target marked. Follow it.');
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Targets caught: {caught} · Attempts {attempts} of {totalAttempts}</span><Hud hud={hud} /><span>{msg}</span></div>
      <canvas ref={canvasRef} width={W} height={H} className="trackcanvas" onClick={onClick} />
    </div>
  );
}

/* ================= 6. Go / no-go (5 exercises) ================= */
function GoNoGoEngine({ game, level, onFinish }) {
  const total = SESSION_TRIALS;
  const [trial, setTrial] = useState(0);
  const [stim, setStim] = useState(null);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const respondedRef = useRef(false);
  const penaltyRef = useRef(0);
  const m = useMeasure();

  useEffect(() => {
    if (trial >= total) return;
    const go = Math.random() < 0.65;
    respondedRef.current = false;
    setStim({ go });
    setFeedback(null);
    m.reset();
    const t = setTimeout(() => {
      const ok = go ? respondedRef.current : !respondedRef.current;
      const falseStart = !go && respondedRef.current;
      // A false start costs more than a missed GO or a slow correct tap.
      if (falseStart) penaltyRef.current += pointsForLevel(scorer.state.level);
      record(ok);
      timesRef.current.push(m.lap());
      setFeedback(go ? (respondedRef.current ? 'GO — correct' : 'You missed a GO') : (falseStart ? 'False start — that costs points' : 'Held back — correct'));
      setTimeout(() => {
        if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 2, { score: Math.max(0, scorer.state.points - penaltyRef.current) });
        else setTrial((x) => x + 1);
      }, 380);
    }, 800);
    return () => clearTimeout(t);
  }, [trial]);

  const hit = () => {
    if (!stim || respondedRef.current || trial >= total) return;
    respondedRef.current = true;
    setStim((s) => ({ ...s, tapped: true }));
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Signal {Math.min(trial + 1, total)} of {total}</span><Hud hud={hud} /><span>Tap green circles. Do not tap red squares.</span></div>
      <div className="gonogo-area" onClick={hit}>
        {stim && (stim.go ? <div className={'gostim go' + (stim.tapped ? ' tapped' : '')}>GO</div> : <div className={'gostim nogo' + (stim.tapped ? ' tapped' : '')}>STOP</div>)}
      </div>
      <p className="muted small center">{feedback || 'Tap the shape or press Space'}</p>
    </div>
  );
}

/* ================= 7. Stroop (2 exercises) ================= */
const STROOP_COLORS = [
  { n: 'Red', c: '#ef4444' }, { n: 'Blue', c: '#3b82f6' }, { n: 'Green', c: '#22c55e' }, { n: 'Yellow', c: '#eab308' },
];
function StroopEngine({ game, level, onFinish }) {
  const total = SESSION_TRIALS;
  const makeTrial = () => {
    const ink = pick(STROOP_COLORS);
    const others = STROOP_COLORS.filter((c) => c.n !== ink.n);
    const word = pick(others);
    // Live wording: always answer with the ink colour, never the word.
    return { ink, word, rule: 'ink' };
  };
  const [trial, setTrial] = useState(0);
  const [round, setRound] = useState(makeTrial);
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const scoreRef = useRef(0);
  const m = useMeasure();

  useEffect(() => { m.reset(); }, [trial]);

  const choose = (name) => {
    if (picked !== -1) return;
    setPicked(name);
    const answer = round.rule === 'ink' ? round.ink.n : round.word.n;
    const ok = name === answer;
    const lvl = scorer.state.level;
    record(ok);
    const ms = m.lap();
    timesRef.current.push(ms);
    if (ok) scoreRef.current += pointsForLevel(lvl) + (ms < 1500 ? 4 : ms < 3000 ? 2 : 0);
    setFeedback(ok ? 'Correct' : `Not quite — the answer was ${answer}`);
    setTimeout(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 2, { score: scoreRef.current });
      else {
        setRound(makeTrial());
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 620);
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Trial {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || 'Do not read the word — follow the rule'}</span></div>
      <div className="rulebanner">{round.rule === 'ink' ? <>Choose the <b>INK COLOUR</b></> : <>Choose the <b>WORD</b> (ignore the ink)</>}</div>
      <div className="stroopword" style={{ color: round.ink.c }}>{round.word.n.toUpperCase()}</div>
      <div className="optiongrid four">
        {STROOP_COLORS.map((c) => (
          <button key={c.n} className={'optionbtn' + (picked !== -1 ? ((round.rule === 'ink' ? round.ink.n : round.word.n) === c.n ? ' good' : picked === c.n ? ' bad' : '') : '')} onClick={() => choose(c.n)} disabled={picked !== -1}>{c.n}</button>
        ))}
      </div>
    </div>
  );
}

/* ================= 8. Visual search (5 exercises) ================= */
// Grid grows after every find. Score is time-based: faster finds earn more.
function SearchEngine({ game, level, onFinish }) {
  const total = SESSION_TRIALS;
  const [gridN, setGridN] = useState(4);
  const size = gridN * gridN;
  const pairs = [['●', '○'], ['▲', '△'], ['■', '□'], ['◆', '◇'], ['★', '☆'], ['▼', '▽'], ['B', '8'], ['M', 'W'], ['E', 'F'], ['O', 'Q']];
  const [trial, setTrial] = useState(0);
  const [phase, setPhase] = useState('show');
  const [grid, setGrid] = useState([]);
  const [odd, setOdd] = useState(0);
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const scoreRef = useRef(0);
  const m = useMeasure();

  useEffect(() => {
    const [base, alt] = pick(pairs);
    const oddIdx = rnd(size);
    setOdd(oddIdx);
    setGrid(Array.from({ length: size }, (_, i) => (i === oddIdx ? alt : base)));
    setPicked(-1);
    setFeedback(null);
    setPhase('show');
    m.reset();
  }, [trial, size]);

  const tap = (i) => {
    if (phase !== 'show') return;
    setPicked(i);
    const ok = i === odd;
    const lvl = scorer.state.level;
    record(ok);
    const ms = m.lap();
    timesRef.current.push(ms);
    if (ok) scoreRef.current += pointsForLevel(lvl) + (ms < 2000 ? 4 : ms < 4000 ? 2 : 0);
    setPhase('feedback');
    setFeedback(ok ? `Found it in ${(ms / 1000).toFixed(1)} s` : 'That was not the odd one');
    const nextN = ok ? Math.min(6, gridN + 1) : gridN;
    setTimeout(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 2, { score: scoreRef.current });
      else { setGridN(nextN); setTrial(trial + 1); }
    }, 500);
  };

  const cols = gridN;
  return (
    <div className="engine">
      <div className="trialbar"><span>Round {trial + 1} of {total} · Grid {cols}×{cols}</span><Hud hud={hud} /><span>{feedback || 'Tap the symbol that is different'}</span></div>
      <div className="searchgrid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }}>
        {grid.map((ch, i) => (
          <button key={i} className={'searchcell' + (picked === i ? (i === odd ? ' good' : ' bad') : '')} onClick={() => tap(i)} disabled={phase !== 'show'}>{ch}</button>
        ))}
      </div>
    </div>
  );
}

/* ================= 9. Speed match (7 exercises) ================= */
function makeSpeedMatchRound(level) {
  const len = level >= 7 ? 5 : 4;
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const a = Array.from({ length: len }, () => chars[rnd(chars.length)]).join('');
  const same = Math.random() < 0.5;
  let b = a;
  if (!same) {
    const pos = rnd(len);
    let repl = chars[rnd(chars.length)];
    if (repl === a[pos]) repl = a[pos] === 'A' ? 'B' : 'A';
    b = a.slice(0, pos) + repl + a.slice(pos + 1);
  }
  return { a, b, same };
}
function SpeedMatchEngine({ game, level, onFinish }) {
  const total = SESSION_TRIALS;
  const [trial, setTrial] = useState(0);
  const [round, setRound] = useState(() => makeSpeedMatchRound(level));
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const [streak, setStreak] = useState(0);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const scoreRef = useRef(0);
  const m = useMeasure();

  useEffect(() => { m.reset(); }, [trial]);

  const choose = (isSame) => {
    if (picked !== -1) return;
    setPicked(isSame ? 'same' : 'diff');
    const ok = isSame === round.same;
    const lvl = scorer.state.level;
    record(ok);
    const ms = m.lap();
    timesRef.current.push(ms);
    if (ok) {
      // Speed feeds the score alongside accuracy.
      scoreRef.current += pointsForLevel(lvl) + (ms < 1500 ? 4 : ms < 3000 ? 2 : 0);
      setStreak(streak + 1);
    } else {
      setStreak(0);
    }
    setFeedback(ok ? 'Correct' : `Not quite — they were ${round.same ? 'the same' : 'different'}`);
    setTimeout(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 2, { score: scoreRef.current });
      else {
        setRound(makeSpeedMatchRound(level));
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 520);
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Trial {trial + 1} of {total} · Streak {streak}</span><Hud hud={hud} /><span>{feedback || 'Are these two the same?'}</span></div>
      <div className="speedmatchrow">
        <div className="speedmatchcard">{round.a}</div>
        <div className="speedmatchcard">{round.b}</div>
      </div>
      <div className="optiongrid">
        <button className={'optionbtn' + (picked !== -1 ? (round.same ? ' good' : picked === 'same' ? ' bad' : '') : '')} onClick={() => choose(true)} disabled={picked !== -1}>Same</button>
        <button className={'optionbtn' + (picked !== -1 ? (!round.same ? ' good' : picked === 'diff' ? ' bad' : '') : '')} onClick={() => choose(false)} disabled={picked !== -1}>Different</button>
      </div>
    </div>
  );
}

/* ================= 10. Mental math (8 exercises) ================= */
function makeMathQuestion(slug, level) {
  const hard = Math.min(4, level);
  const opts = (ans, spread) => {
    const set = new Set([ans]);
    while (set.size < 4) set.add(ans + (rnd(spread * 2 + 1) - spread));
    return shuffle([...set]);
  };
  const fmt = (n) => (Number.isInteger(n) ? String(n) : n.toFixed(2));
  switch (slug) {
    case 'estimation': {
      const a = 18 + rnd(60), b = 12 + rnd(50);
      const exact = a * b;
      const ans = Math.round(exact / 10) * 10;
      const options = shuffle([ans, ans + 100, Math.max(10, ans - 100), ans + 250]);
      return { q: `Estimate: ${a} × ${b}`, options: options.map((v) => '≈ ' + v), answer: options.indexOf(ans) };
    }
    case 'probability-challenge': {
      const red = 2 + rnd(4), blue = 2 + rnd(4);
      const total = red + blue;
      const asksRed = Math.random() < 0.5;
      const num = asksRed ? red : blue;
      const frac = `${num}/${total}`;
      const options = uniq([frac, `${red}/${total}`, `${blue}/${total}`, `${num}/${total + 1}`, `${Math.max(1, num - 1)}/${total}`]);
      const opts4 = shuffle([frac, ...shuffle(options.filter((o) => o !== frac)).slice(0, 3)]);
      return { q: `A bag has ${red} red and ${blue} blue balls. What is the chance of ${asksRed ? 'red' : 'blue'}?`, options: opts4, answer: opts4.indexOf(frac) };
    }
    case 'percentages': {
      const p = pick([10, 20, 25, 50, 15]);
      const base = pick([40, 60, 80, 120, 200]);
      const ans = (p / 100) * base;
      const options = shuffle([ans, ans + base * 0.05, ans + base * 0.1, Math.max(1, ans - base * 0.05)].map((v) => Math.round(v * 100) / 100));
      return { q: `What is ${p}% of ${base}?`, options: options.map(fmt), answer: options.indexOf(ans) };
    }
    case 'equation-solver': {
      const x = 2 + rnd(12 + hard * 3);
      const a = 2 + rnd(8);
      const b = 1 + rnd(20);
      const options = shuffle([x, x + 1, x - 1, x + 2]);
      return { q: `If ${a}x + ${b} = ${a * x + b}, what is x?`, options: options.map(String), answer: options.indexOf(x) };
    }
    case 'ratio-reasoning': {
      const unit = 1 + rnd(6);
      const n1 = 2 + rnd(4), n2 = n1 + 1 + rnd(4);
      const ans = unit * n2;
      const options = shuffle([ans, ans + unit, unit * n1 + n2, Math.max(1, ans - unit)]);
      return { q: `If ${n1} items cost ${unit * n1}, what do ${n2} items cost?`, options: options.map(String), answer: options.indexOf(ans) };
    }
    case 'quantitative-reasoning': {
      const total = pick([60, 80, 120, 180, 240]);
      const part = total / pick([2, 3, 4, 5]);
      const ans = total - part;
      const options = shuffle([ans, part, ans + part / 2, ans - part / 2].map((v) => Math.round(v * 10) / 10));
      return { q: `A class has ${total} students. ${part} are absent. How many are present?`, options: options.map(fmt), answer: options.indexOf(ans) };
    }
    default: {
      // Mental Math and Math Blitz
      const op = pick(['+', '+', '−', '×']);
      let a, b, ans;
      if (op === '×') { a = 2 + rnd(9 + hard * 2); b = 2 + rnd(9); ans = a * b; }
      else if (op === '−') { a = 20 + rnd(60 + hard * 10); b = 2 + rnd(a - 5); ans = a - b; }
      else { a = 12 + rnd(60 + hard * 20); b = 8 + rnd(50 + hard * 10); ans = a + b; }
      const options = opts(ans, Math.max(3, Math.round(ans * 0.15)));
      return { q: `${a} ${op} ${b}`, options: options.map(String), answer: options.indexOf(ans) };
    }
  }
}
function MentalMathEngine({ game, level, onFinish }) {
  const total = SESSION_TRIALS;
  const [trial, setTrial] = useState(0);
  const [q, setQ] = useState(() => makeMathQuestion(game.slug, level));
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const scoreRef = useRef(0);
  const m = useMeasure();

  useEffect(() => { m.reset(); }, [trial]);

  const choose = (i) => {
    if (picked !== -1) return;
    setPicked(i);
    const ok = i === q.answer;
    const lvl = scorer.state.level;
    record(ok);
    const ms = m.lap();
    timesRef.current.push(ms);
    if (ok) scoreRef.current += pointsForLevel(lvl) + (ms < 1500 ? 4 : ms < 3000 ? 2 : 0);
    setFeedback(ok ? 'Correct' : 'Not quite');
    setTimeout(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 2, { score: scoreRef.current });
      else {
        setQ(makeMathQuestion(game.slug, level));
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 600);
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Question {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || 'Choose the best answer'}</span></div>
      <div className="speedq">{q.q}</div>
      <div className="optiongrid">
        {q.options.map((opt, i) => (
          <button key={i} className={'optionbtn' + (picked === i ? (i === q.answer ? ' good' : ' bad') : '')} onClick={() => choose(i)} disabled={picked !== -1}>{opt}</button>
        ))}
      </div>
    </div>
  );
}

/* ================= 11. Rule switch (11 exercises) ================= */
function SwitchEngine({ game, level, onFinish }) {
  const total = SESSION_TRIALS;
  const colors = [{ n: 'red', c: '#ef4444' }, { n: 'blue', c: '#3b82f6' }, { n: 'green', c: '#22c55e' }, { n: 'yellow', c: '#eab308' }];
  const shapes = ['circle', 'square', 'triangle', 'diamond'];
  const [trial, setTrial] = useState(0);
  const [round, setRound] = useState(() => makeRound());
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();

  function makeRound() {
    const ref = { color: pick(colors), shape: pick(shapes) };
    const rule = pick(['color', 'shape']);
    const options = [];
    const otherColors = colors.filter((c) => c.n !== ref.color.n);
    const otherShapes = shapes.filter((s) => s !== ref.shape);
    if (rule === 'color') {
      options.push({ color: ref.color, shape: pick(otherShapes), correct: true });
      options.push({ color: pick(otherColors), shape: ref.shape, correct: false });
    } else {
      options.push({ color: pick(otherColors), shape: ref.shape, correct: true });
      options.push({ color: ref.color, shape: pick(otherShapes), correct: false });
    }
    while (options.length < 4) {
      const c = pick(otherColors), s = pick(otherShapes);
      if (!options.some((o) => o.color.n === c.n && o.shape === s)) options.push({ color: c, shape: s, correct: false });
    }
    return { ref, rule, options: shuffle(options) };
  }

  useEffect(() => { m.reset(); }, [trial]);

  const choose = (i) => {
    if (picked !== -1) return;
    setPicked(i);
    const ok = round.options[i].correct;
    record(ok);
    timesRef.current.push(m.lap());
    setFeedback(ok ? 'Correct' : `Not quite — match by ${round.rule}`);
    setTimeout(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 3);
      else {
        setRound(makeRound());
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 680);
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Round {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || 'Match the item on the left'}</span></div>
      <div className="rulebanner">Match by <b>{round.rule.toUpperCase()}</b></div>
      <div className="refitem"><Shape shape={round.ref.shape} color={round.ref.color} /></div>
      <div className="optiongrid four">
        {round.options.map((o, i) => (
          <button key={i} className={'optionbtn shapebtn' + (picked === i ? (o.correct ? ' good' : ' bad') : '')} onClick={() => choose(i)} disabled={picked !== -1} aria-label={`${o.color.n} ${o.shape}`}>
            <Shape shape={o.shape} color={o.color} />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ================= 12. Spatial rotation (8 exercises) ================= */
const ROT_BASES = [
  [[1, 1, 0], [0, 1, 0], [0, 1, 1]],
  [[1, 1, 1], [1, 0, 0], [1, 0, 0]],
  [[0, 1, 0], [0, 1, 0], [1, 1, 1]],
  [[1, 1, 0], [0, 1, 1], [0, 0, 1]],
  [[1, 0, 0], [1, 1, 1], [0, 0, 1]],
  [[1, 1, 0], [1, 0, 0], [0, 1, 0]],
];
const rotateCw = (m) => m[0].map((_, i) => m.map((row) => row[i]).reverse());
const rotateN = (m, k) => { let r = m; for (let i = 0; i < ((k % 4) + 4) % 4; i++) r = rotateCw(r); return r; };
const mirrorM = (m) => m.map((row) => [...row].reverse());
const mkey = (m) => m.flat().join('');
function makeRotateRound() {
  const base = pick(ROT_BASES);
  const target = rotateN(base, rnd(4));
  const correct = rotateN(target, 1 + rnd(3));
  const seen = new Set([mkey(correct)]);
  const wrong = [];
  const addWrong = (c) => {
    if (wrong.length >= 3) return;
    const k = mkey(c);
    if (seen.has(k)) return;
    seen.add(k);
    wrong.push({ m: c, correct: false });
  };
  // Every option set needs a close mirrored distractor.
  for (const step of [0, 1, 2, 3]) addWrong(rotateN(mirrorM(correct), step));
  addWrong(mirrorM(target));
  for (const step of [1, 2, 3]) addWrong(rotateN(target, step));
  for (const b of shuffle(ROT_BASES)) {
    if (b === base) continue;
    addWrong(rotateN(b, rnd(4)));
    addWrong(mirrorM(rotateN(b, rnd(4))));
    if (wrong.length >= 3) break;
  }
  return { target, options: shuffle([{ m: correct, correct: true }, ...wrong.slice(0, 3)]) };
}
function MiniGrid({ m, size = 8 }) {
  return (
    <span className="rotgrid" aria-hidden="true">
      {m.flat().map((v, i) => <span key={i} className={'rotcell' + (v ? ' on' : '')} style={{ '--rc': size + 'px' }} />)}
    </span>
  );
}
function RotateEngine({ game, level, onFinish }) {
  const total = SESSION_TRIALS;
  const [trial, setTrial] = useState(0);
  const [round, setRound] = useState(() => makeRotateRound());
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();

  useEffect(() => { m.reset(); }, [trial]);

  const choose = (i) => {
    if (picked !== -1) return;
    setPicked(i);
    const ok = round.options[i].correct;
    record(ok);
    timesRef.current.push(m.lap());
    setFeedback(ok ? 'Correct' : 'Not quite — look for the same shape, turned only');
    setTimeout(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 3);
      else {
        setRound(makeRotateRound());
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 720);
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Round {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || 'Find the same shape, turned (not flipped)'}</span></div>
      <div className="refitem rotref"><MiniGrid m={round.target} size={13} /></div>
      <div className="optiongrid four">
        {round.options.map((o, i) => (
          <button key={i} className={'optionbtn shapebtn' + (picked !== -1 ? (o.correct ? ' good' : picked === i ? ' bad' : '') : '')} onClick={() => choose(i)} disabled={picked !== -1} aria-label={'Option ' + (i + 1)}>
            <MiniGrid m={o.m} size={11} />
          </button>
        ))}
      </div>
    </div>
  );
}

/* ================= 13. Sequence logic (17 exercises) ================= */
function makeSeqQuestion(level, useBank) {
  if (useBank) {
    const q = pick(QUIZ_BANK.logic);
    return { q: q.q, options: q.options, answer: q.answer };
  }
  const hard = Math.min(5, level);
  const kind = pick(['arith', 'arith', 'geo', 'alt', 'letters', 'symbols']);
  let seq = [], ans = 0, prompt = 'What comes next?';
  if (kind === 'arith') {
    const start = 1 + rnd(9), step = 2 + rnd(3 + hard);
    seq = [start, start + step, start + 2 * step, start + 3 * step];
    ans = start + 4 * step;
    const options = shuffle(uniq([ans, ans + step, ans - step, ans + 2 * step]));
    return { q: `Next number: ${seq.join(', ')}, ?`, options: options.map(String), answer: options.indexOf(ans) };
  }
  if (kind === 'geo') {
    const start = 1 + rnd(4), ratio = pick([2, 3]);
    seq = [start, start * ratio, start * ratio * ratio, start * ratio * ratio * ratio];
    ans = start * ratio ** 4;
    const options = shuffle(uniq([ans, ans * ratio, ans + ratio * start, Math.max(1, ans - start)]));
    return { q: `Next number: ${seq.join(', ')}, ?`, options: options.map(String), answer: options.indexOf(ans) };
  }
  if (kind === 'alt') {
    const a = 1 + rnd(6), b = 2 + rnd(6), start = 1 + rnd(5);
    seq = [start, start + a, start + a + b, start + 2 * a + b, start + 2 * a + 2 * b];
    ans = start + 3 * a + 2 * b;
    const options = shuffle(uniq([ans, ans + a, ans + b, ans - a]));
    return { q: `Next number: ${seq.join(', ')}, ?`, options: options.map(String), answer: options.indexOf(ans) };
  }
  if (kind === 'letters') {
    const step = pick([1, 2, 3]);
    const startCode = 65 + rnd(10);
    seq = [0, 1, 2, 3].map((i) => String.fromCharCode(startCode + i * step));
    const nextCh = String.fromCharCode(startCode + 4 * step);
    const options = shuffle(uniq([nextCh, String.fromCharCode(nextCh.charCodeAt(0) + 1), String.fromCharCode(nextCh.charCodeAt(0) - 1), String.fromCharCode(startCode + 3 * step + 1)]));
    return { q: `Next letter: ${seq.join(', ')}, ?`, options, answer: options.indexOf(nextCh) };
  }
  const syms = ['●', '▲', '■', '◆', '★'];
  const cycle = shuffle(syms).slice(0, 3);
  seq = [cycle[0], cycle[1], cycle[2], cycle[0], cycle[1]];
  ans = cycle[2];
  const options = shuffle(uniq([ans, ...cycle.filter((s) => s !== ans), pick(syms)]));
  return { q: `Next symbol: ${seq.join(' ')}, ?`, options: options.slice(0, 4), answer: options.slice(0, 4).indexOf(ans) };
}
function SequenceLogicEngine({ game, level, onFinish }) {
  const total = SESSION_TRIALS;
  const [trial, setTrial] = useState(0);
  const [q, setQ] = useState(() => makeSeqQuestion(level, false));
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();

  useEffect(() => { m.reset(); }, [trial]);

  const choose = (i) => {
    if (picked !== -1) return;
    setPicked(i);
    const ok = i === q.answer;
    record(ok);
    timesRef.current.push(m.lap());
    setFeedback(ok ? 'Correct' : 'Not quite — the answer is highlighted');
    setTimeout(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 3);
      else {
        setQ(makeSeqQuestion(level, (trial + 1) % 3 === 2));
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 760);
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Question {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || 'Find the rule and pick what comes next'}</span></div>
      <div className="quizq">{q.q}</div>
      <div className="optionlist">
        {q.options.map((opt, i) => (
          <button key={i} className={'optionbtn wide' + (picked !== -1 && i === q.answer ? ' good' : '') + (picked === i && i !== q.answer ? ' bad' : '')} onClick={() => choose(i)} disabled={picked !== -1}>{opt}</button>
        ))}
      </div>
    </div>
  );
}

/* ================= 14. Word analogy (14 exercises) ================= */
const ANALOGIES = [
  { a: 'HOT', b: 'COLD', c: 'UP', ans: 'DOWN', wrong: ['HIGH', 'TOP', 'OVER'] },
  { a: 'PEN', b: 'WRITE', c: 'KNIFE', ans: 'CUT', wrong: ['SHARP', 'METAL', 'KITCHEN'] },
  { a: 'DOCTOR', b: 'PATIENT', c: 'TEACHER', ans: 'STUDENT', wrong: ['SCHOOL', 'BOOK', 'LESSON'] },
  { a: 'BIRD', b: 'NEST', c: 'BEE', ans: 'HIVE', wrong: ['FLOWER', 'HONEY', 'STING'] },
  { a: 'BOOK', b: 'READ', c: 'SONG', ans: 'SING', wrong: ['LOUD', 'MUSIC', 'HEAR'] },
  { a: 'SUN', b: 'DAY', c: 'MOON', ans: 'NIGHT', wrong: ['STAR', 'SKY', 'ROUND'] },
  { a: 'FISH', b: 'SWIM', c: 'BIRD', ans: 'FLY', wrong: ['WING', 'SKY', 'EGG'] },
  { a: 'WHEEL', b: 'CAR', c: 'SAIL', ans: 'BOAT', wrong: ['WIND', 'SEA', 'MAST'] },
  { a: 'LIBRARY', b: 'BOOKS', c: 'GALLERY', ans: 'PAINTINGS', wrong: ['ARTISTS', 'MUSEUMS', 'FRAMES'] },
  { a: 'WINTER', b: 'SNOW', c: 'SUMMER', ans: 'SUN', wrong: ['SEA', 'HOLIDAY', 'HOT'] },
  { a: 'AUTHOR', b: 'NOVEL', c: 'COMPOSER', ans: 'SYMPHONY', wrong: ['PIANO', 'ORCHESTRA', 'CONCERT'] },
  { a: 'SEED', b: 'PLANT', c: 'EGG', ans: 'BIRD', wrong: ['NEST', 'SHELL', 'YOLK'] },
  { a: 'PENCIL', b: 'DRAW', c: 'SCISSORS', ans: 'CUT', wrong: ['PAPER', 'SHARP', 'GLUE'] },
  { a: 'THIRST', b: 'WATER', c: 'HUNGER', ans: 'FOOD', wrong: ['PLATE', 'EATING', 'COOK'] },
  { a: 'CLOCK', b: 'TIME', c: 'THERMOMETER', ans: 'TEMPERATURE', wrong: ['WEATHER', 'HEAT', 'MERCURY'] },
  { a: 'PILOT', b: 'PLANE', c: 'CAPTAIN', ans: 'SHIP', wrong: ['SAILOR', 'SEA', 'PORT'] },
  { a: 'MELODY', b: 'MUSIC', c: 'STEP', ans: 'DANCE', wrong: ['FOOT', 'SHOE', 'WALK'] },
  { a: 'BRUSH', b: 'PAINT', c: 'NEEDLE', ans: 'SEW', wrong: ['THREAD', 'CLOTH', 'SHARP'] },
  { a: 'FOREST', b: 'TREES', c: 'DESERT', ans: 'SAND', wrong: ['CACTUS', 'DRY', 'CAMEL'] },
  { a: 'KEY', b: 'LOCK', c: 'PASSWORD', ans: 'ACCOUNT', wrong: ['EMAIL', 'SECRET', 'LOGIN'] },
  { a: 'GLASS', b: 'FRAGILE', c: 'IRON', ans: 'STRONG', wrong: ['METAL', 'HEAVY', 'RUST'] },
  { a: 'NOVEL', b: 'CHAPTER', c: 'HOUSE', ans: 'ROOM', wrong: ['ROOF', 'BRICK', 'HOME'] },
  { a: 'RAIN', b: 'UMBRELLA', c: 'SUN', ans: 'SUNSCREEN', wrong: ['SHADE', 'BEACH', 'HOT'] },
  { a: 'SILENCE', b: 'NOISE', c: 'DARKNESS', ans: 'LIGHT', wrong: ['NIGHT', 'SHADOW', 'BLACK'] },
];
function makeAnalogyQuestion() {
  const item = pick(ANALOGIES);
  const options = shuffle([item.ans, ...item.wrong]);
  return { q: `${item.a} is to ${item.b} as ${item.c} is to…`, options, answer: options.indexOf(item.ans) };
}
function WordAnalogyEngine({ game, level, onFinish }) {
  const total = SESSION_TRIALS;
  const [trial, setTrial] = useState(0);
  const [q, setQ] = useState(() => makeAnalogyQuestion());
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();

  useEffect(() => { m.reset(); }, [trial]);

  const choose = (i) => {
    if (picked !== -1) return;
    setPicked(i);
    const ok = i === q.answer;
    record(ok);
    timesRef.current.push(m.lap());
    setFeedback(ok ? 'Correct' : 'Not quite — the answer is highlighted');
    setTimeout(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 3);
      else {
        setQ(makeAnalogyQuestion());
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 760);
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Question {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || 'Complete the word pair the same way'}</span></div>
      <div className="quizq">{q.q}</div>
      <div className="optionlist">
        {q.options.map((opt, i) => (
          <button key={i} className={'optionbtn wide' + (picked !== -1 && i === q.answer ? ' good' : '') + (picked === i && i !== q.answer ? ' bad' : '')} onClick={() => choose(i)} disabled={picked !== -1}>{opt}</button>
        ))}
      </div>
    </div>
  );
}

/* ================= 15. Path planner (13 exercises) ================= */
function plannerDistance(n, walls) {
  const key = (r, c) => r * n + c;
  if (walls.has(0) || walls.has(n * n - 1)) return -1;
  const q = [[0, 0, 0]];
  const seen = new Set([0]);
  while (q.length) {
    const [r, c, d] = q.shift();
    if (r === n - 1 && c === n - 1) return d;
    for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nr = r + dr, nc = c + dc;
      if (nr < 0 || nc < 0 || nr >= n || nc >= n) continue;
      const k = key(nr, nc);
      if (walls.has(k) || seen.has(k)) continue;
      seen.add(k);
      q.push([nr, nc, d + 1]);
    }
  }
  return -1;
}
function makePlannerRound(level) {
  const n = level >= 6 ? 5 : 4;
  const wallCount = Math.min(5, 2 + Math.floor((level - 3) / 2));
  for (let tries = 0; tries < 100; tries++) {
    const cells = shuffle(Array.from({ length: n * n - 2 }, (_, i) => i + 1));
    const walls = new Set(cells.slice(0, wallCount));
    const dist = plannerDistance(n, walls);
    if (dist > 0 && dist <= n + 2) {
      return { n, walls: Array.from(walls), dist, allowed: dist + 3 };
    }
  }
  return { n: 4, walls: [5], dist: 6, allowed: 7 };
}
function PathPlannerEngine({ game, level, onFinish }) {
  const total = SESSION_TRIALS;
  const [trial, setTrial] = useState(0);
  const [round, setRound] = useState(() => makePlannerRound(level));
  const [pos, setPos] = useState(0);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const scoreRef = useRef(0);
  const m = useMeasure();

  useEffect(() => { m.reset(); }, [trial]);

  const move = (dr, dc) => {
    if (locked) return;
    const n = round.n;
    const r = Math.floor(pos / n), c = pos % n;
    const nr = r + dr, nc = c + dc;
    if (nr < 0 || nc < 0 || nr >= n || nc >= n) return;
    const nk = nr * n + nc;
    if (round.walls.includes(nk)) return;
    const nextMoves = moves + 1;
    setPos(nk);
    setMoves(nextMoves);
    const reached = nk === n * n - 1;
    if (reached) {
      // Full points at the minimum step count; each extra step costs 4 points.
      const extra = Math.max(0, nextMoves - round.dist);
      const pts = Math.max(0, pointsForLevel(scorer.state.level) - extra * 4);
      scoreRef.current += pts;
      record(true);
      timesRef.current.push(m.lap());
      setLocked(true);
      setFeedback(`Reached the goal · +${pts} pts`);
      setTimeout(nextRound, 700);
    } else if (nextMoves >= round.allowed) {
      record(false);
      timesRef.current.push(m.lap());
      setLocked(true);
      setFeedback('Out of moves — the goal was not reached');
      setTimeout(nextRound, 750);
    }
  };
  // Clicking a neighbouring cell moves one step, as the live instructions say.
  const clickCell = (i) => {
    const n = round.n;
    const r = Math.floor(pos / n), c = pos % n;
    const nr = Math.floor(i / n), nc = i % n;
    if (Math.abs(nr - r) + Math.abs(nc - c) !== 1) return;
    move(nr - r, nc - c);
  };
  function nextRound() {
    if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 3, { score: scoreRef.current });
    else {
      setRound(makePlannerRound(level));
      setPos(0);
      setMoves(0);
      setLocked(false);
      setFeedback(null);
      setTrial((t) => t + 1);
    }
  }

  const n = round.n;
  return (
    <div className="engine">
      <div className="trialbar"><span>Round {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || 'Move to the star in the allowed moves'}</span></div>
      <div className="plannergrid" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {Array.from({ length: n * n }, (_, i) => {
          const isPlayer = i === pos;
          const isGoal = i === n * n - 1;
          const isWall = round.walls.includes(i);
          return (
            <div key={i} className={'plannercell' + (isWall ? ' wall' : '') + (isGoal ? ' goal' : '') + (isPlayer ? ' player' : '')} role="button" tabIndex={isWall || locked ? -1 : 0} aria-label={isWall ? 'Blocked cell' : isGoal ? 'Goal cell' : isPlayer ? 'Your cell' : 'Grid cell'} onClick={() => { if (!isWall) clickCell(i); }} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !isWall) { e.preventDefault(); clickCell(i); } }}>
              {isPlayer ? '●' : isWall ? '' : isGoal ? '★' : ''}
            </div>
          );
        })}
      </div>
      <div className="plannerpad">
        <button className="optionbtn" onClick={() => move(-1, 0)} disabled={locked} aria-label="Move up">↑</button>
        <div className="row gap">
          <button className="optionbtn" onClick={() => move(0, -1)} disabled={locked} aria-label="Move left">←</button>
          <button className="optionbtn" onClick={() => move(0, 1)} disabled={locked} aria-label="Move right">→</button>
        </div>
        <button className="optionbtn" onClick={() => move(1, 0)} disabled={locked} aria-label="Move down">↓</button>
      </div>
      <p className="muted small">Moves used: {moves} of {round.allowed} · shortest path is {round.dist} moves</p>
    </div>
  );
}

/* ================= 16. Emotion recognition (6 exercises) ================= */
// Emotion recognition is text scenarios with four written options. No face images, no emoji faces.
function makeEmotionRound() {
  const q = pick(QUIZ_BANK.social);
  return { q: q.q, options: q.options, answer: q.answer };
}
function EmotionEngine({ game, level, onFinish }) {
  const total = SESSION_TRIALS;
  const [trial, setTrial] = useState(0);
  const [q, setQ] = useState(makeEmotionRound);
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();

  useEffect(() => { m.reset(); }, [trial]);

  const choose = (i) => {
    if (picked !== -1) return;
    setPicked(i);
    const ok = i === q.answer;
    record(ok);
    timesRef.current.push(m.lap());
    setFeedback(ok ? 'Correct' : 'Not quite — the answer is highlighted');
    setTimeout(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 3);
      else {
        setQ(makeEmotionRound());
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 760);
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Question {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || 'Read the situation and pick the feeling'}</span></div>
      <div className="quizq">{q.q}</div>
      <div className="optionlist">
        {q.options.map((opt, i) => (
          <button key={i} className={'optionbtn wide' + (picked !== -1 && i === q.answer ? ' good' : '') + (picked === i && i !== q.answer ? ' bad' : '')} onClick={() => choose(i)} disabled={picked !== -1}>{opt}</button>
        ))}
      </div>
    </div>
  );
}

/* ================= Registry: 16 real engines ================= */
export const ENGINES = {
  'sequence-logic': SequenceLogicEngine,
  'word-analogy': WordAnalogyEngine,
  'path-planner': PathPlannerEngine,
  'rule-switch': SwitchEngine,
  'memory-match': MatchEngine,
  'mental-math': MentalMathEngine,
  'spatial-rotation': RotateEngine,
  'memory-matrix': GridEngine,
  'speed-match': SpeedMatchEngine,
  'emotion-recognition': EmotionEngine,
  'go-no-go': GoNoGoEngine,
  'sequence-recall': SequenceEngine,
  'target-tracker': TrackEngine,
  'visual-search': SearchEngine,
  'n-back': NBackEngine,
  stroop: StroopEngine,
};

export const ENGINE_LABELS = {
  'sequence-logic': 'Sequence logic',
  'word-analogy': 'Word analogy',
  'path-planner': 'Path planner',
  'rule-switch': 'Rule switch',
  'memory-match': 'Memory match',
  'mental-math': 'Mental math',
  'spatial-rotation': 'Spatial rotation',
  'memory-matrix': 'Memory matrix',
  'speed-match': 'Speed match',
  'emotion-recognition': 'Emotion recognition',
  'go-no-go': 'Go / no-go',
  'sequence-recall': 'Sequence recall',
  'target-tracker': 'Target tracker',
  'visual-search': 'Visual search',
  'n-back': 'N-back',
  stroop: 'Stroop',
};

// Per-engine wording. This text is written by us for this prototype.
// The live app has its own instruction text, how-to-play list and demo.
export const ENGINE_META = {
  'sequence-logic': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Sequence Logic': 'Find the rule behind the sequence and pick the next value. Rules layer up as you go: differences, ratios and alternating steps.',
      'Alternating Patterns': 'Read the sequence, find the rule behind it, and pick the next value. Rules layer up as you go: differences, ratios and alternating steps.',
      'Logic Grid': 'Study the sequence and the pattern that produces it. Choose the answer that continues it. Later items use more layered rules.',
      'Deduction Master': 'Work out what drives the sequence, then choose the value that follows. Rules get subtler as you go.',
      'Truth and Lies': 'Each item is a sequence with a rule to uncover. Pick the next value from the options. Later rules combine steps.',
      'Conditional Logic': 'Read the numbers, find the pattern, and choose what continues it. Difficulty comes from more complex rules.',
      'Pattern Logic': 'The sequence follows a rule. Choose the option that continues it. Expect combinations of steps later on.',
      'Missing Number': 'The sequence points to one next value. Work out the rule and choose it. Harder items mix operations.',
      'Rule Discovery': 'Nothing is stated, so the rule has to be found. Choose the value that continues the sequence.',
      'Logic Chains': 'Each sequence is built by a repeating rule. Identify it and choose the next value. Chains get longer.',
      'Constraint Solver': 'Use the sequence to infer the rule, then pick the answer. Later items combine several rules.',
      'Pet Detective': 'Read the sequence, deduce the rule, and choose what comes next. Each round adds a layer.',
      'Masterpiece': 'Study the sequence for its rule. Pick the option that continues it. Rules grow more intricate.',
      'Number Patterns': 'Each sequence follows a rule. Choose the next value. Patterns use differences, ratios and alternating steps.',
      'Mathematical Logic': 'Work out how the sequence is built and choose the value that follows. Later rules combine operations.',
      'Numerical Sequences': 'Read the sequence, find the rule, then pick the next value. Sequences get more layered as you go.',
      'Decision Matrix': 'Each item hides a rule in its numbers. Choose the value that continues it. Later items need two rules at once.',
    },
    cards: {
      'Sequence Logic': 'A sequence appears — work out the rule and choose what comes next.',
      'Alternating Patterns': 'A sequence appears — work out the rule and choose what comes next.',
      'Logic Grid': 'A sequence appears — work out its rule and choose the next value.',
      'Deduction Master': 'Deduce the rule in a sequence and pick the next term.',
      'Truth and Lies': 'Find the rule behind the sequence and choose what comes next.',
      'Conditional Logic': 'Work out the sequence rule, then choose the next value.',
      'Pattern Logic': 'Spot the pattern in a sequence and select what follows.',
      'Missing Number': 'Find the missing value by working out the sequence rule.',
      'Rule Discovery': 'Discover the rule in the sequence and pick the next term.',
      'Logic Chains': 'Follow the chain of steps in a sequence and pick what comes next.',
      'Constraint Solver': 'Reason out the sequence rule and choose the correct next value.',
      'Pet Detective': 'Work out the sequence rule and choose the value that continues it.',
      'Masterpiece': 'Find the pattern and choose the value that completes the sequence.',
      'Number Patterns': 'Continue a numerical pattern by working out its rule.',
      'Mathematical Logic': 'Reason out the rule in a sequence and select the next value.',
      'Numerical Sequences': 'Work out the rule and choose the number that comes next.',
      'Decision Matrix': 'Read the sequence, find its rule and choose the next value.',
    },
    how: ['A number sequence appears, for example 2, 4, 8, 16.', 'Work out the rule that produces the next number.', 'Choose your answer from the options below.', 'The rules get more layered as you go: differences, ratios, alternating steps.', 'Your score comes from correct answers.'],
    demo: 'choice',
    secondary: ['Logical Reasoning', 'Working Memory'],
  },
  'word-analogy': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Verbal Analogies': 'Work out how the first two words relate, then choose the word that makes the second pair relate in the same way. Later items use subtler relationships.',
      'Syllogisms': 'Work out how the first two words relate, then choose the word that makes the second pair relate in the same way. Read every option before choosing.',
      'Argument Analyzer': 'Find the relationship in the first pair and apply it to the second. Later items use subtler links.',
      'Word Bubbles': 'Identify the relationship between the first pair and pick the word that completes the second in the same way. Options get closer as you go.',
      'Word Snatchers': 'Read the relationship in the first pair, then apply it. Later pairs are subtler.',
      'Synonym Search': 'Work out whether the pair means the same, the opposite, or something else, and pick the word that keeps that relationship.',
      'Antonym Challenge': 'The pair may be opposites, parts of a whole, or one may cause the other. Pick the word that repeats that link.',
      'Verbal Association': 'Identify the association in the first pair, then choose the word that makes the second pair match it.',
      'Vocabulary Builder': 'Work out the relationship first, then pick the option that repeats it. Later items use finer distinctions.',
      'Context Clues': 'The first pair sets the pattern. Choose the word that follows it. Read all four options before deciding.',
      'Reading Comprehension': 'Identify the relationship, then apply it. Later items need closer reading.',
      'Sentence Builder': 'Find the link between the first two words and apply it. Subtler links arrive as you go.',
      'Word Roots': 'The first pair defines the link. Choose the option that repeats it.',
      'Verbal Fluency': 'Work out the link, then pick the word that mirrors it. Options get more alike later.',
    },
    cards: {
      'Verbal Analogies': 'A word pair is shown — pick the word that completes the second pair the same way.',
      'Syllogisms': 'A word pair is shown — pick the word that completes the second pair the same way.',
      'Argument Analyzer': 'Decide how two words relate, then complete the second pair.',
      'Word Bubbles': 'Two words are paired — choose the word that completes a matching pair.',
      'Word Snatchers': 'Pick the word that completes the second pair the same way as the first.',
      'Synonym Search': 'Judge how two words relate, then complete the second pair.',
      'Antonym Challenge': 'Work out the relationship between two words and complete the second pair.',
      'Verbal Association': 'Find the link between two words and complete a second pair.',
      'Vocabulary Builder': 'Choose the word that completes the pair the same way as the first.',
      'Context Clues': 'Use the relationship between two words to complete the second pair.',
      'Reading Comprehension': 'Work out how two words relate and complete the matching pair.',
      'Sentence Builder': 'Complete the second word pair using the relationship in the first.',
      'Word Roots': 'Pick the word that completes the second pair in the same relationship.',
      'Verbal Fluency': 'Identify the relationship in a word pair and complete the next.',
    },
    how: ['A word pair appears, such as HOT : COLD.', 'Work out how the two words relate to each other.', 'Choose the word that completes the second pair in the same way.', 'Later items use subtler relationships, so read every option before choosing.', 'Your score comes from correct answers.'],
    demo: 'choice',
    secondary: ['Verbal Intelligence', 'Long-Term Memory'],
  },
  'path-planner': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Route Optimizer': 'Click a cell next to the one you are on to move one step. Only up, down, left and right count, and blocked cells cannot be used. Fewer steps scores higher.',
      'Pirate Passage': 'Click a cell next to the one you are on to move one step. Only up, down, left and right count. Blocked cells cannot be used, and fewer steps scores higher.',
      'Tower Planner': 'Build the route by clicking neighboring cells. Reach the goal without using blocked cells. The shortest route scores best.',
      'Resource Manager': 'Each click moves you one cell. Plan the route before you commit. Fewer steps scores higher.',
      'Move Minimizer': 'Click your way across the grid to the goal. Every extra step costs you. Blocked cells are out of bounds.',
      'Constraint Challenge': 'Work within the grid. Move one cell at a time and finish at the goal. Fewer steps is better.',
      'Multi-Step Mission': 'Plan ahead, then click neighboring cells to move. Reach the goal without crossing blocked cells.',
      'Strategic Planner': 'Think the route through before clicking. Reach the goal in as few moves as possible.',
      'Spatial Navigation': 'Move one cell per click, up, down, left or right. Blocked cells force a detour. Shorter routes score higher.',
      'Priority Planner': 'Plan before you move. Click neighboring cells to reach the goal. Extra steps lower your score.',
      'Working Strategy': 'Every click is a step. Get to the goal without using blocked cells. Fewer steps means a higher score.',
      'Goal Tracker': 'Plan the path and move one cell at a time. Blocked cells cannot be crossed. Shorter is better.',
      'Planning Under Pressure': 'Click your way to the goal, one cell per move. Keep the step count down.',
    },
    cards: {
      'Route Optimizer': 'Draw a route across the grid from start to goal in as few steps as you can.',
      'Pirate Passage': 'Draw a route across the grid from start to goal in as few steps as you can.',
      'Tower Planner': 'Plot a path from start to goal, one step at a time.',
      'Resource Manager': 'Reach the goal in as few moves as possible, avoiding blocked cells.',
      'Move Minimizer': 'Find the shortest route to the goal and draw it.',
      'Constraint Challenge': 'Route around the blocked cells to reach the goal.',
      'Multi-Step Mission': 'Draw a step-by-step route to the goal on the grid.',
      'Strategic Planner': 'Plan the shortest path and draw it across the grid.',
      'Spatial Navigation': 'Navigate the grid from start to goal in as few steps as you can.',
      'Priority Planner': 'Work out the most efficient route and draw it to the goal.',
      'Working Strategy': 'Draw a route from start to goal, keeping it as short as you can.',
      'Goal Tracker': 'Reach the goal by clicking neighboring cells on the grid.',
      'Planning Under Pressure': 'Find and draw the shortest route to the goal.',
    },
    how: ['A grid appears with a start cell and a goal cell.', 'Click a cell next to the one you are on to draw your route, one step at a time.', 'You can only move up, down, left or right — never diagonally.', "Blocked cells can't be used. Reach the goal to finish.", 'Fewer steps scores higher.'],
    demo: 'route',
    secondary: ['Problem-Solving', 'Spatial Reasoning'],
  },
  'rule-switch': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Brain Shift': 'Pick the option that follows the rule showing right now. The rule changes without warning, so check it again on every card.',
      'Attention Switch': 'A card shows whether to match by color or by shape. Pick the option that follows the rule on screen right now. The rule changes without warning.',
      'Rule Switch': 'Each card states its rule. Choose the option that obeys it. The rule can change on any card, so read it every time.',
      'Color and Shape': 'The card tells you which feature to match on. Pick accordingly, and watch for the switch.',
      'Reverse Rules': 'The rule above the card decides the match. Choose the option that follows it, and check the rule again on every card.',
      'Category Switch': 'Sometimes color decides and sometimes shape. Read the rule and pick the option that satisfies it.',
      'Dual Rule': 'The card names the rule in force. Follow it exactly, and expect it to change mid-run.',
      'Task Switch': 'Read the rule, then choose the option that fits it. A new rule arrives without warning.',
      'Flexible Thinking': 'The rule is written above the card. Match on it, not on habit. The rule shifts as you go.',
      'Changing Instructions': 'Each card carries its own instruction. Apply it to pick the option. Instructions change as you play.',
      'Task Manager': 'The card states the rule for this turn. Pick the option that follows it, and re-read the rule when it changes.',
    },
    cards: {
      'Brain Shift': 'Read the rule on each card — match by color or by shape — then choose.',
      'Attention Switch': 'Read the rule on each card — match by color or by shape — then choose.',
      'Rule Switch': 'Follow whichever rule is showing: match by color or by shape.',
      'Color and Shape': 'Match the card by color or by shape, depending on the rule shown.',
      'Reverse Rules': 'Apply the rule printed on each card before you choose.',
      'Category Switch': 'Switch between matching rules as the card changes.',
      'Dual Rule': 'Two possible rules — pick the option that follows the one showing.',
      'Task Switch': 'Change your sorting rule on cue and pick the matching option.',
      'Flexible Thinking': 'Adapt to the rule on each card and choose the right option.',
      'Changing Instructions': 'Read the instruction on each card and follow it.',
      'Task Manager': 'Decide which rule applies, then choose the option that obeys it.',
    },
    how: ['A card appears with a rule written above it: match by COLOR or match by SHAPE.', 'Read the rule first, then look at the options underneath.', 'Pick the option that follows the rule showing right now.', 'The rule changes without warning, so check it again on every card.', 'Your score comes from how well you follow the switches.'],
    demo: 'rule-switch',
    secondary: ['Mental Flexibility', 'Attention'],
  },
  'memory-match': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Memory Match': 'Turn two cards over; a matching pair stays face up and a wrong pair flips back. Clear the board and a bigger one follows. Fewer turns means a higher score.',
      'Name Recall': 'A board of face-down cards appears. Turn two over; a matching pair stays face up and a wrong pair flips back. Clear the board and a bigger one follows, with fewer turns scoring higher.',
      'Face Recall': 'Tap a card to reveal it, then a second. Matching pairs stay up and wrong pairs turn back down. Clear every pair to move to a larger board.',
      'Object Association': 'Cards start face down. Flip two per turn and keep track of what each one held. A cleared board brings a bigger one.',
      'Word Association': 'Turn two cards at a time. A match stays face up; a miss flips back, so remember the spot. Fewer turns means a higher score.',
      'Story Recall': 'Flip two cards per turn to find a pair. Keep the layout in mind between turns. Each cleared board grows.',
      'Delayed Recall': 'Cards are face down. Turn two at a time and use what you learned from earlier turns. Clear the board to get a bigger one.',
      'Concept Recall': 'Flip two cards per turn. Matches stay up and misses turn back down. Fewer turns scores higher.',
      'Face Recognition': 'Tap two cards to reveal them. A pair stays face up; otherwise both flip back and you try again from memory. Clear the board to continue.',
      'Social Memory': 'Flip two cards at a time and remember what each revealed. Matches stay up. Clear every pair to finish the round.',
    },
    cards: {
      'Memory Match': 'Flip cards two at a time and pair up the matches from memory.',
      'Name Recall': 'Flip cards two at a time and pair up the matches from memory.',
      'Face Recall': 'Turn cards over two at a time and remember where each one sat.',
      'Object Association': 'Find the pairs by remembering what you have already turned over.',
      'Word Association': 'Pair up the cards by recalling positions you have already seen.',
      'Story Recall': 'Match pairs of cards from memory, one turn at a time.',
      'Delayed Recall': 'Hold the layout in mind between turns and pair the cards up.',
      'Concept Recall': 'Find matching pairs by remembering where each card is.',
      'Face Recognition': 'Turn cards over and match the pairs you have already seen.',
      'Social Memory': 'Pair up the cards using your memory of earlier turns.',
    },
    how: ['A board of face-down cards appears. Tap one card to flip it over.', 'Tap a second card to flip that one too.', 'A matching pair stays face up. A wrong pair flips back — remember where each card was.', 'Clear every pair to finish the round, then a bigger board appears.', 'Fewer turns means a higher score.'],
    demo: 'pairs',
    secondary: ['Long-Term Memory', 'Working Memory'],
  },
  'mental-math': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Mental Math': 'Solve the sum mentally and pick the option. Later levels use bigger numbers and mixed operations. Speed counts.',
      'Math Blitz': 'Solve the sum mentally and pick the option. Later levels use bigger numbers and mixed operations. Speed counts.',
      'Estimation': 'No pen needed. Do the arithmetic mentally and choose the option. Numbers grow as you progress.',
      'Probability Challenge': 'Each item is a sum to do in your head. Pick the correct option. Harder items mix operations.',
      'Percentages': 'Do the arithmetic mentally and select the option. Later items use larger numbers.',
      'Equation Solver': 'Work each sum in your head and pick the option. Speed and accuracy both score.',
      'Quantitative Reasoning': 'Do the arithmetic mentally. Choose the option that matches. Numbers and operations grow harder.',
      'Ratio Reasoning': 'Each item needs mental arithmetic. Pick the right answer. Later items combine operations.',
    },
    cards: {
      'Mental Math': 'A calculation appears — work it out in your head and choose the answer.',
      'Math Blitz': 'A calculation appears — work it out in your head and choose the answer.',
      'Estimation': 'Work the calculation out in your head and pick the closest answer.',
      'Probability Challenge': 'Solve each calculation mentally and choose the answer.',
      'Percentages': 'Work out the calculation in your head and choose the right answer.',
      'Equation Solver': 'Solve the calculation mentally, then choose the answer.',
      'Quantitative Reasoning': 'Work out each calculation in your head and choose the answer.',
      'Ratio Reasoning': 'Solve the calculation mentally and select the correct option.',
    },
    how: ['A calculation appears, such as 47 + 38.', 'Work it out in your head — nothing needs writing down.', 'Choose the answer from the four options.', 'Later levels use bigger numbers and mixed operations.', 'Your score comes from correct answers and speed.'],
    demo: 'choice',
    secondary: ['Number Skills', 'Thinking Speed'],
  },
  'spatial-rotation': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Mental Rotation': 'Turn the shape in your head and choose the rotated version. A mirrored or altered shape is wrong even when it looks close.',
      '3D Shapes': 'Look at the shape on the left and turn it in your head. Choose the option that is the same shape rotated, not flipped or altered.',
      'Spatial Match': 'Rotate the shape mentally. Pick the option that is the same shape, turned. Mirrored shapes are wrong.',
      'Mirror Image': 'Turn the shape in your head. Choose the rotated version. A mirrored copy does not count.',
      'Shape Assembly': 'Mentally rotate the shape and find its match. Watch for options that are flipped.',
      'Visual Transformation': 'Rotate the shape mentally, then choose the option that matches. Altered shapes are wrong even when close.',
      'Cube Rotation': 'Picture the shape turning and pick the option that results. Flips and edits are not matches.',
      'Spatial Puzzles': 'Rotate mentally and compare. Only a true rotation is correct.',
    },
    cards: {
      'Mental Rotation': 'A shape is shown — pick the option that is the same shape turned.',
      '3D Shapes': 'A shape is shown — pick the option that is the same shape turned.',
      'Spatial Match': 'Find the option that matches the shape when rotated.',
      'Mirror Image': 'Pick the option that is the same shape turned, not flipped.',
      'Shape Assembly': 'Work out which option is the shape rotated into a new position.',
      'Visual Transformation': 'Track the shape through rotation and pick the matching option.',
      'Cube Rotation': 'Turn the shape in your head and choose the rotated version.',
      'Spatial Puzzles': 'Choose the option that shows the shape rotated.',
    },
    how: ['A shape appears on the left of the screen.', 'Picture it turning in your head — turning, not flipping.', 'Pick the option that is the same shape rotated.', 'A mirrored or altered shape is wrong even when it looks close.', 'Your score comes from correct answers.'],
    demo: 'rotation',
    secondary: ['Spatial Reasoning', 'Working Memory'],
  },
  'memory-matrix': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Memory Matrix': 'A grid appears and a handful of cells light up for about a second. When they clear, tap every cell that was lit, in any order. Clear it and the next grid is bigger with more dots.',
      'Pattern Recall': 'A grid appears and a handful of cells light up for about a second. When they clear, tap every cell that was lit, in any order. Clear it and the next grid is bigger.',
      'Memory Grid': 'Dots flash across a grid and vanish. Tap every cell that held a dot. Each cleared grid gets larger and busier.',
      'Image Recall': 'Cells light up together for a moment, then the grid goes blank. Tap every cell that was lit. The patterns grow as you clear them.',
      'Location Recall': 'Dots appear in specific cells and disappear. Tap every cell that held one. Later rounds use bigger grids and more dots.',
      'Memory Palace': 'Cells light up in a pattern and clear almost at once. Tap every cell that was part of it. Each success enlarges the grid.',
      'Map Memory': 'A set of cells lights up for about a second. Tap every cell that was lit once it clears. The layout grows each round you clear.',
    },
    cards: {
      'Memory Matrix': 'A pattern of dots flashes, then you tap every cell that was lit.',
      'Pattern Recall': 'A pattern of dots flashes, then you tap every cell that was lit.',
      'Memory Grid': 'Memorize which cells light up, then tap them all.',
      'Image Recall': 'A spread of cells lights up briefly — tap all of them afterward.',
      'Location Recall': 'Remember where the dots appeared, then tap those exact spots.',
      'Memory Palace': 'A pattern flashes across the grid; rebuild it from memory.',
      'Map Memory': 'Hold a flash of lit cells in mind and tap them back.',
    },
    how: ['An empty grid appears and a pattern of dots flashes for about a second.', 'The dots disappear and the grid goes blank.', 'Tap every cell that was lit. Any order is fine.', 'Clear the pattern and the next round uses a bigger grid with more dots.', 'Your score comes from the patterns you complete.'],
    demo: 'grid-recall',
    secondary: ['Working Memory', 'Attention'],
  },
  'speed-match': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Speed Match': 'Judge the pair in front of you and tap the answer. Speed adds to your score and a streak builds with every correct answer. A wrong answer breaks the streak.',
      'Flash Glance': 'A pair of symbols appears side by side. Tap Same if they are identical and Different if not. Speed adds to your score and a streak builds with every correct answer.',
      'Visual Sweeps': 'Judge the pair in front of you and tap the answer. Fast, correct answers build a streak. One wrong answer breaks it.',
      'Sound Sweeps': 'Two symbols, one decision. Answer as fast as you can; speed is scored alongside accuracy.',
      'Rapid Recognition': 'Tap Same or Different for each pair. The faster you are right, the better the score.',
      'Quick Compare': 'Two symbols appear together. Decide and tap. Correct answers extend your streak.',
      'Rapid Categorization': 'Look at the pair and tap the answer. Speed and accuracy both count.',
    },
    cards: {
      'Speed Match': 'Two symbols appear — tap Same or Different, as quickly as you can.',
      'Flash Glance': 'Two symbols appear — tap Same or Different, as quickly as you can.',
      'Visual Sweeps': 'Compare two symbols at a glance and call Same or Different.',
      'Sound Sweeps': 'Judge each pair quickly: Same or Different.',
      'Rapid Recognition': 'Recognize instantly whether the two symbols match.',
      'Quick Compare': 'Call Same or Different on each pair without hesitating.',
      'Rapid Categorization': 'Sort each pair into Same or Different on sight.',
    },
    how: ['Two symbols appear side by side.', 'Tap Same if they are identical, or Different if they are not.', 'Answer as fast as you can — speed adds to your score.', 'Correct answers build a streak, and a wrong answer breaks it.', 'Keep going to the end of the block.'],
    demo: 'same-different',
    secondary: ['Thinking Speed', 'Attention'],
  },
  'emotion-recognition': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Emotion Recognition': 'Read all of it before choosing anything, then pick the feeling or intention that fits the person described best. Later situations are subtler.',
      'Face Facts': 'Read the whole situation before choosing. Pick the feeling or intention that fits the person described. One telling detail usually settles it.',
      'Social Scenarios': 'Each item describes a moment between people. Pick the response that fits. Later situations are subtler.',
      'Perspective Taking': 'Read the scene and put yourself in their place. Choose the emotion or intention that matches. Details matter more as you go.',
      'Context Interpretation': 'Read all of it first, then pick the option that best explains how the person feels. Later items hide the clue in a single detail.',
      'Expression Recognition': 'Read the situation through, then pick the feeling that fits. Subtler cues appear later.',
    },
    cards: {
      'Emotion Recognition': 'Read a short situation and pick the emotion or intention that fits.',
      'Face Facts': 'Read a short situation and pick the emotion or intention that fits.',
      'Social Scenarios': 'Read the situation and choose the emotion that fits best.',
      'Perspective Taking': 'Work out how the person in the situation feels and choose it.',
      'Context Interpretation': 'Choose the emotion or intention that fits the situation.',
      'Expression Recognition': 'Identify the emotion or intention described and choose it.',
    },
    how: ['A short situation is described on screen.', 'Read all of it before choosing anything.', 'Pick the emotion or intention that fits the person described best.', 'Later situations are subtler — one telling detail usually settles it.', 'Your score comes from correct answers.'],
    demo: 'choice',
    secondary: ['Social Cognition', 'Verbal Intelligence'],
  },
  'go-no-go': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Go No-Go': 'A green circle means tap GO straight away. A red square means do nothing at all. Tapping on a red square costs more than a slow answer.',
      'Distraction Control': 'A shape appears in the middle. A green circle means tap GO straight away and a red square means do nothing. Tapping on a red square costs more than a slow answer.',
      'Sustained Focus': 'Shapes appear one at a time. Tap GO on every green circle and stay still on every red square. False starts count against you.',
      'Auditory Attention': 'Each shape is a cue. A green circle means tap GO. A red square means no action at all. Keep it up to the end of the block.',
      'Visual Detection': 'Tap GO when a green circle appears and do nothing when a red square does. Accuracy and speed both feed your score.',
    },
    cards: {
      'Go No-Go': 'Tap GO on green circles and hold still on red squares.',
      'Distraction Control': 'Tap GO on green circles and hold still on red squares.',
      'Sustained Focus': 'React to green circles and ignore red squares for the whole block.',
      'Auditory Attention': 'Answer the green circles and let the red squares pass.',
      'Visual Detection': 'Spot the go signal and hold back on the stop signal.',
    },
    how: ['A shape appears in the middle of the screen.', 'A green circle means go: tap GO as soon as you see one.', 'A red square means stop: do nothing at all.', 'Tapping on a red square is a false start and costs you more than a slow answer.', 'Your score comes from fast, correct reactions.'],
    demo: 'go-no-go',
    secondary: ['Attention', 'Self-Control & Planning'],
  },
  'sequence-recall': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Sequence Recall': 'Tiles light up one after another. When the lights stop, tap the same tiles in the same order. Each clean run adds one more tile; a miss shortens the next run so you stay in play.',
      'Number Recall': 'Tiles light up one after another. When the lights stop, tap the same tiles in the same order. Each clean run adds one more tile; a miss shortens the next run.',
      'Letter Recall': 'Tiles light up in a fixed order. When they stop, tap them back in that order. Get it right and the run grows by one tile; get it wrong and the next run is a step shorter.',
      'Spatial Sequence': 'The tiles light up across the grid in a set order. Tap them back in that order once the lights stop. The run lengthens each time you clear it.',
      'Reverse Sequence': 'Tiles light up one after another. When they stop, tap the same tiles in the same order. Accuracy grows the run; a slip steps it back down.',
    },
    cards: {
      'Sequence Recall': 'Watch tiles light up in order, then tap them back in the same sequence.',
      'Number Recall': 'A run of tiles lights up in order — hold the sequence in mind and tap it back.',
      'Letter Recall': 'Watch a sequence of tiles light up, then reproduce the order from memory.',
      'Spatial Sequence': 'Follow the order tiles light up, then tap the same positions in the same order.',
      'Reverse Sequence': 'Hold a run of tiles in mind, then tap the sequence back.',
    },
    how: ["A grid of tiles appears. Watch which tiles light up, and in what order — don't tap anything yet.", 'When the lights stop, tap the same tiles in the order you saw them.', 'Get it right and the next round adds one more tile to remember.', 'Get it wrong and the round restarts a step shorter, so you stay in play.', 'Your score comes from the longest sequence you complete.'],
    demo: 'sequence',
    secondary: ['Working Memory', 'Attention'],
  },
  'target-tracker': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Target Tracker': 'One dot is highlighted as yours, then the highlight fades and they all move. Follow yours with your eyes and click it. A correct click marks a new target.',
      'Object Tracking': 'Several dots appear and one is highlighted as yours. The highlight fades and they all move; follow yours with your eyes and click it. Each correct click marks a new target.',
      'Divided Attention': 'One dot is highlighted before everything starts moving. Keep your eyes on it as the highlight fades and click it. A correct click sets a new target.',
      'Peripheral Vision': 'Dots move around the screen and one of them is yours. Follow it without losing it and click it. Each hit sets a fresh target.',
      'Multi-Task Challenge': 'One dot is marked as yours, then the marks vanish and everything moves. Track your dot and click it. A correct click marks a new one.',
    },
    cards: {
      'Target Tracker': 'Follow one moving dot among several and click it when asked.',
      'Object Tracking': 'Follow one moving dot among several and click it when asked.',
      'Divided Attention': 'Track your dot through a crowd of moving dots and click it.',
      'Peripheral Vision': 'Keep your eyes on a moving target and catch it before it changes.',
      'Multi-Task Challenge': 'Follow your own moving dot and click it among the others.',
    },
    how: ['Several dots appear and one of them is highlighted. That is your target — note where it is.', 'The dots start moving and the highlight fades away.', 'Follow your dot with your eyes and click it before it changes again.', 'A correct click marks a new target and the dots keep moving.', 'Your score comes from how many targets you catch.'],
    demo: 'tracking',
    secondary: ['Attention', 'Working Memory'],
  },
  'visual-search': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Visual Search': 'Every symbol matches except one. Find the odd one out and click it. The grid gets larger and busier each time you clear it.',
      'Focus Finder': 'Every symbol matches except one. Find the odd one out and click it. The grid gets larger and busier each time you clear it.',
      'Selective Attention': 'A grid of symbols appears with exactly one that does not match. Click it. Each success adds more symbols to sift through.',
      'Change Detection': 'The grid is uniform apart from a single symbol. Spot it and click it. The next grid is denser.',
      'Symbol Search': 'Scan for the odd symbol and click it. Speed counts, and the grid grows every time you find one.',
    },
    cards: {
      'Visual Search': 'Scan a grid of identical symbols and click the one that differs.',
      'Focus Finder': 'Scan a grid of identical symbols and click the one that differs.',
      'Selective Attention': 'Pick the single different symbol out of a busy grid.',
      'Change Detection': 'Find the one symbol in the grid that breaks the pattern.',
      'Symbol Search': 'Sweep the grid and click the symbol that does not belong.',
    },
    how: ['A grid of symbols appears. They are all the same except one.', "Scan the grid for the symbol that doesn't match the rest.", 'Click that odd one out.', 'The grid gets larger and busier each time you succeed.', 'Your score comes from how quickly you find each one.'],
    demo: 'search',
    secondary: ['Attention', 'Thinking Speed'],
  },
  'n-back': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'N-Back Challenge': 'Tap Match only when the current letter matches the one shown a set number of steps earlier, which the screen states. Stay still for every other letter. Tapping on a non-match counts against your accuracy.',
      'Dual Memory': 'Letters appear one at a time. Tap Match only when the current letter matches the one shown a set number of steps earlier. Tapping on a non-match costs accuracy.',
      'Cognitive Load': 'Letters arrive one at a time. Tap Match when the current letter is the same as the one a set number of steps back. Stay still otherwise, since most items are not matches.',
    },
    cards: {
      'N-Back Challenge': 'Letters appear one by one — tap Match when one repeats a set number of steps back.',
      'Dual Memory': 'Items appear one by one — tap Match when one repeats a set number of steps back.',
      'Cognitive Load': 'Keep the last few items in mind and spot when one repeats.',
    },
    how: ['Letters appear one at a time, a couple of seconds apart.', 'Tap Match only when the letter on screen is the same as the one a set number of steps back — the screen tells you how many.', 'Stay still for every other letter. Most of them are not matches.', 'Tapping Match on a wrong letter counts against your accuracy.', 'Keep going to the end of the block. Your score comes from the matches you caught.'],
    demo: 'n-back',
    secondary: ['Working Memory', 'Attention'],
  },
  stroop: {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Impulse Control': 'Ignore what the word says and name the color it is printed in. The two rarely agree, so take the moment you need to see the color.',
      'Rule Inhibition': 'Ignore what the word says and name the color it is printed in. The two rarely agree, so take the moment you need.',
    },
    cards: {
      'Impulse Control': 'A color word is printed in a different ink — answer with the ink color.',
      'Rule Inhibition': 'A color word is printed in a different ink — answer with the ink color.',
    },
    how: ['A color word appears, printed in a different ink color.', 'Ignore what the word says.', 'Answer with the color the word is printed in.', 'The word and the ink rarely agree, so take the moment you need to see the color.', 'Your score comes from fast, correct answers.'],
    demo: 'stroop',
    secondary: ['Self-Control & Planning', 'Attention'],
  },
};

// Card line for an exercise: live card text when we have it, otherwise our placeholder desc.
export const gameCardText = (game) => {
  const meta = ENGINE_META[game.engine] || {};
  return (meta.cards && meta.cards[game.name]) || game.desc;
};

/* Short looping demo shown before a session starts. */
export function DemoAnimation({ type }) {
  switch (type) {
    case 'sequence':
      return <div className="demo-stage demo-seq"><span className="dcell a" /><span className="dcell" /><span className="dcell b" /><span className="dcell" /><span className="dcell c" /><span className="dcell" /></div>;
    case 'grid-recall':
      return <div className="demo-stage demo-matrix"><span className="dcell" /><span className="dcell a" /><span className="dcell" /><span className="dcell b" /><span className="dcell" /><span className="dcell" /><span className="dcell" /><span className="dcell c" /><span className="dcell" /></div>;
    case 'pairs':
      return <div className="demo-stage demo-match"><span className="dcard a">?</span><span className="dcard b">?</span><span className="dcard c">?</span><span className="dcard d">?</span></div>;
    case 'tracking':
      return <div className="demo-stage demo-track"><span className="ddot other" /><span className="ddot target" /></div>;
    case 'go-no-go':
      return <div className="demo-stage demo-gonogo"><span className="dgo a">GO</span><span className="dgo b">STOP</span></div>;
    case 'stroop':
      return <div className="demo-stage demo-stroop"><span className="dword">RED</span><span className="drule">INK COLOUR</span></div>;
    case 'search':
      return <div className="demo-stage demo-search">{[...Array(12)].map((_, i) => <span key={i}>{i === 7 ? <b className="odd">◆</b> : '◇'}</span>)}</div>;
    case 'same-different':
      return <div className="demo-stage demo-speedmatch"><span className="dcard">K7P2</span><span className="dvs">vs</span><span className="dcard b">K7P2</span></div>;
    case 'math':
      return <div className="demo-stage demo-math"><span>7 + 5 = <b className="a">12</b><b className="b">11</b></span></div>;
    case 'rule-switch':
      return <div className="demo-stage demo-switch"><span className="drule a">MATCH BY COLOUR</span><span className="drule b">MATCH BY SHAPE</span><span className="dshape" /></div>;
    case 'rotation':
      return <div className="demo-stage demo-rotate"><span className="drot"><i /><i /><i /></span></div>;
    case 'choice':
      return <div className="demo-stage demo-logic"><span>2, 4, 6, <b className="a">8</b><b className="b">9</b></span></div>;
    case 'analogy':
      return <div className="demo-stage demo-analogy"><span>HOT : COLD :: UP : <b className="a">DOWN</b></span></div>;
    case 'route':
      return <div className="demo-stage demo-planner"><span className="dtok" /><span className="dgoal">★</span></div>;
    case 'choice-emotion':
      return <div className="demo-stage demo-emotion"><span className="a">😊</span><span className="b">😢</span></div>;
    case 'n-back':
      return <div className="demo-stage demo-nback"><span className="a">B</span><span className="b">D</span><span className="c">B</span><span className="dmatch">MATCH</span></div>;
    default:
      return null;
  }
}
