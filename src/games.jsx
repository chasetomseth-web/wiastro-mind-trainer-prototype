import React, { useEffect, useMemo, useRef, useState } from 'react';
import { READING_BANK, VOCAB_BANK, LOGIC_BANK, ANALOGY_BANK, SOCIAL_BANK, makeBankQuestion, shuffleWithRng } from './contentBanks.js';
import { recordRecent, pickFromBank, pickFreshGenerated } from './antiRepetition.js';
import { setTimeoutPaused, clearTimeoutPaused, requestFrame, cancelFrame, now as clockNow, isPaused as clockPaused } from './clock.js';

/* ================= Scoring rules =================
   Every correct answer scores 10 points + 2 per difficulty level.
   Game levels run from 1 to 10. Every player starts at level 3.
   Two correct answers in a row move the game level up one.
   A wrong answer resets the streak but keeps the current level.
   These game points do not raise the Player Level on Home. */
import { START_LEVEL, MAX_LEVEL, SESSION_TRIALS } from './gameConstants.js';
export { START_LEVEL, MAX_LEVEL, SESSION_TRIALS };
export const pointsForLevel = (level) => 10 + 2 * level;
const clampLevel = (l) => {
  if (l === undefined || l === null || l === '') return START_LEVEL;
  const n = Number(l);
  if (!Number.isFinite(n)) return START_LEVEL;
  return Math.min(MAX_LEVEL, Math.max(1, Math.round(n)));
};

export function createScorer(startLevel) {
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

export function useScorer(level) {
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

// Track timeouts so engines can clear them on unmount. A finished or exited
// session must never set state afterward.
function useTimers() {
  const ids = useRef(new Set());
  useEffect(() => () => { ids.current.forEach(clearTimeoutPaused); ids.current.clear(); }, []);
  const set = (fn, ms) => {
    const id = setTimeoutPaused(() => { ids.current.delete(id); fn(); }, ms);
    ids.current.add(id);
    return id;
  };
  return { set };
}

function useMeasure() {
  const ref = useRef(0);
  return {
    reset: () => { ref.current = clockNow(); },
    lap: () => { const t = clockNow() - ref.current; ref.current = clockNow(); return t; },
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

// Shared anti-repetition picker for question engines. The parent passes the
// synced `data.antiRepetition` map and a callback that saves each new key.
function useQuestionPicker(recent, onRecent) {
  const histRef = useRef(null);
  if (histRef.current === null) histRef.current = { ...(recent && typeof recent === 'object' ? recent : {}) };
  const recentFor = (bank) => histRef.current[bank] || [];
  const note = (bank, key) => {
    if (!key) return;
    histRef.current = { ...histRef.current, [bank]: recordRecent(recentFor(bank), key) };
    if (onRecent) onRecent(bank, key);
  };
  return { recentFor, note };
}

/* ================= 1. Sequence recall (5 exercises) ================= */
function SequenceEngine({ game, level, onFinish, recent, onRecent }) {
  const isNum = game.slug === 'number-recall';
  const isLetter = game.slug === 'letter-recall';
  const isReverse = game.slug === 'reverse-sequence';
  const timers = useTimers();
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
  const lastSeqKeyRef = useRef('');

  useEffect(() => {
    const bank = `proc:${game.slug}`;
    const blocked = [...((recent && recent[bank]) || []), ...(lastSeqKeyRef.current ? [lastSeqKeyRef.current] : [])];
    const s = pickFreshGenerated(blocked, () => Array.from({ length: runLen }, () => rnd(9)), (arr) => `seq:${arr.join('')}`);
    const seqKey = `seq:${s.join('')}`;
    lastSeqKeyRef.current = seqKey;
    if (onRecent) onRecent(bank, seqKey);
    setSeq(s);
    setInput([]);
    setFeedback(null);
    setPhase('show');
    let k = 0;
    const timers = [];
    const step = () => {
      if (k > 0) setActive(-1);
      if (k >= s.length) {
        timers.push(setTimeoutPaused(() => { m.reset(); setPhase('input'); }, 320));
        return;
      }
      const idx = s[k];
      timers.push(setTimeoutPaused(() => { setActive(idx); k += 1; timers.push(setTimeoutPaused(step, 560)); }, 380));
    };
    step();
    return () => timers.forEach(clearTimeoutPaused);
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
    timers.set(() => setActive(-1), 160);
    const target = isReverse ? [...seq].reverse() : seq;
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
      timers.set(nextRun, 700);
    } else if (next.some((v, idx) => v !== target[idx])) {
      record(false);
      timesRef.current.push(m.lap());
      setPhase('feedback');
      setRunLen(Math.max(2, runLen - 1));
      setFeedback('Wrong tile — the next run is one tile shorter');
      setActive(-1);
      timers.set(nextRun, 750);
    }
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Run {runNo + 1} of {totalRuns} · Longest {bestRun} tiles</span><Hud hud={hud} /><span>{phase === 'show' ? `Watch ${runLen} tiles…` : phase === 'input' ? (isReverse ? 'Tap them in reverse order' : 'Tap them in the same order') : feedback}</span></div>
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
// Three real variants: letter N-back, dual (letter + position) N-back, and
// colour N-back where the shape is a distraction.
export const NBACK_VARIANT_FOR = { 'n-back': 'letters', 'dual-memory': 'dual', 'cognitive-load': 'colour' };
const NBACK_LETTERS = 'BDFHKLNPRTVX'.split('');
const NBACK_SHAPES = ['circle', 'square', 'triangle', 'diamond'];
const NBACK_COLOURS = [
  { n: 'Red', c: '#dc2626' }, { n: 'Blue', c: '#2563eb' }, { n: 'Green', c: '#15803d' }, { n: 'Amber', c: '#b45309' },
];
export function nBackN(level, variant = 'letters') {
  if (variant === 'dual') return level >= 8 ? 3 : level >= 4 ? 2 : 1;
  if (variant === 'colour') return level >= 7 ? 3 : 2;
  return level >= 6 ? 3 : 2;
}
export function nBackItemEquals(a, b, variant) {
  if (!a || !b) return false;
  if (variant === 'dual') return a.letter === b.letter && a.pos === b.pos;
  if (variant === 'colour') return a.colour.n === b.colour.n;
  return a === b;
}
export function makeNBackStream(variant, n, total = SESSION_TRIALS) {
  const make = () => {
    if (variant === 'dual') return { letter: pick(NBACK_LETTERS), pos: rnd(9) };
    if (variant === 'colour') return { shape: pick(NBACK_SHAPES), colour: pick(NBACK_COLOURS) };
    return pick(NBACK_LETTERS);
  };
  const stream = Array.from({ length: total }, make);
  // Two guaranteed matches so the session tests both tapping and holding.
  for (const i of [n + 1, n + 5]) {
    if (i < total) {
      const prev = stream[i - n];
      stream[i] = variant === 'letters' ? prev : { ...prev };
    }
  }
  return stream;
}
function nBackStreamKey(stream, variant, n) {
  return `stream:${variant}:${n}:${stream.map((x) => (
    variant === 'dual' ? `${x.letter}${x.pos}` : variant === 'colour' ? `${x.shape}${x.colour.n || x.colour.name || x.colour}` : x
  )).join('')}`;
}
function NBackEngine({ game, level, onFinish, recent, onRecent }) {
  const timers = useTimers();
  const variant = NBACK_VARIANT_FOR[game.slug] || 'letters';
  const n = nBackN(level, variant);
  const total = SESSION_TRIALS;
  const [stream] = useState(() => {
    const bank = `proc:${game.slug}`;
    const blocked = (recent && recent[bank]) || [];
    return pickFreshGenerated(blocked, () => makeNBackStream(variant, n, total), (arr) => nBackStreamKey(arr, variant, n));
  });
  const [step, setStep] = useState(0);
  const [responded, setResponded] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();
  const respondedRef = useRef(false);
  const windowMs = variant === 'dual' ? 2200 : variant === 'colour' ? 1600 : 1400;

  useEffect(() => {
    if (onRecent) onRecent(`proc:${game.slug}`, nBackStreamKey(stream, variant, n));
  }, []);

  useEffect(() => {
    if (step >= total) { finish(onFinish, scorer, timesRef.current, 2); return; }
    respondedRef.current = false;
    setResponded(false);
    setFeedback(null);
    m.reset();
    timers.set(() => {
      const isMatch = step >= n && nBackItemEquals(stream[step], stream[step - n], variant);
      const ok = respondedRef.current === isMatch;
      record(ok);
      timesRef.current.push(m.lap());
      setFeedback(isMatch ? (respondedRef.current ? 'Correct match' : 'You missed a match') : (respondedRef.current ? 'False alarm' : 'Correct, no match'));
      timers.set(() => setStep((s) => s + 1), 480);
    }, windowMs);
  }, [step]);

  const match = () => {
    if (respondedRef.current) return;
    respondedRef.current = true;
    setResponded(true);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (clockPaused()) return;
      if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) match();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [step]);

  const prompt = variant === 'dual'
    ? `Tap MATCH only when BOTH the letter and the dot position repeat ${n} step${n === 1 ? '' : 's'} back`
    : variant === 'colour'
      ? `Tap MATCH when the COLOUR repeats ${n} steps back — ignore the shape`
      : `Tap MATCH when the letter repeats ${n} steps back (N = ${n})`;
  const item = stream[step];
  return (
    <div className="engine">
      <div className="trialbar"><span>Step {Math.min(step + 1, total)} of {total}</span><Hud hud={hud} /><span>{feedback || prompt}</span></div>
      {step < total && (
        <>
          {variant === 'letters' && <div className="nback-letter">{item}</div>}
          {variant === 'dual' && (
            <>
              <div className="nback-letter">{item.letter}</div>
              <div role="img" aria-label={`Dot position ${item.pos + 1} of 9`} style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 44px)', gap: 6, justifyContent: 'center', margin: '0 auto 14px' }}>
                {Array.from({ length: 9 }, (_, i) => (
                  <span key={i} style={{ width: 44, height: 44, borderRadius: 10, background: i === item.pos ? 'var(--accent)' : 'var(--soft, #efeafc)', display: 'inline-block' }} />
                ))}
              </div>
            </>
          )}
          {variant === 'colour' && (
            <div style={{ display: 'flex', justifyContent: 'center', margin: '10px 0 18px' }}>
              <Shape shape={item.shape} color={item.colour} size={86} />
            </div>
          )}
          <button className={'btn primary big' + (responded ? ' done' : '')} onClick={match} disabled={responded}>MATCH</button>
          <p className="muted small" aria-live="polite">{feedback || ' '}</p>
        </>
      )}
    </div>
  );
}

/* ================= 3. Memory matrix (7 exercises) ================= */
// Growing grid: each cleared pattern brings a bigger grid with more dots. Score = patterns completed.
export function makeGridRound(gridN, level) {
  const count = Math.min(gridN * gridN - 2, 3 + Math.min(3, Math.floor((level - 1) / 2)) + Math.max(0, gridN - 4));
  return { n: gridN, count };
}
export const LARGE_GRID_SLUGS = ['map-memory', 'image-recall', 'memory-palace'];
function GridEngine({ game, level, onFinish, recent, onRecent }) {
  const timers = useTimers();
  // Spatial and map-style grids open bigger than the plain memory grids.
  const startN = LARGE_GRID_SLUGS.includes(game.slug) ? 5 : 4;
  const [round, setRound] = useState(() => makeGridRound(startN, level));
  const [patterns, setPatterns] = useState(0);
  const [phase, setPhase] = useState('show');
  const [target, setTarget] = useState([]);
  const [chosen, setChosen] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const patternsRef = useRef(0);
  const lastPatternRef = useRef('');
  const m = useMeasure();
  const { n, count } = round;

  useEffect(() => {
    const bank = `proc:${game.slug}`;
    const blocked = [...((recent && recent[bank]) || []), ...(lastPatternRef.current ? [lastPatternRef.current] : [])];
    const keyOf = (arr) => `grid:${n}:${[...arr].sort((a, b) => a - b).join(',')}`;
    const cells = pickFreshGenerated(blocked, () => shuffle(Array.from({ length: n * n }, (_, i) => i)).slice(0, count), keyOf);
    const patternKey = keyOf(cells);
    lastPatternRef.current = patternKey;
    if (onRecent) onRecent(bank, patternKey);
    setTarget(cells);
    setChosen([]);
    setFeedback(null);
    setPhase('show');
    const t1 = setTimeoutPaused(() => { m.reset(); setPhase('input'); }, 600 + count * 190);
    return () => clearTimeoutPaused(t1);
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
        timers.set(() => {
          if (patternsRef.current >= 8) finishGrid();
          else setRound(makeGridRound(nextN, scorer.state.level));
        }, 650);
      } else {
        setFeedback('Not quite');
        timers.set(finishGrid, 750);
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
export function matchDeck(pool, pairs) {
  return shuffle([...pool.slice(0, pairs), ...pool.slice(0, pairs)].map((face, i) => ({ face, id: i })));
}
// Each exercise name gets its own card set, so the ten memory-match exercises
// are not just the same board with a different title.
const MATCH_POOLS = {
  icons: ['🧠', '📚', '🗺️', '🔑', '🕯️', '🎯', '🌙', '🧩'],
  faces: ['😀', '😎', '🤓', '🥳', '😺', '🐶', '🦊', '🐼'],
  objects: ['⌚', '📱', '🎈', '🧸', '🎁', '🪁', '⚽', '🍎'],
  marks: ['❤️', '⭐', '🔥', '💧', '🌱', '🧵', '✏️', '📖'],
  colours: ['🔴', '🔵', '🟢', '🟡', '🟣', '🟠', '⚪', '⚫'],
};
export const MATCH_POOL_FOR = {
  'memory-match': 'icons',
  'name-recall': 'faces',
  'face-recall': 'faces',
  'face-recognition': 'faces',
  'object-association': 'objects',
  'word-association': 'marks',
  'story-recall': 'marks',
  'delayed-recall': 'colours',
  'concept-recall': 'icons',
  'social-memory': 'faces',
};
function MatchEngine({ game, level, onFinish, recent, onRecent }) {
  const timers = useTimers();
  const pool = MATCH_POOLS[MATCH_POOL_FOR[game.slug] || (game.skill === 'long-term-memory' || game.skill === 'social-cognition' ? 'icons' : 'colours')];
  const boardsTarget = 3;
  const startPairs = level >= 6 ? 4 : 3;
  const [board, setBoard] = useState(0);
  const [pairs, setPairs] = useState(startPairs);
  const lastDeckKeyRef = useRef('');
  const deckKey = (cards) => `match:${cards.length / 2}:${[...new Set(cards.map((c) => c.face))].sort().join('|')}`;
  const freshDeck = (pairsCount) => {
    const bank = `proc:${game.slug}`;
    const blocked = [...((recent && recent[bank]) || []), ...(lastDeckKeyRef.current ? [lastDeckKeyRef.current] : [])];
    const deck = pickFreshGenerated(blocked, () => matchDeck(pool, pairsCount), deckKey);
    lastDeckKeyRef.current = deckKey(deck);
    return deck;
  };
  const [cards, setCards] = useState(() => freshDeck(startPairs));
  const [flipped, setFlipped] = useState([]);
  const [matched, setMatched] = useState([]);
  const [turns, setTurns] = useState(0);
  const [busy, setBusy] = useState(false);
  const scoreRef = useRef(0);
  const boardRef = useRef(0);
  const turnsRef = useRef(0);
  const { scorer, record, hud } = useScorer(level);

  useEffect(() => {
    if (onRecent && cards.length) onRecent(`proc:${game.slug}`, deckKey(cards));
  }, [cards]);

  const startBoard = (pairsCount, boardIdx) => {
    setCards(freshDeck(pairsCount));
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
      timers.set(() => {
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
            timers.set(() => startBoard(Math.min(pool.length, pairs + 1), nextBoard), 650);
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
// Five variants: single target, target preview (dots wait, then speed up),
// two targets at once, no-colour-cue tracking, and two targets plus a red decoy.
// Every variant also has an accessible 'still mode' (no canvas, no motion):
// spots light up, then hide, and the player picks with labelled buttons.
export const TRACK_MODE_FOR = {
  'target-tracker': 'single',
  'object-tracking': 'preview',
  'divided-attention': 'two',
  'peripheral-vision': 'nocue',
  'multi-task-challenge': 'decoy',
};
export function trackConfig(slug, level = 3) {
  const mode = TRACK_MODE_FOR[slug] || 'single';
  const base = 4 + Math.min(3, Math.floor((level - 1) / 2));
  switch (mode) {
    case 'preview': return { mode, dots: base + 1, speed: 1.35, targets: 1, previewMs: 1100, highlightMs: 1200, uniform: false, decoy: false };
    case 'two': return { mode, dots: base + 2, speed: 1, targets: 2, previewMs: 0, highlightMs: 1100, uniform: false, decoy: false };
    case 'nocue': return { mode, dots: base + 1, speed: 1.2, targets: 1, previewMs: 0, highlightMs: 700, uniform: true, decoy: false };
    case 'decoy': return { mode, dots: base + 2, speed: 1.15, targets: 2, previewMs: 0, highlightMs: 1100, uniform: false, decoy: true };
    default: return { mode: 'single', dots: base, speed: 1, targets: 1, previewMs: 0, highlightMs: 1000, uniform: false, decoy: false };
  }
}
export function pickTrackTargets(count, dotCount, decoy = -1, avoid = []) {
  const pool = Array.from({ length: dotCount }, (_, i) => i).filter((i) => i !== decoy && !avoid.includes(i));
  const picked = shuffle(pool).slice(0, Math.min(count, pool.length));
  if (picked.length < count) {
    const extra = Array.from({ length: dotCount }, (_, i) => i).filter((i) => i !== decoy && !picked.includes(i));
    picked.push(...shuffle(extra).slice(0, count - picked.length));
  }
  return picked;
}
function TrackCanvas({ cfg, level, onFinish }) {
  const totalAttempts = SESSION_TRIALS;
  const canvasRef = useRef(null);
  const [phase, setPhase] = useState('run');
  const [msg, setMsg] = useState('Watch the highlighted dot.');
  const [caught, setCaught] = useState(0);
  const [attempts, setAttempts] = useState(0);
  const stateRef = useRef({ dots: [], targets: [], decoy: -1, raf: 0, highlightAt: 0 });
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
    const dots = Array.from({ length: cfg.dots }, () => ({
      x: 40 + Math.random() * (W - 80), y: 40 + Math.random() * (H - 80),
      vx: (Math.random() - 0.5) * 220 + (Math.random() < 0.5 ? 70 : -70), vy: (Math.random() - 0.5) * 220 + (Math.random() < 0.5 ? 70 : -70),
    }));
    const decoy = cfg.decoy ? cfg.dots - 1 : -1;
    stateRef.current = { dots, targets: pickTrackTargets(cfg.targets, dots.length, decoy), decoy, raf: 0, highlightAt: clockNow() };
    m.reset();
    let last = clockNow();
    let raf = 0;
    const draw = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const since = now - stateRef.current.highlightAt;
      const holding = cfg.previewMs > 0 && since < cfg.previewMs;
      if (!holding) {
        for (const d of dots) {
          d.x += d.vx * dt * cfg.speed; d.y += d.vy * dt * cfg.speed;
          if (d.x < R || d.x > W - R) { d.vx *= -1; d.x = Math.max(R, Math.min(W - R, d.x)); }
          if (d.y < R || d.y > H - R) { d.vy *= -1; d.y = Math.max(R, Math.min(H - R, d.y)); }
        }
      }
      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = '#f6f4ff';
      ctx.fillRect(0, 0, W, H);
      dots.forEach((d, i) => {
        const isTarget = stateRef.current.targets.includes(i);
        const isDecoy = i === stateRef.current.decoy;
        ctx.beginPath();
        ctx.arc(d.x, d.y, R, 0, Math.PI * 2);
        let fill;
        if (isDecoy) fill = '#b91c1c';
        else if (isTarget && since < cfg.highlightMs) fill = '#f59e0b';
        else if (cfg.uniform) fill = '#7c3aed';
        else fill = isTarget ? '#6d28d9' : '#a78bfa';
        ctx.fillStyle = fill;
        ctx.fill();
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#fff';
        ctx.stroke();
      });
      raf = requestFrame(draw);
      stateRef.current.raf = raf;
    };
    raf = requestFrame(draw);
    return () => cancelFrame(raf);
  }, []);

  const onClick = (e) => {
    if (phase !== 'run') return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * W;
    const y = ((e.clientY - rect.top) / rect.height) * H;
    const { dots, targets, decoy } = stateRef.current;
    let best = -1, bestD = Infinity;
    dots.forEach((d, i) => { const dist = Math.hypot(d.x - x, d.y - y); if (dist < bestD) { bestD = dist; best = i; } });
    const hitDecoy = best === decoy && bestD < 40;
    const ok = !hitDecoy && bestD < 40 && targets.includes(best);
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
    stateRef.current.targets = pickTrackTargets(cfg.targets, dots.length, decoy, targets);
    stateRef.current.highlightAt = clockNow();
    m.reset();
    setMsg(hitDecoy ? 'That was the red decoy — a miss. New target marked.' : ok ? (cfg.targets > 1 ? 'Caught one — new targets marked. Follow them.' : 'Caught it — new target marked. Follow it.') : 'Missed — new target marked. Follow it.');
  };

  const prompt = cfg.mode === 'two' ? 'Two dots are highlighted. Follow both and click either one.'
    : cfg.mode === 'decoy' ? 'Two dots are yours. Never click the red decoy.'
      : cfg.mode === 'preview' ? 'Memorise your dot while they wait, then follow it when they move.'
        : cfg.mode === 'nocue' ? 'Watch which dot is yours. After the highlight, all dots look the same.'
          : 'Watch the highlighted dot.';
  return (
    <>
      <div className="trialbar"><span>Targets caught: {caught} · Attempts {attempts} of {totalAttempts}</span><Hud hud={hud} /><span>{msg || prompt}</span></div>
      <canvas ref={canvasRef} width={W} height={H} className="trackcanvas" onClick={onClick} role="img" aria-label="Moving dots. Use still mode for a keyboard and screen-reader version." />
      <p className="muted small center">{prompt}</p>
    </>
  );
}

// Accessible still mode: no motion, no canvas. A spot is highlighted for a moment,
// then hides, and the player picks the spot from labelled buttons.
function TrackStill({ cfg, level, onFinish }) {
  const timers = useTimers();
  const totalAttempts = SESSION_TRIALS;
  const spots = 8;
  const [attempts, setAttempts] = useState(0);
  const [caught, setCaught] = useState(0);
  const [targets, setTargets] = useState([]);
  const [picked, setPicked] = useState(-1);
  const [phase, setPhase] = useState('show');
  const [feedback, setFeedback] = useState('');
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();
  const attemptsRef = useRef(0);
  const caughtRef = useRef(0);

  const begin = () => {
    setTargets(pickTrackTargets(cfg.targets, spots));
    setPicked(-1);
    setFeedback('');
    setPhase('show');
    m.reset();
    timers.set(() => setPhase('pick'), 1300);
  };
  useEffect(() => { begin(); }, []);

  const choose = (i) => {
    if (phase !== 'pick' || picked !== -1) return;
    setPicked(i);
    const ok = targets.includes(i);
    record(ok);
    timesRef.current.push(m.lap());
    attemptsRef.current += 1;
    setAttempts(attemptsRef.current);
    if (ok) { caughtRef.current += 1; setCaught(caughtRef.current); }
    const where = targets.map((t) => t + 1).join(' and ');
    if (attemptsRef.current >= totalAttempts) {
      setPhase('done');
      setFeedback(ok ? 'Correct — session complete' : `The target was in spot ${where}. Session complete.`);
      finish(onFinish, scorer, timesRef.current, 3, { score: caughtRef.current * pointsForLevel(scorer.state.maxLevel) });
      return;
    }
    setPhase('feedback');
    setFeedback(ok ? 'Correct — you found the target.' : `Miss — the target was in spot ${where}.`);
    timers.set(begin, 1000);
  };

  const status = phase === 'show' ? `Remember spot ${targets.map((t) => t + 1).join(' and ')}.` : phase === 'pick' ? (cfg.targets > 1 ? 'Now choose either spot that was highlighted.' : 'Now choose the spot that was highlighted.') : feedback;
  return (
    <>
      <div className="trialbar"><span>Targets caught: {caught} · Attempts {attempts} of {totalAttempts}</span><Hud hud={hud} /><span>Still mode · no motion</span></div>
      <p className="center" role="status" aria-live="polite">{status}</p>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, maxWidth: 440, margin: '12px auto' }}>
        {Array.from({ length: spots }, (_, i) => {
          const isTarget = targets.includes(i);
          const revealed = phase !== 'show' && phase !== 'pick';
          const style = phase === 'show' && isTarget ? { background: '#b45309', color: '#fff' } : phase === 'feedback' && isTarget ? { background: '#15803d', color: '#fff' } : picked === i && !isTarget ? { background: '#b91c1c', color: '#fff' } : undefined;
          return (
            <button key={i} type="button" className="optionbtn" style={style} onClick={() => choose(i)} disabled={phase !== 'pick'} aria-label={`Spot ${i + 1}${phase === 'show' && isTarget ? ' (target)' : ''}${revealed && isTarget ? ' (was the target)' : ''}`}>
              {i + 1}{phase === 'show' && isTarget ? ' ★' : ''}
            </button>
          );
        })}
      </div>
    </>
  );
}
function TrackEngine({ game, level, onFinish }) {
  const cfg = trackConfig(game.slug, level);
  const [still, setStill] = useState(() => {
    try { return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  });
  return (
    <div className="engine">
      {still
        ? <TrackStill key="still" cfg={cfg} level={level} onFinish={onFinish} />
        : <TrackCanvas key="canvas" cfg={cfg} level={level} onFinish={onFinish} />}
      <p className="center" style={{ marginTop: 10 }}>
        <button type="button" className="btn ghost small" onClick={() => setStill((s) => !s)}>{still ? 'Use moving dots instead' : 'Switch to still mode (no motion)'}</button>
      </p>
      <p className="muted small center">Switching mode restarts this drill from the first attempt.</p>
    </div>
  );
}

/* ================= 6. Go / no-go (5 exercises) ================= */
// Five variants: classic, visual distraction, sustained long block, reversed rule
// (tap the red square, hold on the green circle) and a fast visual-detection block.
export const GONOGO_MODE_FOR = {
  'go-no-go': 'classic',
  'distraction-control': 'distraction',
  'sustained-focus': 'sustained',
  'auditory-attention': 'reversal',
  'visual-detection': 'speed',
};
export function goNoGoConfig(slug) {
  switch (GONOGO_MODE_FOR[slug] || 'classic') {
    case 'distraction': return { mode: 'distraction', windowMs: 900, gapMs: 380, goProb: 0.65, decoys: 3, tapOnSquare: false, feedbackMs: 320 };
    case 'sustained': return { mode: 'sustained', windowMs: 1150, gapMs: 280, goProb: 0.55, decoys: 0, tapOnSquare: false, feedbackMs: 200 };
    case 'reversal': return { mode: 'reversal', windowMs: 900, gapMs: 380, goProb: 0.65, decoys: 0, tapOnSquare: true, feedbackMs: 320 };
    case 'speed': return { mode: 'speed', windowMs: 520, gapMs: 340, goProb: 0.75, decoys: 0, tapOnSquare: false, feedbackMs: 300 };
    default: return { mode: 'classic', windowMs: 800, gapMs: 380, goProb: 0.65, decoys: 0, tapOnSquare: false, feedbackMs: 380 };
  }
}
// Should the player tap on this signal, and was their decision correct?
export function goNoGoOutcome(cfg, isSquare, responded) {
  const shouldTap = cfg.tapOnSquare ? isSquare : !isSquare;
  const ok = responded === shouldTap;
  const falseStart = !shouldTap && responded;
  return { shouldTap, ok, falseStart };
}
const DECOY_STYLES = ['#7c3aed', '#2563eb', '#64748b', '#0f766e'];
function GoNoGoEngine({ game, level, onFinish }) {
  const timers = useTimers();
  const cfg = goNoGoConfig(game.slug);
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
    const isSquare = Math.random() >= cfg.goProb;
    const decoys = cfg.decoys ? Array.from({ length: cfg.decoys }, (_, i) => ({
      id: i, round: Math.random() < 0.5, x: 8 + Math.random() * 78, y: 8 + Math.random() * 74, color: pick(DECOY_STYLES), size: 18 + rnd(16),
    })) : [];
    respondedRef.current = false;
    setStim({ isSquare, decoys, tapped: false });
    setFeedback(null);
    m.reset();
    timers.set(() => {
      const res = goNoGoOutcome(cfg, isSquare, respondedRef.current);
      // A false start costs more than a missed tap or a slow correct tap.
      if (res.falseStart) penaltyRef.current += pointsForLevel(scorer.state.level);
      record(res.ok);
      timesRef.current.push(m.lap());
      let msg;
      if (res.shouldTap) msg = respondedRef.current ? (cfg.tapOnSquare ? 'GO — you tapped the red square' : 'GO — correct') : 'You missed the GO signal';
      else msg = res.falseStart ? 'False start — that costs points' : (cfg.tapOnSquare ? 'Held back on green — correct' : 'Held back — correct');
      setFeedback(msg);
      timers.set(() => {
        if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 2, { score: Math.max(0, scorer.state.points - penaltyRef.current) });
        else setTrial((x) => x + 1);
      }, cfg.feedbackMs);
    }, cfg.windowMs);
  }, [trial]);

  const hit = () => {
    if (!stim || respondedRef.current || trial >= total || stim.tapped) return;
    respondedRef.current = true;
    setStim((s) => (s ? { ...s, tapped: true } : s));
  };

  // Space or Enter works as the tap, as the instruction line says.
  useEffect(() => {
    const onKey = (e) => {
      if (clockPaused()) return;
      if (e.code === 'Space' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (!e.repeat) hit();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stim, trial]);

  const prompt = cfg.mode === 'reversal' ? 'Tap the red square. Do not tap the green circle.'
    : cfg.mode === 'distraction' ? 'Ignore the small shapes. Tap green circles only.'
      : cfg.mode === 'speed' ? 'Fast block: tap green circles, hold on red.'
        : cfg.mode === 'sustained' ? 'Long block: tap green circles, hold on red.'
          : 'Tap green circles. Do not tap red squares.';
  return (
    <div className="engine">
      <div className="trialbar"><span>Signal {Math.min(trial + 1, total)} of {total}</span><Hud hud={hud} /><span>{prompt}</span></div>
      <div className="gonogo-area" onClick={hit} role="button" aria-label="Signal area" style={{ position: 'relative', overflow: 'hidden' }}>
        {stim && stim.decoys.map((d) => (
          <span key={d.id} aria-hidden="true" className="godecoy" style={{ position: 'absolute', left: d.x + '%', top: d.y + '%', width: d.size, height: d.size, background: d.color, borderRadius: d.round ? '50%' : 4, opacity: 0.55 }} />
        ))}
        {stim && (stim.isSquare
          ? <div className={'gostim nogo' + (stim.tapped ? ' tapped' : '')}>{cfg.tapOnSquare ? 'TAP' : 'STOP'}</div>
          : <div className={'gostim go' + (stim.tapped ? ' tapped' : '')}>{cfg.tapOnSquare ? 'HOLD' : 'GO'}</div>)}
      </div>
      <p className="muted small center" aria-live="polite">{feedback || 'Tap the shape or press Space'}</p>
    </div>
  );
}

/* ================= 7. Stroop (2 exercises) ================= */
const STROOP_COLORS = [
  { n: 'Red', c: '#b91c1c' }, { n: 'Blue', c: '#1d4ed8' }, { n: 'Green', c: '#15803d' }, { n: 'Yellow', c: '#a16207' },
];
// Impulse Control asks for the ink colour; Rule Inhibition asks for the word
// itself and requires the player to ignore the ink colour.
export const STROOP_TASK_FOR = { 'impulse-control': 'ink', 'rule-inhibition': 'word' };
export function makeStroopTrial(slug = 'impulse-control') {
  const rule = STROOP_TASK_FOR[slug] || 'ink';
  const ink = pick(STROOP_COLORS);
  const others = STROOP_COLORS.filter((c) => c.n !== ink.n);
  const word = pick(others);
  return { ink, word, rule, answer: rule === 'word' ? word.n : ink.n };
}
function StroopEngine({ game, level, onFinish }) {
  const timers = useTimers();
  const total = SESSION_TRIALS;
  const [trial, setTrial] = useState(0);
  const [round, setRound] = useState(() => makeStroopTrial(game.slug));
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
    const answer = round.answer;
    const ok = name === answer;
    const lvl = scorer.state.level;
    record(ok);
    const ms = m.lap();
    timesRef.current.push(ms);
    if (ok) scoreRef.current += pointsForLevel(lvl) + (ms < 1500 ? 4 : ms < 3000 ? 2 : 0);
    setFeedback(ok ? 'Correct' : `Not quite — the answer was ${answer}`);
    timers.set(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 2, { score: scoreRef.current });
      else {
        setRound(makeStroopTrial(game.slug));
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 620);
  };

  const inkTask = round.rule === 'ink';
  return (
    <div className="engine">
      <div className="trialbar"><span>Trial {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || (inkTask ? 'Do not read the word — choose the ink colour' : 'Do not read the ink — choose the word')}</span></div>
      <div className="rulebanner">{inkTask ? <>Choose the <b>INK COLOUR</b></> : <>Choose the <b>WORD</b> (ignore the ink)</>}</div>
      <div className="stroopword" style={{ color: round.ink.c }}>{round.word.n.toUpperCase()}</div>
      <div className="optiongrid four">
        {STROOP_COLORS.map((c) => (
          <button key={c.n} className={'optionbtn' + (picked !== -1 ? (round.answer === c.n ? ' good' : picked === c.n ? ' bad' : '') : '')} onClick={() => choose(c.n)} disabled={picked !== -1}>{c.n}</button>
        ))}
      </div>
    </div>
  );
}

/* ================= 8. Visual search (5 exercises) ================= */
// Grid grows after every find. Score is time-based: faster finds earn more.
const SEARCH_POOLS = {
  shapes: [['●', '○'], ['▲', '△'], ['■', '□'], ['◆', '◇'], ['★', '☆'], ['▼', '▽']],
  glyphs: [['B', '8'], ['M', 'W'], ['E', 'F'], ['O', 'Q'], ['6', '9'], ['X', 'K']],
  mixed: [['●', '○'], ['▲', '△'], ['★', '☆'], ['B', '8'], ['M', 'W'], ['E', 'F'], ['O', 'Q'], ['◆', '◇']],
};
export const SEARCH_POOL_FOR = { 'focus-finder': 'shapes', 'visual-search': 'shapes', 'selective-attention': 'mixed', 'change-detection': 'glyphs', 'symbol-search': 'glyphs' };
function SearchEngine({ game, level, onFinish, recent, onRecent }) {
  const timers = useTimers();
  const total = SESSION_TRIALS;
  const [gridN, setGridN] = useState(level >= 6 ? 5 : 4);
  const size = gridN * gridN;
  const pairs = SEARCH_POOLS[SEARCH_POOL_FOR[game.slug] || 'mixed'];
  const [trial, setTrial] = useState(0);
  const [phase, setPhase] = useState('show');
  const [grid, setGrid] = useState([]);
  const [odd, setOdd] = useState(0);
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const scoreRef = useRef(0);
  const lastSearchKeyRef = useRef('');
  const m = useMeasure();

  useEffect(() => {
    const bank = `proc:${game.slug}`;
    const blocked = [...((recent && recent[bank]) || []), ...(lastSearchKeyRef.current ? [lastSearchKeyRef.current] : [])];
    const chosen = pickFreshGenerated(blocked, () => {
      const [base, alt] = pick(pairs);
      const oddIdx = rnd(size);
      return { base, alt, oddIdx, key: `search:${base}:${alt}:${oddIdx}` };
    }, (x) => x.key);
    lastSearchKeyRef.current = chosen.key;
    if (onRecent) onRecent(bank, chosen.key);
    setOdd(chosen.oddIdx);
    setGrid(Array.from({ length: size }, (_, i) => (i === chosen.oddIdx ? chosen.alt : chosen.base)));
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
    timers.set(() => {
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
const SPEED_CATEGORIES = [
  ['fruit', ['APPLE', 'PEAR', 'PLUM', 'KIWI', 'LIME', 'PEACH']],
  ['animal', ['HORSE', 'TIGER', 'OTTER', 'EAGLE', 'SHEEP', 'MOUSE']],
  ['colour', ['RED', 'BLUE', 'GREEN', 'AMBER', 'PINK', 'GOLD']],
  ['weather', ['RAIN', 'SNOW', 'WIND', 'HAIL', 'STORM', 'SUN']],
];
export function makeSpeedMatchRound(level, slug = 'speed-match') {
  if (slug === 'quick-compare') {
    // Number pairs: are the two values equal?
    const base = 30 + rnd(70 + Math.min(6, level) * 10);
    const same = Math.random() < 0.5;
    return { a: String(base), b: String(same ? base : base + pick([-11, -9, -5, -3, -2, 2, 3, 5, 9, 10])), same };
  }
  if (slug === 'rapid-categorization') {
    // Word pairs: do the two words come from the same category?
    const same = Math.random() < 0.5;
    const c1 = pick(SPEED_CATEGORIES);
    const a = pick(c1[1]);
    let b;
    if (same) b = pick(c1[1].filter((w) => w !== a));
    else b = pick(pick(SPEED_CATEGORIES.filter((c) => c[0] !== c1[0]))[1]);
    return { a, b, same };
  }
  const symbols = ['★', '☆', '●', '○', '▲', '△', '■', '□', '◆', '◇'];
  if (['sound-sweeps', 'rapid-recognition'].includes(slug)) {
    // Single-symbol pairs (visual only; there is no audio in this version).
    const same = Math.random() < 0.5;
    const a = pick(symbols);
    return { a, b: same ? a : pick(symbols.filter((s) => s !== a)), same };
  }
  const len = level >= 7 ? 5 : 4;
  const pool = ['flash-glance', 'visual-sweeps'].includes(slug) ? '23456789' : 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const arr = Array.from({ length: len }, () => pool[rnd(pool.length)]);
  const a = arr.join('');
  const same = Math.random() < 0.5;
  let b = a;
  if (!same) {
    const pos = rnd(len);
    let repl = pool[rnd(pool.length)];
    if (repl === arr[pos]) repl = pool[(pool.indexOf(repl) + 1) % pool.length];
    b = a.slice(0, pos) + repl + a.slice(pos + 1);
  }
  return { a, b, same };
}
function speedRoundKey(round) {
  return `speed:${round.a}|${round.b}|${round.same}`;
}
function SpeedMatchEngine({ game, level, onFinish, recent, onRecent }) {
  const timers = useTimers();
  const total = SESSION_TRIALS;
  const lastSpeedKeyRef = useRef('');
  const [trial, setTrial] = useState(0);
  const freshSpeed = (lvl) => {
    const bank = `proc:${game.slug}`;
    const blocked = [...((recent && recent[bank]) || []), ...(lastSpeedKeyRef.current ? [lastSpeedKeyRef.current] : [])];
    const next = pickFreshGenerated(blocked, () => makeSpeedMatchRound(lvl, game.slug), speedRoundKey);
    lastSpeedKeyRef.current = speedRoundKey(next);
    return next;
  };
  const [round, setRound] = useState(() => freshSpeed(level));
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const [streak, setStreak] = useState(0);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const scoreRef = useRef(0);
  const m = useMeasure();

  useEffect(() => { m.reset(); }, [trial]);

  useEffect(() => {
    if (onRecent && round) onRecent(`proc:${game.slug}`, speedRoundKey(round));
  }, [round]);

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
    const pairWord = game.slug === 'rapid-categorization' ? (round.same ? 'from the same category' : 'from different categories') : (round.same ? 'the same' : 'different');
    setFeedback(ok ? 'Correct' : `Not quite — they were ${pairWord}`);
    timers.set(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 2, { score: scoreRef.current });
      else {
        setRound(freshSpeed(scorer.state.level));
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 520);
  };

  const prompt = game.slug === 'quick-compare' ? 'Are these two numbers equal?' : game.slug === 'rapid-categorization' ? 'Are these two words from the same category?' : 'Are these two the same?';
  return (
    <div className="engine">
      <div className="trialbar"><span>Trial {trial + 1} of {total} · Streak {streak}</span><Hud hud={hud} /><span>{feedback || prompt}</span></div>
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
function makeMathQuestionRaw(slug, level) {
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
      return { q: `Estimate: ${a} × ${b}`, options: options.map((v) => '≈ ' + v), answer: options.indexOf(ans), explanation: `The exact product is ${exact}. The nearest choice is ${ans}.` };
    }
    case 'probability-challenge': {
      const red = 2 + rnd(4), blue = 2 + rnd(4);
      const total = red + blue;
      const asksRed = Math.random() < 0.5;
      const num = asksRed ? red : blue;
      const frac = `${num}/${total}`;
      const distractors = shuffle(uniq([
        `${red}/${total}`, `${blue}/${total}`, `${num}/${total + 1}`, `${Math.max(1, num - 1)}/${total}`,
        `${num}/${total + 2}`, `${num + 1}/${total}`, `${total}/${num}`, `${Math.max(1, num - 1)}/${total + 1}`,
      ]).filter((o) => o !== frac));
      const opts4 = shuffle([frac, ...distractors.slice(0, 3)]);
      return { q: `A bag has ${red} red and ${blue} blue balls. What is the chance of ${asksRed ? 'red' : 'blue'}?`, options: opts4, answer: opts4.indexOf(frac), explanation: `${num} of the ${total} balls are ${asksRed ? 'red' : 'blue'}, so the chance is ${num}/${total}.` };
    }
    case 'percentages': {
      const p = pick([10, 20, 25, 50, 15]);
      const base = pick([40, 60, 80, 120, 200]);
      const ans = (p / 100) * base;
      const options = shuffle([ans, ans + base * 0.05, ans + base * 0.1, Math.max(1, ans - base * 0.05)].map((v) => Math.round(v * 100) / 100));
      return { q: `What is ${p}% of ${base}?`, options: options.map(fmt), answer: options.indexOf(ans), explanation: `${p}% of ${base} = ${p}/100 × ${base} = ${fmt(ans)}.` };
    }
    case 'equation-solver': {
      const x = 2 + rnd(12 + hard * 3);
      const a = 2 + rnd(8);
      const b = 1 + rnd(20);
      const options = shuffle([x, x + 1, x - 1, x + 2]);
      return { q: `If ${a}x + ${b} = ${a * x + b}, what is x?`, options: options.map(String), answer: options.indexOf(x), explanation: `Subtract ${b}: ${a}x = ${a * x}. Divide by ${a}: x = ${x}.` };
    }
    case 'ratio-reasoning': {
      const unit = 1 + rnd(6);
      const n1 = 2 + rnd(4), n2 = n1 + 1 + rnd(4);
      const ans = unit * n2;
      const distractors = shuffle(uniq([ans + unit, Math.max(1, ans - unit), ans + unit * 2, unit * n1, n1 * n2, ans + 1, Math.max(1, ans - 1)])
        .filter((v) => v !== ans && v > 0));
      const options = shuffle([ans, ...distractors.slice(0, 3)]);
      return { q: `If ${n1} items cost ${unit * n1}, what do ${n2} items cost?`, options: options.map(String), answer: options.indexOf(ans), explanation: `One item costs ${unit}. Then ${n2} × ${unit} = ${ans}.` };
    }
    case 'quantitative-reasoning': {
      const total = pick([60, 80, 120, 180, 240]);
      // Pick a divisor that divides the total, so the number of absent students is whole.
      const part = total / pick([2, 3, 4, 5].filter((d) => total % d === 0));
      const ans = total - part;
      const half = Math.max(1, Math.round(part / 2));
      const distractors = shuffle(uniq([part, total, ans + half, Math.max(1, ans - half), ans + 10, Math.max(1, ans - 10), part + 10])
        .filter((v) => v !== ans && v > 0 && Number.isFinite(v)));
      const options = shuffle([ans, ...distractors.slice(0, 3)]);
      return { q: `A class has ${total} students. ${part} are absent. How many are present?`, options: options.map(fmt), answer: options.indexOf(ans), explanation: `${total} − ${part} = ${ans}.` };
    }
    default: {
      // Mental Math and Math Blitz
      const op = pick(['+', '+', '−', '×']);
      let a, b, ans;
      if (op === '×') { a = 2 + rnd(9 + hard * 2); b = 2 + rnd(9); ans = a * b; }
      else if (op === '−') { a = 20 + rnd(60 + hard * 10); b = 2 + rnd(a - 5); ans = a - b; }
      else { a = 12 + rnd(60 + hard * 20); b = 8 + rnd(50 + hard * 10); ans = a + b; }
      const options = opts(ans, Math.max(3, Math.round(ans * 0.15)));
      return { q: `${a} ${op} ${b}`, options: options.map(String), answer: options.indexOf(ans), explanation: `${a} ${op} ${b} = ${ans}.` };
    }
  }
}
export function makeMathQuestion(slug, level, recent = []) {
  const seen = new Set(Array.isArray(recent) ? recent : []);
  let last = null;
  for (let i = 0; i < 24; i++) {
    const q = makeMathQuestionRaw(slug, level);
    q.key = q.q;
    last = q;
    if (!seen.has(q.key)) return q;
  }
  return last;
}

function MentalMathEngine({ game, level, onFinish, recent, onRecent }) {
  const timers = useTimers();
  const total = SESSION_TRIALS;
  const picker = useQuestionPicker(recent, onRecent);
  const bank = `math:${game.slug}`;
  const [trial, setTrial] = useState(0);
  const [q, setQ] = useState(() => makeMathQuestion(game.slug, level, picker.recentFor(bank)));
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const scoreRef = useRef(0);
  const m = useMeasure();

  useEffect(() => { picker.note(bank, q.key); }, [q.key]);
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
    timers.set(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 2, { score: scoreRef.current });
      else {
        setQ(makeMathQuestion(game.slug, scorer.state.level, picker.recentFor(bank)));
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
      {picked !== -1 && q.explanation ? <p className="enginenote">{q.explanation}</p> : null}
    </div>
  );
}

/* ================= 11. Rule switch (11 exercises) ================= */
function switchRoundKey(round) {
  const options = round.options.map((o) => `${o.color.n}-${o.shape}-${o.correct ? 1 : 0}`).join('|');
  return `switch:${round.reverse ? 'rev' : 'match'}:${round.rule}:${round.ref.color.n}:${round.ref.shape}:${options}`;
}
function SwitchEngine({ game, level, onFinish, recent, onRecent }) {
  const timers = useTimers();
  const total = SESSION_TRIALS;
  // Reverse Rules asks for the option that does NOT match the named feature.
  const reverse = game.slug === 'reverse-rules';
  const colors = [{ n: 'red', c: '#ef4444' }, { n: 'blue', c: '#3b82f6' }, { n: 'green', c: '#22c55e' }, { n: 'yellow', c: '#eab308' }];
  const shapes = ['circle', 'square', 'triangle', 'diamond'];
  const lastSwitchKeyRef = useRef('');
  const [trial, setTrial] = useState(0);
  const makeRound = () => {
    const bank = `proc:${game.slug}`;
    const blocked = [...((recent && recent[bank]) || []), ...(lastSwitchKeyRef.current ? [lastSwitchKeyRef.current] : [])];
    const next = pickFreshGenerated(blocked, rawRound, switchRoundKey);
    lastSwitchKeyRef.current = switchRoundKey(next);
    return next;
  };
  const [round, setRound] = useState(() => makeRound());
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();

  function rawRound() {
    const ref = { color: pick(colors), shape: pick(shapes) };
    const rule = pick(['color', 'shape']);
    const otherColors = colors.filter((c) => c.n !== ref.color.n);
    const otherShapes = shapes.filter((s) => s !== ref.shape);
    const options = [];
    if (reverse) {
      // Three options match the named feature; exactly one does not. Pick the odd one.
      const matches = rule === 'color'
        ? shuffle(otherShapes).slice(0, 3).map((shape) => ({ color: ref.color, shape }))
        : shuffle(otherColors).slice(0, 3).map((color) => ({ color, shape: ref.shape }));
      let miss;
      if (rule === 'color') miss = { color: pick(otherColors), shape: ref.shape };
      else miss = { color: ref.color, shape: pick(otherShapes) };
      return {
        ref, rule, reverse: true, options: shuffle([...matches.map((o) => ({ ...o, correct: false })), { ...miss, correct: true }]),
      };
    }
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
    return { ref, rule, reverse: false, options: shuffle(options) };
  }

  useEffect(() => { m.reset(); }, [trial]);

  useEffect(() => {
    if (onRecent && round) onRecent(`proc:${game.slug}`, switchRoundKey(round));
  }, [round]);

  const choose = (i) => {
    if (picked !== -1) return;
    setPicked(i);
    const ok = round.options[i].correct;
    record(ok);
    timesRef.current.push(m.lap());
    setFeedback(ok ? 'Correct' : `Not quite — ${round.reverse ? 'skip' : 'match'} the option that ${round.reverse ? 'does not match' : 'matches'} by ${round.rule}`);
    timers.set(() => {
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
      <div className="rulebanner">{reverse ? <>Pick the option that does <b>NOT</b> match by <b>{round.rule.toUpperCase()}</b></> : <>Match by <b>{round.rule.toUpperCase()}</b></>}</div>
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
// Three tasks: find a rotation, find the exact mirror image (rotations are
// traps), or find the one option that is NOT a rotation (it is mirrored).
export const ROTATE_TASK_FOR = {
  'mental-rotation': 'rotation',
  '3d-shapes': 'rotation',
  'spatial-match': 'rotation',
  'spatial-puzzles': 'rotation',
  'mirror-image': 'mirror',
  'visual-transformation': 'mirror',
  'cube-rotation': 'odd',
  'shape-assembly': 'odd',
};
export const rotateTask = (slug) => ROTATE_TASK_FOR[slug] || 'rotation';
const isAsymmetric = (m) => {
  const forms = new Set([0, 1, 2, 3].map((k) => mkey(rotateN(m, k))));
  return [0, 1, 2, 3].every((k) => !forms.has(mkey(rotateN(mirrorM(m), k))));
};
export function makeRotateRound(slug = 'mental-rotation') {
  const task = rotateTask(slug);
  const bases = ROT_BASES.filter(isAsymmetric);
  const pool = bases.length ? bases : ROT_BASES;
  if (task === 'mirror') {
    // Correct = exact mirror image. Distractors = three rotations of the target.
    for (let tries = 0; tries < 60; tries++) {
      const base = pick(pool);
      const target = rotateN(base, rnd(4));
      const correct = mirrorM(target);
      const rots = shuffle([0, 1, 2, 3].map((k) => rotateN(target, k)));
      const wrong = rots.slice(0, 3);
      const keys = new Set([mkey(correct), ...wrong.map(mkey)]);
      if (keys.size === 4) {
        return { target, task, options: shuffle([{ m: correct, correct: true }, ...wrong.map((m) => ({ m, correct: false }))]) };
      }
    }
    const base = pool[0];
    const target = base;
    const correct = mirrorM(target);
    const wrong = [rotateN(target, 0), rotateN(target, 1), rotateN(target, 2)];
    return { target, task, options: shuffle([{ m: correct, correct: true }, ...wrong.map((m) => ({ m, correct: false }))]) };
  }
  if (task === 'odd') {
    // Correct = the one option that is NOT a rotation of the target (it is mirrored).
    for (let tries = 0; tries < 60; tries++) {
      const base = pick(pool);
      const target = rotateN(base, rnd(4));
      const rots = shuffle([0, 1, 2, 3].map((k) => rotateN(target, k)));
      const wrong = rots.slice(0, 3);
      const odd = rotateN(mirrorM(target), rnd(4));
      const keys = new Set([mkey(odd), ...wrong.map(mkey)]);
      if (keys.size === 4 && !wrong.some((m) => mkey(m) === mkey(odd))) {
        return { target, task, options: shuffle([{ m: odd, correct: true }, ...wrong.map((m) => ({ m, correct: false }))]) };
      }
    }
    const target = pool[0];
    const odd = mirrorM(target);
    const wrong = [rotateN(target, 0), rotateN(target, 1), rotateN(target, 2)];
    return { target, task, options: shuffle([{ m: odd, correct: true }, ...wrong.map((m) => ({ m, correct: false }))]) };
  }
  const base = pick(ROT_BASES);
  const target = rotateN(base, rnd(4));
  const correct = rotateN(target, 1 + rnd(3));
  // Every other rotation of the target is ALSO a correct answer, so traps must
  // never be rotations of the target. Traps are mirrored copies or other shapes.
  const targetRots = new Set([0, 1, 2, 3].map((k) => mkey(rotateN(target, k))));
  const seen = new Set([mkey(correct)]);
  const wrong = [];
  const addWrong = (c) => {
    if (wrong.length >= 3) return;
    const k = mkey(c);
    if (seen.has(k) || targetRots.has(k)) return;
    seen.add(k);
    wrong.push({ m: c, correct: false });
  };
  // Close mirrored distractors first.
  for (const step of shuffle([0, 1, 2, 3])) {
    addWrong(rotateN(mirrorM(target), step));
    addWrong(rotateN(mirrorM(correct), step));
  }
  for (const b of shuffle(ROT_BASES)) {
    if (b === base) continue;
    addWrong(rotateN(b, rnd(4)));
    addWrong(mirrorM(rotateN(b, rnd(4))));
    if (wrong.length >= 3) break;
  }
  return { target, task: 'rotation', options: shuffle([{ m: correct, correct: true }, ...wrong.slice(0, 3)]) };
}
function MiniGrid({ m, size = 8 }) {
  return (
    <span className="rotgrid" aria-hidden="true">
      {m.flat().map((v, i) => <span key={i} className={'rotcell' + (v ? ' on' : '')} style={{ '--rc': size + 'px' }} />)}
    </span>
  );
}
function rotateRoundKey(round) {
  return `rotate:${round.task}:${mkey(round.target)}:${round.options.findIndex((o) => o.correct)}`;
}
function RotateEngine({ game, level, onFinish, recent, onRecent }) {
  const timers = useTimers();
  const total = SESSION_TRIALS;
  const task = rotateTask(game.slug);
  const lastRotateKeyRef = useRef('');
  const [trial, setTrial] = useState(0);
  const freshRotate = () => {
    const bank = `proc:${game.slug}`;
    const blocked = [...((recent && recent[bank]) || []), ...(lastRotateKeyRef.current ? [lastRotateKeyRef.current] : [])];
    const next = pickFreshGenerated(blocked, () => makeRotateRound(game.slug), rotateRoundKey);
    lastRotateKeyRef.current = rotateRoundKey(next);
    return next;
  };
  const [round, setRound] = useState(() => freshRotate());
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();

  useEffect(() => { m.reset(); }, [trial]);

  useEffect(() => {
    if (onRecent && round) onRecent(`proc:${game.slug}`, rotateRoundKey(round));
  }, [round]);

  const prompt = task === 'mirror' ? 'Find the exact mirror image (flipped, not turned)' : task === 'odd' ? 'Find the shape that is NOT a rotation (it is mirrored)' : 'Find the same shape, turned (not flipped)';
  const wrongMsg = task === 'mirror' ? 'Not quite — that option is turned, not mirrored' : task === 'odd' ? 'Not quite — that one is a rotation. Find the mirrored shape.' : 'Not quite — look for the same shape, turned only';
  const choose = (i) => {
    if (picked !== -1) return;
    setPicked(i);
    const ok = round.options[i].correct;
    record(ok);
    timesRef.current.push(m.lap());
    setFeedback(ok ? 'Correct' : wrongMsg);
    timers.set(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 3);
      else {
        setRound(freshRotate());
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 720);
  };

  return (
    <div className="engine">
      <div className="trialbar"><span>Round {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || prompt}</span></div>
      <div className="rulebanner">{task === 'mirror' ? <>Pick the <b>MIRROR IMAGE</b></> : task === 'odd' ? <>Pick the one that is <b>NOT A ROTATION</b></> : <>Pick the <b>ROTATED</b> shape</>}</div>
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
// Exercises whose names describe a logic problem use the logic question bank;
// the rest use generated number, letter and symbol sequences.
export const LOGIC_SEQUENCE_SLUGS = ['logic-grid', 'deduction-master', 'truth-and-lies', 'conditional-logic', 'constraint-solver', 'pet-detective', 'masterpiece', 'decision-matrix'];
function pickFourOptions(ans, extras) {
  const out = [ans];
  for (const x of extras) {
    if (!out.includes(x)) out.push(x);
    if (out.length === 4) break;
  }
  for (let d = 1; out.length < 4; d++) {
    if (!out.includes(ans + d)) out.push(ans + d);
  }
  return shuffle(out);
}

export function makeSeqQuestionRaw(level, kind) {
  const hard = Math.min(5, level);
  let seq = [], ans = 0, explanation = '';
  if (kind === 'arith') {
    const start = 1 + rnd(9), step = 2 + rnd(3 + hard);
    seq = [start, start + step, start + 2 * step, start + 3 * step];
    ans = start + 4 * step;
    const options = pickFourOptions(ans, [ans + step, ans - step, ans + 2 * step]);
    return { q: `Next number: ${seq.join(', ')}, ?`, options: options.map(String), answer: options.indexOf(ans), explanation: `The rule adds ${step} each time.` };
  }
  if (kind === 'geo') {
    const start = 1 + rnd(4), ratio = pick([2, 3]);
    seq = [start, start * ratio, start * ratio * ratio, start * ratio * ratio * ratio];
    ans = start * ratio ** 4;
    const options = pickFourOptions(ans, [ans * ratio, Math.max(1, ans - start), ans + ratio * start]);
    return { q: `Next number: ${seq.join(', ')}, ?`, options: options.map(String), answer: options.indexOf(ans), explanation: `Each term is multiplied by ${ratio}.` };
  }
  if (kind === 'alt') {
    const a = 1 + rnd(6), b = 2 + rnd(6), start = 1 + rnd(5);
    seq = [start, start + a, start + a + b, start + 2 * a + b, start + 2 * a + 2 * b];
    ans = start + 3 * a + 2 * b;
    const options = pickFourOptions(ans, [ans + a, ans + b, ans - a]);
    return { q: `Next number: ${seq.join(', ')}, ?`, options: options.map(String), answer: options.indexOf(ans), explanation: `The gaps alternate between ${a} and ${b}.` };
  }
  if (kind === 'letters') {
    const step = pick([1, 2, 3]);
    const startCode = 65 + rnd(10);
    seq = [0, 1, 2, 3].map((i) => String.fromCharCode(startCode + i * step));
    const nextCh = String.fromCharCode(startCode + 4 * step);
    const options = shuffle([nextCh, String.fromCharCode(nextCh.charCodeAt(0) + 1), String.fromCharCode(nextCh.charCodeAt(0) - 1), String.fromCharCode(nextCh.charCodeAt(0) + 2)]);
    return { q: `Next letter: ${seq.join(', ')}, ?`, options, answer: options.indexOf(nextCh), explanation: `The letters move forward ${step} place${step === 1 ? '' : 's'} each time.` };
  }
  if (kind === 'symbols') {
    const syms = ['●', '▲', '■', '◆', '★'];
    const cycle = shuffle(syms).slice(0, 3);
    seq = [cycle[0], cycle[1], cycle[2], cycle[0], cycle[1]];
    ans = cycle[2];
    const others = shuffle([...cycle.filter((s) => s !== ans), ...syms.filter((s) => !cycle.includes(s))]).slice(0, 3);
    const options = shuffle([ans, ...others]);
    return { q: `Next symbol: ${seq.join(' ')}, ?`, options, answer: options.indexOf(ans), explanation: 'The same three symbols repeat in the same order.' };
  }
  if (kind === 'squares') {
    const s = 2 + rnd(8);
    seq = [s * s, (s + 1) ** 2, (s + 2) ** 2, (s + 3) ** 2];
    ans = (s + 4) ** 2;
    const options = pickFourOptions(ans, [(s + 5) ** 2, ans - 2, ans + 2]);
    return { q: `Next number: ${seq.join(', ')}, ?`, options: options.map(String), answer: options.indexOf(ans), explanation: `The terms are consecutive squares: ${s}², ${s + 1}², ${s + 2}², ${s + 3}², then ${s + 4}² = ${ans}.` };
  }
  if (kind === 'addstep') {
    const s = 1 + rnd(6), d = 2 + rnd(4), k = 1 + rnd(3);
    seq = [s];
    let cur = s, gap = d;
    for (let i = 0; i < 4; i++) { cur += gap; seq.push(cur); gap += k; }
    ans = cur + gap;
    const options = pickFourOptions(ans, [ans + k, ans - d, ans + d + k]);
    return { q: `Next number: ${seq.join(', ')}, ?`, options: options.map(String), answer: options.indexOf(ans), explanation: `Each gap grows by ${k}: ${d}, ${d + k}, ${d + 2 * k}, ${d + 3 * k}, then +${d + 4 * k}.` };
  }
  if (kind === 'interleave') {
    const a = 1 + rnd(6), b = 2 + rnd(8), d1 = 2 + rnd(4), d2 = 2 + rnd(4);
    seq = [a, b, a + d1, b + d2, a + 2 * d1, b + 2 * d2];
    ans = a + 3 * d1;
    const options = pickFourOptions(ans, [b + 3 * d2, a + 2 * d1 + d2, ans + 1]);
    return { q: `Next number: ${seq.join(', ')}, ?`, options: options.map(String), answer: options.indexOf(ans), explanation: `Two sequences alternate: the odd positions go up by ${d1} and the even positions go up by ${d2}. The next odd position is ${a} + 3 × ${d1} = ${ans}.` };
  }
  if (kind === 'fib') {
    const a = 1 + rnd(5), b = a + 1 + rnd(5);
    seq = [a, b, a + b, a + 2 * b, 2 * a + 3 * b];
    ans = 3 * a + 5 * b;
    const options = pickFourOptions(ans, [ans + a, ans - b, seq[4] + seq[3] + 2]);
    return { q: `Next number: ${seq.join(', ')}, ?`, options: options.map(String), answer: options.indexOf(ans), explanation: 'Each number is the sum of the two before it.' };
  }
  // muladd
  const s = 1 + rnd(4), r = pick([2, 3]), c = 1 + rnd(4);
  seq = [s];
  let cur = s;
  for (let i = 0; i < 3; i++) { cur = cur * r + c; seq.push(cur); }
  ans = cur * r + c;
  const options = pickFourOptions(ans, [cur * r, cur + r + c, ans + c]);
  return { q: `Next number: ${seq.join(', ')}, ?`, options: options.map(String), answer: options.indexOf(ans), explanation: `The rule is ×${r}, then +${c}.` };
}

export function makeSeqQuestion(level, useBank = false, slug = 'sequence-logic', recent = []) {
  if (useBank || LOGIC_SEQUENCE_SLUGS.includes(slug)) {
    const q = makeBankQuestion(LOGIC_BANK, level, recent);
    return q;
  }
  const seen = new Set(Array.isArray(recent) ? recent : []);
  const hard = Math.min(5, level);
  const kinds = ['arith', 'arith', 'geo', 'alt', 'letters', 'symbols'];
  if (hard >= 4) kinds.push('squares', 'addstep', 'interleave');
  if (hard >= 7) kinds.push('fib', 'muladd');
  let last = null;
  for (let i = 0; i < 24; i++) {
    const q = makeSeqQuestionRaw(level, pick(kinds));
    q.key = q.q;
    last = q;
    if (!seen.has(q.key)) return q;
  }
  return last;
}

function SequenceLogicEngine({ game, level, onFinish, recent, onRecent }) {
  const timers = useTimers();
  const total = SESSION_TRIALS;
  const picker = useQuestionPicker(recent, onRecent);
  const bank = LOGIC_SEQUENCE_SLUGS.includes(game.slug) ? 'logic' : 'pattern';
  const [trial, setTrial] = useState(0);
  const [q, setQ] = useState(() => makeSeqQuestion(level, false, game.slug, picker.recentFor(bank)));
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();

  useEffect(() => { picker.note(bank, q.key); }, [q.key]);
  useEffect(() => { m.reset(); }, [trial]);

  const choose = (i) => {
    if (picked !== -1) return;
    setPicked(i);
    const ok = i === q.answer;
    record(ok);
    timesRef.current.push(m.lap());
    setFeedback(ok ? 'Correct' : 'Not quite — the answer is highlighted');
    timers.set(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 3);
      else {
        setQ(makeSeqQuestion(scorer.state.level, false, game.slug, picker.recentFor(bank)));
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 760);
  };

  const prompt = LOGIC_SEQUENCE_SLUGS.includes(game.slug) ? 'Read the problem and choose the answer that must be true' : 'Find the rule and pick what comes next';
  return (
    <div className="engine">
      <div className="trialbar"><span>Question {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || prompt}</span></div>
      <div className="quizq">{q.q}</div>
      <div className="optionlist">
        {q.options.map((opt, i) => (
          <button key={i} className={'optionbtn wide' + (picked !== -1 && i === q.answer ? ' good' : '') + (picked === i && i !== q.answer ? ' bad' : '')} onClick={() => choose(i)} disabled={picked !== -1}>{opt}</button>
        ))}
      </div>
      {picked !== -1 && q.explanation ? <p className="enginenote">{q.explanation}</p> : null}
    </div>
  );
}

/* ================= 14. Word analogy (14 exercises) ================= */
export const ANALOGY_PAIR_SLUGS = ['verbal-analogies', 'word-bubbles', 'word-snatchers', 'synonym-search', 'antonym-challenge', 'verbal-association'];
export const LOGIC_WORD_SLUGS = ['syllogisms', 'argument-analyzer'];

export function wordBankKey(slug) {
  if (slug === 'reading-comprehension') return 'reading';
  if (LOGIC_WORD_SLUGS.includes(slug)) return 'logic';
  if (ANALOGY_PAIR_SLUGS.includes(slug)) return 'analogy';
  return 'vocab';
}

export function makeAnalogyQuestion(slug = 'verbal-analogies', level = START_LEVEL, recent = [], rng = Math.random) {
  const bankKey = wordBankKey(slug);
  if (bankKey === 'reading') {
    const item = pickFromReading(level, recent, rng);
    const correct = item.options[item.answer];
    const options = shuffleWithRng([correct, ...item.options.filter((_, i) => i !== item.answer)], rng);
    return { q: `${item.passage}\n\n${item.question}`, options, answer: options.indexOf(correct), kind: 'reading', key: item.id, level: item.level, explanation: item.explanation };
  }
  if (bankKey === 'logic') {
    const item = makeBankQuestion(LOGIC_BANK, level, recent, rng);
    return { q: item.q, options: item.options, answer: item.answer, kind: 'logic', key: item.key, level: item.level, explanation: item.explanation };
  }
  if (bankKey === 'analogy') {
    const pool = ANALOGY_BANK;
    const item = pickBankItem(pool, level, recent, rng);
    const options = shuffleWithRng([item.answer, ...item.wrong], rng);
    return { q: `${item.a} is to ${item.b} as ${item.c} is to…`, options, answer: options.indexOf(item.answer), kind: 'analogy', key: item.id, level: item.level, explanation: item.explanation };
  }
  const item = makeBankQuestion(VOCAB_BANK, level, recent, rng);
  return { q: item.q, options: item.options, answer: item.answer, kind: 'verbal', key: item.key, level: item.level, explanation: item.explanation };
}

function pickFromReading(level, recent, rng) {
  const item = pickFromBank(READING_BANK, level, recent, (x) => x.id, rng);
  return item;
}
function pickBankItem(pool, level, recent, rng) {
  return pickFromBank(pool, level, recent, (x) => x.id, rng);
}

function WordAnalogyEngine({ game, level, onFinish, recent, onRecent }) {
  const timers = useTimers();
  const total = SESSION_TRIALS;
  const picker = useQuestionPicker(recent, onRecent);
  const bank = wordBankKey(game.slug);
  const [trial, setTrial] = useState(0);
  const [q, setQ] = useState(() => makeAnalogyQuestion(game.slug, level, picker.recentFor(bank)));
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();

  useEffect(() => { picker.note(bank, q.key); }, [q.key]);
  useEffect(() => { m.reset(); }, [trial]);

  const choose = (i) => {
    if (picked !== -1) return;
    setPicked(i);
    const ok = i === q.answer;
    record(ok);
    timesRef.current.push(m.lap());
    setFeedback(ok ? 'Correct' : 'Not quite — the answer is highlighted');
    timers.set(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 3);
      else {
        setQ(makeAnalogyQuestion(game.slug, scorer.state.level, picker.recentFor(bank)));
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 760);
  };

  const prompt = LOGIC_WORD_SLUGS.includes(game.slug) ? 'Read the logic problem and choose the answer that follows' : ANALOGY_PAIR_SLUGS.includes(game.slug) ? 'Complete the word pair the same way' : 'Read the item and choose the best answer';
  return (
    <div className="engine">
      <div className="trialbar"><span>Question {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || prompt}</span></div>
      <div className="quizq">{q.q}</div>
      <div className="optionlist">
        {q.options.map((opt, i) => (
          <button key={i} className={'optionbtn wide' + (picked !== -1 && i === q.answer ? ' good' : '') + (picked === i && i !== q.answer ? ' bad' : '')} onClick={() => choose(i)} disabled={picked !== -1}>{opt}</button>
        ))}
      </div>
      {picked !== -1 && q.explanation ? <p className="enginenote">{q.explanation}</p> : null}
    </div>
  );
}

/* ================= 15. Path planner (13 exercises) ================= */
// Five variants: classic route, key-and-door (collect the key, then reach the
// locked goal), ice slide (slide until a wall or the edge), collect all stars
// (visit every star, then reach the goal), and ordered stars (visit 1, 2, 3 in
// order, then reach the goal). Every variant keeps a move limit and gives full
// points at the shortest solution.
export const PLANNER_VARIANT_FOR = {
  'route-optimizer': 'classic',
  'tower-planner': 'classic',
  'move-minimizer': 'classic',
  'spatial-navigation': 'classic',
  'constraint-challenge': 'classic',
  'resource-manager': 'key-door',
  'goal-tracker': 'key-door',
  'pirate-passage': 'key-door',
  'strategic-planner': 'ice-slide',
  'working-strategy': 'ice-slide',
  'planning-under-pressure': 'ice-slide',
  'multi-step-mission': 'collect-all',
  'priority-planner': 'ordered-stars',
};
export const PLANNER_BEHAVIOUR = {
  classic: 'grid-route-planner',
  'key-door': 'key-door-planner',
  'ice-slide': 'ice-slide-planner',
  'collect-all': 'collect-all-planner',
  'ordered-stars': 'ordered-star-planner',
};
export const plannerVariant = (slug) => PLANNER_VARIANT_FOR[slug] || 'classic';
const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const wallSetOf = (walls) => (walls instanceof Set ? walls : new Set(walls || []));
const cellNeighbours = (n, walls, cell) => {
  const ws = wallSetOf(walls);
  const r = Math.floor(cell / n), c = cell % n;
  const out = [];
  for (const [dr, dc] of DIRS) {
    const nr = r + dr, nc = c + dc;
    if (nr < 0 || nc < 0 || nr >= n || nc >= n) continue;
    const nk = nr * n + nc;
    if (!ws.has(nk)) out.push(nk);
  }
  return out;
};
// Shortest step count between two cells on a plain grid.
export function plannerPathDistance(n, walls, from, to) {
  const ws = wallSetOf(walls);
  if (ws.has(from) || ws.has(to)) return -1;
  const q = [[from, 0]];
  const seen = new Set([from]);
  while (q.length) {
    const [cur, d] = q.shift();
    if (cur === to) return d;
    for (const nk of cellNeighbours(n, ws, cur)) {
      if (seen.has(nk)) continue;
      seen.add(nk);
      q.push([nk, d + 1]);
    }
  }
  return -1;
}
export function plannerDistance(n, walls) {
  return plannerPathDistance(n, walls, 0, n * n - 1);
}
// One slide: keep moving in a direction until a wall, the edge or the goal stops you.
export function iceSlideStep(n, walls, from, dr, dc, goal = n * n - 1) {
  const ws = wallSetOf(walls);
  let cur = from;
  let moved = false;
  for (;;) {
    const r = Math.floor(cur / n) + dr, c = (cur % n) + dc;
    if (r < 0 || c < 0 || r >= n || c >= n) break;
    const nk = r * n + c;
    if (ws.has(nk)) break;
    cur = nk;
    moved = true;
    if (cur === goal) break;
  }
  return moved ? cur : null;
}
export function iceSlideDistance(n, walls, from = 0, to = n * n - 1) {
  const ws = wallSetOf(walls);
  if (ws.has(from) || ws.has(to)) return -1;
  const q = [[from, 0]];
  const seen = new Set([from]);
  while (q.length) {
    const [cur, d] = q.shift();
    for (const [dr, dc] of DIRS) {
      const end = iceSlideStep(n, ws, cur, dr, dc, to);
      if (end === null || end === cur) continue;
      if (end === to) return d + 1;
      if (seen.has(end)) continue;
      seen.add(end);
      q.push([end, d + 1]);
    }
  }
  return -1;
}
function starsDistance(n, walls, stars, ordered) {
  const ws = wallSetOf(walls);
  const goal = n * n - 1;
  const k = stars.length;
  const full = (1 << k) - 1;
  const keyOf = (pos, mask) => pos * (k + 1) + mask;
  const q = [[0, 0, 0]]; // pos, mask (collected bits or next star index), steps
  const seen = new Set([keyOf(0, 0)]);
  while (q.length) {
    const [pos, mask, d] = q.shift();
    const done = ordered ? mask >= k : mask === full;
    if (pos === goal && done) return d;
    for (const nb of cellNeighbours(n, ws, pos)) {
      let nextMask = mask;
      const bit = stars.indexOf(nb);
      if (ordered) {
        if (bit === mask) nextMask = mask + 1;
      } else if (bit >= 0 && !(mask & (1 << bit))) {
        nextMask = mask | (1 << bit);
      }
      const key = keyOf(nb, nextMask);
      if (seen.has(key)) continue;
      seen.add(key);
      q.push([nb, nextMask, d + 1]);
    }
  }
  return -1;
}
// Shortest number of moves for any planner round. Returns -1 when unsolvable.
export function plannerSolve(round) {
  const { n, variant = 'classic' } = round;
  const walls = wallSetOf(round.walls);
  const goal = n * n - 1;
  if (variant === 'key-door') {
    const a = plannerPathDistance(n, walls, 0, round.key);
    const b = plannerPathDistance(n, walls, round.key, goal);
    return a < 0 || b < 0 ? -1 : a + b;
  }
  if (variant === 'ice-slide') return iceSlideDistance(n, walls);
  if (variant === 'collect-all' || variant === 'ordered-stars') return starsDistance(n, walls, round.stars || [], variant === 'ordered-stars');
  return plannerPathDistance(n, walls, 0, goal);
}
const plannerAllowance = (variant, dist) => dist + (variant === 'ice-slide' ? 2 : variant === 'collect-all' || variant === 'ordered-stars' ? 4 : 3);
export function makePlannerRound(level = 3, slug = 'route-optimizer') {
  const variant = plannerVariant(slug);
  if (variant === 'classic') {
    const n = level >= 6 ? 5 : 4;
    const wallCount = Math.min(5, 2 + Math.floor((level - 3) / 2));
    for (let tries = 0; tries < 100; tries++) {
      const cells = shuffle(Array.from({ length: n * n - 2 }, (_, i) => i + 1));
      const walls = new Set(cells.slice(0, wallCount));
      const dist = plannerDistance(n, walls);
      if (dist > 0 && dist <= n + 2) {
        return { n, walls: Array.from(walls), dist, allowed: dist + 3, variant: 'classic' };
      }
    }
    return { n: 4, walls: [5], dist: 6, allowed: 9, variant: 'classic' };
  }
  if (variant === 'ice-slide') {
    for (let tries = 0; tries < 120; tries++) {
      const n = 4;
      const wallCount = Math.min(4, 2 + Math.floor((level - 3) / 2) + rnd(2));
      const cells = shuffle(Array.from({ length: n * n - 2 }, (_, i) => i + 1));
      const walls = new Set(cells.slice(0, wallCount));
      const dist = iceSlideDistance(n, walls);
      if (dist >= 2 && dist <= 9) return { n, walls: Array.from(walls), dist, allowed: plannerAllowance('ice-slide', dist), variant };
    }
    return { n: 4, walls: [], dist: 2, allowed: 4, variant: 'ice-slide' };
  }
  if (variant === 'key-door') {
    const n = level >= 6 ? 5 : 4;
    const wallCount = Math.min(5, 2 + Math.floor((level - 3) / 2));
    for (let tries = 0; tries < 120; tries++) {
      const cells = shuffle(Array.from({ length: n * n - 2 }, (_, i) => i + 1));
      const walls = new Set(cells.slice(0, wallCount));
      const key = pick(cells.slice(wallCount));
      const dist = plannerSolve({ n, walls, key, variant });
      if (dist > 2 && dist <= n * n - 4) return { n, walls: Array.from(walls), key, dist, allowed: plannerAllowance('key-door', dist), variant };
    }
    const fallback = { n: 4, walls: [], key: 5, variant: 'key-door' };
    const dist = plannerSolve(fallback);
    return { ...fallback, dist, allowed: plannerAllowance('key-door', dist) };
  }
  // collect-all and ordered-stars: 4x4 grid with 2 stars (3 from level 5).
  const n = 4;
  const starCount = level >= 5 ? 3 : 2;
  const wallCount = Math.min(3, 1 + Math.floor((level - 3) / 2) + rnd(1));
  for (let tries = 0; tries < 160; tries++) {
    const cells = shuffle(Array.from({ length: n * n - 2 }, (_, i) => i + 1));
    const walls = new Set(cells.slice(0, wallCount));
    const stars = cells.slice(wallCount, wallCount + starCount);
    const dist = plannerSolve({ n, walls, stars, variant });
    if (dist > 3 && dist <= 20) return { n, walls: Array.from(walls), stars, dist, allowed: plannerAllowance(variant, dist), variant };
  }
  const fallback = { n, walls: [], stars: [5, 10, 14].slice(0, starCount), variant };
  const dist = plannerSolve(fallback);
  return { ...fallback, dist, allowed: plannerAllowance(variant, dist) };
}
function plannerLayoutKey(round) {
  return `layout:${round.variant}:${round.n}:${[...round.walls].sort((a, b) => a - b).join(',')}:${round.key ?? ''}:${(round.stars || []).join(',')}`;
}
function PathPlannerEngine({ game, level, onFinish, recent, onRecent }) {
  const timers = useTimers();
  const total = SESSION_TRIALS;
  const variant = plannerVariant(game.slug);
  const lastLayoutKeyRef = useRef('');
  const [trial, setTrial] = useState(0);
  const freshLayout = (lvl) => {
    const bank = `proc:${game.slug}`;
    const blocked = [...((recent && recent[bank]) || []), ...(lastLayoutKeyRef.current ? [lastLayoutKeyRef.current] : [])];
    const next = pickFreshGenerated(blocked, () => makePlannerRound(lvl, game.slug), plannerLayoutKey);
    lastLayoutKeyRef.current = plannerLayoutKey(next);
    return next;
  };
  const [round, setRound] = useState(() => freshLayout(level));
  const [pos, setPos] = useState(0);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [hasKey, setHasKey] = useState(false);
  const [collected, setCollected] = useState([]);
  const [nextStar, setNextStar] = useState(0);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const scoreRef = useRef(0);
  const m = useMeasure();

  useEffect(() => { m.reset(); }, [trial]);

  useEffect(() => {
    if (onRecent && round) onRecent(`proc:${game.slug}`, plannerLayoutKey(round));
  }, [round]);

  const applyStep = (nk, stepCost) => {
    const n = round.n;
    const goal = n * n - 1;
    const nextMoves = moves + stepCost;
    setPos(nk);
    setMoves(nextMoves);
    let newHasKey = hasKey;
    let newCollected = collected;
    let newNext = nextStar;
    let note = '';
    if (variant === 'key-door' && nk === round.key && !hasKey) {
      newHasKey = true;
      setHasKey(true);
      note = 'Key collected. ';
    }
    if (variant === 'collect-all' || variant === 'ordered-stars') {
      const bit = round.stars.indexOf(nk);
      if (bit >= 0) {
        if (variant === 'collect-all' && !collected.includes(bit)) {
          newCollected = [...collected, bit];
          setCollected(newCollected);
          note = `Star ${bit + 1} collected. `;
        } else if (variant === 'ordered-stars' && bit === nextStar) {
          newNext = nextStar + 1;
          setNextStar(newNext);
          note = `Star ${bit + 1} collected. `;
        }
      }
    }
    let won = nk === goal;
    if (variant === 'key-door') won = nk === goal && newHasKey;
    if (variant === 'collect-all') won = nk === goal && newCollected.length === round.stars.length;
    if (variant === 'ordered-stars') won = nk === goal && newNext >= round.stars.length;
    if (won) {
      // Full points at the shortest solution; each extra move costs 4 points.
      const extra = Math.max(0, nextMoves - round.dist);
      const pts = Math.max(0, pointsForLevel(scorer.state.level) - extra * 4);
      scoreRef.current += pts;
      record(true);
      timesRef.current.push(m.lap());
      setLocked(true);
      setFeedback(`Reached the goal · +${pts} pts`);
      timers.set(nextRound, 700);
    } else if (nextMoves >= round.allowed) {
      record(false);
      timesRef.current.push(m.lap());
      setLocked(true);
      setFeedback(variant === 'key-door' && !newHasKey ? 'Out of moves — the key was not collected' : 'Out of moves — the goal was not reached');
      timers.set(nextRound, 750);
    } else if (note) {
      setFeedback(note.trim());
    } else if (nk === goal && variant !== 'classic' && variant !== 'ice-slide') {
      setFeedback(variant === 'key-door' ? 'The goal is locked — collect the key first.' : variant === 'collect-all' ? 'Collect every star before you finish.' : 'Visit the numbered stars in order first.');
    } else {
      setFeedback(null);
    }
  };
  const move = (dr, dc) => {
    if (locked) return;
    const n = round.n;
    const r = Math.floor(pos / n), c = pos % n;
    const nr = r + dr, nc = c + dc;
    if (nr < 0 || nc < 0 || nr >= n || nc >= n) return;
    const nk = nr * n + nc;
    if (round.walls.includes(nk)) return;
    if (variant === 'key-door' && nk === n * n - 1 && !hasKey) {
      setFeedback('The goal is locked — collect the key first.');
      return;
    }
    if (variant === 'ice-slide') {
      const end = iceSlideStep(n, round.walls, pos, dr, dc);
      if (end === null) return;
      applyStep(end, 1);
      return;
    }
    applyStep(nk, 1);
  };
  // Clicking a neighbouring cell moves one step, as the live instructions say.
  const clickCell = (i) => {
    const n = round.n;
    if (variant === 'ice-slide') {
      const r = Math.floor(pos / n), c = pos % n;
      const nr = Math.floor(i / n), nc = i % n;
      if (nr === r && nc === c) return;
      if (nr !== r && nc !== c) return;
      move(nr - r, nc - c);
      return;
    }
    const r = Math.floor(pos / n), c = pos % n;
    const nr = Math.floor(i / n), nc = i % n;
    if (Math.abs(nr - r) + Math.abs(nc - c) !== 1) return;
    move(nr - r, nc - c);
  };
  function nextRound() {
    if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 3, { score: scoreRef.current });
    else {
      setRound(freshLayout(scorer.state.level));
      setPos(0);
      setMoves(0);
      setLocked(false);
      setHasKey(false);
      setCollected([]);
      setNextStar(0);
      setFeedback(null);
      setTrial((t) => t + 1);
    }
  }

  const n = round.n;
  const goal = n * n - 1;
  const prompt = variant === 'key-door' ? 'Collect the key, then reach the goal in the allowed moves'
    : variant === 'ice-slide' ? 'Slide until a wall or the edge. Reach the goal in the allowed slides.'
      : variant === 'collect-all' ? 'Collect every star, then reach the goal'
        : variant === 'ordered-stars' ? 'Visit the stars in order (1, 2, 3…), then reach the goal'
          : 'Move to the star in the allowed moves';
  const collectedCount = variant === 'collect-all' ? collected.length : Math.min(nextStar, round.stars ? round.stars.length : 0);
  return (
    <div className="engine">
      <div className="trialbar"><span>Round {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || prompt}</span></div>
      <div className="plannergrid" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {Array.from({ length: n * n }, (_, i) => {
          const isPlayer = i === pos;
          const isGoal = i === goal;
          const isWall = round.walls.includes(i);
          const isKey = variant === 'key-door' && i === round.key;
          const keyDone = isKey && hasKey;
          const starIdx = (variant === 'collect-all' || variant === 'ordered-stars') && round.stars ? round.stars.indexOf(i) : -1;
          const isStar = starIdx >= 0;
          const starDone = isStar && (variant === 'collect-all' ? collected.includes(starIdx) : starIdx < nextStar);
          const lockedGoal = isGoal && variant === 'key-door' && !hasKey;
          const label = isWall ? 'Blocked cell' : isGoal ? (lockedGoal ? 'Locked goal cell' : 'Goal cell') : isPlayer ? 'Your cell' : isKey ? (keyDone ? 'Key cell (collected)' : 'Key cell') : isStar ? (starDone ? `Star ${starIdx + 1} (collected)` : `Star ${starIdx + 1}`) : 'Grid cell';
          return (
            <div key={i} className={'plannercell' + (isWall ? ' wall' : '') + (isGoal ? ' goal' : '') + (isPlayer ? ' player' : '') + (isKey && !keyDone ? ' key' : '') + (isStar && !starDone ? ' star' : '') + (lockedGoal ? ' locked' : '')} role="button" tabIndex={isWall || locked ? -1 : 0} aria-label={label} onClick={() => { if (!isWall) clickCell(i); }} onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && !isWall) { e.preventDefault(); clickCell(i); } }}>
              {isPlayer ? '●' : isWall ? '' : isKey && !keyDone ? '🔑' : isStar && !starDone ? (variant === 'ordered-stars' ? String(starIdx + 1) : '★') : isGoal ? (lockedGoal ? '🔒' : '★') : ''}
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
      <p className="muted small">
        {variant === 'key-door' ? `Key: ${hasKey ? 'collected' : 'not yet'} · ` : null}
        {(variant === 'collect-all' || variant === 'ordered-stars') ? `Stars collected: ${collectedCount} of ${round.stars.length} · ` : null}
        {variant === 'ice-slide' ? `Slides used: ${moves} of ${round.allowed} · shortest solution is ${round.dist} slides` : `Moves used: ${moves} of ${round.allowed} · shortest solution is ${round.dist} moves`}
      </p>
    </div>
  );
}

/* ================= 16. Emotion recognition (6 exercises) ================= */
// Emotion recognition is text scenarios with four written options. No face images, no emoji faces.
// Two item sets: reading a feeling or intention, and choosing the most helpful
// response. 'Social Scenarios' uses the response set; the other five names use
// the feeling set.
export const SOCIAL_RESPONSE_SLUGS = ['social-scenarios'];
export function makeEmotionRound(slug = 'emotion-recognition', level = START_LEVEL, recent = []) {
  const kind = SOCIAL_RESPONSE_SLUGS.includes(slug) ? 'response' : 'feeling';
  const bankKey = `social-${kind}`;
  const pool = SOCIAL_BANK.filter((x) => x.kind === kind);
  const item = pickFromBank(pool, level, recent, (x) => x.id);
  const options = shuffle([item.answer, ...item.wrong]);
  return { q: item.q, options, answer: options.indexOf(item.answer), explanation: item.explanation, key: item.id, bankKey, level: item.level };
}
function EmotionEngine({ game, level, onFinish, recent, onRecent }) {
  const timers = useTimers();
  const total = SESSION_TRIALS;
  const picker = useQuestionPicker(recent, onRecent);
  const bank = `social-${SOCIAL_RESPONSE_SLUGS.includes(game.slug) ? 'response' : 'feeling'}`;
  const [trial, setTrial] = useState(0);
  const [q, setQ] = useState(() => makeEmotionRound(game.slug, level, picker.recentFor(bank)));
  const [picked, setPicked] = useState(-1);
  const [feedback, setFeedback] = useState(null);
  const { scorer, record, hud } = useScorer(level);
  const timesRef = useRef([]);
  const m = useMeasure();

  useEffect(() => { picker.note(bank, q.key); }, [q.key]);
  useEffect(() => { m.reset(); }, [trial]);

  const choose = (i) => {
    if (picked !== -1) return;
    setPicked(i);
    const ok = i === q.answer;
    record(ok);
    timesRef.current.push(m.lap());
    setFeedback(ok ? 'Correct' : 'Not quite — the answer is highlighted');
    timers.set(() => {
      if (trial + 1 >= total) finish(onFinish, scorer, timesRef.current, 3);
      else {
        setQ(makeEmotionRound(game.slug, scorer.state.level, picker.recentFor(bank)));
        setTrial((t) => t + 1);
        setPicked(-1);
        setFeedback(null);
      }
    }, 760);
  };

  const prompt = SOCIAL_RESPONSE_SLUGS.includes(game.slug) ? 'Read the situation and pick the most helpful response' : 'Read the situation and pick the feeling or intention that fits';
  return (
    <div className="engine">
      <div className="trialbar"><span>Question {trial + 1} of {total}</span><Hud hud={hud} /><span>{feedback || prompt}</span></div>
      <div className="quizq">{q.q}</div>
      <div className="optionlist">
        {q.options.map((opt, i) => (
          <button key={i} className={'optionbtn wide' + (picked !== -1 && i === q.answer ? ' good' : '') + (picked === i && i !== q.answer ? ' bad' : '')} onClick={() => choose(i)} disabled={picked !== -1}>{opt}</button>
        ))}
      </div>
      {picked !== -1 && q.explanation ? <p className="enginenote">{q.explanation}</p> : null}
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
      'Logic Grid': 'Read the short logic problem and choose the answer that must be true. Items cover ordering, syllogisms and if-then rules.',
      'Deduction Master': 'Work out what must follow from the facts given. Choose the one answer that is certain, not merely possible.',
      'Truth and Lies': 'Each item is a short reasoning problem with facts and a rule. Choose the answer that follows with certainty.',
      'Conditional Logic': 'Read the if-then or all/some statements, then pick the conclusion that logically follows.',
      'Pattern Logic': 'The sequence follows a rule. Choose the option that continues it. Expect combinations of steps later on.',
      'Missing Number': 'The sequence points to one next value. Work out the rule and choose it. Harder items mix operations.',
      'Rule Discovery': 'Nothing is stated, so the rule has to be found. Choose the value that continues the sequence.',
      'Logic Chains': 'Each sequence is built by a repeating rule. Identify it and choose the next value. Chains get longer.',
      'Constraint Solver': 'Read every condition in the puzzle, then choose the only answer that satisfies them all.',
      'Pet Detective': 'Read the clues about order, size or position, then choose the answer that must be true.',
      'Masterpiece': 'Each item is a short logic puzzle. Read it carefully and pick the answer that follows.',
      'Number Patterns': 'Each sequence follows a rule. Choose the next value. Patterns use differences, ratios and alternating steps.',
      'Mathematical Logic': 'Work out how the sequence is built and choose the value that follows. Later rules combine operations.',
      'Numerical Sequences': 'Read the sequence, find the rule, then pick the next value. Sequences get more layered as you go.',
      'Decision Matrix': 'Weigh the facts in the short problem and choose the answer that must be true.',
    },
    cards: {
      'Sequence Logic': 'A sequence appears — work out the rule and choose what comes next.',
      'Alternating Patterns': 'A sequence appears — work out the rule and choose what comes next.',
      'Logic Grid': 'Read a short logic puzzle and choose the answer that must follow.',
      'Deduction Master': 'Work out what must follow from the facts and pick the certain answer.',
      'Truth and Lies': 'Read the statements and pick the conclusion that follows with certainty.',
      'Conditional Logic': 'Use if-then rules to choose the conclusion that follows.',
      'Pattern Logic': 'Spot the pattern in a sequence and select what follows.',
      'Missing Number': 'Find the missing value by working out the sequence rule.',
      'Rule Discovery': 'Discover the rule in the sequence and pick the next term.',
      'Logic Chains': 'Follow the chain of steps in a sequence and pick what comes next.',
      'Constraint Solver': 'Satisfy every clue and choose the only answer that fits.',
      'Pet Detective': 'Use the clues to work out which answer must be true.',
      'Masterpiece': 'Read the short logic puzzle and choose the answer that follows.',
      'Number Patterns': 'Continue a numerical pattern by working out its rule.',
      'Mathematical Logic': 'Reason out the rule in a sequence and select the next value.',
      'Numerical Sequences': 'Work out the rule and choose the number that comes next.',
      'Decision Matrix': 'Weigh the facts in the problem and pick the certain answer.',
    },
    how: ['A number sequence appears, for example 2, 4, 8, 16.', 'Work out the rule that produces the next number.', 'Choose your answer from the options below.', 'The rules get more layered as you go: differences, ratios, alternating steps.', 'Your score comes from correct answers.'],
    howBySlug: Object.fromEntries(LOGIC_SEQUENCE_SLUGS.map((slug) => [slug, ['A short logic problem appears.', 'Read every statement and work out what must follow.', 'Choose the one answer that must be true, not one that only might be.', 'Some items use all/some statements, some use order or if-then rules.', 'Your score comes from correct answers.']])),
    demo: 'choice',
    secondary: ['Logical Reasoning', 'Working Memory'],
  },
  'word-analogy': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Verbal Analogies': 'Work out how the first two words relate, then choose the word that makes the second pair relate in the same way. Later items use subtler relationships.',
      'Syllogisms': 'Read the short logic problem and choose the answer that must follow. These items use all/some statements and if-then rules.',
      'Argument Analyzer': 'Read the short argument or set of facts, then choose the conclusion that follows with certainty.',
      'Word Bubbles': 'Identify the relationship between the first pair and pick the word that completes the second in the same way. Options get closer as you go.',
      'Word Snatchers': 'Read the relationship in the first pair, then apply it. Later pairs are subtler.',
      'Word Relation': 'Work out how the first two words relate and pick the word that makes the second pair relate in the same way.',
      'Pair Relation': 'The pair may be opposites, parts of a whole, or one may cause the other. Pick the word that repeats that link.',
      'Verbal Association': 'Identify the association in the first pair, then choose the word that makes the second pair match it.',
      'Vocabulary Builder': 'Read the question about a word, its meaning or its use, then choose the best answer.',
      'Context Clues': 'Read the sentence or question carefully and choose the word that fits it best.',
      'Reading Comprehension': 'Read the short original passage, then choose the best answer to the question. You can re-read the passage as often as you need.',
      'Sentence Builder': 'Read the question about wording or sentence use, then pick the clearest correct answer.',
      'Word Roots': 'Use word meaning or word parts to choose the best answer to the short question.',
      'Verbal Fluency': 'Read the short vocabulary question and choose the word that fits best.',
    },
    cards: {
      'Verbal Analogies': 'A word pair is shown — pick the word that completes the second pair the same way.',
      'Syllogisms': 'Read a short logic problem and pick the answer that must follow.',
      'Argument Analyzer': 'Read the facts or argument, then choose the conclusion that follows.',
      'Word Bubbles': 'Two words are paired — choose the word that completes a matching pair.',
      'Word Snatchers': 'Pick the word that completes the second pair the same way as the first.',
      'Word Relation': 'Judge how two words relate, then complete the second pair.',
      'Pair Relation': 'Work out the relationship between two words and complete the second pair.',
      'Verbal Association': 'Find the link between two words and complete a second pair.',
      'Vocabulary Builder': 'Answer a short question about a word and choose the best option.',
      'Context Clues': 'Use the sentence or question to choose the word that fits.',
      'Reading Comprehension': 'Read a short original passage and pick the best answer.',
      'Sentence Builder': 'Read the wording question and choose the clearest correct answer.',
      'Word Roots': 'Use meaning or word parts to answer the short question.',
      'Verbal Fluency': 'Choose the word that best answers the short vocabulary question.',
    },
    how: ['A word pair appears, such as HOT : COLD.', 'Work out how the two words relate to each other.', 'Choose the word that completes the second pair in the same way.', 'Read every option before choosing — some pairs are opposites, some are tools and uses, some are parts of a whole.', 'Your score comes from correct answers.'],
    howBySlug: {
      ...Object.fromEntries(LOGIC_WORD_SLUGS.map((slug) => [slug, ['A short logic problem appears.', 'Read the facts and the rule they state.', 'Choose the answer that must follow with certainty.', 'Wrong options may be possible but not certain.', 'Your score comes from correct answers.']])),
      ...Object.fromEntries(['vocabulary-builder', 'context-clues', 'reading-comprehension', 'sentence-builder', 'word-roots', 'verbal-fluency'].map((slug) => [slug, ['A short vocabulary question appears.', 'Read all of the sentence or question before looking at the options.', 'Choose the word or sentence that fits the meaning best.', 'Eliminate options that sound close but do not match the question.', 'Your score comes from correct answers.']])),
    },
    demo: 'choice',
    secondary: ['Verbal Intelligence', 'Long-Term Memory'],
  },
  'path-planner': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Route Optimizer': 'Click a cell next to the one you are on to move one step. Only up, down, left and right count, and blocked cells cannot be used. Fewer steps scores higher.',
      'Pirate Passage': 'A key and a locked goal appear on the grid. Move onto the key first, then reach the goal. Only up, down, left and right count, and blocked cells cannot be used.',
      'Tower Planner': 'Build the route by clicking neighboring cells. Reach the goal without using blocked cells. The shortest route scores best.',
      'Resource Manager': 'Collect the key before you reach the goal. Each click moves you one cell, and you must stay within the move limit. Blocked cells cannot be used.',
      'Move Minimizer': 'Click your way across the grid to the goal. Every extra step costs you. Blocked cells are out of bounds.',
      'Constraint Challenge': 'Work within the grid. Move one cell at a time and finish at the goal. Fewer steps is better.',
      'Multi-Step Mission': 'Stars appear on the grid. Step on every star, then reach the goal before the move limit runs out. Click a neighboring cell to move one step.',
      'Strategic Planner': 'Each move slides you in a straight line until a wall or the edge stops you. Plan your slides so you end on the goal within the slide limit.',
      'Spatial Navigation': 'Move one cell per click, up, down, left or right. Blocked cells force a detour. Shorter routes score higher.',
      'Priority Planner': 'Three numbered stars appear. Step on star 1, then star 2, then star 3, then reach the goal. Stars must be visited in order, and extra steps cost points.',
      'Working Strategy': 'Every move is a slide: you keep going until a wall or the edge stops you. Use the fewest slides to land on the goal.',
      'Goal Tracker': 'Find the key, pick it up, then make your way to the locked goal. Each click is one step, and blocked cells cannot be crossed.',
      'Planning Under Pressure': 'Slide in a straight line until a wall or the edge stops you. Choose each direction carefully to reach the goal before the slide limit.',
    },
    cards: {
      'Route Optimizer': 'Draw a route across the grid from start to goal in as few steps as you can.',
      'Pirate Passage': 'Grab the key first, then reach the locked goal in as few steps as you can.',
      'Tower Planner': 'Plot a path from start to goal, one step at a time.',
      'Resource Manager': 'Collect the key and then reach the goal without running out of moves.',
      'Move Minimizer': 'Find the shortest route to the goal and draw it.',
      'Constraint Challenge': 'Route around the blocked cells to reach the goal.',
      'Multi-Step Mission': 'Visit every star on the grid, then finish at the goal.',
      'Strategic Planner': 'Slide across the grid and stop on the goal in as few slides as possible.',
      'Spatial Navigation': 'Navigate the grid from start to goal in as few steps as you can.',
      'Priority Planner': 'Collect the numbered stars in order, then reach the goal.',
      'Working Strategy': 'Slide until a wall stops you and reach the goal in few slides.',
      'Goal Tracker': 'Pick up the key, then step onto the locked goal.',
      'Planning Under Pressure': 'Slide from wall to wall and land on the goal before you run out of slides.',
    },
    how: ['A grid appears with a start cell and a goal cell.', 'Click a cell next to the one you are on to draw your route, one step at a time.', 'You can only move up, down, left or right — never diagonally.', "Blocked cells can't be used. Reach the goal to finish.", 'Fewer steps scores higher.'],
    howBySlug: {
      ...Object.fromEntries(['resource-manager', 'goal-tracker', 'pirate-passage'].map((slug) => [slug, ['A grid appears with a key cell and a locked goal.', 'Move onto the key first. The goal stays locked until you hold the key.', 'Then click neighbouring cells to reach the goal. Only up, down, left and right count.', 'Blocked cells cannot be used, and you must reach the goal within the allowed moves.', 'Fewer steps scores higher.']])),
      ...Object.fromEntries(['strategic-planner', 'working-strategy', 'planning-under-pressure'].map((slug) => [slug, ['A grid appears with walls and a goal cell.', 'Press a direction: you slide in that line until a wall or the edge stops you. You also stop if you reach the goal.', 'Each slide counts as one move, whatever the distance.', 'Plan the order of slides to land on the goal within the slide limit.', 'Fewer slides scores higher.']])),
      'multi-step-mission': ['A grid appears with stars, walls and a goal cell.', 'Click neighbouring cells to move one step at a time.', 'Step on every star on the grid in any order.', 'After the last star, reach the goal before you run out of moves.', 'Fewer steps scores higher.'],
      'priority-planner': ['A grid appears with three numbered stars and a goal cell.', 'Click neighbouring cells to move one step at a time.', 'Visit the stars in order: 1 first, then 2, then 3. A later star does not count early.', 'After the last star, reach the goal before you run out of moves.', 'Fewer steps scores higher.'],
    },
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
      'Reverse Rules': 'The card names a feature. Pick the one option that does NOT match the reference by that feature. Check the rule again on every card.',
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
      'Reverse Rules': 'Pick the option that does not match by the colour or shape named on the card.',
      'Category Switch': 'Switch between matching rules as the card changes.',
      'Dual Rule': 'Two possible rules — pick the option that follows the one showing.',
      'Task Switch': 'Change your sorting rule on cue and pick the matching option.',
      'Flexible Thinking': 'Adapt to the rule on each card and choose the right option.',
      'Changing Instructions': 'Read the instruction on each card and follow it.',
      'Task Manager': 'Decide which rule applies, then choose the option that obeys it.',
    },
    how: ['A card appears with a rule written above it: match by COLOR or match by SHAPE.', 'Read the rule first, then look at the options underneath.', 'Pick the option that follows the rule showing right now.', 'The rule changes without warning, so check it again on every card.', 'Your score comes from how well you follow the switches.'],
    howBySlug: { 'reverse-rules': ['A card appears with a rule written above it: NOT by COLOR or NOT by SHAPE.', 'Read the rule first, then look at the options underneath.', 'Three options match the reference by that feature. Pick the one option that does not.', 'The rule can change without warning, so check it again on every card.', 'Your score comes from how well you follow the switches.'] },
    demo: 'rule-switch',
    secondary: ['Mental Flexibility', 'Attention'],
  },
  'memory-match': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Memory Match': 'Turn two cards over; a matching pair stays face up and a wrong pair flips back. Clear the board and a bigger one follows. Fewer turns means a higher score.',
      'Name Recall': 'A board of face-down cards appears. Turn two over; a matching pair stays face up and a wrong pair flips back. Clear the board and a bigger one follows, with fewer turns scoring higher.',
      'Symbol Recall': 'Tap a card to reveal it, then a second. Matching pairs stay up and wrong pairs turn back down. Clear every pair to move to a larger board.',
      'Object Association': 'Cards start face down. Flip two per turn and keep track of what each one held. A cleared board brings a bigger one.',
      'Word Association': 'Turn two cards at a time. A match stays face up; a miss flips back, so remember the spot. Fewer turns means a higher score.',
      'Story Recall': 'Flip two cards per turn to find a pair. Keep the layout in mind between turns. Each cleared board grows.',
      'Delayed Recall': 'Cards are face down. Turn two at a time and use what you learned from earlier turns. Clear the board to get a bigger one.',
      'Concept Recall': 'Flip two cards per turn. Matches stay up and misses turn back down. Fewer turns scores higher.',
      'Symbol Pairs': 'Tap two cards to reveal them. A pair stays face up; otherwise both flip back and you try again from memory. Clear the board to continue.',
      'Social Memory': 'Flip two cards at a time and remember what each revealed. Matches stay up. Clear every pair to finish the round.',
    },
    cards: {
      'Memory Match': 'Flip cards two at a time and pair up the matches from memory.',
      'Name Recall': 'Flip cards two at a time and pair up the matches from memory.',
      'Symbol Recall': 'Turn cards over two at a time and remember where each one sat.',
      'Object Association': 'Find the pairs by remembering what you have already turned over.',
      'Word Association': 'Pair up the cards by recalling positions you have already seen.',
      'Story Recall': 'Match pairs of cards from memory, one turn at a time.',
      'Delayed Recall': 'Hold the layout in mind between turns and pair the cards up.',
      'Concept Recall': 'Find matching pairs by remembering where each card is.',
      'Symbol Pairs': 'Turn cards over and match the pairs you have already seen.',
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
      'Estimation': 'Multiply the numbers, round to the nearest ten and pick the closest option. No pen needed.',
      'Probability Challenge': 'Count the red and blue balls, work out the chance as a fraction and choose that fraction.',
      'Percentages': 'Work out the percentage of the number in your head and pick the right value.',
      'Equation Solver': 'Solve the simple equation for x in your head and pick the value of x.',
      'Quantitative Reasoning': 'Read the short word problem, work out the answer and pick the matching number.',
      'Ratio Reasoning': 'Scale the cost up or down in your head and choose the correct price.',
    },
    cards: {
      'Mental Math': 'A calculation appears — work it out in your head and choose the answer.',
      'Math Blitz': 'A calculation appears — work it out in your head and choose the answer.',
      'Estimation': 'Multiply, round to the nearest ten and pick the closest answer.',
      'Probability Challenge': 'Work out the chance as a fraction and choose it.',
      'Percentages': 'Work out the percentage in your head and choose the right answer.',
      'Equation Solver': 'Solve the equation for x and choose the value of x.',
      'Quantitative Reasoning': 'Read the word problem and pick the number that answers it.',
      'Ratio Reasoning': 'Scale the ratio and choose the matching value.',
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
      'Grid Shape Rotation': 'Look at the grid shape on the left and turn it in your head (in the plane). Choose the option that is the same shape rotated, not flipped or altered.',
      'Spatial Match': 'Rotate the shape mentally. Pick the option that is the same shape, turned. Mirrored shapes are wrong.',
      'Mirror Image': 'This task asks for the mirror image. Choose the exact flipped copy of the shape. The other options are only turned, so they are wrong.',
      'Shape Assembly': 'Three options are the same shape simply turned. One option is mirrored instead. Find the one that is NOT a rotation.',
      'Visual Transformation': 'Flip the shape across in your head and choose the exact mirror image. Rotated copies are traps, not answers.',
      'Mirror Finder': 'This variant asks for the odd one out: three options are rotations of the grid shape and one is mirrored. Pick the one that is NOT a rotation.',
      'Spatial Puzzles': 'Rotate mentally and compare. Only a true rotation is correct.',
    },
    cards: {
      'Mental Rotation': 'A shape is shown — pick the option that is the same shape turned.',
      'Grid Shape Rotation': 'A shape is shown — pick the option that is the same shape turned.',
      'Spatial Match': 'Find the option that matches the shape when rotated.',
      'Mirror Image': 'Pick the exact mirror image of the shape, not a rotated copy.',
      'Shape Assembly': 'Spot the one option that is mirrored instead of rotated.',
      'Visual Transformation': 'Flip the shape and choose the exact mirror image.',
      'Mirror Finder': 'Find the option that is NOT a rotation of the shape.',
      'Spatial Puzzles': 'Choose the option that shows the shape rotated.',
    },
    how: ['A shape appears on the left of the screen.', 'Picture it turning in your head — turning, not flipping.', 'Pick the option that is the same shape rotated.', 'A mirrored or altered shape is wrong even when it looks close.', 'Your score comes from correct answers.'],
    howBySlug: {
      ...Object.fromEntries(['mirror-image', 'visual-transformation'].map((slug) => [slug, ['A shape appears on the left of the screen.', 'Picture it flipped across, like a reflection in a mirror.', 'Pick the option that is the exact mirror image.', 'The other options are the same shape only turned in the plane, so they are wrong.', 'Your score comes from correct answers.']])),
      ...Object.fromEntries(['cube-rotation', 'shape-assembly'].map((slug) => [slug, ['A grid shape appears as the reference.', 'Three of the options are the reference shape turned in the plane.', 'One option is mirrored instead of turned.', 'Pick the one option that is NOT a rotation of the reference.', 'Your score comes from correct answers.']])),
    },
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
      'Pathway Grid': 'Cells light up in a pattern and clear almost at once. Tap every cell that was part of it. Each success enlarges the grid.',
      'Map Memory': 'A set of cells lights up for about a second. Tap every cell that was lit once it clears. The layout grows each round you clear.',
    },
    cards: {
      'Memory Matrix': 'A pattern of dots flashes, then you tap every cell that was lit.',
      'Pattern Recall': 'A pattern of dots flashes, then you tap every cell that was lit.',
      'Memory Grid': 'Memorize which cells light up, then tap them all.',
      'Image Recall': 'A spread of cells lights up briefly — tap all of them afterward.',
      'Location Recall': 'Remember where the dots appeared, then tap those exact spots.',
      'Pathway Grid': 'A pattern flashes across the grid; rebuild it from memory.',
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
      'Flash Glance': 'Two digit strings appear side by side. Tap Same if they are identical and Different if not. Speed adds to your score and a streak builds with every correct answer.',
      'Visual Sweeps': 'Compare two short digit strings and tap Same or Different. Fast, correct answers build a streak.',
      'Symbol Sweeps': 'Two symbols appear side by side — this version is visual, with no audio. Tap Same or Different as fast as you can.',
      'Rapid Recognition': 'Two symbols appear, one pair at a time. Tap Same or Different; the faster you are right, the better the score.',
      'Quick Compare': 'Two numbers appear side by side. Tap Same if they are equal and Different if not. Correct answers extend your streak.',
      'Rapid Categorization': 'Two words appear side by side. Tap Same if they belong to the same category (fruit, animal, colour or weather) and Different if not.',
    },
    cards: {
      'Speed Match': 'Two symbols appear — tap Same or Different, as quickly as you can.',
      'Flash Glance': 'Two digit strings appear — tap Same or Different, as quickly as you can.',
      'Visual Sweeps': 'Compare two digit strings at a glance and call Same or Different.',
      'Symbol Sweeps': 'Judge each symbol pair quickly: Same or Different. This version is visual only.',
      'Rapid Recognition': 'Recognize instantly whether the two symbols match.',
      'Quick Compare': 'Decide quickly whether two numbers are equal.',
      'Rapid Categorization': 'Decide whether two words belong to the same category.',
    },
    how: ['Two items appear side by side.', 'Tap Same if they are identical, or Different if they are not.', 'Answer as fast as you can — speed adds to your score.', 'Correct answers build a streak, and a wrong answer breaks it.', 'Keep going to the end of the block.'],
    howBySlug: {
      'quick-compare': ['Two numbers appear side by side.', 'Tap Same if they are equal, or Different if they are not.', 'Answer as fast as you can — speed adds to your score.', 'Correct answers build a streak, and a wrong answer breaks it.', 'Keep going to the end of the block.'],
      'rapid-categorization': ['Two words appear side by side.', 'Decide whether they belong to the same category: fruit, animal, colour or weather.', 'Tap Same for the same category, or Different for two different categories.', 'Answer quickly — speed adds to your score.', 'Keep going to the end of the block.'],
    },
    demo: 'same-different',
    secondary: ['Thinking Speed', 'Attention'],
  },
  'emotion-recognition': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Emotion Recognition': 'Read all of it before choosing anything, then pick the feeling or intention that fits the person described best. Later situations are subtler.',
      'Social Cues': 'Read the whole situation before choosing. Pick the feeling or intention that fits the person described. One telling detail usually settles it.',
      'Social Scenarios': 'Each item describes a moment between people. Choose the most helpful or kind response from the four options.',
      'Perspective Taking': 'Read the scene and put yourself in their place. Choose the emotion or intention that matches. Details matter more as you go.',
      'Context Interpretation': 'Read all of it first, then pick the option that best explains how the person feels. Later items hide the clue in a single detail.',
      'Expression Recognition': 'Read the situation through, then pick the feeling that fits. Subtler cues appear later.',
    },
    cards: {
      'Emotion Recognition': 'Read a short situation and pick the emotion or intention that fits.',
      'Social Cues': 'Read a short situation and pick the emotion or intention that fits.',
      'Social Scenarios': 'Read the situation and choose the most helpful response.',
      'Perspective Taking': 'Work out how the person in the situation feels and choose it.',
      'Context Interpretation': 'Choose the emotion or intention that fits the situation.',
      'Expression Recognition': 'Identify the emotion or intention described and choose it.',
    },
    how: ['A short situation is described on screen.', 'Read all of it before choosing anything.', 'Pick the emotion or intention that fits the person described best.', 'One telling detail usually settles it, so read the whole scene.', 'Your score comes from correct answers.'],
    howBySlug: { 'social-scenarios': ['A short situation between people is described on screen.', 'Read all of it before choosing anything.', 'Pick the most helpful or kind response from the four options.', 'Look for the option that shows understanding and respect.', 'Your score comes from correct answers.'] },
    demo: 'choice',
    secondary: ['Social Cognition', 'Verbal Intelligence'],
  },
  'go-no-go': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Go No-Go': 'A green circle means tap GO straight away. A red square means do nothing at all. Tapping on a red square costs more than a slow answer.',
      'Distraction Control': 'Small coloured shapes also appear around the signal. Ignore them. A large green circle means tap GO straight away and a large red square means do nothing. Tapping on a red square costs points.',
      'Sustained Focus': 'A longer, slower block of signals appears. Tap GO on every green circle and stay still on every red square. The gaps between signals are shorter, so keep your attention steady.',
      'Auditory Attention': 'This version is visual and has no audio. The rule is reversed: tap the red square as soon as it appears, and hold still on the green circle. Tapping on a green circle is a false start and costs points.',
      'Visual Detection': 'A fast block: each signal is shown for about half a second. Tap GO when a green circle flashes and do nothing when a red square appears. Most signals are green, so stay alert.',
    },
    cards: {
      'Go No-Go': 'Tap GO on green circles and hold still on red squares.',
      'Distraction Control': 'Ignore the small shapes around the signal and tap only on large green circles.',
      'Sustained Focus': 'Keep steady over a long, slow block: tap green circles, hold on red squares.',
      'Auditory Attention': 'Reversed rule, visual only: tap red squares and hold on green circles.',
      'Visual Detection': 'Fast green or red signals — tap green circles and hold on red squares.',
    },
    how: ['A shape appears in the middle of the screen.', 'A green circle means go: tap GO as soon as you see one.', 'A red square means stop: do nothing at all.', 'Tapping on a red square is a false start and costs you more than a slow answer.', 'Your score comes from fast, correct reactions.'],
    howBySlug: {
      'distraction-control': ['A large signal appears in the middle while small coloured shapes sit around it.', 'Ignore the small shapes: they are distractions and do not count.', 'Tap GO as soon as you see a large green circle.', 'Do nothing at all when a large red square appears. Tapping costs points.', 'Your score comes from fast, correct reactions.'],
      'sustained-focus': ['Signals appear one at a time in a longer, slower block with short gaps.', 'Tap GO as soon as you see a green circle.', 'Do nothing at all when a red square appears.', 'A false start on a red square costs points.', 'Stay steady to the end of the block.'],
      'auditory-attention': ['This version is visual only. There is no audio.', 'The rule is reversed: tap the red square as soon as it appears.', 'Hold still on the green circle. Tapping a green circle is a false start and costs points.', 'Tap the signal area or press Space or Enter to respond.', 'Your score comes from fast, correct reactions.'],
      'visual-detection': ['Signals flash quickly, one at a time, for about half a second each.', 'Tap GO as soon as you see a green circle.', 'Do nothing when a red square appears.', 'Most signals are green, so keep watching closely.', 'Your score comes from fast, correct reactions.'],
    },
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
      'Reverse Sequence': 'Tiles light up one after another. When they stop, tap those tiles in the reverse order. Accuracy grows the run; a slip steps it back down.',
    },
    cards: {
      'Sequence Recall': 'Watch tiles light up in order, then tap them back in the same sequence.',
      'Number Recall': 'A run of tiles lights up in order — hold the sequence in mind and tap it back.',
      'Letter Recall': 'Watch a sequence of tiles light up, then reproduce the order from memory.',
      'Spatial Sequence': 'Follow the order tiles light up, then tap the same positions in the same order.',
      'Reverse Sequence': 'Hold a run of tiles in mind, then tap the sequence back in reverse order.',
    },
    how: ["A grid of tiles appears. Watch which tiles light up, and in what order — don't tap anything yet.", 'When the lights stop, tap the same tiles in the order you saw them.', 'Get it right and the next round adds one more tile to remember.', 'Get it wrong and the round restarts a step shorter, so you stay in play.', 'Your score comes from the longest sequence you complete.'],
    howBySlug: { 'reverse-sequence': ["A grid of tiles appears. Watch which tiles light up, and in what order — don't tap anything yet.", 'When the lights stop, tap those same tiles in the reverse order — last shown first.', 'Get it right and the next round adds one more tile to remember.', 'Get it wrong and the round restarts a step shorter, so you stay in play.', 'Your score comes from the longest sequence you complete.'] },
    demo: 'sequence',
    secondary: ['Working Memory', 'Attention'],
  },
  'target-tracker': {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Target Tracker': 'One dot is highlighted as yours, then the highlight fades and they all move. Follow yours with your eyes and click it. A correct click marks a new target.',
      'Object Tracking': 'The dots hold still while one is highlighted as yours for a moment. Then they start moving faster, and the highlight fades. Follow your dot and click it. A correct click marks a new target.',
      'Divided Attention': 'Two dots are highlighted as yours at the same time. The highlight fades and they move. Track both dots and click either one. Clicking a non-target dot is a miss.',
      'Peripheral Vision': 'One dot is highlighted very briefly. After that, every dot has the same colour, so you must follow yours by its movement alone. Click your dot to score.',
      'Multi-Task Challenge': 'Two dots are highlighted as yours, and one extra red dot is a decoy. Follow your two dots and click either one. Never click the red decoy — it counts as a miss.',
    },
    cards: {
      'Target Tracker': 'Follow one moving dot among several and click it when asked.',
      'Object Tracking': 'Memorise your dot while they wait, then follow it when they speed up.',
      'Divided Attention': 'Track two moving dots at once and click either of your targets.',
      'Peripheral Vision': 'Follow your dot by movement alone after every dot turns the same colour.',
      'Multi-Task Challenge': 'Track two targets at once and avoid the red decoy dot.',
    },
    how: ['Several dots appear and one of them is highlighted. That is your target — note where it is.', 'The dots start moving and the highlight fades away.', 'Follow your dot with your eyes and click it before it changes again.', 'A correct click marks a new target and the dots keep moving.', 'Your score comes from how many targets you catch.'],
    howBySlug: {
      'object-tracking': ['Several dots appear and one is highlighted while they hold still. Memorise your dot.', 'After a moment the dots speed up and the highlight fades.', 'Follow your dot through the crowd and click it.', 'A correct click marks a new target, holds still, then speeds up again.', 'Your score comes from how many targets you catch.'],
      'divided-attention': ['Several dots appear and two are highlighted. Both are your targets.', 'The highlight fades and the dots all move.', 'Follow both dots and click either one of your targets.', 'Clicking any other dot counts as a miss and marks a new pair of targets.', 'Your score comes from how many targets you catch.'],
      'peripheral-vision': ['Several dots appear and one is highlighted for a very short time.', 'After that, every dot is the same colour. There is no colour cue left.', 'Follow your dot by its movement and click it.', 'A correct click marks a new target with a brief highlight.', 'Your score comes from how many targets you catch.'],
      'multi-task-challenge': ['Several dots appear, plus one red decoy dot. Two dots are highlighted as yours.', 'The highlight fades and all the dots move, including the red decoy.', 'Click either of your two target dots. Do not click the red decoy or any other dot.', 'A wrong click counts as a miss and marks a new pair of targets.', 'Your score comes from how many targets you catch.'],
    },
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
      'N-Back Challenge': 'Letters appear one at a time. Tap Match only when the current letter matches the one shown N steps earlier, where N is shown on screen (2, or 3 from level 6). Stay still for every other letter. Each correct decision earns points for your level.',
      'Dual Memory': 'Each step shows a letter and a dot position on a 3×3 grid at the same time. Tap Match only when BOTH the letter and the dot position match the step N steps back. N starts at 1 and rises with your level. Each step allows more time for two features.',
      'Cognitive Load': 'Coloured shapes appear one at a time. Tap Match only when the COLOUR matches the one N steps back (N is shown on screen). Ignore the shape — it changes as a distraction and never counts.',
    },
    cards: {
      'N-Back Challenge': 'Letters appear one by one — tap Match when one repeats a set number of steps back.',
      'Dual Memory': 'A letter and a dot position appear together — tap Match when both repeat N steps back.',
      'Cognitive Load': 'Coloured shapes appear — tap Match when the colour repeats N steps back, whatever the shape.',
    },
    how: ['Letters appear one at a time, a couple of seconds apart.', 'Tap Match only when the letter on screen is the same as the one a set number of steps back — the screen tells you how many.', 'Stay still for every other letter. Most of them are not matches.', 'Each step is judged: a correct tap on a match, or a correct hold on a non-match, earns points for your level.', 'Two correct decisions in a row move you up one level. The points shown on screen are your session score.'],
    howBySlug: {
      'dual-memory': ['A letter and a dot position on a 3×3 grid appear together.', 'Tap Match only when BOTH the letter and the position match the step N steps back. The screen shows N.', 'Stay still when only the letter or only the position matches.', 'Each step is judged: a correct tap or a correct hold earns points for your level.', 'Two correct decisions in a row move you up one level. The points shown on screen are your session score.'],
      'cognitive-load': ['A coloured shape appears. The shape changes every step, so ignore it.', 'Tap Match only when the COLOUR matches the colour N steps back. The screen shows N.', 'Stay still when the shape is the same colour pattern but the colour differs.', 'Each step is judged: a correct tap or a correct hold earns points for your level.', 'Two correct decisions in a row move you up one level. The points shown on screen are your session score.'],
    },
    demo: 'n-back',
    secondary: ['Working Memory', 'Attention'],
  },
  stroop: {
    // Live wording: one instruction and one card line per exercise, one shared how-to-play list and one shared demo for the engine.
    live: true,
    instructions: {
      'Impulse Control': 'Ignore what the word says and choose the colour it is printed in. The word and the ink never agree, so take the moment you need to see the ink colour.',
      'Rule Inhibition': 'The rule is reversed here: ignore the ink colour and choose the word itself. The word and the ink never agree, so you must hold back from naming the colour you see.',
    },
    cards: {
      'Impulse Control': 'A colour word is printed in a different ink — answer with the ink colour.',
      'Rule Inhibition': 'A colour word is printed in a different ink — answer with the word, not the ink.',
    },
    how: ['A color word appears, printed in a different ink color.', 'Ignore what the word says.', 'Answer with the color the word is printed in.', 'The word and the ink rarely agree, so take the moment you need to see the color.', 'Your score comes from fast, correct answers.'],
    howBySlug: { 'rule-inhibition': ['A colour word appears, printed in a different ink colour.', 'Ignore the ink colour you see.', 'Answer with the word itself — the meaning written on screen.', 'The word and the ink never agree, so you must stop yourself from naming the ink colour.', 'Your score comes from fast, correct answers.'] },
    demo: 'stroop',
    secondary: ['Self-Control & Planning', 'Attention'],
  },
};

// Plain-language scoring rules per engine. GamePage should show these instead
// of one shared paragraph, because some engines give speed or step bonuses.
export const ENGINE_SCORING = {
  'sequence-recall': ['A session is 8 runs. A run is correct only if every tile is tapped in the right order.', 'Score = your longest correct run multiplied by the points for the highest level you reached.', 'Two correct runs in a row move you up one level; a wrong run resets the streak and shortens the next run by one tile.'],
  'memory-matrix': ['Each cleared pattern is a correct answer. A single wrong cell ends the session at once.', 'The session ends after 8 patterns or at the first mistake.', 'Score = patterns cleared multiplied by the points for the highest level you reached.'],
  'memory-match': ['A session is 3 boards. Each matching pair is a correct answer; two correct pairs in a row move you up one level.', 'When a board is cleared: score adds pairs × points for the current level, minus 4 points for each turn beyond the number of pairs.', 'A wrong pair still counts as an incorrect answer and resets the streak.'],
  'target-tracker': ['A session is 12 attempts. Click one of your marked target dots; any other click, the red decoy, or a click far from a dot is a miss. Still mode uses the same 12 attempts and scoring.', 'Score = targets caught multiplied by the points for the highest level you reached.', 'Two correct clicks in a row move you up one level.'],
  'go-no-go': ['A session is 12 signals. In the standard, distraction, sustained and fast blocks, tap GO on green circles and hold still on red squares. In the reversed variant (Auditory Attention), tap red squares and hold on green circles.', 'Each correct decision earns points for your current level. A false start costs points for the current level.', 'Two correct decisions in a row move you up one level.'],
  stroop: ['A session is 12 trials. In Impulse Control, answer with the ink colour, not the word. In Rule Inhibition, answer with the word itself and ignore the ink colour.', 'A correct answer earns points for your current level plus a speed bonus: +4 under 1.5 s, +2 under 3 s.', 'Two correct answers in a row move you up one level.'],
  'visual-search': ['A session is 12 rounds. Tap the one symbol that differs from the rest.', 'A correct find earns points for your current level plus a speed bonus: +4 under 2 s, +2 under 4 s.', 'Two correct finds in a row move you up one level. The grid grows after each correct find.'],
  'speed-match': ['A session is 12 trials. Tap Same or Different for the pair shown.', 'A correct answer earns points for your current level plus a speed bonus: +4 under 1.5 s, +2 under 3 s.', 'Two correct answers in a row move you up one level.'],
  'mental-math': ['A session is 12 questions. Choose the one correct answer.', 'A correct answer earns points for your current level plus a speed bonus: +4 under 1.5 s, +2 under 3 s.', 'Two correct answers in a row move you up one level.'],
  'rule-switch': ['A session is 12 rounds. Follow the rule shown on the card for that round.', 'Each correct answer earns points for your current level. There is no speed bonus.', 'Two correct answers in a row move you up one level.'],
  'spatial-rotation': ['A session is 12 rounds. Most variants ask for the reference shape turned (not flipped). Mirror Image and Visual Transformation ask for the exact mirror image. Mirror Finder and Shape Assembly ask for the one option that is NOT a rotation.', 'Each correct answer earns points for your current level. There is no speed bonus.', 'Two correct answers in a row move you up one level.'],
  'sequence-logic': ['A session is 12 questions. Some items are number or letter sequences; logic-named items are short reasoning problems.', 'Each correct answer earns points for your current level. There is no speed bonus.', 'Two correct answers in a row move you up one level.'],
  'word-analogy': ['A session is 12 questions: word analogies, vocabulary or sentence items, or short logic problems, depending on the exercise.', 'Each correct answer earns points for your current level. There is no speed bonus.', 'Two correct answers in a row move you up one level.'],
  'path-planner': ['A session is 12 grids. Classic grids need the goal only. Key-and-door grids need the key first. Ice-slide grids count one move per slide. Collect-all grids need every star, and Priority Planner needs the numbered stars in order.', 'Reaching the goal earns points for your current level minus 4 for each move beyond the shortest solution (minimum 0).', 'Running out of moves, or reaching the limit without finishing, counts as an incorrect answer. Two correct grids in a row move you up one level.'],
  'emotion-recognition': ['A session is 12 questions. Choose the feeling, intention or response that fits the short situation.', 'Each correct answer earns points for your current level. There is no speed bonus.', 'Two correct answers in a row move you up one level.'],
  'n-back': ['A session is 12 steps. Tap MATCH only when the item equals the one N steps back: the letter (N-Back Challenge), both the letter and the dot position (Dual Memory), or the colour only (Cognitive Load).', 'Each step is judged on whether you tapped or held correctly. Each correct decision earns points for your current level, and the points shown on screen are your session score.', 'Two correct decisions in a row move you up one level.'],
};

export const ENGINE_SESSION_FORMAT = {
  'sequence-recall': '8 runs',
  'memory-matrix': 'up to 8 patterns',
  'memory-match': '3 boards',
  'target-tracker': '12 attempts',
  'go-no-go': '12 signals',
  stroop: '12 trials',
  'visual-search': '12 rounds',
  'speed-match': '12 trials',
  'mental-math': '12 questions',
  'rule-switch': '12 rounds',
  'spatial-rotation': '12 rounds',
  'sequence-logic': '12 questions',
  'word-analogy': '12 questions',
  'path-planner': '12 grids',
  'emotion-recognition': '12 questions',
  'n-back': '12 steps',
};

// Instruction, how-to-play list and scoring lines for one exercise.
export const instructionFor = (game) => {
  const meta = ENGINE_META[game.engine] || {};
  return (meta.instructions && meta.instructions[game.name]) || meta.instruction || game.desc;
};
export const howFor = (game) => {
  const meta = ENGINE_META[game.engine] || {};
  return (meta.howBySlug && meta.howBySlug[game.slug]) || meta.how || [];
};
export const scoringFor = (game) => ENGINE_SCORING[game.engine] || [];
export const sessionFormatFor = (gameOrEngine) => {
  const engine = typeof gameOrEngine === 'string' ? gameOrEngine : gameOrEngine && gameOrEngine.engine;
  return ENGINE_SESSION_FORMAT[engine] || `${SESSION_TRIALS} trials`;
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
