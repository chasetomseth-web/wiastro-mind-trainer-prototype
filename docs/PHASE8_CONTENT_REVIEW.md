# Phase 8 content quality review

Date: 25 December 2026. Scope: the 31 thin explanations and the 9 exercise names flagged in Phase 7. This is an editorial pass by the build team. It is **not** a professional psychology, education or clinical review. No readiness percentage is assigned.

## Summary

- All 31 explanations flagged as shorter than 45 characters are now 70–230 characters. Each one gives the rule, a worked step or a contrast with a tempting wrong option.
- All 9 flagged exercise names and descriptions now match the engine behavior. Every slug/exercise ID is unchanged, so user progress, history and best scores are preserved.
- The automated audit now reports **0 weak explanations** and **0 exercise name flags**.
- A regression test now fails if any bank explanation drops below 45 characters or contains a draft marker.

## Explanations changed

### Vocabulary (`src/vocabContent.js`)

| ID | Old | New |
|---|---|---|
| vocab-1 | "Brief" means short in length or time. | "Brief" means short in length or time. A brief note takes only a moment to read, while a long report takes much longer. |
| vocab-3 | Audible comes from Latin "audire", to hear. | Audible means able to be heard. It comes from Latin "audire", to hear. A sound too quiet to hear is inaudible, not audible. |
| vocab-4 | To observe is to watch or notice carefully. | To observe is to watch or notice something carefully. A scientist observes an experiment by watching exactly what happens, not by ignoring it. |
| vocab-8 | A clear explanation is easy to understand. | A clear explanation is easy to follow, like a window you can see through. A vague explanation leaves the listener unsure of the meaning. |
| vocab-11 | Rapid means fast or quick. | Rapid means fast or quick. A rapid reply comes back in a moment, while a slow reply takes a long time. |
| vocab-13 | Cautious means taking care to avoid risk. | Cautious means careful, taking time to avoid risk. A cautious driver slows down in rain; a reckless driver takes chances. |
| vocab-16 | To assist is to help. | To assist is to help. A shop assistant assists customers by answering questions, not by watching from a distance. |
| vocab-23 | A prompt reply comes without delay. | Prompt means quick and without delay. A prompt reply arrives on time; the word does not mean rude or written. |
| vocab-42 | Vehement means showing very strong feeling. | Vehement means intensely forceful, showing very strong feeling. A vehement protest is loud and passionate, not quiet or neutral. |
| vocab-45 | Redundant means needlessly repeated. | Redundant means needlessly repeated. A message repeated in every scene adds nothing new, so a critic may call the film redundant. Radiant means bright, resilient means tough, and reluctant means unwilling. |
| vocab-46 | Inadvertent means not done on purpose. | Inadvertent means accidental, not done on purpose. An inadvertent error happens by oversight; an unavoidable error cannot be prevented. |
| vocab-58 | Prosaic means dull or matter-of-fact. | Prosaic means ordinary and unimaginative, like a plain report with no spark. It comes from prose, everyday writing, and is the opposite of poetic. |
| vocab-61 | To begin is to start. | To begin is to start. A new day begins at sunrise, and a lesson begins with the first page; end and finish mean the opposite. |
| vocab-69 | To depart is to leave a place. | To depart is to leave a place. A train departs when it pulls away from the station; arrive and stay mean the opposite. |
| vocab-73 | To construct is to build or put together. | To construct is to build or put together. Workers construct a bridge from parts, while to destroy means to tear it down. |
| vocab-76 | To purchase something is to buy it. | To purchase something is to buy it. You purchase a ticket by paying for it; sell and rent mean different actions. |
| vocab-99 | A wry smile shows dry, often grim humour. | A wry smile shows dry, often grim humour, such as when something is funny and disappointing at once. A beaming smile shows open joy, and a stern look shows disapproval. |

### Analogies (`src/analogyContent.js`)

| ID | Old | New |
|---|---|---|
| analogy-5 | You read a book and sing a song. | A book is something you read, and a song is something you sing. The link is the action you do with each thing, so SING is the match. LOUD describes volume, not an action. |
| analogy-28 | A carpenter works wood; a potter works clay. | A carpenter works with wood as a material, and a potter works with clay. The link is the material used, so CLAY fits. A kiln and a wheel are tools the potter uses, not the material itself. |
| analogy-65 | Ice is cold; fire is hot. | Ice has the quality of being cold, and fire has the quality of being hot. The link is a defining quality, so HOT fits best. FLAME is a part of fire and BURN is an action. |
| analogy-74 | A smile shows happiness; tears show sadness. | A smile is a sign of happiness, and tears are a sign of sadness. The link is that an outward sign shows an inner feeling, so SADNESS fits. EYES and WATER are body parts or substances, not feelings. |

### Logic (`src/logicContent.js`)

| ID | Old | New |
|---|---|---|
| logic-3 | The order from tallest is Anna, Ben, Cara. | Anna is taller than Ben, and Ben is taller than Cara, so the order from tallest to shortest is Anna, then Ben, then Cara. Cara is the shortest. |
| logic-5 | Carrot is a vegetable; the others are fruit. | Carrot is a vegetable that grows in the ground, while apple, pear and plum are fruits. The odd one out is the carrot because it belongs to a different food group. |
| logic-6 | The others are flat shapes; a cube is solid. | Square, circle and triangle are flat two-dimensional shapes. A cube is a solid three-dimensional shape, so it is the odd one out. |
| logic-12 | The gaps grow by 2: +3, +5, +7, then +9. | Look at the gaps between the numbers: 3 to 6 is +3, 6 to 11 is +5, and 11 to 18 is +7. The gaps grow by 2 each time, so the next gap is +9 and 18 + 9 = 27. |
| logic-20 | B must have won at least 5 and A at least 6. | C won 4 games. B won more than C, so B won at least 5. A won more than B, so A won at least 6. The smallest number A could have won is 6. |
| logic-23 | Work backwards: 17 − 5 = 12, and 12 ÷ 2 = 6. | Work backwards from 17. Undo the "+5" by subtracting 5: 17 − 5 = 12. Undo the "doubled" by halving: 12 ÷ 2 = 6. Check: 6 × 2 + 5 = 17. |
| logic-24 | The order from oldest is Jo, Kim, Lee. | Jo is older than Kim, and Kim is older than Lee. From oldest to youngest the order is Jo, then Kim, then Lee, so Lee is the youngest. |
| logic-36 | With no ties, the order is Bo, Cal, Dee. | Bo finishes before Cal, and Cal finishes before Dee. With no ties, the order is Bo first, Cal second, and Dee last. |
| logic-66 | Each number is 5 more than the one before. | The numbers go up by 5 each time: 5, 10, 15, 20. Add 5 to 20 to get the next number, 25. |
| logic-75 | Work backwards: 22 − 4 = 18, and 18 ÷ 3 = 6. | Work backwards from 22. Undo the "+4" by subtracting 4: 22 − 4 = 18. Undo the "tripled" by dividing by 3: 18 ÷ 3 = 6. Check: 6 × 3 + 4 = 22. |

Prompts, answers, wrong options, levels and IDs were not changed.

## Exercise names changed

Display names changed in `src/data.js`. The matching instruction and card keys in `src/games.jsx` were renamed so the intro screens still find each text. No slug changed.

| Slug (unchanged) | Old name | New name | Reason and description change |
|---|---|---|---|
| face-recall | Face Recall | Symbol Recall | The memory-match engine shows symbol/emoji cards, not photos. Description now says "symbol cards". |
| face-recognition | Face Recognition | Symbol Pairs | Same reason. The quiz-style face matching in the old name did not match the memory-match engine. |
| face-facts | Face Facts | Social Cues | The engine reads a situation and asks for a feeling or intention. It does not test face facts. |
| memory-palace | Memory Palace | Pathway Grid | The engine is the shared dot-grid recall task, not a memory-palace technique. |
| sound-sweeps | Sound Sweeps | Symbol Sweeps | The engine is visual only and has no audio. The instruction still states "no audio". |
| 3d-shapes | 3D Shapes | Grid Shape Rotation | The engine rotates a flat grid shape in the plane. It does not render 3D shapes. |
| cube-rotation | Cube Rotation | Mirror Finder | The engine asks for the one option that is not a rotation of a flat grid shape. |
| synonym-search | Synonym Search | Word Relation | The item bank is mixed word relations, not only synonyms. |
| antonym-challenge | Antonym Challenge | Pair Relation | The item bank is mixed word relations, not only antonyms. |

`ENGINE_GROUPS` in `src/data.js` was updated to the new display names. No test or e2e spec referenced the old display names. `src/gameAudit.test.js` checks the slugs and still passes.

## Regression test added

In `src/contentQuality.test.js`:

- `gives every item a full explanation with no draft markers`: scans VOCAB_BANK, ANALOGY_BANK, LOGIC_BANK, SOCIAL_BANK and READING_BANK. Fails if any explanation is under 45 characters or contains a draft marker.
- `keeps all 126 exercise ids and avoids names that promise a different engine`: checks 126 exercises, the 9 renamed slugs and their display names.

## Automated audit result

`node scripts/phase7-content-audit.mjs` before and after:

| Check | Before | After |
|---|---:|---:|
| Explanations under 45 characters | 31 | 0 |
| Exercise name flags | 9 | 0 |
| Missing explanations / draft markers | 0 | 0 |

## What still needs human or professional sign-off

- Psychology or counselling review of the social and emotion bank and its cultural assumptions.
- Teacher or assessment editor calibration of tier labels in logic, math and reading.
- Subject-matter review of editorial brain claims and their sources.
- Owner approval of the new display names and the shortened descriptions.
- A line-by-line human reading of all 502 items. This pass only changed the 31 flagged explanations and the 9 flagged names.
- No AI, medical, IQ, brain-age or cure claim was added. The existing disclaimer and `science.test.js` guard remain.
