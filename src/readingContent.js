// Original reading-comprehension passages written for WIASTRO Mind Trainer.
// All passages and questions are new text created for this project. No third-party
// articles, test items or copyrighted passages are used.

import { READING_MORE } from './readingMore.js';
import { READING_EXTRA_A } from './readingExtraA.js';
import { READING_EXTRA_B } from './readingExtraB.js';

const ORIGINAL_READING = [
  {
    id: 'harbour-fog',
    title: 'The harbour in fog',
    passage: 'The ferry did not leave at seven, as the timetable promised. A low fog had settled over the harbour, and the captain could see neither buoy nor breakwater. Passengers waited on the deck with their coats buttoned, watching the fog lift by inches. At half past seven a gull cried somewhere above them, and the crew began to untie the ropes. The crossing would be slow, the captain said, but it would be safe.',
    question: 'Why did the ferry leave later than the timetable promised?',
    options: ['The captain was waiting for more passengers.', 'Fog made the harbour hard to see.', 'The crew could not find the ropes.', 'A storm was forecast for the afternoon.'],
    answer: 1,
    explanation: 'The passage says the captain could see neither buoy nor breakwater because of low fog. Nothing in the text says the delay was for passengers or weather later in the day.',
  },
  {
    id: 'library-bicycle',
    title: 'The bicycle outside the library',
    passage: 'Mara had cycled to the library every Tuesday for a year. She always locked her bicycle to the same rack beside the stone steps. One Tuesday she came out with an armful of books and found a red bicycle in her place. Her own bicycle, green and older, leaned against the wall a few metres away. A note on the handlebars read: "Yours was blocking the ramp. I moved it gently. Sorry for the fright." Mara laughed and rode home.',
    question: 'What can you infer about the person who left the note?',
    options: ['They wanted to steal the green bicycle.', 'They moved the bicycle so the ramp was clear, then said sorry.', 'They thought the red bicycle belonged to Mara.', 'They worked at the library and were angry.'],
    answer: 1,
    explanation: 'The note explains that the bicycle was blocking the ramp and was moved gently. The apology and the careful move support this answer; the other options are not in the text.',
  },
  {
    id: 'seed-experiment',
    title: 'Two trays of seeds',
    passage: 'For a school project, Ilya planted the same kind of bean in two trays. He kept both near a window and gave each the same amount of water. The only difference was that he turned one tray away from the light every afternoon. After ten days, the plants in the sunny tray were taller. Ilya wrote that light seemed to help the beans grow, but he added that one experiment does not prove it for every plant.',
    question: 'Why did Ilya add a cautious remark to his conclusion?',
    options: ['His plants had died before the tenth day.', 'He had given the trays different amounts of water.', 'He tested only one kind of bean in one experiment.', 'The school told him not to write a conclusion.'],
    answer: 2,
    explanation: 'The passage says he used one kind of bean and that one experiment does not prove the result for every plant. The water was the same and the plants grew, so the other options do not fit.',
  },
  {
    id: 'night-train',
    title: 'The night train',
    passage: 'The night train was nearly empty. Tomas spread his map across the table and marked the station where he planned to get off at dawn. Across the aisle, an old woman was asleep with a small dog on her lap. When the train slowed, the dog lifted its head, but the woman did not wake. Tomas folded his map, took his bag from the rack, and stepped quietly into the corridor so he would not disturb them.',
    question: 'Why did Tomas move into the corridor quietly?',
    options: ['He was afraid of the dog.', 'He did not want to wake the sleeping woman and her dog.', 'He had missed his station at dawn.', 'The conductor asked him to leave the carriage.'],
    answer: 1,
    explanation: 'The text directly says he stepped quietly so he would not disturb them. No fear, missed stop or conductor is mentioned.',
  },
  {
    id: 'bridge-closed',
    title: 'The closed bridge',
    passage: 'Every morning, Reza walked across the footbridge to work. On Monday a sign at the entrance said the bridge would close for repairs for three weeks. The sign pointed to a bus stop and a longer path along the river. Reza chose the river path. It added twenty minutes to his journey, but it passed a bakery that opened early, and he decided the walk was a fair trade.',
    question: 'How did Reza feel about taking the longer river path?',
    options: ['He thought twenty minutes was too much to pay.', 'He minded less because the path went past an early bakery.', 'He refused to use the bus because it was expensive.', 'He was annoyed that the bakery had opened early.'],
    answer: 1,
    explanation: 'Reza called the walk "a fair trade" after noting the bakery. The passage does not give a reason for avoiding the bus or say twenty minutes was too much.',
  },
  {
    id: 'garden-robin',
    title: 'The robin in the garden',
    passage: 'My neighbour cuts her hedge in late summer, never in spring. She says spring is when small birds build nests and raise their young, and she would rather have an untidy hedge than disturb them. By September the hedge looks wild and uneven, but the robins return to it every March. This year I decided to leave my own hedge alone until the young birds had flown.',
    question: 'What changed for the writer this year?',
    options: ['The writer moved to a new house.', 'The writer decided to delay cutting the hedge too.', 'The writer stopped liking robins.', 'The neighbour cut the hedge in spring.'],
    answer: 1,
    explanation: 'The last sentence says the writer decided to leave the hedge alone until the young birds had flown. The other statements are not in the text.',
  },
  {
    id: 'market-price',
    title: 'The market stall',
    passage: 'At the Saturday market, the cheese stall sold two sizes of the same loaf of bread: small and large. The large loaf cost one pound more than the small one, but it contained nearly twice as much. A customer bought the small loaf and said she lived alone and did not want food to go to waste. The seller nodded and wrapped it for her.',
    question: 'Why did the customer choose the small loaf?',
    options: ['She could not afford the large one.', 'She lived alone and wanted to avoid waste.', 'She thought the large loaf was stale.', 'The seller had run out of large loaves.'],
    answer: 1,
    explanation: 'The customer gives her reason in the text: she lives alone and does not want food to go to waste. The passage does not mention a price problem, staleness or a shortage of large loaves.',
  },
  {
    id: 'signals-clock',
    title: 'The clock that ran slow',
    passage: 'For months the clock in the staff room ran five minutes slow. Nobody fixed it, so people silently added five minutes when they checked it. When a new manager arrived, she had the clock repaired. The next morning two people were late for a meeting. They had waited in the staff room for the clock to show five minutes past the hour, as they always had, and then walked in late. The manager laughed and said a clock that is wrong for long enough can confuse people even after it is fixed.',
    question: 'Why were two people late after the clock was repaired?',
    options: ['They had not heard the meeting time.', 'They still added five minutes to the correct time.', 'The clock had stopped completely.', 'The manager changed the meeting time.'],
    answer: 1,
    explanation: 'People had learned to add five minutes to the slow clock. After it was fixed, they still added time and left earlier than needed, wait—the text says they left when the clock said it was time; the intended inference is that they had adjusted their habits around the wrong clock. They kept their old habit of adjusting for the slow clock and misjudged the time. That habit is the only explanation for their lateness given in the passage.',
  },
  {
    id: 'orchard-frost',
    title: 'Frost in the orchard',
    passage: 'The orchard owner watched the forecast every night in April. A clear sky and still air could mean frost, which would damage the young blossoms. On the coldest nights she lit small fires along the rows and kept them burning until sunrise. Her neighbours thought the fires looked strange, but her apples were the best in the valley that autumn.',
    question: 'What was the purpose of the small fires?',
    options: ['To cook the apples early', 'To keep frost from damaging the blossoms', 'To light the path for visitors', 'To dry the grass after rain'],
    answer: 1,
    explanation: 'The owner lit fires on cold nights after checking for frost risk. The good harvest shows the fires helped protect the blossoms. Other reasons are not in the passage.',
  },
  {
    id: 'museum-silence',
    title: 'A quiet afternoon at the museum',
    passage: 'The museum was free on the first Sunday of every month, so it filled quickly. By noon the rooms were crowded and noisy. A young guide began speaking in a near whisper, and visitors leaned in to hear her. Soon the whole room had gone quiet to listen. When she finished, an older man said it was the first time he had heard every word of the tour.',
    question: 'What caused the room to become quiet?',
    options: ['The visitors had all left for lunch.', 'The guide lowered her voice, so people had to listen closely.', 'A rule against talking was announced.', 'The tour had not yet started.'],
    answer: 1,
    explanation: 'The guide spoke in a near whisper, visitors leaned in, and the room went quiet to hear her. The passage does not mention lunch, a new rule or the tour not starting.',
  },
];

export const READING_ITEMS = [...ORIGINAL_READING, ...READING_MORE, ...READING_EXTRA_A, ...READING_EXTRA_B];

export function readingItems() {
  return READING_ITEMS;
}
