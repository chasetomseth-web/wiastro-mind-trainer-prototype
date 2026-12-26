import { expect } from '@playwright/test';

// Interaction helpers that play each of the 16 game engines to the end.
// They use the controls a player uses (buttons, grid cells, canvas, keyboard pad)
// and never read app internals.
//
// On a single game page, completion is the SESSION COMPLETE card.
// Inside a workout or program session the page moves to the next exercise or an
// ASSESSMENT COMPLETE / WORKOUT COMPLETE summary, so callers can pass a
// `stopCheck(page)` function that returns true when this exercise's turn is over.

export async function isComplete(page) {
  return page.evaluate(() => /(SESSION|ASSESSMENT|WORKOUT) (COMPLETE|ENDED)/.test(document.body.innerText));
}

export async function waitForComplete(page, timeout = 90_000) {
  await page.waitForFunction(() => /(SESSION|ASSESSMENT|WORKOUT) (COMPLETE|ENDED)/.test(document.body.innerText), null, { timeout });
  const score = page.locator('.resultscore');
  if (await score.count()) {
    const value = await score.first().innerText();
    expect(Number(value), 'result score is a number').toBeGreaterThanOrEqual(0);
    return Number(value);
  }
  return 0;
}

async function clickNth(page, selector, index) {
  await page.locator(selector).nth(index).click({ timeout: 2000 }).catch(() => {});
}

// Engines whose trials are answered with .optionbtn buttons:
// mental math, speed match, rule switch, spatial rotation, sequence logic,
// word analogy, emotion recognition, Stroop.
export async function playOptionEngine(page, stopCheck) {
  const done = stopCheck || isComplete;
  for (let i = 0; i < 240; i++) {
    if (await done(page)) return;
    const enabled = page.locator('.engine .optionbtn:not([disabled])');
    if (await enabled.count()) {
      await enabled.first().click({ timeout: 2000 }).catch(() => {});
    }
    await page.waitForTimeout(220);
  }
  throw new Error('Option engine did not finish in 55 seconds');
}

// Visual search: tap the symbol that differs from the rest.
export async function playSearchEngine(page, stopCheck) {
  const done = stopCheck || isComplete;
  for (let i = 0; i < 200; i++) {
    if (await done(page)) return;
    const odd = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.searchcell:not([disabled])')];
      if (!cells.length) return -1;
      const counts = new Map();
      for (const c of cells) counts.set(c.innerText.trim(), (counts.get(c.innerText.trim()) || 0) + 1);
      return cells.findIndex((c) => counts.get(c.innerText.trim()) === 1);
    });
    if (odd >= 0) {
      await page.locator('.searchcell:not([disabled])').nth(odd).click({ timeout: 1500 }).catch(() => {});
    }
    await page.waitForTimeout(220);
  }
  throw new Error('Visual search did not finish in 45 seconds');
}

// N-back: the stream advances on its own. Wait for the 12 steps to finish.
export async function playNBack(page, stopCheck) {
  const done = stopCheck || isComplete;
  const started = Date.now();
  while (Date.now() - started < 80_000) {
    if (await done(page)) return;
    await page.waitForTimeout(250);
  }
  throw new Error('N-back did not finish in 80 seconds');
}

// Go / no-go: tap the green GO signal, hold still on the red STOP signal.
export async function playGoNoGo(page, stopCheck) {
  const done = stopCheck || isComplete;
  const started = Date.now();
  while (Date.now() - started < 80_000) {
    if (await done(page)) return;
    const go = page.locator('.gonogo-area .gostim.go:not(.tapped)');
    if (await go.count()) {
      await page.locator('.gonogo-area').click({ timeout: 800 }).catch(() => {});
    }
    await page.waitForTimeout(70);
  }
  throw new Error('Go / no-go did not finish in 80 seconds');
}

// Target tracker: each click on the canvas counts as one attempt.
export async function playTrack(page, stopCheck) {
  const done = stopCheck || isComplete;
  const canvas = page.locator('canvas.trackcanvas');
  await expect(canvas).toBeVisible();
  for (let i = 0; i < 12; i++) {
    if (await done(page)) return;
    await canvas.scrollIntoViewIfNeeded();
    const box = await canvas.boundingBox();
    if (!box) break;
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5);
    await page.waitForTimeout(150);
  }
}

// Memory matrix: watch which cells light up, then tap cells that were NOT lit
// (one wrong tap ends the block, which is a complete session).
export async function playGrid(page, stopCheck) {
  const done = stopCheck || isComplete;
  const lit = new Set();
  const started = Date.now();
  while (Date.now() - started < 15_000) {
    if (await done(page)) return;
    const st = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.cell')];
      return {
        active: cells.map((c, i) => (c.classList.contains('active') ? i : -1)).filter((i) => i >= 0),
        enabled: cells.some((c) => !c.disabled),
      };
    });
    st.active.forEach((i) => lit.add(i));
    if (st.enabled) break;
    await page.waitForTimeout(55);
  }
  const litArr = [...lit];
  for (let k = 0; k < 24; k++) {
    if (await done(page)) return;
    const res = await page.evaluate((seen) => {
      const cells = [...document.querySelectorAll('.cell')];
      const enabled = cells.map((c, i) => (!c.disabled ? i : -1)).filter((i) => i >= 0);
      if (!enabled.length) return { wait: true };
      const chosen = cells.map((c, i) => (c.classList.contains('active') ? i : -1)).filter((i) => i >= 0);
      const candidates = enabled.filter((i) => !seen.includes(i) && !chosen.includes(i));
      const idx = candidates.length ? candidates[0] : enabled.find((i) => !chosen.includes(i));
      if (idx === undefined) return { wait: true };
      cells[idx].click();
      return { clicked: idx };
    }, litArr);
    await page.waitForTimeout(res.wait ? 140 : 110);
  }
  if (!stopCheck) await waitForComplete(page, 10_000);
}

// Sequence recall: record the order tiles light up, then tap a wrong tile at the
// first input step so the run ends quickly. Eight runs make a session.
export async function playSequence(page, stopCheck) {
  const done = stopCheck || isComplete;
  for (let run = 0; run < 10; run++) {
    if (await done(page)) return;
    const order = [];
    let last = -2;
    let inputReady = false;
    const started = Date.now();
    while (Date.now() - started < 20_000) {
      if (await done(page)) return;
      const st = await page.evaluate(() => {
        const tiles = [...document.querySelectorAll('.seqtile')];
        return {
          active: tiles.findIndex((b) => b.classList.contains('active')),
          enabled: tiles.some((b) => !b.disabled),
        };
      });
      if (st.active >= 0 && st.active !== last) order.push(st.active);
      last = st.active;
      if (st.enabled) { inputReady = true; break; }
      await page.waitForTimeout(70);
    }
    if (!inputReady) break;
    const first = order.length ? order[0] : 0;
    const wrong = (first + 1) % 9;
    await clickNth(page, '.seqtile', wrong);
    await page.waitForTimeout(110);
    if (await done(page)) return;
    const stillInput = await page.evaluate(() => {
      const tiles = [...document.querySelectorAll('.seqtile')];
      return tiles.some((b) => !b.disabled);
    });
    if (stillInput) {
      const nextExpected = order.length > 1 ? order[1] : first;
      await clickNth(page, '.seqtile', (nextExpected + 1) % 9);
    }
    await page.waitForTimeout(1000);
  }
  if (!stopCheck) await waitForComplete(page, 15_000);
}

// Memory match: reveal cards one at a time and remember where each face sits.
export async function playMatch(page, stopCheck) {
  const done = stopCheck || isComplete;
  const known = new Map(); // card index -> face text (for the current board only)
  let lastBoard = null;
  for (let step = 0; step < 260; step++) {
    if (await done(page)) return;
    const state = await page.evaluate(() => ({
      board: (document.querySelector('.trialbar')?.innerText || '').replace(/\s+/g, ' ').trim(),
      cards: [...document.querySelectorAll('.matchcard')].map((el, i) => ({
        i, text: el.innerText.trim(), open: el.classList.contains('open'), matched: el.classList.contains('matched'),
      })),
    }));
    const { cards } = state;
    // A new board reshuffles the cards, so old positions no longer hold the same faces.
    const boardKey = state.board.replace(/Turns this board: \d+/i, '').trim();
    if (boardKey !== lastBoard) { known.clear(); lastBoard = boardKey; }
    for (const c of cards) if (c.open && !c.matched && c.text && c.text !== '?') known.set(c.i, c.text);
    const openUm = cards.filter((c) => c.open && !c.matched);
    if (openUm.length >= 2) { await page.waitForTimeout(220); continue; }
    if (openUm.length === 1) {
      const open = openUm[0];
      const face = known.get(open.i) || open.text;
      const partner = cards.find((c) => !c.open && !c.matched && c.i !== open.i && known.get(c.i) === face);
      const unknown = cards.find((c) => !c.open && !c.matched && c.i !== open.i && !known.has(c.i));
      const target = partner || unknown;
      if (target) await clickNth(page, '.matchcard', target.i);
      await page.waitForTimeout(950);
      continue;
    }
    // No open cards: play a known pair if we have one.
    const groups = new Map();
    for (const c of cards) {
      if (c.matched || !known.has(c.i)) continue;
      const face = known.get(c.i);
      if (!groups.has(face)) groups.set(face, []);
      groups.get(face).push(c.i);
    }
    const pair = [...groups.values()].find((g) => g.length >= 2);
    if (pair) {
      await clickNth(page, '.matchcard', pair[0]);
      await page.waitForTimeout(90);
      await clickNth(page, '.matchcard', pair[1]);
      await page.waitForTimeout(1000);
      continue;
    }
    // Otherwise turn over ONE unknown card. The next loop reads its face and picks
    // the second card (a known match if there is one, otherwise another unknown).
    const unknown = cards.filter((c) => !c.open && !c.matched && !known.has(c.i));
    const first = unknown[0] || cards.find((c) => !c.open && !c.matched);
    if (first) await clickNth(page, '.matchcard', first.i);
    await page.waitForTimeout(140);
  }
  if (!stopCheck) await waitForComplete(page, 15_000);
}

// Path planner: read the grid, find the shortest route, and press the pad keys.
export async function playPlanner(page, stopCheck) {
  const done = stopCheck || isComplete;
  for (let round = 0; round < 20; round++) {
    if (await done(page)) return;
    const grid = await page.evaluate(() => {
      const cells = [...document.querySelectorAll('.plannergrid .plannercell')];
      if (!cells.length) return null;
      const n = Math.round(Math.sqrt(cells.length));
      const walls = [];
      let pos = -1, goal = -1;
      cells.forEach((c, i) => {
        if (c.classList.contains('wall')) walls.push(i);
        if (c.classList.contains('player')) pos = i;
        if (c.classList.contains('goal')) goal = i;
      });
      return { n, walls, pos, goal };
    });
    if (!grid || grid.pos < 0 || grid.goal < 0) { await page.waitForTimeout(200); continue; }
    const { n } = grid;
    const wallSet = new Set(grid.walls);
    const prev = new Map();
    const queue = [grid.pos];
    const seen = new Set([grid.pos]);
    while (queue.length) {
      const cur = queue.shift();
      if (cur === grid.goal) break;
      const r = Math.floor(cur / n), c = cur % n;
      const moves = [['Move up', r - 1, c], ['Move down', r + 1, c], ['Move left', r, c - 1], ['Move right', r, c + 1]];
      for (const [dir, nr, nc] of moves) {
        if (nr < 0 || nc < 0 || nr >= n || nc >= n) continue;
        const nk = nr * n + nc;
        if (wallSet.has(nk) || seen.has(nk)) continue;
        seen.add(nk);
        prev.set(nk, { from: cur, dir });
        queue.push(nk);
      }
    }
    if (!prev.has(grid.goal) && grid.pos !== grid.goal) {
      await page.locator('.plannerpad button[aria-label="Move right"]').click({ timeout: 1000 }).catch(() => {});
      await page.waitForTimeout(120);
      continue;
    }
    const dirs = [];
    let cur = grid.goal;
    while (cur !== grid.pos) {
      const p = prev.get(cur);
      if (!p) break;
      dirs.push(p.dir);
      cur = p.from;
    }
    dirs.reverse();
    for (const dir of dirs) {
      if (await done(page)) return;
      await page.locator(`.plannerpad button[aria-label="${dir}"]`).click({ timeout: 1500 }).catch(() => {});
      await page.waitForTimeout(90);
    }
    await page.waitForTimeout(950); // goal feedback and next round
  }
  if (!stopCheck) await waitForComplete(page, 15_000);
}

export const ENGINE_PLAYERS = {
  'sequence-logic': playOptionEngine,
  'word-analogy': playOptionEngine,
  'path-planner': playPlanner,
  'rule-switch': playOptionEngine,
  'memory-match': playMatch,
  'mental-math': playOptionEngine,
  'spatial-rotation': playOptionEngine,
  'memory-matrix': playGrid,
  'speed-match': playOptionEngine,
  'emotion-recognition': playOptionEngine,
  'go-no-go': playGoNoGo,
  'sequence-recall': playSequence,
  'target-tracker': playTrack,
  'visual-search': playSearchEngine,
  'n-back': playNBack,
  stroop: playOptionEngine,
};
