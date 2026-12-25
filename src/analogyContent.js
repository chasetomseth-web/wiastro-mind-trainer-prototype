// Original verbal analogy bank written for WIASTRO Mind Trainer.
// Relationship types: opposite, function, worker, home, object, consequence,
// part-whole, tool, category, degree, cause-effect, product. Levels 1..5.

const A = (n, level, a, b, c, answer, wrong, explanation) => ({ id: `analogy-${n}`, level, a, b, c, answer, wrong, explanation });

export const ANALOGY_BANK = [
  // Tier 1 — obvious relationships
  A(1, 1, 'HOT', 'COLD', 'UP', 'DOWN', ['HIGH', 'TOP', 'OVER'], 'Hot and cold are opposites, so up pairs with down.'),
  A(2, 1, 'PEN', 'WRITE', 'KNIFE', 'CUT', ['SHARP', 'METAL', 'KITCHEN'], 'A pen is a tool used to write; a knife is a tool used to cut.'),
  A(3, 1, 'DOCTOR', 'PATIENT', 'TEACHER', 'STUDENT', ['SCHOOL', 'BOOK', 'LESSON'], 'A doctor works with a patient; a teacher works with a student.'),
  A(4, 1, 'BIRD', 'NEST', 'BEE', 'HIVE', ['FLOWER', 'HONEY', 'STING'], 'A bird lives in a nest; a bee lives in a hive.'),
  A(5, 1, 'BOOK', 'READ', 'SONG', 'SING', ['LOUD', 'MUSIC', 'HEAR'], 'A book is something you read, and a song is something you sing. The link is the action you do with each thing, so SING is the match. LOUD describes volume, not an action.'),
  A(6, 1, 'SUN', 'DAY', 'MOON', 'NIGHT', ['STAR', 'SKY', 'ROUND'], 'The sun marks the day; the moon marks the night.'),
  A(7, 1, 'FISH', 'SWIM', 'BIRD', 'FLY', ['WING', 'SKY', 'EGG'], 'A fish moves by swimming; a bird moves by flying.'),
  A(8, 1, 'WHEEL', 'CAR', 'SAIL', 'BOAT', ['WIND', 'SEA', 'MAST'], 'A wheel is a key part of a car; a sail is a key part of a boat.'),
  A(9, 1, 'LIBRARY', 'BOOKS', 'GALLERY', 'PAINTINGS', ['ARTISTS', 'MUSEUMS', 'FRAMES'], 'A library holds books; a gallery holds paintings.'),
  A(10, 1, 'WINTER', 'SNOW', 'SUMMER', 'SUN', ['SEA', 'HOLIDAY', 'HOT'], 'Winter is linked with snow; summer is linked with sun.'),
  A(11, 1, 'PENCIL', 'DRAW', 'SCISSORS', 'CUT', ['PAPER', 'SHARP', 'GLUE'], 'A pencil is used to draw; scissors are used to cut.'),
  A(12, 1, 'THIRST', 'WATER', 'HUNGER', 'FOOD', ['PLATE', 'EATING', 'COOK'], 'Thirst calls for water; hunger calls for food.'),

  // Tier 2 — function, product, part-whole
  A(13, 2, 'AUTHOR', 'NOVEL', 'COMPOSER', 'SYMPHONY', ['PIANO', 'ORCHESTRA', 'CONCERT'], 'An author creates a novel; a composer creates a symphony.'),
  A(14, 2, 'SEED', 'PLANT', 'EGG', 'BIRD', ['NEST', 'SHELL', 'YOLK'], 'A seed grows into a plant; an egg hatches into a bird.'),
  A(15, 2, 'CLOCK', 'TIME', 'THERMOMETER', 'TEMPERATURE', ['WEATHER', 'HEAT', 'MERCURY'], 'A clock measures time; a thermometer measures temperature.'),
  A(16, 2, 'PILOT', 'PLANE', 'CAPTAIN', 'SHIP', ['SAILOR', 'SEA', 'PORT'], 'A pilot commands a plane; a captain commands a ship.'),
  A(17, 2, 'MELODY', 'MUSIC', 'STEP', 'DANCE', ['FOOT', 'SHOE', 'WALK'], 'A melody is a unit of music; a step is a unit of dance.'),
  A(18, 2, 'BRUSH', 'PAINT', 'NEEDLE', 'SEW', ['THREAD', 'CLOTH', 'SHARP'], 'A brush is used to paint; a needle is used to sew.'),
  A(19, 2, 'FOREST', 'TREES', 'DESERT', 'SAND', ['CACTUS', 'DRY', 'CAMEL'], 'A forest is full of trees; a desert is full of sand.'),
  A(20, 2, 'KEY', 'LOCK', 'PASSWORD', 'ACCOUNT', ['EMAIL', 'SECRET', 'LOGIN'], 'A key opens a lock; a password opens an account.'),
  A(21, 2, 'NOVEL', 'CHAPTER', 'HOUSE', 'ROOM', ['ROOF', 'BRICK', 'HOME'], 'A chapter is a part of a novel; a room is a part of a house.'),
  A(22, 2, 'RAIN', 'UMBRELLA', 'SUN', 'SUNSCREEN', ['SHADE', 'BEACH', 'HOT'], 'An umbrella protects from rain; sunscreen protects from sun.'),
  A(23, 2, 'SILENCE', 'NOISE', 'DARKNESS', 'LIGHT', ['NIGHT', 'SHADOW', 'BLACK'], 'Silence is the absence of noise; darkness is the absence of light.'),
  A(24, 2, 'GLASS', 'FRAGILE', 'IRON', 'STRONG', ['METAL', 'HEAVY', 'RUST'], 'Glass is known for being fragile; iron is known for being strong.'),

  // Tier 3 — degree, category, cause and effect
  A(25, 3, 'DRIZZLE', 'STORM', 'BREEZE', 'GALE', ['WIND', 'AIR', 'CLOUD'], 'A storm is a much stronger drizzle; a gale is a much stronger breeze.'),
  A(26, 3, 'WHISPER', 'SHOUT', 'JOG', 'SPRINT', ['RUN', 'RACE', 'WALK'], 'A shout is a much louder whisper; a sprint is a much faster jog.'),
  A(27, 3, 'WARM', 'SCORCHING', 'COLD', 'FREEZING', ['COOL', 'CHILLY', 'WINTER'], 'Scorching is the extreme of warm; freezing is the extreme of cold.'),
  A(28, 3, 'CARPENTER', 'WOOD', 'POTTER', 'CLAY', ['KILN', 'WHEEL', 'VASE'], 'A carpenter works with wood as a material, and a potter works with clay. The link is the material used, so CLAY fits. A kiln and a wheel are tools the potter uses, not the material itself.'),
  A(29, 3, 'NOVELIST', 'FICTION', 'SCULPTOR', 'STATUE', ['MARBLE', 'CHISEL', 'MUSEUM'], 'A novelist creates fiction; a sculptor creates a statue.'),
  A(30, 3, 'DROUGHT', 'FAMINE', 'FLOOD', 'DESTRUCTION', ['WATER', 'RAIN', 'RIVER'], 'A drought can cause famine; a flood can cause destruction.'),
  A(31, 3, 'SPARK', 'FIRE', 'SEED', 'HARVEST', ['SOIL', 'FARMER', 'GROW'], 'A spark can start a fire; a seed can lead to a harvest.'),
  A(32, 3, 'MISER', 'STINGY', 'GLUTTON', 'GREEDY', ['HUNGRY', 'FOOD', 'FEAST'], 'A miser is known for being stingy; a glutton is known for being greedy with food.'),
  A(33, 3, 'CACTUS', 'ARID', 'LILY', 'WATERY', ['POND', 'SUMMER', 'FRAGRANT'], 'A cactus thrives in arid conditions; a lily thrives in watery conditions.'),
  A(34, 3, 'ARCHITECT', 'BLUEPRINT', 'COMPOSER', 'SCORE', ['ORCHESTRA', 'LYRICS', 'CONCERT'], 'An architect prepares a blueprint; a composer prepares a score.'),
  A(35, 3, 'PAGE', 'BOOK', 'BRICK', 'WALL', ['CEMENT', 'HOUSE', 'ROOF'], 'A page is one unit of a book; a brick is one unit of a wall.'),
  A(36, 3, 'TUTOR', 'GUIDE', 'COACH', 'TRAIN', ['PLAYER', 'MATCH', 'WHISTLE'], 'A tutor guides a learner; a coach trains an athlete.'),

  // Tier 4 — precision, process and less obvious links
  A(37, 4, 'AUDIT', 'ACCOUNTS', 'REHEARSAL', 'PERFORMANCE', ['ACTOR', 'STAGE', 'SCRIPT'], 'An audit checks accounts before they are final; a rehearsal checks a performance before it is public.'),
  A(38, 4, 'FILTER', 'IMPURITY', 'PRUNE', 'BRANCH', ['GARDEN', 'LEAF', 'FRUIT'], 'A filter removes impurity; pruning removes a branch.'),
  A(39, 4, 'CIPHER', 'MESSAGE', 'BLUEPRINT', 'BUILDING', ['PAPER', 'ENGINEER', 'SCALE'], 'A cipher hides a message; a blueprint plans a building.'),
  A(40, 4, 'ANCHOR', 'DRIFT', 'BRAKE', 'ROLL', ['CAR', 'WHEEL', 'ROAD'], 'An anchor prevents a ship from drifting; a brake prevents a vehicle from rolling.'),
  A(41, 4, 'COMPASS', 'DIRECTION', 'METRONOME', 'TEMPO', ['PIANO', 'RHYTHM', 'MUSIC'], 'A compass keeps direction; a metronome keeps tempo.'),
  A(42, 4, 'DILUTE', 'STRENGTH', 'DIM', 'BRIGHTNESS', ['LIGHT', 'LAMP', 'SHADE'], 'To dilute reduces strength; to dim reduces brightness.'),
  A(43, 4, 'CATALYST', 'REACTION', 'CATALOGUE', 'ITEMS', ['STORE', 'PRICE', 'ORDER'], 'A catalyst speeds a reaction; a catalogue lists items.'),
  A(44, 4, 'EPHEMERAL', 'MOMENT', 'ENDURING', 'ERA', ['YEAR', 'CHANGE', 'MEMORY'], 'Ephemeral describes a single moment; enduring describes a long era.'),
  A(45, 4, 'PRELUDE', 'SYMPHONY', 'PROLOGUE', 'PLAY', ['ACTOR', 'STAGE', 'EPILOGUE'], 'A prelude introduces a symphony; a prologue introduces a play.'),
  A(46, 4, 'CARTOGRAPHER', 'MAP', 'CHOREOGRAPHER', 'DANCE', ['DANCER', 'STAGE', 'MUSIC'], 'A cartographer designs a map; a choreographer designs a dance.'),
  A(47, 4, 'TOLERANCE', 'DIFFERENCE', 'RESILIENCE', 'SETBACK', ['FAILURE', 'SUCCESS', 'EFFORT'], 'Tolerance lets someone accept a difference; resilience lets someone recover from a setback.'),
  A(48, 4, 'CAMOUFLAGE', 'DETECTION', 'ENCRYPTION', 'INTERCEPTION', ['PASSWORD', 'NETWORK', 'SECURITY'], 'Camouflage prevents detection; encryption prevents interception.'),

  // Tier 5 — abstract and precise relationships
  A(49, 5, 'SKEPTIC', 'DOUBT', 'ZEALOT', 'CONVICTION', ['ARGUMENT', 'RELIGION', 'DOUBT'], 'A skeptic is known for doubt; a zealot is known for unwavering conviction.'),
  A(50, 5, 'APATHY', 'CONCERN', 'LETHARGY', 'ENERGY', ['REST', 'TIREDNESS', 'ILLNESS'], 'Apathy is the absence of concern; lethargy is the absence of energy.'),
  A(51, 5, 'PLACATE', 'ANGER', 'ALLEVIATE', 'PAIN', ['MEDICINE', 'PATIENT', 'ILLNESS'], 'To placate is to reduce anger; to alleviate is to reduce pain.'),
  A(52, 5, 'PARSIMONIOUS', 'EXTRAVAGANT', 'VERBOSE', 'CONCISE', ['TALKATIVE', 'WORDY', 'BRIEF'], 'Parsimonious is the opposite of extravagant; verbose is the opposite of concise.'),
  A(53, 5, 'EPONYMOUS', 'NAME', 'ANONYMOUS', 'AUTHOR', ['BOOK', 'TITLE', 'FAME'], 'Eponymous means giving one\'s name to something; anonymous means having no known author.'),
  A(54, 5, 'OBDURATE', 'FLEXIBILITY', 'INDOLENT', 'INDUSTRY', ['LAZINESS', 'REST', 'SPEED'], 'Obdurate means refusing to bend, the opposite of flexibility; indolent means avoiding industry.'),
  A(55, 5, 'REDUNDANT', 'NECESSITY', 'EXORBITANT', 'MODERATION', ['PRICE', 'COST', 'EXCESS'], 'Redundant means beyond what is necessary; exorbitant means beyond moderation in price.'),
  A(56, 5, 'ESOTERIC', 'ACCESSIBILITY', 'CURSORY', 'THOROUGHNESS', ['SPEED', 'DEPTH', 'ATTENTION'], 'Esoteric knowledge has low accessibility to most people; a cursory check lacks thoroughness.'),
  A(57, 5, 'CORROBORATE', 'CREDIBILITY', 'REFUTE', 'CLAIM', ['EVIDENCE', 'ARGUMENT', 'WITNESS'], 'To corroborate adds credibility; to refute undermines a claim.'),
  A(58, 5, 'PRECIPITATE', 'CAUTION', 'PROCRASTINATE', 'URGENCY', ['DELAY', 'ACTION', 'HURRY'], 'To precipitate is to act with too little caution; to procrastinate delays despite urgency.'),
  A(59, 5, 'STOIC', 'COMPLAINT', 'GARRULOUS', 'SILENCE', ['SPEECH', 'TALK', 'STORY'], 'A stoic endures without complaint; a garrulous person talks without silence.'),
  A(60, 5, 'MITIGATE', 'SEVERITY', 'EXACERBATE', 'TENSION', ['CALM', 'STRESS', 'CONFLICT'], 'To mitigate reduces severity; to exacerbate increases tension.'),

  // Tier 1 — everyday pairs (items 61–68)
  A(61, 1, 'DAY', 'NIGHT', 'SUMMER', 'WINTER', ['SPRING', 'HEAT', 'JUNE'], 'Day and night are opposites; summer and winter are opposite seasons.'),
  A(62, 1, 'CUP', 'DRINK', 'PLATE', 'EAT', ['FOOD', 'KITCHEN', 'ROUND'], 'A cup is used to drink; a plate is used to eat.'),
  A(63, 1, 'DOG', 'PUPPY', 'CAT', 'KITTEN', ['CUB', 'TAIL', 'WHISKER'], 'A puppy is a baby dog; a kitten is a baby cat.'),
  A(64, 1, 'HEAD', 'HAT', 'HAND', 'GLOVE', ['FINGER', 'ARM', 'COAT'], 'A hat is worn on the head; a glove is worn on the hand.'),
  A(65, 1, 'ICE', 'COLD', 'FIRE', 'HOT', ['FLAME', 'BURN', 'WARM'], 'Ice has the quality of being cold, and fire has the quality of being hot. The link is a defining quality, so HOT fits best. FLAME is a part of fire and BURN is an action.'),
  A(66, 1, 'ONE', 'TWO', 'THREE', 'FOUR', ['FIVE', 'SIX', 'TEN'], 'Two follows one in counting; four follows three.'),
  A(67, 1, 'EYE', 'SEE', 'EAR', 'HEAR', ['SOUND', 'NOSE', 'MOUTH'], 'You see with your eyes and hear with your ears.'),
  A(68, 1, 'PAINTING', 'PAINTER', 'SONG', 'SINGER', ['MUSIC', 'GUITAR', 'STAGE'], 'A painter makes a painting; a singer makes a song.'),

  // Tier 2 — function, product and part-whole (items 69–76)
  A(69, 2, 'FARMER', 'CROP', 'FISHER', 'CATCH', ['BOAT', 'NET', 'RIVER'], 'A farmer brings in a crop; a fisher brings in a catch.'),
  A(70, 2, 'CHAPTER', 'BOOK', 'EPISODE', 'SERIES', ['ACTOR', 'CAMERA', 'SCREEN'], 'A chapter is one part of a book; an episode is one part of a series.'),
  A(71, 2, 'SUGAR', 'SWEET', 'LEMON', 'SOUR', ['YELLOW', 'FRUIT', 'JUICE'], 'Sugar has a sweet taste; a lemon has a sour taste.'),
  A(72, 2, 'THERMOSTAT', 'TEMPERATURE', 'BAROMETER', 'PRESSURE', ['WEATHER', 'RAIN', 'STORM'], 'A thermostat measures or controls temperature; a barometer measures air pressure.'),
  A(73, 2, 'WOOL', 'SWEATER', 'CLAY', 'POT', ['KILN', 'SOIL', 'WHEEL'], 'Wool is made into a sweater; clay is made into a pot.'),
  A(74, 2, 'SMILE', 'HAPPINESS', 'TEARS', 'SADNESS', ['EYES', 'WATER', 'LAUGHTER'], 'A smile is a sign of happiness, and tears are a sign of sadness. The link is that an outward sign shows an inner feeling, so SADNESS fits. EYES and WATER are body parts or substances, not feelings.'),
  A(75, 2, 'DIRECTOR', 'ACTOR', 'CONDUCTOR', 'MUSICIAN', ['ORCHESTRA', 'SYMPHONY', 'AUDIENCE'], 'A director guides an actor; a conductor guides a musician.'),
  A(76, 2, 'GIVE', 'TAKE', 'BUY', 'SELL', ['MONEY', 'SHOP', 'TRADE'], 'Give and take are a matched pair of opposite actions; buy and sell are a matched pair too.'),

  // Tier 3 — degree, category and cause (items 77–84)
  A(77, 3, 'MURMUR', 'ROAR', 'TRICKLE', 'FLOOD', ['STREAM', 'DROP', 'RAIN'], 'A roar is a much stronger murmur; a flood is a much stronger trickle.'),
  A(78, 3, 'ANNOYED', 'FURIOUS', 'PLEASED', 'DELIGHTED', ['ANGRY', 'CONTENT', 'CALM'], 'Furious is the extreme of annoyed; delighted is the extreme of pleased.'),
  A(79, 3, 'BEE', 'SWARM', 'WOLF', 'PACK', ['FOREST', 'HUNT', 'HOWL'], 'A group of bees is a swarm; a group of wolves is a pack.'),
  A(80, 3, 'DROUGHT', 'CROP FAILURE', 'FLOOD', 'PROPERTY DAMAGE', ['WATER', 'RAIN', 'RIVER'], 'A drought can cause crop failure; a flood can cause property damage.'),
  A(81, 3, 'NOVICE', 'EXPERT', 'AMATEUR', 'PROFESSIONAL', ['BEGINNER', 'STUDENT', 'HOBBY'], 'A novice is at the start of a field and an expert is at the top; an amateur is at the start and a professional is at the top.'),
  A(82, 3, 'PEDOMETER', 'STEPS', 'SPEEDOMETER', 'SPEED', ['CAR', 'DISTANCE', 'PETROL'], 'A pedometer measures steps; a speedometer measures speed.'),
  A(83, 3, 'MEMBER', 'TEAM', 'ACTOR', 'CAST', ['PLAY', 'STAGE', 'SCRIPT'], 'A member is one person in a team; an actor is one person in a cast.'),
  A(84, 3, 'SPRINT', 'FATIGUE', 'STUDY', 'KNOWLEDGE', ['BOOK', 'EXAM', 'SCHOOL'], 'A sprint can cause fatigue; study can lead to knowledge.'),

  // Tier 4 — precision, process and less obvious links (items 85–92)
  A(85, 4, 'EDITOR', 'MANUSCRIPT', 'CURATOR', 'EXHIBITION', ['MUSEUM', 'PAINTING', 'TICKET'], 'An editor prepares a manuscript; a curator prepares an exhibition.'),
  A(86, 4, 'DAM', 'FLOOD', 'VACCINE', 'INFECTION', ['NEEDLE', 'HOSPITAL', 'PATIENT'], 'A dam prevents a flood; a vaccine prevents an infection.'),
  A(87, 4, 'ARID', 'MOISTURE', 'BARREN', 'FERTILITY', ['DESERT', 'SOIL', 'GROWTH'], 'Arid land lacks moisture; barren land lacks fertility.'),
  A(88, 4, 'SYNOPSIS', 'PLOT', 'ABSTRACT', 'ARTICLE', ['TITLE', 'AUTHOR', 'PAGE'], 'A synopsis gives the plot in brief; an abstract gives an article in brief.'),
  A(89, 4, 'ENTOMOLOGIST', 'INSECTS', 'ORNITHOLOGIST', 'BIRDS', ['CAGES', 'FEATHERS', 'NESTS'], 'An entomologist studies insects; an ornithologist studies birds.'),
  A(90, 4, 'DETOUR', 'DIRECT ROUTE', 'DIGRESSION', 'MAIN ARGUMENT', ['SPEECH', 'SENTENCE', 'TOPIC'], 'A detour turns away from a direct route; a digression turns away from the main argument.'),
  A(91, 4, 'SCARCITY', 'PRICE RISE', 'GLUT', 'PRICE FALL', ['SHORTAGE', 'DEMAND', 'PROFIT'], 'Scarcity tends to push prices up; a glut tends to push prices down.'),
  A(92, 4, 'SHROUD', 'VIEW', 'MASK', 'IDENTITY', ['MIRROR', 'WINDOW', 'LIGHT'], 'A shroud hides something from view; a mask hides a person or their identity.'),

  // Tier 5 — abstract and precise relationships (items 93–100)
  A(93, 5, 'AUGMENT', 'SIZE', 'AMPLIFY', 'VOLUME', ['REDUCE', 'SIGNAL', 'SOUND'], 'To augment is to increase size; to amplify is to increase volume.'),
  A(94, 5, 'DORMANT', 'ACTIVITY', 'INERT', 'MOVEMENT', ['SLEEP', 'REST', 'STILLNESS'], 'Dormant describes a lack of activity; inert describes a lack of movement.'),
  A(95, 5, 'EPHEMERAL', 'PERMANENCE', 'TENTATIVE', 'CERTAINTY', ['PLAN', 'DECISION', 'PROVISIONAL'], 'Ephemeral means lacking permanence; tentative means lacking certainty.'),
  A(96, 5, 'LACONIC', 'WORDS', 'FRUGAL', 'MONEY', ['SPEECH', 'WEALTH', 'CHEAP'], 'Laconic speech uses very few words; frugal spending uses very little money.'),
  A(97, 5, 'OBFUSCATE', 'CLARITY', 'PREVARICATE', 'TRUTH', ['SPEECH', 'STORY', 'ANSWER'], 'To obfuscate removes clarity; to prevaricate avoids the truth.'),
  A(98, 5, 'PROFLIGATE', 'THRIFT', 'PUSILLANIMOUS', 'COURAGE', ['MONEY', 'FEAR', 'SPENDING'], 'Profligate means wasteful and is the opposite of thrift; pusillanimous means timid and is the opposite of courage.'),
  A(99, 5, 'TAUTOLOGY', 'INFORMATION', 'PLATITUDE', 'INSIGHT', ['TRUTH', 'SPEECH', 'SENTENCE'], 'A tautology repeats its own meaning and gives no information; a platitude is a dull remark that gives no insight.'),
  A(100, 5, 'EXTOL', 'PRAISE', 'VILIFY', 'ABUSE', ['BLAME', 'IGNORE', 'CRITICISE'], 'To extol is to praise strongly; to vilify is to abuse strongly.'),
];
