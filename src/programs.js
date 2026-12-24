// Twelve structured training programs built from the real exercise library.
// Every session runs real game engines at a fixed level for the chosen difficulty.
// Progress is stored per user in the cloud progress document under `programs`.

import { GAME_MAP, SKILL_MAP } from './data.js';

export const DIFFICULTIES = {
  foundation: {
    key: 'foundation',
    label: 'Foundation',
    baseLevel: 2,
    sessionsRequired: 10,
    desc: 'A shorter schedule and a gentler starting level. Good if this skill is new or rusty.',
  },
  standard: {
    key: 'standard',
    label: 'Standard',
    baseLevel: 3,
    sessionsRequired: 12,
    desc: 'The full four-week schedule at the standard starting level.',
  },
  advanced: {
    key: 'advanced',
    label: 'Advanced',
    baseLevel: 5,
    sessionsRequired: 12,
    desc: 'The full schedule at a harder starting level, for players who are confident in this skill.',
  },
};

export const DIFFICULTY_KEYS = Object.keys(DIFFICULTIES);

const TOTAL_SESSIONS = 12;

// Deterministic schedule builder: each session picks `perSession` different games
// and moves through the pool, so every game in the pool appears across the program.
function buildSessions(pool, perSession = 3, count = TOTAL_SESSIONS) {
  const sessions = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const picked = [];
    let guard = 0;
    while (picked.length < perSession && guard < pool.length * 2) {
      const slug = pool[cursor % pool.length];
      cursor += 1;
      guard += 1;
      if (!picked.includes(slug)) picked.push(slug);
    }
    sessions.push({
      index: i,
      title: `Session ${i + 1}`,
      slugs: picked,
      steps: picked.map((slug) => {
        const game = GAME_MAP[slug];
        return { slug, name: game ? game.name : slug, skill: game ? game.skill : null, minutes: game ? game.minutes : 2 };
      }),
    });
  }
  return sessions;
}

function makeProgram(def) {
  const { pool, perSession = 3, assessment, ...rest } = def;
  return {
    weeks: 4,
    sessionsPerWeek: 3,
    perSession,
    ...rest,
    sessions: buildSessions(pool, perSession, TOTAL_SESSIONS),
    assessment: {
      preLabel: 'Initial assessment',
      postLabel: 'Final assessment',
      description: 'Three short drills at a fixed level for your chosen difficulty. The same three drills run at the start and at the end, so the comparison measures the same tasks.',
      pre: assessment.pre,
      post: assessment.post || assessment.pre,
    },
  };
}

export const PROGRAMS = [
  makeProgram({
    id: 'memory-foundations',
    name: 'Memory Foundations',
    tagline: 'Remember more of what you see, read and hear.',
    objective: 'Build a reliable everyday memory: hold more items, pair them faster, and recall them after a delay. Each session mixes matching, image recall and delayed recall.',
    skills: ['long-term-memory', 'working-memory'],
    pool: ['memory-match', 'name-recall', 'face-recall', 'object-association', 'word-association', 'story-recall', 'delayed-recall', 'concept-recall', 'memory-palace', 'image-recall', 'location-recall', 'memory-grid'],
    assessment: { pre: ['memory-match', 'location-recall', 'delayed-recall'] },
  }),
  makeProgram({
    id: 'working-memory-builder',
    name: 'Working Memory Builder',
    tagline: 'Hold more in mind while you work with it.',
    objective: 'Widen the amount of information you can keep active in your head. Sessions move between sequence recall, pattern grids, n-back and tracking tasks.',
    skills: ['working-memory', 'attention'],
    pool: ['sequence-recall', 'memory-matrix', 'n-back', 'number-recall', 'letter-recall', 'pattern-recall', 'spatial-sequence', 'dual-memory', 'object-tracking', 'reverse-sequence', 'memory-grid'],
    assessment: { pre: ['sequence-recall', 'memory-matrix', 'n-back'] },
  }),
  makeProgram({
    id: 'focus-reset',
    name: 'Focus Reset',
    tagline: 'Filter out noise and stay on one thing.',
    objective: 'Practise noticing the target and letting distractions pass. Sessions combine search tasks, go/no-go control, tracking and attention switching.',
    skills: ['attention', 'self-control'],
    pool: ['target-tracker', 'go-no-go', 'visual-search', 'divided-attention', 'focus-finder', 'distraction-control', 'selective-attention', 'sustained-focus', 'auditory-attention', 'peripheral-vision', 'change-detection', 'attention-switch'],
    assessment: { pre: ['visual-search', 'go-no-go', 'target-tracker'] },
  }),
  makeProgram({
    id: 'quick-thinking',
    name: 'Quick Thinking',
    tagline: 'Answer well, without the hesitation.',
    objective: 'Train fast, accurate decisions. Sessions mix speed matching, quick comparisons, symbol search and fast number work, with time to recover between drills.',
    skills: ['thinking-speed', 'attention'],
    pool: ['speed-match', 'flash-glance', 'visual-sweeps', 'sound-sweeps', 'rapid-recognition', 'symbol-search', 'math-blitz', 'quick-compare', 'rapid-categorization', 'visual-detection'],
    assessment: { pre: ['speed-match', 'quick-compare', 'symbol-search'] },
  }),
  makeProgram({
    id: 'mental-flexibility',
    name: 'Mental Flexibility',
    tagline: 'Switch rules without losing the thread.',
    objective: 'Get better at changing course when the rule changes. Sessions practise rule switches, reversing rules, holding two rules and alternating patterns.',
    skills: ['mental-flexibility', 'attention'],
    pool: ['brain-shift', 'rule-switch', 'color-and-shape', 'reverse-rules', 'category-switch', 'dual-rule', 'alternating-patterns', 'task-switch', 'flexible-thinking', 'changing-instructions', 'attention-switch'],
    assessment: { pre: ['rule-switch', 'color-and-shape', 'task-switch'] },
  }),
  makeProgram({
    id: 'clear-logic',
    name: 'Clear Logic',
    tagline: 'Follow the rule and draw sound conclusions.',
    objective: 'Sharpen step-by-step reasoning. Sessions cover sequence rules, syllogisms, conditional statements, deduction and spotting weak arguments.',
    skills: ['logical-reasoning', 'problem-solving'],
    pool: ['sequence-logic', 'logic-grid', 'deduction-master', 'truth-and-lies', 'syllogisms', 'conditional-logic', 'pattern-logic', 'missing-number', 'rule-discovery', 'logic-chains', 'constraint-solver', 'argument-analyzer'],
    assessment: { pre: ['sequence-logic', 'syllogisms', 'deduction-master'] },
  }),
  makeProgram({
    id: 'practical-problem-solving',
    name: 'Practical Problem-Solving',
    tagline: 'Plan the route, then take the right steps.',
    objective: 'Practise working out a plan and keeping to it. Sessions use route planning, resource choices, move limits and multi-step tasks.',
    skills: ['problem-solving', 'self-control'],
    pool: ['route-optimizer', 'pet-detective', 'pirate-passage', 'masterpiece', 'tower-planner', 'resource-manager', 'move-minimizer', 'constraint-challenge', 'multi-step-mission', 'strategic-planner'],
    assessment: { pre: ['route-optimizer', 'tower-planner', 'resource-manager'] },
  }),
  makeProgram({
    id: 'spatial-thinking',
    name: 'Spatial Thinking',
    tagline: 'Picture shapes, turns and positions in your mind.',
    objective: 'Improve the way you hold and turn objects in your head. Sessions cover mental rotation, mirror images, cube turns, map memory and shape assembly.',
    skills: ['spatial-reasoning', 'working-memory'],
    pool: ['mental-rotation', '3d-shapes', 'spatial-match', 'mirror-image', 'shape-assembly', 'spatial-navigation', 'visual-transformation', 'cube-rotation', 'map-memory', 'spatial-puzzles'],
    assessment: { pre: ['mental-rotation', 'mirror-image', 'spatial-navigation'] },
  }),
  makeProgram({
    id: 'word-power',
    name: 'Word Power',
    tagline: 'Use words, meaning and links with precision.',
    objective: 'Build verbal range: word links, vocabulary in context, comprehension, roots and sentence building. Sessions mix analogy and language-meaning tasks.',
    skills: ['verbal-intelligence', 'long-term-memory'],
    pool: ['verbal-analogies', 'word-bubbles', 'word-snatchers', 'synonym-search', 'antonym-challenge', 'verbal-association', 'vocabulary-builder', 'context-clues', 'reading-comprehension', 'sentence-builder', 'word-roots', 'verbal-fluency'],
    assessment: { pre: ['verbal-analogies', 'vocabulary-builder', 'synonym-search'] },
  }),
  makeProgram({
    id: 'number-confidence',
    name: 'Number Confidence',
    tagline: 'Work with numbers in your head, calmly.',
    objective: 'Make number work feel easier. Sessions cover mental arithmetic, estimation, percentages, ratios, sequences and short word problems.',
    skills: ['number-skills', 'thinking-speed'],
    pool: ['mental-math', 'number-patterns', 'estimation', 'probability-challenge', 'mathematical-logic', 'percentages', 'numerical-sequences', 'equation-solver', 'quantitative-reasoning', 'ratio-reasoning'],
    assessment: { pre: ['mental-math', 'estimation', 'percentages'] },
  }),
  makeProgram({
    id: 'self-control-planning',
    name: 'Self-Control & Planning',
    tagline: 'Stop, choose and organise your actions.',
    objective: 'Practise holding back when you should and choosing the order that works. Sessions cover impulse control, priorities, decisions and planning under limits.',
    skills: ['self-control', 'problem-solving'],
    pool: ['impulse-control', 'task-manager', 'priority-planner', 'decision-matrix', 'working-strategy', 'rule-inhibition', 'multi-task-challenge', 'goal-tracker', 'planning-under-pressure', 'cognitive-load'],
    assessment: { pre: ['impulse-control', 'task-manager', 'priority-planner'] },
  }),
  makeProgram({
    id: 'reading-people',
    name: 'Reading People',
    tagline: 'Read situations, faces and intentions more clearly.',
    objective: 'Practise everyday social reasoning. Sessions cover emotion recognition, social scenarios, perspective taking, social memory and reading a remark in context.',
    skills: ['social-cognition', 'long-term-memory'],
    pool: ['emotion-recognition', 'face-recognition', 'face-facts', 'social-scenarios', 'perspective-taking', 'social-memory', 'context-interpretation', 'expression-recognition'],
    assessment: { pre: ['emotion-recognition', 'social-scenarios', 'perspective-taking'] },
  }),
];

export const PROGRAM_MAP = Object.fromEntries(PROGRAMS.map((p) => [p.id, p]));

// Program ids to suggest after finishing another program, keyed by brain skill.
const NEXT_PROGRAM_BY_SKILL = {
  'working-memory': 'working-memory-builder',
  'long-term-memory': 'memory-foundations',
  attention: 'focus-reset',
  'thinking-speed': 'quick-thinking',
  'mental-flexibility': 'mental-flexibility',
  'logical-reasoning': 'clear-logic',
  'problem-solving': 'practical-problem-solving',
  'spatial-reasoning': 'spatial-thinking',
  'verbal-intelligence': 'word-power',
  'number-skills': 'number-confidence',
  'self-control': 'self-control-planning',
  'social-cognition': 'reading-people',
};

export function getDifficulty(key, fallbackToStandard = true) {
  return DIFFICULTIES[key] || (fallbackToStandard ? DIFFICULTIES.standard : null);
}

export function friendlyProgramName(id) {
  return PROGRAM_MAP[id] ? PROGRAM_MAP[id].name : id;
}

// Program progress for one enrolled program state.
export function programProgress(program, state) {
  const diff = getDifficulty(state && state.difficulty);
  const required = diff.sessionsRequired;
  const completed = Array.isArray(state && state.completedSessions) ? state.completedSessions.filter((i) => Number.isInteger(i) && i >= 0 && i < program.sessions.length) : [];
  const unique = [...new Set(completed)].sort((a, b) => a - b);
  const completedCount = unique.length;
  let nextSession = null;
  for (let i = 0; i < required; i++) {
    if (!unique.includes(i)) { nextSession = i; break; }
  }
  const baselineDone = !!(state && state.baseline);
  const finalUnlocked = baselineDone && completedCount >= required;
  const finalDone = !!(state && state.final);
  return {
    difficulty: diff.key,
    difficultyLabel: diff.label,
    required,
    completedCount,
    completedSessions: unique,
    percent: Math.min(1, completedCount / required),
    nextSession,
    baselineDone,
    finalUnlocked,
    finalDone,
    completed: baselineDone && finalUnlocked && finalDone,
  };
}

export function completionCriteria(program, difficultyKey) {
  const diff = getDifficulty(difficultyKey);
  return [
    { key: 'baseline', label: `Finish the initial assessment (${program.assessment.pre.length} short drills)`, done: 'baselineDone' },
    { key: 'sessions', label: `Complete all ${diff.sessionsRequired} scheduled sessions at ${diff.label} level`, done: 'sessionsDone' },
    { key: 'final', label: 'Finish the final assessment after the sessions', done: 'finalDone' },
  ];
}

// A plain-English next step based on the real assessment scores.
export function programRecommendation(program, state, skillStats = []) {
  if (!state) {
    return `Enroll to start ${program.name}. Begin with the initial assessment so the final score has something real to compare against.`;
  }
  const prog = programProgress(program, state);
  if (!prog.baselineDone) {
    return 'Start with the initial assessment. It sets your starting point for this program.';
  }
  if (!prog.finalUnlocked) {
    const left = prog.required - prog.completedCount;
    const next = prog.nextSession === null ? '' : ` Next up: Session ${prog.nextSession + 1}.`;
    return `${prog.completedCount} of ${prog.required} sessions done. ${left} session${left === 1 ? '' : 's'} to go before the final assessment.${next}`;
  }
  if (!prog.finalDone) {
    return 'All scheduled sessions are done. Take the final assessment to compare your finish with your start.';
  }
  const before = Number(state.baseline.accuracy) || 0;
  const after = Number(state.final.accuracy) || 0;
  const delta = Math.round((after - before) * 100);
  const weakest = (skillStats || [])[0];
  const nextId = weakest ? NEXT_PROGRAM_BY_SKILL[weakest.id] : null;
  const nextProgram = nextId && nextId !== program.id ? PROGRAM_MAP[nextId] : null;
  const suggestion = nextProgram ? ` Next, try ${nextProgram.name} to keep building.` : '';
  if (delta >= 5) {
    return `Your accuracy rose by ${delta} points, from ${Math.round(before * 100)}% to ${Math.round(after * 100)}%. You can repeat this program at Advanced, or try another program.${suggestion}`;
  }
  if (delta <= -5) {
    return `Your accuracy fell by ${Math.abs(delta)} points, from ${Math.round(before * 100)}% to ${Math.round(after * 100)}%. Repeat this program at Standard or Foundation before moving on.${suggestion}`;
  }
  return `Your accuracy held steady at about ${Math.round(after * 100)}% (${delta >= 0 ? '+' : ''}${delta} points). Repeat at a higher level or add another skill.${suggestion}`;
}

// Checks used by tests and by the app's data integrity check.
export function validatePrograms() {
  const problems = [];
  if (PROGRAMS.length !== 12) problems.push(`Expected 12 programs, found ${PROGRAMS.length}.`);
  const ids = new Set();
  for (const p of PROGRAMS) {
    if (ids.has(p.id)) problems.push(`Duplicate program id: ${p.id}`);
    ids.add(p.id);
    if (!p.objective || p.objective.length < 40) problems.push(`${p.id}: objective is too short.`);
    if (!Array.isArray(p.skills) || !p.skills.length) problems.push(`${p.id}: needs at least one skill.`);
    for (const s of p.skills || []) if (!SKILL_MAP[s]) problems.push(`${p.id}: unknown skill ${s}.`);
    if (!Array.isArray(p.sessions) || p.sessions.length < TOTAL_SESSIONS) problems.push(`${p.id}: needs ${TOTAL_SESSIONS} sessions.`);
    p.sessions.forEach((session, i) => {
      if (!session.steps || session.steps.length < 2) problems.push(`${p.id} session ${i + 1}: too few exercises.`);
      const seen = new Set();
      for (const step of session.steps || []) {
        if (!GAME_MAP[step.slug]) problems.push(`${p.id} session ${i + 1}: unknown exercise ${step.slug}.`);
        if (seen.has(step.slug)) problems.push(`${p.id} session ${i + 1}: repeated exercise ${step.slug}.`);
        seen.add(step.slug);
      }
    });
    if (!p.assessment || !Array.isArray(p.assessment.pre) || p.assessment.pre.length < 2) problems.push(`${p.id}: needs a pre assessment.`);
    for (const s of [...(p.assessment && p.assessment.pre) || [], ...(p.assessment && p.assessment.post) || []]) {
      if (!GAME_MAP[s]) problems.push(`${p.id}: unknown assessment exercise ${s}.`);
    }
    if (!Array.isArray(p.assessment && p.assessment.post) || p.assessment.post.length !== p.assessment.pre.length) problems.push(`${p.id}: post assessment must match pre.`);
  }
  return problems;
}
