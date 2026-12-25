// Original vocabulary question bank written for WIASTRO Mind Trainer.
// Each item: one unambiguous answer, three plausible wrong answers, a difficulty
// tier (1 = easiest, 5 = hardest) and a short explanation.

const V = (n, level, q, answer, wrong, explanation) => ({ id: `vocab-${n}`, level, q, answer, wrong, explanation });

export const VOCAB_BANK = [
  // Tier 1 — everyday words
  V(1, 1, 'Choose the word closest in meaning to "brief".', 'short', ['long', 'loud', 'clear'], '"Brief" means short in length or time. A brief note takes only a moment to read, while a long report takes much longer.'),
  V(2, 1, 'Choose the word opposite in meaning to "expand".', 'shrink', ['grow', 'stretch', 'spread'], 'To expand is to get bigger; to shrink is to get smaller.'),
  V(3, 1, '"Audible" means:', 'able to be heard', ['visible', 'easy to read', 'very fast'], 'Audible means able to be heard. It comes from Latin "audire", to hear. A sound too quiet to hear is inaudible, not audible.'),
  V(4, 1, 'Choose the word closest in meaning to "observe".', 'watch', ['ignore', 'forget', 'join'], 'To observe is to watch or notice something carefully. A scientist observes an experiment by watching exactly what happens, not by ignoring it.'),
  V(5, 1, 'Choose the word opposite in meaning to "scarce".', 'plentiful', ['rare', 'tiny', 'hidden'], 'Scarce means in short supply; plentiful means in large supply.'),
  V(6, 1, 'If someone is "meticulous", they are:', 'very careful', ['careless', 'fast', 'lucky'], 'Meticulous means paying close attention to detail.'),
  V(7, 1, 'Which word does not belong: joyful, happy, cheerful, gloomy?', 'gloomy', ['joyful', 'happy', 'cheerful'], 'The other three describe good moods; gloomy describes a sad mood.'),
  V(8, 1, 'Which word fits: "She gave a ___ explanation that everyone understood."', 'clear', ['vague', 'random', 'late'], 'A clear explanation is easy to follow, like a window you can see through. A vague explanation leaves the listener unsure of the meaning.'),
  V(9, 1, 'The root "bene" means:', 'good', ['bad', 'small', 'life'], 'The Latin root "bene" means well or good, as in benefit.'),
  V(10, 1, 'Pick the best word: "The evidence was ___ enough to convince the jury."', 'compelling', ['confused', 'compiled', 'compliant'], 'Compelling evidence is strong enough to convince.'),
  V(11, 1, 'Choose the word closest in meaning to "rapid".', 'quick', ['slow', 'steady', 'quiet'], 'Rapid means fast or quick. A rapid reply comes back in a moment, while a slow reply takes a long time.'),
  V(12, 1, 'Choose the word opposite in meaning to "ancient".', 'modern', ['old', 'historic', 'aged'], 'Ancient means very old; modern means of the present time.'),

  // Tier 2 — common but precise
  V(13, 2, 'Choose the word closest in meaning to "cautious".', 'careful', ['reckless', 'curious', 'cheerful'], 'Cautious means careful, taking time to avoid risk. A cautious driver slows down in rain; a reckless driver takes chances.'),
  V(14, 2, 'Choose the word opposite in meaning to "transparent".', 'opaque', ['clear', 'fragile', 'shiny'], 'Transparent lets light through; opaque does not.'),
  V(15, 2, '"Fragile" means:', 'easily broken', ['very heavy', 'hard to find', 'slow to move'], 'Fragile things break easily, like thin glass.'),
  V(16, 2, 'Choose the word closest in meaning to "assist".', 'help', ['watch', 'delay', 'argue'], 'To assist is to help. A shop assistant assists customers by answering questions, not by watching from a distance.'),
  V(17, 2, 'Choose the word opposite in meaning to "generous".', 'stingy', ['giving', 'kind', 'wealthy'], 'Generous means willing to give; stingy means unwilling to give.'),
  V(18, 2, 'Which word fits: "The path was so ___ that only one person could walk at a time."', 'narrow', ['wide', 'smooth', 'short'], 'A narrow path is not wide enough for two people side by side.'),
  V(19, 2, 'If a task is "tedious", it is:', 'boring and long', ['dangerous', 'easy and quick', 'unexpected'], 'Tedious means tiresome and dull because it goes on too long.'),
  V(20, 2, '"Reluctant" most nearly means:', 'unwilling', ['excited', 'certain', 'angry'], 'Reluctant means slow or unwilling to do something.'),
  V(21, 2, 'Choose the word closest in meaning to "verify".', 'confirm', ['guess', 'deny', 'repeat'], 'To verify is to check that something is true.'),
  V(22, 2, 'Choose the word opposite in meaning to "abundant".', 'sparse', ['plentiful', 'ample', 'rich'], 'Abundant means plenty; sparse means thin or small in amount.'),
  V(23, 2, '"Prompt" in "a prompt reply" means:', 'quick', ['rude', 'written', 'late'], 'Prompt means quick and without delay. A prompt reply arrives on time; the word does not mean rude or written.'),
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
  V(42, 4, 'Choose the word closest in meaning to "vehement".', 'intensely forceful', ['quietly doubtful', 'carefully neutral', 'mildly amused'], 'Vehement means intensely forceful, showing very strong feeling. A vehement protest is loud and passionate, not quiet or neutral.'),
  V(43, 4, 'Choose the word opposite in meaning to "prolific".', 'unproductive', ['fruitful', 'creative', 'famous'], 'Prolific means producing a great deal; unproductive means producing little.'),
  V(44, 4, '"Latent" most nearly means:', 'present but not yet visible', ['openly obvious', 'likely to be late', 'carefully measured'], 'Latent means existing but hidden or not yet developed.'),
  V(45, 4, 'Which word fits: "The critic called the film ___ because its message was repeated in every scene."', 'redundant', ['radiant', 'resilient', 'reluctant'], 'Redundant means needlessly repeated. A message repeated in every scene adds nothing new, so a critic may call the film redundant. Radiant means bright, resilient means tough, and reluctant means unwilling.'),
  V(46, 4, 'Choose the word closest in meaning to "inadvertent".', 'accidental', ['unavoidable', 'unfriendly', 'incomplete'], 'Inadvertent means accidental, not done on purpose. An inadvertent error happens by oversight; an unavoidable error cannot be prevented.'),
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
  V(58, 5, '"Prosaic" most nearly means:', 'ordinary and unimaginative', ['written in verse', 'extremely emotional', 'carefully planned'], 'Prosaic means ordinary and unimaginative, like a plain report with no spark. It comes from prose, everyday writing, and is the opposite of poetic.'),
  V(59, 5, 'Which word fits: "The report was criticized for being ___ rather than rigorous, since it offered lists but no evidence."', 'superficial', ['empirical', 'tentative', 'colloquial'], 'Superficial work stays on the surface and lacks depth or evidence.'),
  V(60, 5, '"Quiescent" most nearly means:', 'inactive or at rest', ['quickly growing', 'loudly demanding', 'bitterly divided'], 'Quiescent means temporarily quiet or at rest.'),

  // Tier 1 — everyday words (continued)
  V(61, 1, 'Choose the word closest in meaning to "begin".', 'start', ['end', 'pause', 'finish'], 'To begin is to start. A new day begins at sunrise, and a lesson begins with the first page; end and finish mean the opposite.'),
  V(62, 1, 'Choose the word opposite in meaning to "noisy".', 'quiet', ['loud', 'busy', 'rough'], 'Noisy means full of sound; quiet means with little or no sound.'),
  V(63, 1, 'Choose the word closest in meaning to "gather".', 'collect', ['scatter', 'drop', 'sell'], 'To gather is to bring things together or collect them.'),
  V(64, 1, '"Vacant" most nearly means:', 'empty', ['crowded', 'locked', 'dirty'], 'A vacant room or seat is empty and not in use.'),
  V(65, 1, 'Choose the word opposite in meaning to "include".', 'exclude', ['contain', 'add', 'count'], 'To include is to put in; to exclude is to leave out.'),
  V(66, 1, 'Which word fits: "The soup was too ___ to drink, so she waited for it to cool."', 'hot', ['cold', 'sweet', 'thick'], 'Waiting for it to cool shows that the soup was too hot.'),
  V(67, 1, 'The root "mal" means:', 'bad', ['good', 'water', 'many'], 'The Latin root "mal" means bad, as in malice or malfunction.'),
  V(68, 1, 'Choose the word closest in meaning to "repair".', 'fix', ['break', 'clean', 'paint'], 'To repair something is to fix it after damage.'),

  // Tier 2 — common but precise (continued)
  V(69, 2, 'Choose the word closest in meaning to "depart".', 'leave', ['arrive', 'stay', 'enter'], 'To depart is to leave a place. A train departs when it pulls away from the station; arrive and stay mean the opposite.'),
  V(70, 2, 'Choose the word opposite in meaning to "permit".', 'forbid', ['allow', 'request', 'obey'], 'To permit is to allow; to forbid is to order someone not to do it.'),
  V(71, 2, '"Weary" most nearly means:', 'very tired', ['very hungry', 'very angry', 'easily bored'], 'Weary means tired after effort or a long time.'),
  V(72, 2, 'Which word fits: "The map was ___ enough to show every small street."', 'precise', ['vague', 'colourful', 'old'], 'A precise map shows details exactly and clearly.'),
  V(73, 2, 'Choose the word closest in meaning to "construct".', 'build', ['destroy', 'design', 'measure'], 'To construct is to build or put together. Workers construct a bridge from parts, while to destroy means to tear it down.'),
  V(74, 2, '"Inexpensive" most nearly means:', 'cheap', ['worthless', 'valuable', 'complicated'], 'Inexpensive means costing little money. It does not mean poor quality.'),
  V(75, 2, 'Choose the word opposite in meaning to "voluntary".', 'forced', ['optional', 'unpaid', 'willing'], 'A voluntary act is chosen freely; a forced act is not.'),
  V(76, 2, 'Choose the word closest in meaning to "purchase".', 'buy', ['sell', 'rent', 'borrow'], 'To purchase something is to buy it. You purchase a ticket by paying for it; sell and rent mean different actions.'),

  // Tier 3 — academic words (continued)
  V(77, 3, 'Choose the word closest in meaning to "advocate".', 'support', ['oppose', 'mention', 'postpone'], 'To advocate a plan is to speak in favour of it and support it.'),
  V(78, 3, 'Choose the word opposite in meaning to "transient".', 'permanent', ['temporary', 'brief', 'moving'], 'Transient means lasting only a short time; permanent means lasting.'),
  V(79, 3, '"Candid" most nearly means:', 'honest and direct', ['shy and quiet', 'rude and loud', 'cheerful and lively'], 'A candid person speaks honestly and directly, even about hard facts.'),
  V(80, 3, 'Which word fits: "The new evidence was ___ with the witness account, so the police released him."', 'consistent', ['contradictory', 'silent', 'unfamiliar'], '"Consistent with" means it agrees with or matches the other account.'),
  V(81, 3, 'Choose the word closest in meaning to "scrutinize".', 'examine closely', ['overlook quickly', 'summarize briefly', 'approve easily'], 'To scrutinize something is to examine it very closely.'),
  V(82, 3, 'Choose the word opposite in meaning to "obsolete".', 'current', ['outdated', 'rare', 'broken'], 'Obsolete means no longer in use; current means in use now.'),
  V(83, 3, 'Which word fits: "The committee reached a ___ decision; nobody voted against it."', 'unanimous', ['divided', 'hasty', 'private'], 'A unanimous decision has the agreement of every voter.'),
  V(84, 3, 'Which word fits: "The delay was ___ to heavy rain, so it was not the driver\'s fault."', 'attributable', ['acceptable', 'comparable', 'available'], '"Attributable to" means able to be caused by or credited to something.'),

  // Tier 4 — nuanced distinctions (continued)
  V(85, 4, '"Acrimonious" most nearly means:', 'bitter and angry', ['calm and polite', 'cautious and slow', 'dull and boring'], 'An acrimonious debate is full of bitterness and sharp anger.'),
  V(86, 4, 'Choose the word opposite in meaning to "ubiquitous".', 'rare', ['everywhere', 'modern', 'useful'], 'Ubiquitous means present everywhere; rare means found only seldom.'),
  V(87, 4, '"Astute" most nearly means:', 'clever at judging situations', ['generous with money', 'careless about detail', 'eager to talk'], 'An astute person notices what matters and judges situations well.'),
  V(88, 4, 'Which word fits: "The minister\'s answer was ___; it avoided the key point while sounding helpful."', 'evasive', ['emphatic', 'factual', 'reluctant'], 'An evasive answer dodges the real question instead of answering it directly.'),
  V(89, 4, '"Conceded" in "He conceded that his opponent was right" means:', 'admitted', ['denied', 'argued', 'concealed'], 'To concede a point is to admit that it is true.'),
  V(90, 4, 'Choose the word opposite in meaning to "gregarious".', 'unsociable', ['friendly', 'talkative', 'wealthy'], 'Gregarious means enjoying the company of others; unsociable means avoiding it.'),
  V(91, 4, '"Impending" most nearly means:', 'about to happen', ['long overdue', 'almost finished', 'widely feared'], 'Impending describes something, often unwelcome, that is coming soon.'),
  V(92, 4, 'Which word fits: "A ___ remark is one that makes a tense situation less severe."', 'conciliatory', ['confrontational', 'verbose', 'premature'], 'A conciliatory remark is meant to calm anger and reduce conflict.'),

  // Tier 5 — advanced precision (continued)
  V(93, 5, '"Sisyphean" most nearly means:', 'endless and futile', ['extremely risky', 'quietly pleasant', 'carefully organised'], 'Sisyphean describes a task that is endless and achieves nothing, like the myth of Sisyphus.'),
  V(94, 5, '"Panacea" most nearly means:', 'a cure for every problem', ['a rare disease', 'a strong warning', 'a careful plan'], 'A panacea is imagined as a solution to all problems, not one specific cure.'),
  V(95, 5, '"Laconic" most nearly means:', 'using very few words', ['highly emotional', 'deliberately rude', 'richly detailed'], 'A laconic reply is short and uses very few words.'),
  V(96, 5, 'Choose the word opposite in meaning to "impecunious".', 'wealthy', ['penniless', 'generous', 'careful'], 'Impecunious means having little or no money; wealthy means having much.'),
  V(97, 5, '"Truculent" most nearly means:', 'aggressively defiant', ['silently depressed', 'easily amused', 'highly organised'], 'A truculent person is aggressively defiant and eager to fight.'),
  V(98, 5, 'Which word fits: "The proposal was ___; it had fine aims but no practical steps."', 'quixotic', ['meticulous', 'lucrative', 'coherent'], 'Quixotic describes an idealistic plan that is impractical.'),
  V(99, 5, 'Which word fits: "His ___ smile suggested he found the situation grimly funny."', 'wry', ['beaming', 'stern', 'blank'], 'A wry smile shows dry, often grim humour, such as when something is funny and disappointing at once. A beaming smile shows open joy, and a stern look shows disapproval.'),
  V(100, 5, '"Supercilious" most nearly means:', 'arrogant and condescending', ['excessively modest', 'easily distracted', 'deeply superstitious'], 'Supercilious describes someone who looks down on others as inferior.'),
];
