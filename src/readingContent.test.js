import { describe, expect, it } from 'vitest';
import { READING_ITEMS } from './readingContent.js';
import { makeAnalogyQuestion, instructionFor, gameCardText } from './games.jsx';
import { GAME_MAP } from './data.js';

describe('original reading comprehension content', () => {
  it('has at least 100 original passages with four unique options and a valid answer', () => {
    expect(READING_ITEMS.length).toBeGreaterThanOrEqual(100);
    const ids = new Set();
    for (const item of READING_ITEMS) {
      expect(ids.has(item.id)).toBe(false);
      ids.add(item.id);
      expect(item.passage.length).toBeGreaterThan(250);
      expect(item.question.length).toBeGreaterThan(10);
      expect(item.options).toHaveLength(4);
      expect(new Set(item.options).size).toBe(4);
      expect(item.answer).toBeGreaterThanOrEqual(0);
      expect(item.answer).toBeLessThan(4);
      expect(item.explanation.length).toBeGreaterThan(40);
      for (const opt of item.options) expect(opt.trim().length).toBeGreaterThan(0);
    }
  });

  it('does not reuse a passage or question', () => {
    expect(new Set(READING_ITEMS.map((x) => x.passage)).size).toBe(READING_ITEMS.length);
    expect(new Set(READING_ITEMS.map((x) => x.question)).size).toBe(READING_ITEMS.length);
    expect(new Set(READING_ITEMS.map((x) => x.title)).size).toBe(READING_ITEMS.length);
  });

  it('builds reading questions with the passage, shuffled options and the correct answer index', () => {
    for (let i = 0; i < 40; i++) {
      const q = makeAnalogyQuestion('reading-comprehension');
      expect(q.kind).toBe('reading');
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.answer).toBeLessThan(4);
      expect(q.q).toContain('\n\n');
      expect(q.explanation).toBeTruthy();
      const item = READING_ITEMS.find((x) => q.q.startsWith(x.passage + '\n\n' + x.question));
      expect(item).toBeTruthy();
      expect(q.options[q.answer]).toBe(item.options[item.answer]);
    }
  });

  it('copy for Reading Comprehension matches the new task', () => {
    const game = GAME_MAP['reading-comprehension'];
    expect(instructionFor(game)).toMatch(/original passage/);
    expect(gameCardText(game)).toMatch(/original passage/);
  });

  it('starts reading passages with plain original prose, not copied web text', () => {
    for (const item of READING_ITEMS) {
      expect(item.passage).not.toMatch(/http|lorem ipsum|copyright|©/i);
      expect(item.passage.split(/\s+/).length).toBeGreaterThan(40);
    }
  });
});
