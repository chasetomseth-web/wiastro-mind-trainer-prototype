// Static content for the WIASTRO Mind Trainer recreation.

export const SKILLS = [
  { id: 'working-memory', name: 'Working Memory', blurb: 'Hold information in mind while you work with it.' },
  { id: 'long-term-memory', name: 'Long-Term Memory', blurb: 'Store what you learn and find it again later.' },
  { id: 'attention', name: 'Attention', blurb: 'Filter what matters and keep focus on it.' },
  { id: 'thinking-speed', name: 'Thinking Speed', blurb: 'Recognize patterns and answer without delay.' },
  { id: 'mental-flexibility', name: 'Mental Flexibility', blurb: 'Switch rules without losing the thread.' },
  { id: 'logical-reasoning', name: 'Logical Reasoning', blurb: 'Draw sound conclusions from what you are given.' },
  { id: 'problem-solving', name: 'Problem-Solving', blurb: 'Plan steps and reach a goal under limits.' },
  { id: 'spatial-reasoning', name: 'Spatial Reasoning', blurb: 'Picture shapes, positions and movement in your mind.' },
  { id: 'verbal-intelligence', name: 'Verbal Intelligence', blurb: 'Use words, meaning and verbal links with precision.' },
  { id: 'number-skills', name: 'Number Skills', blurb: 'Work with quantities, sums and proportion.' },
  { id: 'self-control', name: 'Self-Control & Planning', blurb: 'Stop, choose and organize your actions.' },
  { id: 'social-cognition', name: 'Social Cognition', blurb: 'Read people, situations and intentions.' },
];

export const SKILL_MAP = Object.fromEntries(SKILLS.map((s) => [s.id, s]));

const g = (slug, name, skill, engine, desc, minutes = 2) => ({ slug, name, skill, engine, desc, minutes });

export const GAMES = [
  // Working Memory (11)
  g('sequence-recall', 'Sequence Recall', 'working-memory', 'sequence', 'Watch tiles light up in order, then tap them back in the same sequence.', 3),
  g('memory-matrix', 'Memory Matrix', 'working-memory', 'grid', 'A pattern of dots flashes, then you tap every cell that was lit.'),
  g('n-back', 'N-Back Challenge', 'working-memory', 'nback', 'Letters appear one by one — tap Match when one repeats a set number of steps back.', 3),
  g('number-recall', 'Number Recall', 'working-memory', 'sequence', 'A run of tiles lights up in order — hold the sequence in mind and tap it back.'),
  g('letter-recall', 'Letter Recall', 'working-memory', 'sequence', 'Watch a sequence of tiles light up, then reproduce the order from memory.'),
  g('pattern-recall', 'Pattern Recall', 'working-memory', 'grid', 'A pattern of dots flashes, then you tap every cell that was lit.'),
  g('spatial-sequence', 'Spatial Sequence', 'working-memory', 'sequence', 'Follow the order tiles light up, then tap the same positions in the same order.'),
  g('dual-memory', 'Dual Memory', 'working-memory', 'nback', 'Items appear one by one — tap Match when one repeats a set number of steps back.'),
  g('object-tracking', 'Object Tracking', 'working-memory', 'track', 'Follow one moving dot among several and click it when asked.'),
  g('reverse-sequence', 'Reverse Sequence', 'working-memory', 'reverse', 'Hold a run of tiles in mind, then tap the sequence back in reverse.'),
  g('memory-grid', 'Memory Grid', 'working-memory', 'grid', 'Memorize which cells light up, then tap them all.'),

  // Long-Term Memory (11)
  g('memory-match', 'Memory Match', 'long-term-memory', 'match', 'Flip cards two at a time and pair up the matches from memory.', 3),
  g('name-recall', 'Name Recall', 'long-term-memory', 'match', 'Flip cards two at a time and pair up the matches from memory.'),
  g('face-recall', 'Symbol Recall', 'long-term-memory', 'match', 'Turn symbol cards over two at a time and remember where each one sat.'),
  g('object-association', 'Object Association', 'long-term-memory', 'match', 'Find the pairs by remembering what you have already turned over.', 3),
  g('word-association', 'Word Association', 'long-term-memory', 'match', 'Pair up the cards by recalling positions you have already seen.'),
  g('story-recall', 'Story Recall', 'long-term-memory', 'match', 'Match pairs of cards from memory, one turn at a time.'),
  g('image-recall', 'Image Recall', 'long-term-memory', 'grid', 'A spread of cells lights up briefly — tap all of them afterward.'),
  g('location-recall', 'Location Recall', 'long-term-memory', 'grid', 'Remember where the dots appeared, then tap those exact spots.'),
  g('delayed-recall', 'Delayed Recall', 'long-term-memory', 'match', 'Hold the layout in mind between turns and pair the cards up.'),
  g('concept-recall', 'Concept Recall', 'long-term-memory', 'match', 'Find matching pairs by remembering where each card is.', 3),
  g('memory-palace', 'Pathway Grid', 'long-term-memory', 'grid', 'A pattern of dots flashes on the grid; tap every cell that was lit.'),

  // Attention (12)
  g('target-tracker', 'Target Tracker', 'attention', 'track', 'Follow one moving dot among several and click it when asked.', 3),
  g('go-no-go', 'Go No-Go', 'attention', 'gonogo', 'Tap GO on green circles and hold still on red squares.'),
  g('visual-search', 'Visual Search', 'attention', 'search', 'Scan a grid of identical symbols and click the one that differs.'),
  g('divided-attention', 'Divided Attention', 'attention', 'track', 'Track your dot through a crowd of moving dots and click it.', 3),
  g('focus-finder', 'Focus Finder', 'attention', 'search', 'Scan a grid of identical symbols and click the one that differs.'),
  g('distraction-control', 'Distraction Control', 'attention', 'gonogo', 'Tap GO on green circles and hold still on red squares.'),
  g('selective-attention', 'Selective Attention', 'attention', 'search', 'Pick the single different symbol out of a busy grid.'),
  g('sustained-focus', 'Sustained Focus', 'attention', 'gonogo', 'React to green circles and ignore red squares for the whole block.', 3),
  g('auditory-attention', 'Auditory Attention', 'attention', 'gonogo', 'Answer the green circles and let the red squares pass.'),
  g('peripheral-vision', 'Peripheral Vision', 'attention', 'track', 'Keep your eyes on a moving target and catch it before it changes.'),
  g('change-detection', 'Change Detection', 'attention', 'search', 'Find the one symbol in the grid that does not belong with the rest.'),
  g('attention-switch', 'Attention Switch', 'attention', 'switch', 'The rule changes as you go — follow the new rule each time.', 3),

  // Thinking Speed (10)
  g('speed-match', 'Speed Match', 'thinking-speed', 'speed', 'Decide quickly whether two items are the same or different.'),
  g('flash-glance', 'Flash Glance', 'thinking-speed', 'search', 'Spot the one symbol that differs before the time runs out.'),
  g('visual-sweeps', 'Visual Sweeps', 'thinking-speed', 'search', 'Sweep the grid and tap the odd symbol as fast as you can.'),
  g('sound-sweeps', 'Symbol Sweeps', 'thinking-speed', 'speed', 'Compare two symbols side by side and tap Same or Different as fast as you can.'),
  g('rapid-recognition', 'Rapid Recognition', 'thinking-speed', 'search', 'Recognize the single different symbol in a busy grid.'),
  g('symbol-search', 'Symbol Search', 'thinking-speed', 'search', 'Find the target symbol among many look-alikes.'),
  g('math-blitz', 'Math Blitz', 'thinking-speed', 'speed', 'Solve quick sums against the clock.'),
  g('quick-compare', 'Quick Compare', 'thinking-speed', 'speed', 'Choose the larger number before the timer runs out.'),
  g('rapid-categorization', 'Rapid Categorization', 'thinking-speed', 'speed', 'Decide fast whether an item belongs to the named group.'),
  g('visual-detection', 'Visual Detection', 'thinking-speed', 'search', 'Catch the one differing symbol in the grid.'),

  // Mental Flexibility (10)
  g('brain-shift', 'Brain Shift', 'mental-flexibility', 'switch', 'Sort items by one rule, then by another when it changes.'),
  g('rule-switch', 'Rule Switch', 'mental-flexibility', 'switch', 'The matching rule switches between rounds — keep up.'),
  g('color-and-shape', 'Color and Shape', 'mental-flexibility', 'switch', 'Match by color, then by shape, as the rule changes.'),
  g('reverse-rules', 'Reverse Rules', 'mental-flexibility', 'switch', 'Follow the current rule — and its opposite when asked.'),
  g('category-switch', 'Category Switch', 'mental-flexibility', 'switch', 'Switch between sorting by category and by feature.'),
  g('dual-rule', 'Dual Rule', 'mental-flexibility', 'switch', 'Hold two rules in mind and apply the one on screen.'),
  g('alternating-patterns', 'Alternating Patterns', 'mental-flexibility', 'switch', 'The rule alternates on every turn — track which one is active.'),
  g('task-switch', 'Task Switch', 'mental-flexibility', 'switch', 'Move between two simple tasks with shifting instructions.'),
  g('flexible-thinking', 'Flexible Thinking', 'mental-flexibility', 'switch', 'Change approach when the rule changes mid-round.'),
  g('changing-instructions', 'Changing Instructions', 'mental-flexibility', 'switch', 'Read each instruction closely — it does not stay the same.'),

  // Logical Reasoning (12)
  g('sequence-logic', 'Sequence Logic', 'logical-reasoning', 'quiz', 'Find the next item in a logical series and choose it from the options.', 3),
  g('logic-grid', 'Logic Grid', 'logical-reasoning', 'quiz', 'Use short clues to work out which answer must be true.', 3),
  g('deduction-master', 'Deduction Master', 'logical-reasoning', 'quiz', 'Deduce the one conclusion that follows with certainty.', 3),
  g('truth-and-lies', 'Truth and Lies', 'logical-reasoning', 'quiz', 'Work out who is telling the truth from their statements.', 3),
  g('syllogisms', 'Syllogisms', 'logical-reasoning', 'quiz', 'Decide which conclusion follows from the two premises.', 3),
  g('conditional-logic', 'Conditional Logic', 'logical-reasoning', 'quiz', 'Reason with if-then rules and spot what follows.', 3),
  g('pattern-logic', 'Pattern Logic', 'logical-reasoning', 'quiz', 'Find the rule behind a pattern and pick the next step.', 3),
  g('missing-number', 'Missing Number', 'logical-reasoning', 'quiz', 'Work out the missing number from the rule in the sequence.', 3),
  g('rule-discovery', 'Rule Discovery', 'logical-reasoning', 'quiz', 'Infer the hidden rule from examples and apply it.', 3),
  g('logic-chains', 'Logic Chains', 'logical-reasoning', 'quiz', 'Follow a chain of linked facts to its end.', 3),
  g('constraint-solver', 'Constraint Solver', 'logical-reasoning', 'quiz', 'Satisfy every condition and pick the only workable answer.', 3),
  g('argument-analyzer', 'Argument Analyzer', 'logical-reasoning', 'quiz', 'Find the hidden assumption or the weak point in an argument.', 3),

  // Problem-Solving (10)
  g('route-optimizer', 'Route Optimizer', 'problem-solving', 'quiz', 'Plan the shortest sensible route through a set of stops.', 3),
  g('pet-detective', 'Pet Detective', 'problem-solving', 'quiz', 'Use clues to work out which pet belongs to whom.', 3),
  g('pirate-passage', 'Pirate Passage', 'problem-solving', 'quiz', 'Plan a safe crossing around obstacles and limits.', 3),
  g('masterpiece', 'Masterpiece', 'problem-solving', 'quiz', 'Choose the steps that finish the picture correctly.', 3),
  g('tower-planner', 'Tower Planner', 'problem-solving', 'quiz', 'Move pieces in the right order to reach the target.', 3),
  g('resource-manager', 'Resource Manager', 'problem-solving', 'quiz', 'Spend limited resources to get the best result.', 3),
  g('move-minimizer', 'Move Minimizer', 'problem-solving', 'quiz', 'Find the plan that reaches the goal in fewest moves.', 3),
  g('constraint-challenge', 'Constraint Challenge', 'problem-solving', 'quiz', 'Solve the task while keeping inside every limit.', 3),
  g('multi-step-mission', 'Multi-Step Mission', 'problem-solving', 'quiz', 'Choose the right order for a set of dependent steps.', 3),
  g('strategic-planner', 'Strategic Planner', 'problem-solving', 'quiz', 'Pick the move that sets up the best outcome later.', 3),

  // Spatial Reasoning (10)
  g('mental-rotation', 'Mental Rotation', 'spatial-reasoning', 'quiz', 'Picture a shape turned in your mind and choose its match.', 3),
  g('3d-shapes', 'Grid Shape Rotation', 'spatial-reasoning', 'quiz', 'Turn a flat grid shape in your head and pick the same shape turned.', 3),
  g('spatial-match', 'Spatial Match', 'spatial-reasoning', 'switch', 'Decide which option matches the shape on the left.', 3),
  g('mirror-image', 'Mirror Image', 'spatial-reasoning', 'quiz', 'Work out how a shape looks when it is flipped.', 3),
  g('shape-assembly', 'Shape Assembly', 'spatial-reasoning', 'quiz', 'See which pieces combine to make the target shape.', 3),
  g('spatial-navigation', 'Spatial Navigation', 'spatial-reasoning', 'quiz', 'Follow directions on a grid and find where you end up.', 3),
  g('visual-transformation', 'Visual Transformation', 'spatial-reasoning', 'quiz', 'Apply turns and flips in order and pick the result.', 3),
  g('cube-rotation', 'Mirror Finder', 'spatial-reasoning', 'quiz', 'Three options are turned copies of a flat grid shape; one is mirrored. Pick the one that is not a rotation.', 3),
  g('map-memory', 'Map Memory', 'spatial-reasoning', 'grid', 'Remember where the places sit on the map and tap them.'),
  g('spatial-puzzles', 'Spatial Puzzles', 'spatial-reasoning', 'quiz', 'Fit the shapes together without overlap.', 3),

  // Verbal Intelligence (12)
  g('verbal-analogies', 'Verbal Analogies', 'verbal-intelligence', 'quiz', 'A word pair is shown — pick the word that completes the second pair the same way.', 3),
  g('word-bubbles', 'Word Bubbles', 'verbal-intelligence', 'quiz', 'Two words are paired — choose the word that completes a matching pair.', 3),
  g('word-snatchers', 'Word Snatchers', 'verbal-intelligence', 'quiz', 'Pick the word that completes the second pair in the same way as the first.', 3),
  g('synonym-search', 'Word Relation', 'verbal-intelligence', 'quiz', 'Work out how two words relate, then complete the second pair the same way.', 3),
  g('antonym-challenge', 'Pair Relation', 'verbal-intelligence', 'quiz', 'Find the link between two words and choose the word that repeats it in a new pair.', 3),
  g('verbal-association', 'Verbal Association', 'verbal-intelligence', 'quiz', 'Choose the word most closely linked to the target word.', 3),
  g('vocabulary-builder', 'Vocabulary Builder', 'verbal-intelligence', 'quiz', 'Pick the meaning that fits the word in the sentence.', 3),
  g('context-clues', 'Context Clues', 'verbal-intelligence', 'quiz', 'Use the sentence around a word to work out its meaning.', 3),
  g('reading-comprehension', 'Reading Comprehension', 'verbal-intelligence', 'quiz', 'Read a short passage and choose the best answer.', 3),
  g('sentence-builder', 'Sentence Builder', 'verbal-intelligence', 'quiz', 'Choose the word order that makes a clear, correct sentence.', 3),
  g('word-roots', 'Word Roots', 'verbal-intelligence', 'quiz', 'Use Latin and Greek roots to work out what a word means.', 3),
  g('verbal-fluency', 'Verbal Fluency', 'verbal-intelligence', 'quiz', 'Choose the word that fits the group best.', 3),

  // Number Skills (10)
  g('mental-math', 'Mental Math', 'number-skills', 'speed', 'A calculation appears — work it out in your head and choose the answer.', 2),
  g('number-patterns', 'Number Patterns', 'number-skills', 'speed', 'Find the rule in a number series and pick what comes next.'),
  g('estimation', 'Estimation', 'number-skills', 'speed', 'Estimate the answer quickly and pick the closest option.'),
  g('probability-challenge', 'Probability Challenge', 'number-skills', 'quiz', 'Work out the chance of an event from simple facts.', 3),
  g('mathematical-logic', 'Mathematical Logic', 'number-skills', 'quiz', 'Use number facts and rules to find the value that must be true.', 3),
  g('percentages', 'Percentages', 'number-skills', 'speed', 'Work out percentages in your head and choose the answer.'),
  g('numerical-sequences', 'Numerical Sequences', 'number-skills', 'speed', 'Continue the sequence by spotting its rule.'),
  g('equation-solver', 'Equation Solver', 'number-skills', 'speed', 'Solve for the missing value in a simple equation.'),
  g('quantitative-reasoning', 'Quantitative Reasoning', 'number-skills', 'speed', 'Choose the answer that follows from a short word problem.'),
  g('ratio-reasoning', 'Ratio Reasoning', 'number-skills', 'speed', 'Scale a ratio up or down and pick the matching value.'),

  // Self-Control & Planning (10)
  g('impulse-control', 'Impulse Control', 'self-control', 'gonogo', 'Tap only when it is right to act — hold back when it is not.'),
  g('task-manager', 'Task Manager', 'self-control', 'quiz', 'Order tasks by urgency and importance.', 3),
  g('priority-planner', 'Priority Planner', 'self-control', 'quiz', 'Choose what to do first when time is short.', 3),
  g('decision-matrix', 'Decision Matrix', 'self-control', 'quiz', 'Weigh the options and pick the best trade-off.', 3),
  g('working-strategy', 'Working Strategy', 'self-control', 'quiz', 'Pick the plan that reaches the goal with least waste.', 3),
  g('rule-inhibition', 'Rule Inhibition', 'self-control', 'gonogo', 'Follow the rule and hold back on the tempting wrong answer.', 3),
  g('multi-task-challenge', 'Multi-Task Challenge', 'self-control', 'switch', 'Keep two tasks moving and respond to the right one.', 3),
  g('goal-tracker', 'Goal Tracker', 'self-control', 'quiz', 'Keep the goal in view and choose the step that moves toward it.', 3),
  g('planning-under-pressure', 'Planning Under Pressure', 'self-control', 'quiz', 'Make the best plan quickly with limited time.', 3),
  g('cognitive-load', 'Cognitive Load', 'self-control', 'quiz', 'Hold several constraints at once and choose the valid answer.', 3),

  // Social Cognition (8)
  g('emotion-recognition', 'Emotion Recognition', 'social-cognition', 'quiz', 'Read a short situation and pick the emotion or intention that fits.', 3),
  g('face-recognition', 'Symbol Pairs', 'social-cognition', 'quiz', 'Match pairs of symbol cards from memory, one turn at a time.', 3),
  g('face-facts', 'Social Cues', 'social-cognition', 'quiz', 'Read a short situation and choose the feeling or intention that fits.', 3),
  g('social-scenarios', 'Social Scenarios', 'social-cognition', 'quiz', 'Choose the most helpful response in a social situation.', 3),
  g('perspective-taking', 'Perspective Taking', 'social-cognition', 'quiz', 'Work out what another person thinks or knows.', 3),
  g('social-memory', 'Social Memory', 'social-cognition', 'quiz', 'Recall who said or did what in a short scenario.', 3),
  g('context-interpretation', 'Context Interpretation', 'social-cognition', 'quiz', 'Choose the most likely meaning behind a remark in context.', 3),
  g('expression-recognition', 'Expression Recognition', 'social-cognition', 'quiz', 'Pick the feeling shown by a described expression.', 3),
];

// Real engine map: the 126 exercises on 16 engines, grouped exactly as the live app does.
// Counts: 17 + 14 + 13 + 11 + 10 + 8 + 8 + 7 + 7 + 6 + 5 + 5 + 5 + 5 + 3 + 2 = 126.
export const ENGINE_GROUPS = {
  'sequence-logic': ['Sequence Logic', 'Alternating Patterns', 'Logic Grid', 'Deduction Master', 'Truth and Lies', 'Conditional Logic', 'Pattern Logic', 'Missing Number', 'Rule Discovery', 'Logic Chains', 'Constraint Solver', 'Pet Detective', 'Masterpiece', 'Number Patterns', 'Mathematical Logic', 'Numerical Sequences', 'Decision Matrix'],
  'word-analogy': ['Verbal Analogies', 'Syllogisms', 'Argument Analyzer', 'Word Bubbles', 'Word Snatchers', 'Word Relation', 'Pair Relation', 'Verbal Association', 'Vocabulary Builder', 'Context Clues', 'Reading Comprehension', 'Sentence Builder', 'Word Roots', 'Verbal Fluency'],
  'path-planner': ['Route Optimizer', 'Pirate Passage', 'Tower Planner', 'Resource Manager', 'Move Minimizer', 'Constraint Challenge', 'Multi-Step Mission', 'Strategic Planner', 'Spatial Navigation', 'Priority Planner', 'Working Strategy', 'Goal Tracker', 'Planning Under Pressure'],
  'rule-switch': ['Brain Shift', 'Attention Switch', 'Rule Switch', 'Color and Shape', 'Reverse Rules', 'Category Switch', 'Dual Rule', 'Task Switch', 'Flexible Thinking', 'Changing Instructions', 'Task Manager'],
  'memory-match': ['Memory Match', 'Name Recall', 'Symbol Recall', 'Object Association', 'Word Association', 'Story Recall', 'Delayed Recall', 'Concept Recall', 'Symbol Pairs', 'Social Memory'],
  'mental-math': ['Mental Math', 'Math Blitz', 'Estimation', 'Probability Challenge', 'Percentages', 'Equation Solver', 'Quantitative Reasoning', 'Ratio Reasoning'],
  'spatial-rotation': ['Mental Rotation', 'Grid Shape Rotation', 'Spatial Match', 'Mirror Image', 'Shape Assembly', 'Visual Transformation', 'Mirror Finder', 'Spatial Puzzles'],
  'memory-matrix': ['Memory Matrix', 'Pattern Recall', 'Memory Grid', 'Image Recall', 'Location Recall', 'Pathway Grid', 'Map Memory'],
  'speed-match': ['Speed Match', 'Flash Glance', 'Visual Sweeps', 'Symbol Sweeps', 'Rapid Recognition', 'Quick Compare', 'Rapid Categorization'],
  'emotion-recognition': ['Emotion Recognition', 'Social Cues', 'Social Scenarios', 'Perspective Taking', 'Context Interpretation', 'Expression Recognition'],
  'go-no-go': ['Go No-Go', 'Distraction Control', 'Sustained Focus', 'Auditory Attention', 'Visual Detection'],
  'sequence-recall': ['Sequence Recall', 'Number Recall', 'Letter Recall', 'Spatial Sequence', 'Reverse Sequence'],
  'target-tracker': ['Target Tracker', 'Object Tracking', 'Divided Attention', 'Peripheral Vision', 'Multi-Task Challenge'],
  'visual-search': ['Visual Search', 'Focus Finder', 'Selective Attention', 'Change Detection', 'Symbol Search'],
  'n-back': ['N-Back Challenge', 'Dual Memory', 'Cognitive Load'],
  stroop: ['Impulse Control', 'Rule Inhibition'],
};
const byName = Object.fromEntries(GAMES.map((g) => [g.name, g]));
const assignedSlugs = new Set();
for (const [engine, names] of Object.entries(ENGINE_GROUPS)) {
  for (const name of names) {
    const game = byName[name];
    if (game) { game.engine = engine; assignedSlugs.add(game.slug); }
    else console.warn('Engine map: exercise name not found:', name);
  }
}
for (const game of GAMES) {
  if (!assignedSlugs.has(game.slug)) console.warn('Engine map: exercise has no engine:', game.name);
}

export const GAME_MAP = Object.fromEntries(GAMES.map((x) => [x.slug, x]));
// The three fit-test games record normal sessions under their own names.
// They live in GAME_MAP only, so they do not change the 126-exercise library.
Object.assign(GAME_MAP, {
  'fit-test-flow-shift': { slug: 'fit-test-flow-shift', name: 'Flow Shift', skill: 'mental-flexibility', engine: 'rule-switch', desc: 'The rule changes as you play. Measures mental flexibility.', minutes: 2 },
  'fit-test-number-quest': { slug: 'fit-test-number-quest', name: 'Number Quest', skill: 'number-skills', engine: 'mental-math', desc: 'Work sums out in your head. Measures number skills.', minutes: 2 },
  'fit-test-pattern-recall': { slug: 'fit-test-pattern-recall', name: 'Pattern Recall', skill: 'working-memory', engine: 'memory-matrix', desc: 'Rebuild a pattern from memory. Measures working memory.', minutes: 2 },
});

export const COLLECTIONS = [
  { id: 'favorites', name: 'Favorites', tagline: 'Your picks', desc: 'The games you have saved with a heart, kept in one short list.', filter: (game, stats) => !!(stats && stats.favorite) },
  { id: 'language', name: 'Language games', tag: 'Word games', desc: 'Word, meaning and verbal reasoning drills for the days you would rather play with words.', filter: (game) => ['verbal-intelligence', 'social-cognition'].includes(game.skill) || ['long-term-memory'].includes(game.skill) && /name|word|story/.test(game.slug) },
  { id: 'math', name: 'Number games', tag: 'Numbers', desc: 'Sums, estimation and quantity work, from gentle warm-ups to pressure drills.', filter: (game) => ['number-skills', 'logical-reasoning'].includes(game.skill) },
  { id: 'strengthen', name: 'Strengthen your weakest skills', tag: 'Built from your data', desc: 'Built automatically from the two skills you are currently scoring lowest on.', filter: null },
  { id: 'quick', name: 'Quick workouts', tag: '3 min or less', desc: 'Everything that takes three minutes or less, for a gap in the day.', filter: (game) => game.minutes <= 3 },
];

// General education summaries only. They are not medical advice and cite no specific study.
export const BRAIN_NOTES = [
  { tag: 'Lifestyle', title: 'Stress and attention', body: 'High stress can make it harder to hold information in mind and switch between tasks. A short break and slow breathing may help you settle before a task. The effect differs from person to person.', source: 'General summary, not medical advice' },
  { tag: 'Memory', title: 'Sleep and memory', body: 'Sleep appears to play a role in how new memories settle. One short night may show up as slower recall the next day. This is a general summary, not a diagnosis.', source: 'General summary, not medical advice' },
  { tag: 'Attention', title: 'Set up your focus', body: 'Focus can be easier when the setting supports it. Try one task, no alerts and a clear desk. This is a practical habit idea, not a scientific finding about willpower.', source: 'Practical tip, not medical advice' },
  { tag: 'Lifestyle', title: 'New and slightly hard', body: 'Practice that feels new and slightly hard may help you learn more than repeating what you already know well. The right challenge level differs for each person.', source: 'General summary, not medical advice' },
];

export const TODAY_PLAN = [
  { slug: 'selective-attention', label: 'Selective Attention', sub: 'Attention · Tracking · 2 min' },
  { slug: 'number-recall', label: 'Number Recall', sub: 'Working Memory · Sequence · 2 min' },
  { slug: 'mental-math', label: 'Mental Math', sub: 'Number Skills · Numerical · 2 min' },
  { slug: 'social-memory', label: 'Social Memory', sub: 'Social Cognition · Language · 2 min' },
  { slug: 'rule-switch', label: 'Rule Switch', sub: 'Mental Flexibility · Rule-Switching · 2 min' },
  { type: 'memory', label: 'Memory review', sub: 'Memory fundamentals · 8 cards due · 3 min' },
  { type: 'learn', label: 'Deduction under constraints', sub: 'Logic Foundations · lesson 3 · 5 min' },
];

// ---- Lessons ----
export const COURSES = [
  {
    id: 'logic-foundations', name: 'Logic foundations', level: 'beginner', minutes: 25,
    lessons: [
      { title: 'Validity versus truth', live: true, body: `# Validity is about form, not facts

An argument is **valid** when the conclusion must follow if the premises are true. It does not matter whether the premises actually are true.

- **All mammals are warm-blooded. All dogs are mammals. So all dogs are warm-blooded.** Valid, and the premises happen to be true.
- **All birds can fly. Penguins are birds. So penguins can fly.** Also valid in form, even though one premise is false.

Validity is a promise: accept my premises and you cannot escape my conclusion. **Soundness** adds the second promise, that the premises really are true.

Most reasoning errors come from confusing the two. A conclusion can be true by luck inside an argument that does not actually support it.`, exercise: {
        prompt: 'All mammals are warm-blooded. All dogs are mammals. Therefore all dogs are warm-blooded. Is this argument valid? (yes/no)',
        answer: 'yes',
        hint: 'Ignore whether the facts are true. Ask only whether the conclusion is forced by the premises.',
        explanation: 'The form is valid: the conclusion follows necessarily from the two premises.',
      } },
      { title: 'Conditionals and their traps', live: true, body: `# If, then

A conditional says: **if P then Q**. Two moves are safe, two are not.

- **Modus ponens**: P is true, so Q is true. Safe.
- **Modus tollens**: Q is false, so P is false. Safe.
- **Affirming the consequent**: Q is true, so P is true. **Not safe.**
- **Denying the antecedent**: P is false, so Q is false. **Not safe.**

If it rains, the ground is wet. The ground being wet tells you nothing about rain. A sprinkler, a spilled bucket, or a passing tanker all produce the same evidence.

The same structure hides inside everyday claims: if you studied, you would pass. You passed. That does not prove you studied.`, exercise: {
        prompt: 'If it rains, the ground is wet. The ground is wet. Can we conclude that it rained? (yes/no)',
        answer: 'no',
        hint: 'Wet ground has more than one possible cause.',
        explanation: 'This is affirming the consequent. Other causes could wet the ground, so the conclusion does not follow.',
      } },
      { title: 'Deduction under constraints', live: true, body: `# Reasoning with limited information

Constraint puzzles give you a set of facts and one solution that satisfies all of them. The method is always the same:

- Write down what must be true.
- Eliminate what cannot be true.
- Look for the clue that forces a single option.

A classic: three boxes labeled **apples**, **oranges** and **mixed**, and every label is wrong. Drawing one fruit from one box settles all three, but only if you pick the right box.

If you draw from the box labeled mixed, it must contain a single fruit, because the label is wrong. Whatever you pull out tells you that box, and the rest fall into place. Any other choice leaves two possibilities open.`, exercise: {
        prompt: 'Three boxes are labeled apples, oranges and mixed. Every label is wrong. Which box should you draw from first to identify all three? (apples / oranges / mixed)',
        answer: 'mixed',
        hint: 'The mislabeled mixed box cannot really be mixed.',
        explanation: 'Drawing from the box labeled mixed gives you a single fruit, which identifies that box and forces the other two.',
      } },
    ],
  },
  {
    id: 'critical-thinking', name: 'Critical thinking', level: 'intermediate', minutes: 30,
    lessons: [
      { title: 'Claims, evidence, assumptions', live: true, body: `# What is the argument actually saying

Every argument carries an **assumption**: the unstated bridge between evidence and conclusion. Find the bridge and you find where the argument can break.

Ask three questions of any claim:

- What exactly is being asserted?
- What evidence is offered?
- What must also be true for that evidence to support that conclusion?

Ice cream sales and drowning deaths rise together across the year. The correlation is real. The causal story is not. A third factor, summer heat, drives both, and noticing it dissolves the claim.

Correlation narrows the possibilities. It never closes them on its own.`, exercise: {
        prompt: 'A study finds that ice cream sales and drowning deaths rise together. Does that mean ice cream causes drowning? (yes/no)',
        answer: 'no',
        hint: 'Look for a third factor that moves both numbers.',
        explanation: 'A common cause such as summer heat explains both trends, so the correlation alone does not support causation.',
      } },
      { title: 'Base rates and vivid evidence', live: true, body: `# Rare things stay rare

A test is 99 percent accurate. The disease affects 1 in 10,000 people. You test positive. What is the chance you have it? Most people say 99 percent. The real answer is close to 1 percent.

With 10,000 people, about one has the disease and tests positive. But 1 percent of the 9,999 healthy people, roughly 100 people, also test positive. So most positives are false positives.

The base rate is the anchor. Vivid evidence pulls attention away from it, which is exactly why it feels convincing.`, exercise: {
        prompt: 'A test is 99% accurate for a disease that affects 1 in 10,000 people. Is a positive result more likely to be a false positive than a true one? (yes/no)',
        answer: 'yes',
        hint: 'Compare one true positive with the false positives among 10,000 people.',
        explanation: 'About 100 false positives arise against roughly one true positive, so a positive result is far more likely to be false.',
      } },
      { title: 'Steelmanning', live: true, body: `# Argue the strongest version

A **straw man** attacks a weakened version of someone else's view. A **steelman** restates the view in its strongest, most charitable form, then engages with that.

Why bother? Because you cannot test an idea you have already distorted. Steelmanning also exposes the real disagreement, which is usually narrower and more interesting than it first appears.

Practice: state the opposing position so well that its holder would say yes, that is what I mean. Then respond.`, exercise: {
        prompt: "Restating an opponent's position in its strongest form is called steelmanning. (yes/no)",
        answer: 'yes',
        hint: 'It is the opposite of a straw man.',
        explanation: 'Steelmanning strengthens the opposing argument before responding to it.',
      } },
    ],
  },
  {
    id: 'number-sense', name: 'Number sense', level: 'beginner', minutes: 25,
    lessons: [
      { title: 'Mental arithmetic shortcuts', live: true, body: `# Make the numbers easier

Most mental arithmetic is really rewriting. Choose a form that suits your head.

- **Break apart**: 18 x 5 = (20 x 5) minus (2 x 5) = 100 minus 10 = 90.
- **Anchor and adjust**: 49 x 21 is nearly 50 x 21 = 1050, minus 21 = 1029.
- **Halve and double**: 16 x 25 = 8 x 50 = 4 x 100 = 400.

The goal is not speed tricks for their own sake. It is keeping working memory free so you can think about the problem rather than the digits.`, exercise: {
        prompt: 'What is 18 x 5?',
        answer: '90',
        hint: 'Try 20 x 5 and subtract 2 x 5.',
        explanation: '18 x 5 = 20 x 5 minus 2 x 5 = 100 minus 10 = 90.',
      } },
      { title: 'Estimation', live: true, body: `# Close enough to be useful

Estimation is a skill, not a guess. Round to numbers that multiply and divide cleanly, then adjust for the direction of your rounding.

49 x 21 rounds to 50 x 20 = 1000. Because you rounded one number up and one down, the errors partly cancel, so 1000 is a strong estimate against the exact 1029.

Use estimation as a check. If a calculator gives 10,290 for that problem, the estimate tells you the decimal point is wrong before you act on it.`, exercise: {
        prompt: 'Estimate 49 x 21 to the nearest hundred.',
        answer: '1000',
        accept: ['1,000'],
        hint: 'Round both numbers to something friendly.',
        explanation: '50 x 20 = 1000, and the rounding errors largely cancel.',
      } },
      { title: 'Proportion and percentage', live: true, body: `# Percentages are relationships

A percentage is a ratio out of one hundred. The reliable mental move is to find 10 percent and build from it.

- 10 percent of 240 is 24.
- 5 percent is half of that, 12.
- 15 percent is 24 plus 12, so 36.

Percentages also reverse neatly: 8 percent of 50 equals 50 percent of 8. When one direction is easier, use it.

Watch the base. A 20 percent rise followed by a 20 percent fall does not return you to where you started; it leaves you 4 percent down, because the fall is taken from a larger number.`, exercise: {
        prompt: 'What is 15% of 240?',
        answer: '36',
        accept: ['36%'],
        hint: 'Find 10% first, then add half of it.',
        explanation: '10% of 240 is 24, 5% is 12, and 24 plus 12 is 36.',
      } },
    ],
  },
  {
    id: 'memory-science', name: 'Memory science', level: 'beginner', minutes: 20,
    lessons: [
      { title: 'Encoding and retrieval', live: true, body: `# Memory is a skill of access

Information enters memory through **encoding** and comes back through **retrieval**. Most people over-invest in encoding, rereading and highlighting, and under-invest in retrieval.

Retrieval is not a test of memory. It is how memory is built. Each successful recall strengthens the route back to the information and makes the next recall easier.

Practical rule: after reading something, close it and write down what you remember. The struggle is the point.`, exercise: {
        prompt: 'Recalling information from memory strengthens it more than rereading it. (yes/no)',
        answer: 'yes',
        hint: 'Think about what happens when you struggle to recall something.',
        explanation: 'Retrieval practice strengthens memory traces more than passive review does.',
      } },
      { title: 'Spacing and forgetting', live: true, body: `# Space it out

Forgetting is not a failure of the system. It is the signal that a memory needs another visit.

Spacing works because each review happens when recall is slightly effortful. Four one-hour sessions across four days beat one four-hour session, even though the total time is identical.

Practical rule: review just before you would have forgotten. That is why the Memory section schedules cards by due date rather than letting you review everything at once.`, exercise: {
        prompt: 'If you have four hours in total, is one four-hour session or four one-hour sessions better for long-term retention? (one/four)',
        answer: 'four',
        accept: ['4'],
        hint: 'Think about effortful recall.',
        explanation: 'Spaced sessions produce stronger long-term retention than a single massed session.',
      } },
      { title: 'Interleaving and testing', live: true, body: `# Mix it up

**Blocking** means practicing one type of problem repeatedly. **Interleaving** means mixing types. Blocking feels better. Interleaving works better.

When problems are mixed, you must first decide which approach applies. That decision is the skill you actually need in real situations, and blocking never trains it.

Combine interleaving with retrieval practice and you have the two most reliable study techniques available. Both feel harder than rereading. That difficulty is the mechanism.`, exercise: {
        prompt: 'Mixing different problem types in one practice session is called interleaving. (yes/no)',
        answer: 'yes',
        hint: 'It is the opposite of blocking.',
        explanation: 'Interleaving mixes problem types so you practice choosing the right approach.',
      } },
    ],
  },
  {
    id: 'decision-making', name: 'Decision making', level: 'advanced', minutes: 30,
    lessons: [
      { title: 'Expected value', live: true, body: `# Weigh outcomes by chance

**Expected value** is the average result if you repeated a choice many times: multiply each outcome by its probability, then add.

A 10 percent chance of 100 points is worth 10 points. Compare that with a certain 15 points and the certain option wins, even though the gamble has the bigger prize.

Expected value is not a complete theory of choice. It ignores how much you can afford to lose, and it ignores how a single outcome feels. But it is the right starting point, because it separates a good decision from a good result.`, exercise: {
        prompt: 'A 10% chance of 100 points has an expected value of how many points?',
        answer: '10',
        accept: ['10 points'],
        hint: 'Multiply the prize by the probability.',
        explanation: '0.10 x 100 = 10 points.',
      } },
      { title: 'Opportunity cost', live: true, body: `# The cost you do not see

Every yes is a no to something else. **Opportunity cost** is the value of the best alternative you gave up.

It rarely appears on an invoice, which is why it gets ignored. An hour spent on a low-value task is not free; it costs the best thing you could have done with that hour.

Practical rule: before committing, ask what you are not doing instead, and whether that trade is worth it.`, exercise: {
        prompt: 'What is the value of the best alternative you give up called? (two words)',
        answer: 'opportunity cost',
        hint: 'It is a cost that never appears on an invoice.',
        explanation: 'Opportunity cost is the value of the best forgone alternative.',
      } },
      { title: 'Reversible and irreversible decisions', live: true, body: `# Match speed to stakes

Two questions sort most decisions: **can this be undone**, and **how much does it matter**.

- Reversible and low stakes: decide quickly, learn from the result.
- Reversible and high stakes: run a small test first.
- Irreversible and high stakes: slow down, gather evidence, seek disagreement.

Most decisions are more reversible than they feel, and treating them as irreversible wastes time and courage. The few that are genuinely irreversible deserve the deliberation.`, exercise: {
        prompt: 'Decisions you can undo should generally be made faster. (yes/no)',
        answer: 'yes',
        hint: 'Think about what you gain by delaying a reversible decision.',
        explanation: 'Reversible decisions benefit from speed and feedback rather than prolonged deliberation.',
      } },
    ],
  },
];

// Path order as listed in the live data: Logic foundations, Critical thinking, Decision making, Memory science, Number sense.
const PATH_ORDER = ['logic-foundations', 'critical-thinking', 'decision-making', 'memory-science', 'number-sense'];
COURSES.sort((a, b) => PATH_ORDER.indexOf(a.id) - PATH_ORDER.indexOf(b.id));

export const ALL_LESSONS = COURSES.flatMap((c) => c.lessons.map((l, i) => ({ ...l, courseId: c.id, courseName: c.name, index: i })));

// ---- Discover articles ----
const a = (slug, category, title, summary, body, read = '3 min read') => ({ slug, category, title, summary, body, read });

export const ARTICLES = [
  { ...a('cost-of-switching', 'Attention', 'The cost of switching tasks', 'Every switch leaves a little of your attention behind. The fix is usually fewer switches, not more effort.', `Every time you move between two tasks, part of your attention stays behind. Researchers call it attention residue: a few seconds where you are still partly thinking about what you just left.

The cost shows up as small errors and a feeling of busyness without progress. Two documents open, a message thread and a browser tab is enough to trigger it repeatedly.

What helps:

- Batch similar work together so the switch is cheaper
- Write the next step down before you leave a task, so returning is a re-entry rather than a restart
- Protect one block a day where nothing interrupts you

Attention is trainable, but the fastest gain usually comes from removing the switches rather than trying harder to resist them.`), live: true },
  { ...a('focus-is-a-place', 'Attention', 'Focus is a place, not a feeling', 'You cannot feel your way into focus. Set the conditions once and let them carry you.', `Waiting to feel focused is a poor strategy, because attention follows the environment more than it follows intention.

Set the conditions once:

- One task visible, everything else closed
- A defined end time, so the effort is finite
- Sound that stays the same, or none at all
- Water and a clear desk, because small discomforts steal attention

Then start badly. The first two minutes are the price of entry, not evidence that it is not working.

When you notice your attention has gone, do not review the failure. Note where it went, return to the line you were on, and continue. The return is the skill; the wandering is normal.`), live: true },
  { ...a('brain-basics-plasticity', 'Brain basics', 'Your brain adapts with practice', 'The brain can adapt with practice. Effort and attention appear to matter. This is general education, not medical advice.', `The brain can adapt with practice, but the change is slow and differs by task and person. Practice that needs effort and attention may support more learning than repeating a task on autopilot.

Three conditions do most of the work:

- Difficulty: the task has to be beyond what you can already do comfortably
- Attention: you have to be actually engaged, not half-watching
- Time: the change is slow, and it shows up in weeks rather than hours

This is why repeating something you are already good at changes very little. The system has no reason to adapt.

A useful rule: if you can hold a conversation while doing it, it is maintenance, not training.`), live: true },
  { ...a('brain-basics-energy', 'Brain basics', 'The brain is expensive to run', 'Your brain is about two percent of your weight and takes a fifth of your energy. That shapes how it works.', `Your brain is roughly two percent of your body weight and uses about twenty percent of your resting energy. Most of that goes on keeping neurons ready to fire, not on thinking hard.

Two consequences worth knowing:

- Cognitive effort feels costly because it is competing with everything else the brain is maintaining. That feeling is information, not weakness
- Tired thinking is usually a fuel and sleep problem before it is a discipline problem

It also explains why the brain prefers the cheap option: habits and pattern-matching are metabolically friendly. Deliberate thought is the expensive mode, which is why it needs protecting.

If you want better thinking in the afternoon, look at lunch, hydration and sleep before you look at willpower.`), live: true },
  { ...a('what-moves-the-needle', 'Brain health', 'Habits linked to thinking over time', 'General education about habits linked to thinking over time. This is not medical advice.', `This article is general education, not medical advice. Research summaries often mention a short list of habits linked to thinking over time.

- Move: regular physical activity is linked to thinking and health outcomes in many studies
- Sleep: a regular sleep schedule and enough sleep are linked to day-to-day attention
- Blood pressure and blood sugar: these are health measures to discuss with a doctor
- Connect: regular contact with other people is linked to well-being
- Challenge: learning new and demanding things may support engagement

These links come from group studies. They do not predict what will happen for one person, and no single habit guarantees a result. Talk to a doctor before changing health habits or if you have health concerns.`, '4 min read'), live: true },
  { ...a('novelty-not-comfort', 'Brain health', 'New and slightly hard practice', 'Comfortable practice helps keep a skill. New and slightly hard practice may help you learn more. This is general education, not medical advice.', `Practice that feels new and slightly hard may help you learn more than repeating something you already do well. Comfortable practice still has value: it helps keep a skill.

That does not mean constant struggle. The useful zone is where you can succeed about three times in four: enough failure to signal a gap, enough success to keep going.

Ways to add novelty:

- Learn a skill in a different medium: a language by ear, a puzzle by hand
- Change the constraint rather than the task: same route, no map
- Take up something you are visibly bad at, once a week

Variety also protects against plateaus, because a new format forces you to build a new representation rather than lean on an old one.`), live: true },
  { ...a('words-you-can-reach-for', 'Language', 'Words you can reach for', 'Vocabulary is a set of connections, not a list. A word sticks when it is tied to something you already know.', `Vocabulary is not a list you memorize; it is a set of connections you strengthen. A word becomes usable when it is linked to a situation, an image or a near-synonym you already own.

That is why reading widely beats word lists: each new word arrives attached to context.

To make a new word stick:

- Use it in a sentence about your own week
- Pair it with a word you already know, and note the difference
- Say it out loud once

Retrieval beats review here too. Cover the definition and try to produce it before checking, and the word will be easier to reach the next time you need it.`), live: true },
  { ...a('reading-fast-plot', 'Language', 'Reading fast without losing the plot', 'Speed reading fails when you trade comprehension for pace. Here is what to trade instead.', `Most speed-reading advice asks you to move your eyes faster. That works for skimming and fails for understanding, because comprehension depends on connecting sentences to what came before.

Better trade-offs:

- Read the first sentence of each paragraph closely, then decide how much the rest deserves
- Keep the previous sentence in mind; meaning usually lives in the link between two
- Stop at the end of a section and summarize it in one line
- Slow down at connectives: however, therefore, although

A useful test: can you say what the piece argued, not just what it was about? If not, the pace was borrowed, not earned.

Reading well and reading quickly are different skills. Practice both, but do not confuse them.`), live: true },
  { ...a('lifespan-across-the-years', 'Lifespan', 'How thinking may change across the decades', 'Group averages for different abilities differ by age. These averages do not predict one person. General education only.', `Research on aging and thinking reports group averages, not a fixed path for one person.

- Some timed tasks tend to be slower, on average, in older groups
- Memory scores vary widely between people of the same age
- Vocabulary and general knowledge often stay stable or grow with age
- Judgment and emotional regulation may improve with experience

These patterns come from studies of groups. They do not describe every individual and they are not a prediction of your own future. This is general education, not medical advice.

When you compare your own practice results over time, compare the same task with the same task. Results from different tasks are not directly comparable.`), live: true },
  { ...a('lifespan-staying-sharp', 'Lifespan', 'Thinking and aging: general education', 'Group studies link several everyday factors with thinking in later life. This article gives general education and is not medical advice or a prevention plan.', `Group studies often report links between thinking in later life and factors such as physical activity, sleep, social contact and continued learning. These are group averages, not a promise for any one person.

What this article does not do:

- It does not say that any habit prevents memory loss, dementia or cognitive decline
- It does not recommend a supplement, a single game or a treatment
- It does not replace advice from a doctor

If you have concerns about memory or thinking, speak with a qualified health professional. For general well-being, choose habits you can keep and discuss health changes with your doctor.`), live: true },
  { ...a('memory-likes-struggle', 'Memory', 'Why your memory likes a little struggle', 'Re-reading feels productive but leaves a light trace. Recalling before you check is what actually makes a memory stay.', `Retrieving something is not the same as re-reading it. When you force yourself to recall a name, a route or a list before checking, you strengthen the path back to it. Re-reading feels easier but leaves a much lighter trace.

The practical version is simple. After reading something you want to keep, close it and write down what you remember. The gaps are the useful part: they tell you exactly what to revisit.

Spacing matters too. Three short recalls spread across a week beat one long session, because each return happens when the memory has faded slightly. Slight forgetting is the signal that makes the next recall worth something.

- Recall before you check
- Space the repeats
- Sleep on it: consolidation happens overnight

None of this needs an app, though a deck of cards and a five-minute timer help.`), live: true },
  { ...a('bending-the-forgetting-curve', 'Memory', 'The forgetting curve, and how to bend it', 'Most of what you learn is gone within a day unless something interrupts the slide. Spacing is that something.', `Hermann Ebbinghaus mapped the shape of forgetting over a century ago, and it has held up: memory drops steeply at first and then levels off. What changes the curve is when you return to the material.

A practical schedule:

- Review the same day, briefly
- Again after two or three days
- Again after a week
- Then once a month

Each return flattens the curve a little more. The intervals can grow because the memory is stronger each time.

What does not bend the curve is rereading in one long sitting. It feels fluent, and fluency is easy to mistake for knowing. The test is whether you can produce it without the page in front of you.`), live: true },
  { ...a('switching-rules', 'Mental flexibility', 'Switching rules without losing the thread', 'Flexibility is holding two rules in mind and using the right one at the right moment.', `Flexibility is the ability to hold two rules in mind and use the right one at the right moment. It is what makes sorting by color and then by shape feel easy, and what makes an unexpected change of plan feel expensive.

The training version: practice tasks where the rule changes without warning. You get faster at noticing the shift and letting go of the old rule.

In daily life, flexibility shows up as:

- recovering quickly after an interruption
- trying a second approach when the first stalls
- reading a situation again instead of repeating a habit

If you notice yourself repeating an approach that is not working, name the old rule out loud. Naming it is often enough to release it.`), live: true },
  { ...a('set-shifting-everyday', 'Mental flexibility', 'Set shifting in everyday life', 'Set shifting is the mental gear change between tasks, and it is trainable in small doses.', `Set shifting is the gear change between tasks: leaving one set of rules and picking up another without dragging the first one along.

You can see it in a kitchen: chopping, then answering a question, then returning to the board without losing your place. People who shift well are not faster choppers; they are faster returners.

Small ways to practice:

- Alternate between two kinds of task rather than batching them
- Announce the switch out loud when you make it
- After an interruption, restate the next single step before continuing

Fatigue narrows flexibility before it narrows speed, so a late-afternoon session on a switching task is a good honesty test.`), live: true },
  { ...a('myths-ten-percent', 'Myths', 'You do not use ten percent of your brain', 'The ten percent claim is a century-old misunderstanding. Almost all of the brain is active most of the time.', `The ten percent myth survives because it sounds plausible and is flattering: imagine what you could do with the rest.

Imaging studies show the opposite. Across a day, nearly every region is active at some point, and even simple tasks recruit widely distributed networks. What changes is which network is dominant, not which parts are switched off.

Where the myth comes from is unclear, but it was already circulating in the early twentieth century, long before anyone could measure brain activity.

Why it matters: the myth encourages the idea that ability is mostly untapped potential waiting for a trick. In practice, improvement comes from practice, sleep and difficulty, which is less exciting and more reliable.`), live: true },
  { ...a('myths-brain-games', 'Myths', 'Do brain games make you smarter?', 'Training improves what you train. The honest question is how far that travels.', `Brain training works in the narrow sense: practice a task and you get better at it. The contested question is transfer, how much of that improvement shows up in everyday thinking.

What the research suggests:

- Near transfer is common: similar tasks improve together
- Far transfer is small and inconsistent across studies
- The clearest everyday benefits come from the habits around training: sleep, activity, social contact

The useful framing is not smarter or not. It is: what specifically am I practicing, and where would I notice it?

A speed drill may make you quicker at spotting a change on a screen. Whether that helps you drive in traffic is a different claim, and it needs different evidence.`), live: true },
  { ...a('real-life-notes', 'Real life', 'Remembering what you read at work', 'Work reading is easier to recall when you turn it into something you will use again.', `Reports, specs and long emails are often read once and rarely revisited. One practical approach is to leave a short trace you will meet again.

A three-minute routine after reading anything that matters:

- Write the one sentence you would repeat to a colleague
- Note the one number or name you may need
- Write the next action, if there is one

The trace matters more than the summary. A line in your own words is far easier to find later than the original paragraph.

If you want to remember it for longer than a week, put the line somewhere you will see it again. Retrieval works; storage without retrieval quietly rots.`), live: true },
  { ...a('real-life-names', 'Real life', 'Why names escape you at the worst moment', 'Names are arbitrary labels, so they are easy to lose under pressure. A hook may help you recall them.', `A name is an arbitrary label attached to a person, with little logic to hold on to. That makes names easy to lose under pressure, when attention is already split.

What helps:

- Repeat the name back in your first sentence. This buys a second of encoding
- Attach it to something: a rhyme, a colleague with the same name, a visual
- Say it again when you leave. Two retrievals beat ten silent rehearsals

What does not help is trying harder at the moment of failure. If it is gone, ask once, then use it twice in the next minute.

Forgetting a name is not a sign of decline. It is a sign that the label had nothing to attach to.`), live: true },
  { ...a('argue-with-yourself', 'Reasoning', 'Argue with yourself, gently', 'Good reasoning is mostly good checking. The first answer that arrives is usually the one you expected.', `Good reasoning is mostly good checking. The first answer that arrives is usually the one you expected, not the one the evidence supports.

A short routine:

- State the claim in one sentence
- Ask what would have to be true for it to be false
- Look for the missing piece before you look for confirmation

This is the same move as a logic puzzle: you hold the constraints and test a candidate against all of them, not just the one that fits.

Practice on small things: a news headline, a work decision, a number in a report. You may find the habit useful beyond these exercises. It is a practice skill, not a guarantee of better decisions.`), live: true },
  { ...a('numbers-are-arguments', 'Reasoning', 'Numbers are arguments too', 'A statistic is a claim with assumptions attached. Find the assumptions and you have found the argument.', `A number in a headline is usually doing more work than it admits. Every statistic rests on assumptions: what was counted, who was left out, and what the comparison is.

Three questions worth asking:

- Compared with what? A rise means little without a baseline
- Out of how many? Ten percent of forty people is four
- Chosen how? The examples that reach you are rarely a random sample

None of this makes numbers untrustworthy. It makes them arguments, which is what they always were.

The habit pays off in small places: a report at work, a supplement claim, a training score. Ask what the figure would look like if the opposite were true, and see whether it changes.`), live: true },
  { ...a('research-what-studies-show', 'Research', 'How to read a cognitive training study', 'Four questions turn a press release about brain training into something you can actually judge.', `Most headlines about cognitive training come from small studies with short follow-ups. Four questions sort them quickly.

- Compared with what? An active control group is a much higher bar than no training at all
- Who took part? Students, older adults and clinical groups respond differently
- What was measured? A task similar to the training is weak evidence of everyday benefit
- How long? Gains that vanish in a month are not the same as gains that persist

A study can be perfectly good and still not support the sentence in the headline.

When you read one, write down the comparison and the outcome measure before you read the conclusion. It is a fast habit and it rarely fails.`), live: true },
  { ...a('research-sleep-studies', 'Research', 'What sleep studies actually measure', 'Many sleep studies look at memory. Results vary by study, and this summary is general education only.', `Many studies report that sleep after learning is linked to better retention. In some controlled studies, participants who slept between learning and testing remembered more than those who stayed awake the same length of time. Results differ by task, timing and person.

Research suggests that sleep stages may play different roles in memory and emotional processing, but the details are still studied.

What that means practically:

- Learn something difficult earlier in the day, not at midnight
- Protect the first half of the night, when deep sleep is concentrated
- Keep a consistent wake time; it anchors everything else

Sleep trackers measure movement and heart rate, not sleep stages. Treat the score as a rough signal rather than a measurement.`), live: true },
  { ...a('speed-from-recognition', 'Thinking speed', 'Speed comes from recognition, not rushing', 'Fast responders are not moving their hands faster. They recognize the pattern earlier.', `Fast responders are rarely moving their hands faster. They recognize the pattern earlier, so they have more time to act.

That is why practice on a speed task changes what you see rather than how quickly you tap. The first few sessions feel like effort; later ones feel like the answer simply arrives.

Two things help:

- Practice in short, sharp bursts. Fatigue slows recognition long before it slows your fingers
- Keep the difficulty just above comfortable. If you never make a mistake, the patterns are too easy to stretch you

Speed also dips with poor sleep, dehydration and a noisy room, so compare runs taken under similar conditions.`), live: true },
  { ...a('reaction-time-whole-body', 'Thinking speed', 'Reaction time is a whole-body measure', 'Reaction time tracks sleep, hydration and arousal as much as practice.', `A reaction time is the end of a chain: your eyes detect, your brain decides, your hand moves. Any weak link shows up in the number.

That is why the same person can be forty milliseconds slower in the evening than in the morning, and why a short walk often beats a coffee.

Things that reliably help:

- Sleep on a regular schedule
- Hydration, especially in the afternoon
- A warm-up round before you take a measurement
- Testing at the same time of day

Things that reliably hurt: a noisy room, a phone in view, and trying to be fast rather than accurate. Accuracy first; speed follows the pattern.`), live: true },
];

export const ARTICLE_MAP = Object.fromEntries(ARTICLES.map((x) => [x.slug, x]));
export const TOPICS = ['Memory', 'Attention', 'Brain basics', 'Brain health', 'Thinking speed', 'Mental flexibility', 'Myths', 'Reasoning', 'Language', 'Lifespan', 'Real life', 'Research'];

// ---- Challenges (4) — names, games, targets and rules from the live data ----
// An active challenge runs on a rolling daily or weekly window. Dates are not stored or used.
// The player's best score for the challenge game in the window is compared with the target.
export const CHALLENGES = [
  { id: 'daily-focus-sprint', name: 'Daily focus sprint', cadence: 'daily', window: 'Daily · rolling window', game: 'Target Tracker', slug: 'target-tracker', target: 240, active: true, desc: 'Track the moving target for a full round without losing it. One clean run, score as high as you can.' },
  { id: 'daily-memory-dash', name: 'Daily memory dash', cadence: 'daily', window: 'Daily · rolling window', game: 'Memory Match', slug: 'memory-match', target: 200, active: true, desc: 'Clear as many pairs as you can in a single round. Pace beats guessing.' },
  { id: 'weekly-working-memory', name: 'Weekly working memory', cadence: 'weekly', window: 'Weekly · rolling 7 days', game: 'N-Back Challenge', slug: 'n-back', target: 240, active: true, desc: 'Hold a running sequence in mind as it updates. The classic test of working memory, run all week.' },
  { id: 'weekly-number-sense', name: 'Weekly number sense', cadence: 'weekly', window: 'Weekly · rolling 7 days', game: 'Mental Math', slug: 'mental-math', target: 260, active: true, desc: 'Fast arithmetic under time pressure. Accuracy first, then speed.' },
];

// ---- Memory decks ----
export const DECKS = [
  {
    id: '8', name: 'Attention and focus', category: 'attention', desc: 'The mechanics of selective attention, switching costs and the habits that protect a working block of time.',
    cards: [
      ['What is selective attention?', 'Selective attention is the ability to focus on one source of information while ignoring others.'],
      ['What is the switching cost?', 'The switching cost is the small loss of speed and accuracy when you move from one task to another.'],
      ['What is sustained attention?', 'Sustained attention is the ability to keep focus on a task over time.'],
      ['What is divided attention?', 'Divided attention is the attempt to pay attention to two or more tasks at once.'],
      ['What is attentional capture?', 'Attentional capture is when a sudden or salient stimulus pulls your focus away.'],
      ['How long does focus take to return after an interruption?', 'For complex tasks, it can take several minutes to return fully to the same depth of focus.'],
      ['What is a good first fix for distraction?', 'Remove the source of distraction from your environment instead of resisting it with willpower.'],
      ['What is a focus block?', 'A focus block is a set period with one task, no alerts and a clear stopping time.'],
    ],
  },
  {
    id: '7', name: 'Memory fundamentals', category: 'memory', desc: 'How memory is stored, why it fades, and the two techniques that slow the fade more than anything else.',
    cards: [
      ['What is the forgetting curve?', 'The forgetting curve describes how quickly new information is lost over time without review.'],
      ['What is retrieval practice?', 'Retrieval practice is actively recalling information from memory instead of re-reading it.'],
      ['What is spaced repetition?', 'Spaced repetition is reviewing material at increasing intervals to strengthen long-term memory.'],
      ['What is working memory?', 'Working memory holds a small amount of information in mind while you use it.'],
      ['How many items does working memory hold?', 'Usually about three to five items at once.'],
      ['What is chunking?', 'Chunking groups separate items into larger meaningful units so more fits in working memory.'],
      ['What is consolidation?', 'Consolidation is the process of moving new memories into more stable long-term storage, much of it during sleep.'],
      ['What is the testing effect?', 'The testing effect is the finding that recalled material is remembered better than re-read material.'],
    ],
  },
  {
    id: '9', name: 'Number sense warm-ups', category: 'numerical', desc: 'Estimation anchors, percentage shortcuts and the arithmetic facts worth having on instant recall.',
    cards: [
      ['What is an estimation anchor?', 'A round number you use to get close to an answer quickly before calculating exactly.'],
      ['How do you find 15% of a number?', 'Find 10% and 5%, then add them together.'],
      ['What is 25% of 60?', '15 (one quarter of 60).'],
      ['How do you multiply by 11 mentally?', 'For a two-digit number, add the digits and place the sum between them.'],
      ['How do you scale a ratio?', 'Find the value of one part, then multiply by the number of parts you need.'],
      ['What is 9 × 7?', '63.'],
      ['What is a quick check for 48 × 21?', 'About 50 × 20 = 1000, so an answer near 1008 makes sense.'],
      ['What is 20% off 80?', '64 (20% is 16, subtracted from 80).'],
    ],
  },
];

// ---- Trophies (15) — names, descriptions, unlock checks, thresholds and lucide icon names from the live data ----
// Each trophy is awarded once only. The check runs after a session is saved.
export const ACHIEVEMENTS = [
  { id: 'first-steps', name: 'First Steps', desc: 'Complete your first training session.', threshold: 'sessions ≥ 1', icon: 'Flag', check: (s) => s.sessions >= 1 },
  { id: 'ten-sessions', name: 'Ten Sessions', desc: 'Complete 10 training sessions.', threshold: 'sessions ≥ 10', icon: 'Repeat', check: (s) => s.sessions >= 10 },
  { id: 'dedicated', name: 'Dedicated', desc: 'Complete 50 training sessions.', threshold: 'sessions ≥ 50', icon: 'CalendarCheck', check: (s) => s.sessions >= 50 },
  { id: 'warming-up', name: 'Warming Up', desc: 'Train three days in a row.', threshold: 'streak ≥ 3', icon: 'Flame', check: (s) => s.currentStreak >= 3 },
  { id: 'week-strong', name: 'Week Strong', desc: 'Train seven days in a row.', threshold: 'streak ≥ 7', icon: 'Flame', check: (s) => s.currentStreak >= 7 },
  { id: 'habit-formed', name: 'Habit Formed', desc: 'Train thirty days in a row.', threshold: 'streak ≥ 30', icon: 'Trophy', check: (s) => s.currentStreak >= 30 },
  { id: 'precision', name: 'Precision', desc: 'Finish a session with 90 percent accuracy or better.', threshold: 'accuracy ≥ 90', icon: 'Target', check: (s) => s.bestAccuracy >= 0.9 },
  { id: 'quick-thinker', name: 'Quick Thinker', desc: 'Finish a session with a median answer time under 500 milliseconds.', threshold: 'median reaction ≤ 500 ms', icon: 'Zap', check: (s) => s.reactionMs <= 500 },
  { id: 'domain-master', name: 'Domain Master', desc: 'Reach 80% accuracy in one brain skill over at least five sessions.', threshold: 'skill accuracy ≥ 80% over 5+ sessions', icon: 'Award', check: (s) => s.domainMastery },
  { id: 'retentive', name: 'Retentive', desc: 'Complete 100 flashcard reviews.', threshold: 'reviews ≥ 100', icon: 'Layers', check: (s) => s.reviews >= 100 },
  { id: 'scholar', name: 'Scholar', desc: 'Complete five lessons in Learn.', threshold: 'lessons ≥ 5', icon: 'BookOpen', check: (s) => s.lessonsDone >= 5 },
  { id: 'challenge-met', name: 'Challenge Met', desc: 'Reach the target score in a daily or weekly challenge.', threshold: 'challenge target met', icon: 'Medal', check: (s) => Array.isArray(s.challenges) && s.challenges.some((c) => c && c.met) },
  { id: 'quick-hands', name: 'Quick Hands', desc: 'Hold 80% accuracy with a median answer under 700 milliseconds.', threshold: 'median ≤ 700, accuracy ≥ 80', icon: 'Zap', check: (s) => s.quickHands },
  { id: 'sharp', name: 'Sharp', desc: 'Hold 80% accuracy with a median answer under 600 milliseconds.', threshold: 'median ≤ 600, accuracy ≥ 80', icon: 'Zap', check: (s) => s.sharpSession },
  { id: 'record-breaker', name: 'Record Breaker', desc: 'Beat your own best score five times.', threshold: 'personal bests ≥ 5', icon: 'Award', check: (s) => s.records >= 5 },
];

// 24 brain fact cards, stored in live order: by category, then card order in the category.
// Bodies, unlock rules and unlock lines are live wording. British spellings and plain
// hyphens (items - usually about four -) are as handed over.
export const PROFILE_CARDS = [
  { cat: 'Across the Lifespan', title: 'Childhood: a sponge for language', body: 'Young brains specialise fast for the sounds and grammar they hear most. The window narrows with age but never closes.' },
  { cat: 'Across the Lifespan', title: 'Adolescence: the pruning years', body: 'The brain trims unused connections and strengthens used ones. What a teenager practices now gets a lasting advantage.' },
  { cat: 'Across the Lifespan', title: 'Adulthood: habits compound', body: 'With a stable routine, small daily training adds up to hundreds of sessions a year. Consistency beats intensity.' },
  { cat: 'Across the Lifespan', title: 'Later life: wisdom and plasticity', body: 'Experience gives pattern recognition that youth cannot match, and demanding new learning still builds new connections at any age.' },
  { cat: 'Brain Basics', title: 'Neurons that fire together, wire together', body: 'Repeated co-activation strengthens a connection, which is why practice feels clumsy and then suddenly easy. The wiring follows the repetition.' },
  { cat: 'Brain Basics', title: 'Myelin: the insulation that speeds you up', body: 'Repeated practice wraps nerve fibres in more myelin, so signals arrive sooner. That is why speed improves with training rather than willpower.' },
  { cat: 'Brain Basics', title: 'The hippocampus files your day', body: 'It binds the what, where and when of an experience into one memory, then hands it to the cortex over weeks. Sleep is when most of that handover happens.' },
  { cat: 'Brain Basics', title: 'Dopamine is about wanting, not pleasure', body: 'It signals the value of pursuing something, which is why anticipation is often stronger than the reward itself. Use it: make the next step obvious.' },
  { cat: 'Brain Health', title: 'Sleep is when memory consolidates', body: 'The day\'s experiences are replayed and moved into longer-term storage while you sleep, which is why a short night shows up as a bad recall day.' },
  { cat: 'Brain Health', title: 'Movement raises the ceiling', body: 'Aerobic exercise increases blood flow and the growth factors that support learning. The boost to attention lasts a couple of hours afterwards.' },
  { cat: 'Brain Health', title: 'Hydration and reaction time', body: 'Even mild dehydration slows reaction time and working memory, and the thirst signal arrives late. A glass of water before training is a cheap win.' },
  { cat: 'Brain Health', title: 'Stress narrows attention', body: 'Short bursts of stress sharpen focus on the threat and blunt everything else. Chronic stress keeps you in that narrow mode, which is poor for flexible thinking.' },
  { cat: 'Cognitive Skills', title: 'Working memory is your mental workbench', body: 'It holds a handful of items - usually about four - while you work on them. Every drill that asks you to hold something in mind and then act on it is training this bench.' },
  { cat: 'Cognitive Skills', title: 'Chunking beats repeating', body: 'A phone number is easier as three or four chunks than ten digits, because each chunk takes one slot instead of ten. Break long lists into groups and you hold more with the same bench.' },
  { cat: 'Cognitive Skills', title: 'Attention is a filter, not a spotlight', body: 'Your brain receives far more than it can process and suppresses most of it. What feels like focus is really successful filtering.' },
  { cat: 'Cognitive Skills', title: 'Switching costs are real', body: 'Moving between two tasks always leaves a small residue of the first behind. Batching similar work saves more time than trying to switch faster.' },
  { cat: 'In Real Life', title: 'Remembering names at a party', body: 'Names slip because you were busy planning your reply rather than listening. Repeat the name back once and link it to something you already know.' },
  { cat: 'In Real Life', title: 'Mental arithmetic at the till', body: 'Estimation beats precision in daily life: round to friendly numbers, add, then adjust. You get a usable total in a second instead of ten.' },
  { cat: 'In Real Life', title: 'Finding your keys, every time', body: 'Searching fails when attention is split. Put the keys in one place for a week and the reaching becomes automatic, freeing attention for everything else.' },
  { cat: 'In Real Life', title: 'Reading a map without a phone', body: 'Mental rotation is trainable: turn the map in your head rather than in your hand. It is the same operation as comparing two shapes.' },
  { cat: 'Myths & Facts', title: 'Myth: we only use 10% of our brain', body: 'Imaging shows activity across the whole brain over a day; the 10% figure has no basis. Different tasks recruit different networks, but nothing sits idle.' },
  { cat: 'Myths & Facts', title: 'Myth: brain training makes you a genius', body: 'Training reliably improves the tasks you train and the skills closest to them. The honest promise is sharper specific skills, not a higher IQ.' },
  { cat: 'Myths & Facts', title: 'Fact: the brain keeps changing at any age', body: 'Plasticity slows but never stops: new connections form whenever you practice something demanding, at 20 and at 80.' },
  { cat: 'Myths & Facts', title: 'Myth: memory loss is inevitable', body: 'Some slowing is normal with age. Sleep, movement, social contact and learning new skills are linked to better cognitive health, but no single habit guarantees how memory changes.' },
];

// Unlock rule for each profile card, from the live rules. The skill keys are the live
// internal keys; ProfilePage maps them to local skill ids when it checks sessions.
//   sessions        total completed sessions ≥ threshold
//   streak          current consecutive training days ≥ threshold (today, else yesterday)
//   domain-sessions total sessions in one named skill ≥ threshold (same day counts)
//   Every current card can be earned by training; no permanently locked placeholder remains.
const CARD_UNLOCK = {
  'Childhood: a sponge for language': { type: 'sessions', threshold: 1 },
  'Adolescence: the pruning years': { type: 'sessions', threshold: 15 },
  'Adulthood: habits compound': { type: 'streak', threshold: 14 },
  'Later life: wisdom and plasticity': { type: 'sessions', threshold: 30 },
  'Neurons that fire together, wire together': { type: 'sessions', threshold: 4 },
  'Myelin: the insulation that speeds you up': { type: 'domain-sessions', skill: 'processing-speed', threshold: 3 },
  'The hippocampus files your day': { type: 'domain-sessions', skill: 'long-term-memory', threshold: 3 },
  'Dopamine is about wanting, not pleasure': { type: 'sessions', threshold: 8 },
  'Sleep is when memory consolidates': { type: 'sessions', threshold: 3 },
  'Movement raises the ceiling': { type: 'streak', threshold: 3 },
  'Hydration and reaction time': { type: 'sessions', threshold: 10 },
  'Stress narrows attention': { type: 'streak', threshold: 7 },
  'Working memory is your mental workbench': { type: 'sessions', threshold: 1 },
  'Chunking beats repeating': { type: 'sessions', threshold: 5 },
  'Attention is a filter, not a spotlight': { type: 'domain-sessions', skill: 'attention', threshold: 3 },
  'Switching costs are real': { type: 'domain-sessions', skill: 'cognitive-flexibility', threshold: 3 },
  'Remembering names at a party': { type: 'domain-sessions', skill: 'working-memory', threshold: 5 },
  'Mental arithmetic at the till': { type: 'domain-sessions', skill: 'quantitative-reasoning', threshold: 3 },
  'Finding your keys, every time': { type: 'domain-sessions', skill: 'attention', threshold: 5 },
  'Reading a map without a phone': { type: 'domain-sessions', skill: 'spatial-reasoning', threshold: 3 },
  'Myth: we only use 10% of our brain': { type: 'sessions', threshold: 2 },
  'Myth: brain training makes you a genius': { type: 'sessions', threshold: 6 },
  'Fact: the brain keeps changing at any age': { type: 'sessions', threshold: 12 },
  'Myth: memory loss is inevitable': { type: 'streak', threshold: 5 },
};

// Live unlock line for a locked card. Day streak stays singular at every count.
const cardNeed = (u) => {
  if (u.type === 'sessions') return `Unlocks after ${u.threshold} training sessions`;
  if (u.type === 'streak') return `Unlocks with a ${u.threshold} day streak`;
  if (u.type === 'domain-sessions') return `Unlocks after ${u.threshold} sessions of ${u.skill.replace(/-/g, ' ')}`;
  return 'A special card, awarded by the WiAstro team';
};
for (const card of PROFILE_CARDS) {
  card.unlock = CARD_UNLOCK[card.title] || { type: 'manual' };
  card.need = cardNeed(card.unlock);
}

// ---- Coach question bank ----
// Questions by category for the quiz engine. Each: q, options, answer index, kind.
export const QUIZ_BANK = {
  logic: [
    { q: 'All roses are flowers. Some flowers fade quickly. What follows?', options: ['All roses fade quickly', 'Some roses may fade quickly', 'No roses fade quickly', 'All flowers are roses'], answer: 1 },
    { q: 'If it rains, the ground is wet. The ground is not wet. What follows?', options: ['It rained', 'It did not rain', 'It might have rained', 'Nothing follows'], answer: 1 },
    { q: 'Which number completes the series: 2, 6, 12, 20, 30, ?', options: ['36', '40', '42', '44'], answer: 2 },
    { q: 'Anna is taller than Ben. Ben is taller than Cara. Who is shortest?', options: ['Anna', 'Ben', 'Cara', 'Cannot tell'], answer: 2 },
    { q: 'If all bloops are razzies and all razzies are lazzies, then:', options: ['All bloops are lazzies', 'All lazzies are bloops', 'No bloops are lazzies', 'Some bloops are not razzies'], answer: 0 },
    { q: 'A bat and ball cost £1.10. The bat costs £1 more than the ball. What does the ball cost?', options: ['£0.10', '£0.05', '£0.15', '£0.01'], answer: 1 },
    { q: 'Which word does not belong: apple, pear, carrot, plum?', options: ['apple', 'pear', 'carrot', 'plum'], answer: 2 },
    { q: 'Mia is left of Leo. Leo is left of Noah. Who is in the middle?', options: ['Mia', 'Leo', 'Noah', 'Nobody'], answer: 1 },
    { q: 'Which number completes the series: 1, 1, 2, 3, 5, 8, ?', options: ['11', '12', '13', '14'], answer: 2 },
    { q: 'If no cats can swim and some pets are cats, then:', options: ['No pets can swim', 'Some pets cannot swim', 'All pets are cats', 'Some cats can swim'], answer: 1 },
    { q: 'Sam says: "If I study, I pass." Sam did not pass. What follows?', options: ['Sam studied', 'Sam did not study', 'Sam may have studied', 'The rule is false'], answer: 1 },
    { q: 'Which is the odd one out: square, circle, triangle, cube?', options: ['square', 'circle', 'triangle', 'cube'], answer: 3 },
    { q: 'Books are on shelf A or shelf B. They are not on shelf A. Where are they?', options: ['Shelf A', 'Shelf B', 'Both shelves', 'Cannot tell'], answer: 1 },
    { q: 'Red is heavier than blue. Green is lighter than blue. Which is heaviest?', options: ['Red', 'Blue', 'Green', 'All equal'], answer: 0 },
    { q: 'Pattern: 3, 6, 11, 18, ?', options: ['25', '26', '27', '28'], answer: 2 },
  ],
  number: [
    { q: 'What is 25% of 84?', options: ['18', '21', '24', '28'], answer: 1 },
    { q: 'What is 15% of 200?', options: ['15', '20', '30', '35'], answer: 2 },
    { q: 'If 3 pens cost £1.50, what do 7 pens cost?', options: ['£3.00', '£3.50', '£4.00', '£4.50'], answer: 1 },
    { q: 'A fair coin is flipped twice. What is the chance of two heads?', options: ['1/2', '1/3', '1/4', '1/8'], answer: 2 },
    { q: 'What is the missing number: 4, 9, 16, 25, ?', options: ['30', '32', '36', '49'], answer: 2 },
    { q: 'What is 7 × 8 − 6?', options: ['48', '50', '52', '56'], answer: 1 },
    { q: 'A shirt costs £40 and is 25% off. What is the sale price?', options: ['£25', '£28', '£30', '£32'], answer: 2 },
    { q: 'What is 3/4 of 96?', options: ['64', '68', '72', '76'], answer: 2 },
    { q: 'If x + 7 = 15, what is x?', options: ['6', '7', '8', '9'], answer: 2 },
    { q: 'If 2 workers build a wall in 6 days, how long do 3 workers take at the same rate?', options: ['3 days', '4 days', '5 days', '9 days'], answer: 1 },
    { q: 'What is 12% of 50?', options: ['5', '6', '7', '8'], answer: 1 },
    { q: 'What is the next number: 81, 27, 9, 3, ?', options: ['0', '1', '2', '3'], answer: 1 },
  ],
  verbal: [
    { q: 'HOT is to COLD as UP is to…', options: ['HIGH', 'DOWN', 'TOP', 'OVER'], answer: 1 },
    { q: 'Choose the word closest in meaning to "brief".', options: ['long', 'short', 'loud', 'clear'], answer: 1 },
    { q: 'Choose the word opposite in meaning to "expand".', options: ['grow', 'shrink', 'stretch', 'spread'], answer: 1 },
    { q: 'PEN is to WRITE as KNIFE is to…', options: ['sharp', 'cut', 'metal', 'kitchen'], answer: 1 },
    { q: 'Which word fits: "She gave a ___ explanation that everyone understood."', options: ['vague', 'clear', 'random', 'late'], answer: 1 },
    { q: '"Audible" means:', options: ['visible', 'able to be heard', 'easy to read', 'very fast'], answer: 1 },
    { q: 'Which word does not belong: joyful, happy, cheerful, gloomy?', options: ['joyful', 'happy', 'cheerful', 'gloomy'], answer: 3 },
    { q: 'DOCTOR is to PATIENT as TEACHER is to…', options: ['school', 'student', 'book', 'lesson'], answer: 1 },
    { q: 'Pick the best word: "The evidence was ___ enough to convince the jury."', options: ['compelling', 'confused', 'compiled', 'compliant'], answer: 0 },
    { q: 'The root "bene" means:', options: ['bad', 'good', 'small', 'life'], answer: 1 },
    { q: 'Which sentence is clearest?', options: ['The report, which was written quickly, had errors.', 'Report errors quickly written had.', 'Errors had the report quickly written which was.', 'Quickly the report errors had written.'], answer: 0 },
    { q: 'BIRD is to NEST as BEE is to…', options: ['flower', 'honey', 'hive', 'sting'], answer: 2 },
    { q: 'Choose the word closest in meaning to "observe".', options: ['ignore', 'watch', 'forget', 'join'], answer: 1 },
    { q: 'Choose the word opposite in meaning to "scarce".', options: ['rare', 'plentiful', 'tiny', 'hidden'], answer: 1 },
    { q: 'If someone is "meticulous", they are:', options: ['careless', 'very careful', 'fast', 'lucky'], answer: 1 },
  ],
  spatial: [
    { q: 'A square is turned 90° clockwise. How many sides does it have?', options: ['3', '4', '5', '6'], answer: 1 },
    { q: 'You face north and turn right twice. Which way do you face?', options: ['north', 'south', 'east', 'west'], answer: 1 },
    { q: 'A shape shows the letter F. It is mirrored left to right. The short bar of the F now points:', options: ['left', 'right', 'up', 'down'], answer: 0 },
    { q: 'A cube is painted red on top and blue on the bottom. You turn it upside down. The top is now:', options: ['red', 'blue', 'green', 'white'], answer: 1 },
    { q: 'You walk 2 steps east, 3 steps north, then 2 steps west. Where are you from the start?', options: ['3 steps north', '2 steps east', '1 step north', '3 steps south'], answer: 0 },
    { q: 'Which shape has 6 square faces?', options: ['pyramid', 'cube', 'cylinder', 'cone'], answer: 1 },
    { q: 'A triangle is rotated 180°. What changes?', options: ['Its number of sides', 'Its orientation', 'Its area', 'Its color'], answer: 1 },
    { q: 'Looking at a cube straight on, how many faces can you usually see at once?', options: ['1', '2', '3', '6'], answer: 2 },
    { q: 'A net of four equal squares in a row folds into:', options: ['a cube with open ends', 'a flat square', 'a triangle', 'a pyramid'], answer: 0 },
    { q: 'If a map has north at the top, a point at the lower right is to the:', options: ['north-east', 'south-east', 'south-west', 'north-west'], answer: 1 },
  ],
  planning: [
    { q: 'You have 3 tasks: one due today, one due tomorrow, one next week. Which do you do first?', options: ['Next week\'s task', 'Tomorrow\'s task', 'Today\'s task', 'None'], answer: 2 },
    { q: 'You must get water to a fire, but the bucket has a hole. Best first step?', options: ['Fix the hole', 'Run faster', 'Get more buckets', 'Ignore it'], answer: 0 },
    { q: 'A river is too deep to cross, and there is no bridge. What is the best plan?', options: ['Swim straight across', 'Find a shallow place or build a bridge', 'Give up', 'Jump'], answer: 1 },
    { q: 'You are packing for a short trip with one small bag. What do you do first?', options: ['Pack everything', 'List the essentials', 'Buy a new bag', 'Weigh the bag'], answer: 1 },
    { q: 'Two tasks depend on task A. You can only do one thing now. What is the right move?', options: ['Do B', 'Do C', 'Do A', 'Wait'], answer: 2 },
    { q: 'A tower must be built tallest first, but the base must be widest. What should be at the bottom?', options: ['The tallest block', 'The widest block', 'The smallest block', 'Any block'], answer: 1 },
    { q: 'You have £10 for lunch for two days. What is the best approach?', options: ['Spend £9 today', 'Plan £5 each day', 'Spend nothing', 'Borrow money'], answer: 1 },
    { q: 'Your computer freezes while you are writing a report. What saves the most work next time?', options: ['Type faster', 'Save frequently and use backups', 'Use a bigger screen', 'Work at night'], answer: 1 },
    { q: 'A group has 20 chairs for 25 guests. What is the simplest fix?', options: ['Ask 5 guests not to come', 'Bring 5 more chairs', 'Stand the guests', 'Ignore it'], answer: 1 },
    { q: 'You want to finish a big project in 4 weeks. What is the best first step?', options: ['Start writing anywhere', 'Break it into weekly steps', 'Wait for inspiration', 'Do it all in one day'], answer: 1 },
  ],
  social: [
    { q: 'Your friend has just failed a test and says "I am fine." They look upset. The most likely feeling is:', options: ['Pride', 'Disappointment', 'Boredom', 'Excitement'], answer: 1 },
    { q: 'A colleague says "Nice job on that report" with a flat voice and no smile. The most likely meaning is:', options: ['Genuine praise', 'Sarcasm', 'Fear', 'Confusion'], answer: 1 },
    { q: 'Someone crosses their arms and looks away during a meeting. They most likely feel:', options: ['Warm and open', 'Uncomfortable or closed off', 'Very relaxed', 'Happy'], answer: 1 },
    { q: 'A friend is late and says "Sorry, the bus was stuck." The best response is:', options: ['"You are always late."', '"No problem, thanks for telling me."', 'Ignore them.', '"I do not believe you."'], answer: 1 },
    { q: 'A new classmate sits alone at lunch. The kind action is:', options: ['Stare at them', 'Invite them to sit with you', 'Tell others', 'Ignore them'], answer: 1 },
    { q: 'Someone shares good news with you. To show you care, you should:', options: ['Change the subject', 'Ask about it and celebrate with them', 'Say nothing', 'Talk about yourself'], answer: 1 },
    { q: 'A person with wide eyes and an open smile is most likely feeling:', options: ['Surprise and joy', 'Anger', 'Sadness', 'Fear'], answer: 0 },
    { q: 'Your teammate seems to be doing all the work. The best move is:', options: ['Criticise them', 'Ask how you can help', 'Do nothing', 'Leave the team'], answer: 1 },
    { q: 'A customer says "This is the third time I have called." The likely underlying feeling is:', options: ['Frustration', 'Amusement', 'Gratitude', 'Excitement'], answer: 0 },
    { q: 'A shy person speaks very softly. To communicate best, you should:', options: ['Talk over them', 'Listen patiently and ask gently', 'Walk away', 'Speak louder'], answer: 1 },
  ],
};

export const COACH_SUGGESTIONS = [
  'What should I train today, and for how long?',
  'Which brain skill is holding my scores back?',
  'How did my last few sessions compare?',
];
