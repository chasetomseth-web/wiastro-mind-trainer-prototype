// Original vocabulary question bank written for WIASTRO Mind Trainer.
// Each item: one unambiguous answer, three plausible wrong answers, a difficulty
// tier (1 = easiest, 5 = hardest) and a short explanation.

const V = (n, level, q, answer, wrong, explanation) => ({ id: `vocab-${n}`, level, q, answer, wrong, explanation });

export const VOCAB_BANK = [
  // Tier 1 — everyday words
  V(1, 1, 'Choose the word closest in meaning to "brief".', 'short', ['long', 'loud', 'clear'], '"Brief" means short in length or time.'),
  V(2, 1, 'Choose the word opposite in meaning to "expand".', 'shrink', ['grow', 'stretch', 'spread'], 'To expand is to get bigger; to shrink is to get smaller.'),
  V(3, 1, '"Audible" means:', 'able to be heard', ['visible', 'easy to read', 'very fast'], 'Audible comes from Latin "audire", to hear.'),
  V(4, 1, 'Choose the word closest in meaning to "observe".', 'watch', ['ignore', 'forget', 'join'], 'To observe is to watch or notice carefully.'),
  V(5, 1, 'Choose the word opposite in meaning to "scarce".', 'plentiful', ['rare', 'tiny', 'hidden'], 'Scarce means in short supply; plentiful means in large supply.'),
  V(6, 1, 'If someone is "meticulous", they are:', 'very careful', ['careless', 'fast', 'lucky'], 'Meticulous means paying close attention to detail.'),
  V(7, 1, 'Which word does not belong: joyful, happy, cheerful, gloomy?', 'gloomy', ['joyful', 'happy', 'cheerful'], 'The other three describe good moods; gloomy describes a sad mood.'),
  V(8, 1, 'Which word fits: "She gave a ___ explanation that everyone understood."', 'clear', ['vague', 'random', 'late'], 'A clear explanation is easy to understand.'),
  V(9, 1, 'The root "bene" means:', 'good', ['bad', 'small', 'life'], 'The Latin root "bene" means well or good, as in benefit.'),
  V(10, 1, 'Pick the best word: "The evidence was ___ enough to convince the jury."', 'compelling', ['confused', 'compiled', 'compliant'], 'Compelling evidence is strong enough to convince.'),
  V(11, 1, 'Choose the word closest in meaning to "rapid".', 'quick', ['slow', 'steady', 'quiet'], 'Rapid means fast or quick.'),
  V(12, 1, 'Choose the word opposite in meaning to "ancient".', 'modern', ['old', 'historic', 'aged'], 'Ancient means very old; modern means of the present time.'),

  // Tier 2 — common but precise
  V(13, 2, 'Choose the word closest in meaning to "cautious".', 'careful', ['reckless', 'curious', 'cheerful'], 'Cautious means taking care to avoid risk.'),
  V(14, 2, 'Choose the word opposite in meaning to "transparent".', 'opaque', ['clear', 'fragile', 'shiny'], 'Transparent lets light through; opaque does not.'),
  V(15, 2, '"Fragile" means:', 'easily broken', ['very heavy', 'hard to find', 'slow to move'], 'Fragile things break easily, like thin glass.'),
  V(16, 2, 'Choose the word closest in meaning to "assist".', 'help', ['watch', 'delay', 'argue'], 'To assist is to help.'),
  V(17, 2, 'Choose the word opposite in meaning to "generous".', 'stingy', ['giving', 'kind', 'wealthy'], 'Generous means willing to give; stingy means unwilling to give.'),
  V(18, 2, 'Which word fits: "The path was so ___ that only one person could walk at a time."', 'narrow', ['wide', 'smooth', 'short'], 'A narrow path is not wide enough for two people side by side.'),
  V(19, 2, 'If a task is "tedious", it is:', 'boring and long', ['dangerous', 'easy and quick', 'unexpected'], 'Tedious means tiresome and dull because it goes on too long.'),
  V(20, 2, '"Reluctant" most nearly means:', 'unwilling', ['excited', 'certain', 'angry'], 'Reluctant means slow or unwilling to do something.'),
  V(21, 2, 'Choose the word closest in meaning to "verify".', 'confirm', ['guess', 'deny', 'repeat'], 'To verify is to check that something is true.'),
  V(22, 2, 'Choose the word opposite in meaning to "abundant".', 'sparse', ['plentiful', 'ample', 'rich'], 'Abundant means plenty; sparse means thin or small in amount.'),
  V(23, 2, '"Prompt" in "a prompt reply" means:', 'quick', ['rude', 'written', 'late'], 'A prompt reply comes without delay.'),
  V(24, 2, 'Choose the word closest in meaning to "conceal".', 'hide', ['reveal', 'repair', 'explain'], 'To conceal is to keep from view or knowledge.'),

  // Tier 3 — academic words
  V(25, 3, 'Choose the word closest in meaning to "ambiguous".', 'unclear in meaning', ['openly hostile', 'completely true', 'very short'], 'Ambiguous means it can be understood in more than one way.'),
  V(26, 3, 'Choose the word opposite in meaning to "pragmatic".', 'idealistic', ['practical', 'careful', 'realistic'], 'Pragmatic means practical; idealistic means guided by ideals rather than practical needs.'),
  V(27, 3, '"Coherent" most nearly means:', 'logical and connected', ['loud and clear', 'careful and slow', 'kind and gentle'], 'A coherent argument is clear because its parts fit together.'),
  V(28, 3, 'Which word fits: "The witness gave a ___ account that contradicted her earlier story."', 'conflicting', ['consistent', 'detailed', 'polite'], 'Conflicting means it does not agree with what came before.'),
  V(29, 3, 'Choose the word closest in meaning to "mitigate".', 'reduce', ['increase', 'measure', 'delay'], 'To mitigate something bad is to make it less severe.'),
  V(30, 3, 'Choose the word opposite in meaning to "tenacious".', 'yielding', ['persistent', 'stubborn', 'determined'], 'Tenacious means holding on firmly; yielding means giving way.'),
  V(31, 3, '"Prevalent" most nearly means:', 'widespread', ['rare', 'harmful', 'important'], 'Prevalent means common or widespread in an area or group.'),
  V(32, 3, 'Which word fits: "Her explanation was so ___ that even beginners could follow it."', 'lucid', ['obscure', 'tangled', 'frantic'], 'Lucid means very clear and easy to understand.'),
  V(33, 3, 'Choose the word closest in meaning to "corroborate".', 'support with evidence', ['argue against', 'change completely', 'repeat word for word'], 'To corroborate a claim is to support it with more evidence.'),
  V(34, 3, 'Choose the word opposite in meaning to "tentative".', 'definite', ['hesitant', 'careful', 'temporary'], 'Tentative means not certain or final; definite means certain and final.'),
  V(35, 3, '"Succinct" most nearly means:', 'brief and clear', ['long and detailed', 'polite and formal', 'funny and clever'], 'Succinct means expressed clearly in few words.'),
  V(36, 3, 'Which word fits: "The new rule had an ___ effect: it changed how everyone worked."', 'unintended', ['unanimous', 'unwilling', 'unfair'], 'Unintended means not planned or meant to happen.'),

  // Tier 4 — nuanced distinctions
  V(37, 4, 'Choose the word closest in meaning to "circumvent".', 'bypass', ['circle', 'strengthen', 'discuss'], 'To circumvent is to find a way around a rule or obstacle.'),
  V(38, 4, 'Choose the word opposite in meaning to "superficial".', 'thorough', ['shallow', 'visible', 'hasty'], 'Superficial means only on the surface; thorough means deep and complete.'),
  V(39, 4, '"Discreet" most nearly means:', 'careful not to reveal private matters', ['separate and distinct', 'quick to argue', 'hard to please'], 'Discreet means tactful and careful about what one says. "Discrete" means separate.'),
  V(40, 4, '"Discrete" most nearly means:', 'separate and distinct', ['careful and tactful', 'hidden from view', 'evenly divided'], 'Discrete means individually separate, not continuous. "Discreet" means tactful.'),
  V(41, 4, 'Which word fits: "The committee voted unanimously, with not a single ___."', 'dissent', ['consent', 'accent', 'descent'], 'Dissent means disagreement with a majority opinion.'),
  V(42, 4, 'Choose the word closest in meaning to "vehement".', 'intensely forceful', ['quietly doubtful', 'carefully neutral', 'mildly amused'], 'Vehement means showing very strong feeling.'),
  V(43, 4, 'Choose the word opposite in meaning to "prolific".', 'unproductive', ['fruitful', 'creative', 'famous'], 'Prolific means producing a great deal; unproductive means producing little.'),
  V(44, 4, '"Latent" most nearly means:', 'present but not yet visible', ['openly obvious', 'likely to be late', 'carefully measured'], 'Latent means existing but hidden or not yet developed.'),
  V(45, 4, 'Which word fits: "The critic called the film ___ because its message was repeated in every scene."', 'redundant', ['radiant', 'resilient', 'reluctant'], 'Redundant means needlessly repeated.'),
  V(46, 4, 'Choose the word closest in meaning to "inadvertent".', 'accidental', ['unavoidable', 'unfriendly', 'incomplete'], 'Inadvertent means not done on purpose.'),
  V(47, 4, 'Choose the word opposite in meaning to "esoteric".', 'widely understood', ['deeply hidden', 'highly technical', 'poorly written'], 'Esoteric means understood by only a few; its opposite is widely understood.'),
  V(48, 4, '"Equivocal" most nearly means:', 'deliberately unclear', ['strictly fair', 'easily measured', 'complete and final'], 'Equivocal language can be read two ways, often to avoid a clear answer.'),

  // Tier 5 — advanced precision
  V(49, 5, 'Choose the word closest in meaning to "obfuscate".', 'make deliberately unclear', ['explain at length', 'remove by force', 'repeat without change'], 'To obfuscate is to make something harder to understand on purpose.'),
  V(50, 5, 'Choose the word opposite in meaning to "ephemeral".', 'lasting', ['fleeting', 'delicate', 'seasonal'], 'Ephemeral means lasting a very short time; lasting means enduring.'),
  V(51, 5, '"Pragmatic" is to "practical" as "esoteric" is to:', 'obscure', ['theoretical', 'ancient', 'difficult'], 'Pragmatic is a formal synonym for practical; esoteric is a formal synonym for obscure.'),
  V(52, 5, '"Recalcitrant" most nearly means:', 'stubbornly resisting control', ['quickly forgetting', 'eager to please', 'unable to decide'], 'Recalcitrant describes someone who resists authority or discipline.'),
  V(53, 5, '"Pejorative" most nearly means:', 'expressing disapproval', ['carefully balanced', 'plainly factual', 'mildly humorous'], 'A pejorative word or remark shows disapproval or contempt.'),
  V(54, 5, 'Which word fits: "His argument was ___: it assumed the very point he was trying to prove."', 'circular', ['linear', 'rhetorical', 'empirical'], 'A circular argument assumes the conclusion inside its own premises.'),
  V(55, 5, 'Choose the word closest in meaning to "perspicacious".', 'sharply perceptive', ['extremely talkative', 'easily offended', 'physically strong'], 'Perspicacious means having keen insight and good judgement.'),
  V(56, 5, 'Choose the word opposite in meaning to "intransigent".', 'willing to compromise', ['firmly principled', 'slow to decide', 'openly hostile'], 'Intransigent means refusing to change or compromise.'),
  V(57, 5, '"Inchoate" most nearly means:', 'just begun and not yet formed', ['old and decaying', 'clear and complete', 'chaotic by design'], 'Inchoate means in an early, incomplete stage.'),
  V(58, 5, '"Prosaic" most nearly means:', 'ordinary and unimaginative', ['written in verse', 'extremely emotional', 'carefully planned'], 'Prosaic means dull or matter-of-fact.'),
  V(59, 5, 'Which word fits: "The report was criticized for being ___ rather than rigorous, since it offered lists but no evidence."', 'superficial', ['empirical', 'tentative', 'colloquial'], 'Superficial work stays on the surface and lacks depth or evidence.'),
  V(60, 5, '"Quiescent" most nearly means:', 'inactive or at rest', ['quickly growing', 'loudly demanding', 'bitterly divided'], 'Quiescent means temporarily quiet or at rest.'),
];
