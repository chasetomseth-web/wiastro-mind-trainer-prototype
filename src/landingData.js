// Lightweight skill list for the public landing page. Keeping this separate
// from data.js keeps the full exercise catalog and content banks out of the
// public entry bundle, so the first screen renders faster.
// The count must match GAMES for each skill (checked by contentQuality.test.js).

export const LANDING_SKILLS = [
  { id: 'working-memory', name: 'Working Memory', blurb: 'Hold information in mind while you work with it.', count: 11 },
  { id: 'long-term-memory', name: 'Long-Term Memory', blurb: 'Store what you learn and find it again later.', count: 11 },
  { id: 'attention', name: 'Attention', blurb: 'Filter what matters and keep focus on it.', count: 12 },
  { id: 'thinking-speed', name: 'Thinking Speed', blurb: 'Recognise patterns and answer without delay.', count: 10 },
  { id: 'mental-flexibility', name: 'Mental Flexibility', blurb: 'Switch rules without losing the thread.', count: 10 },
  { id: 'logical-reasoning', name: 'Logical Reasoning', blurb: 'Draw sound conclusions from what you are given.', count: 12 },
  { id: 'problem-solving', name: 'Problem-Solving', blurb: 'Plan steps and reach a goal under limits.', count: 10 },
  { id: 'spatial-reasoning', name: 'Spatial Reasoning', blurb: 'Picture shapes, positions and movement in your mind.', count: 10 },
  { id: 'verbal-intelligence', name: 'Verbal Intelligence', blurb: 'Use words, meaning and verbal links with precision.', count: 12 },
  { id: 'number-skills', name: 'Number Skills', blurb: 'Work with quantities, sums and proportion.', count: 10 },
  { id: 'self-control', name: 'Self-Control & Planning', blurb: 'Stop, choose and organise your actions.', count: 10 },
  { id: 'social-cognition', name: 'Social Cognition', blurb: 'Read people, situations and intentions.', count: 8 },
];
