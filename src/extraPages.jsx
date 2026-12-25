import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useApp } from './store.jsx';
import { SKILLS, SKILL_MAP, GAME_MAP, ARTICLES } from './data.js';
import { ENGINES, START_LEVEL, SESSION_TRIALS, shuffle } from './games.jsx';
import { api } from './api.js';
import { FREE_FEATURES, PREMIUM_FEATURES, FREE_MAX_SESSION_MINUTES, PREMIUM_MAX_SESSION_MINUTES } from './entitlements.js';

/* Setup (/welcome), the fit test, the three timed tests, the report, personalize and premium use the live copy.
   Plan and reset pages still use wording written by us. */

function Head({ kicker, title, sub }) {
  return (
    <div className="pagehead">
      {kicker && <div className="kicker">{kicker}</div>}
      <h1>{title}</h1>
      {sub && <p className="lead">{sub}</p>}
    </div>
  );
}
const pct = (x) => Math.round((x || 0) * 100) + '%';

/* ================= /welcome — 10-step setup ================= */
const SETUP_STEPS = 10;
const GOALS = [
  'Keep my mind active and challenged',
  'Improve reasoning',
  'Improve memory',
  'Improve cognition overall',
  'Improve processing speed',
  'Improve attention and concentration',
  'Improve mental flexibility',
  'Improve problem-solving',
  'Improve language and verbal fluency',
];
const GOAL_SKILL = {
  'Improve reasoning': 'logical-reasoning',
  'Improve memory': 'working-memory',
  'Improve processing speed': 'thinking-speed',
  'Improve attention and concentration': 'attention',
  'Improve mental flexibility': 'mental-flexibility',
  'Improve problem-solving': 'problem-solving',
  'Improve language and verbal fluency': 'verbal-intelligence',
};
const TZ_OPTIONS = [
  'Pacific — Los Angeles', 'Mountain — Denver', 'Central — Chicago', 'Eastern — New York',
  'Alaska — Anchorage', 'Hawaii — Honolulu', 'UK — London', 'Central Europe — Paris',
  'Eastern Europe — Athens', 'India — Kolkata', 'Singapore', 'Japan — Tokyo',
  'Australia — Sydney', 'New Zealand — Auckland', 'UTC',
];
function detectTimezone() {
  let iana = '';
  try { iana = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch (e) { /* ignore */ }
  if (/^America\/(Los_Angeles|Vancouver|Tijuana)/.test(iana)) return 'Pacific — Los Angeles';
  if (/^America\/(Denver|Phoenix|Edmonton|Boise)/.test(iana)) return 'Mountain — Denver';
  if (/^America\/(Chicago|Winnipeg|Mexico_City|Guatemala|Costa_Rica)/.test(iana)) return 'Central — Chicago';
  if (/^America\/(New_York|Toronto|Detroit|Bogota|Lima|Santiago|Halifax|Panama)/.test(iana)) return 'Eastern — New York';
  if (/^America\/(Anchorage|Nome)/.test(iana)) return 'Alaska — Anchorage';
  if (iana === 'Pacific/Honolulu') return 'Hawaii — Honolulu';
  if (/^(Europe\/(London|Dublin|Lisbon)|Atlantic\/)/.test(iana)) return 'UK — London';
  if (/^Europe\/(Paris|Berlin|Madrid|Rome|Amsterdam|Brussels|Vienna|Prague|Warsaw|Stockholm|Oslo|Copenhagen|Zurich|Budapest)/.test(iana)) return 'Central Europe — Paris';
  if (/^Europe\/(Athens|Helsinki|Bucharest|Kyiv|Riga|Sofia|Tallinn|Vilnius)/.test(iana)) return 'Eastern Europe — Athens';
  if (/^Asia\/(Kolkata|Calcutta)/.test(iana)) return 'India — Kolkata';
  if (iana === 'Asia/Singapore') return 'Singapore';
  if (iana === 'Asia/Tokyo') return 'Japan — Tokyo';
  if (iana === 'Pacific/Auckland') return 'New Zealand — Auckland';
  if (/^Australia\//.test(iana)) return 'Australia — Sydney';
  return 'UTC';
}
const TZ_DETECTED = detectTimezone();
const FREQ_ANSWERS = ['Never', '1-2 times during the month', '1-2 times per week', 'Several times per week', 'Almost every day'];
const AGREE_ANSWERS = ['Strongly disagree', 'Disagree', 'Neither agree nor disagree', 'Agree', 'Strongly agree'];
const ASSESSMENT = [
  { key: 'q1', text: 'I misplace items (keys, glasses, wallet, etc.) around the house.', options: FREQ_ANSWERS },
  { key: 'q2', text: 'I lose track of details while reading and need to go back and reread sections.', options: FREQ_ANSWERS },
  { key: 'q3', text: 'I find myself losing concentration during a conversation.', options: FREQ_ANSWERS },
  { key: 'q4', text: 'Some days my thinking feels foggy or sluggish for no clear reason.', options: FREQ_ANSWERS },
  { key: 'q5', text: 'In the last week, my ability to concentrate was good.', options: AGREE_ANSWERS },
];
const GENDER_OPTIONS = ['Male', 'Female', 'Non-binary', 'Prefer not to say'];
const EDUCATION_OPTIONS = ['Some high school', 'High school', 'Some college', 'Associate degree', 'College degree (BA/BS)', "Master's degree", 'Professional degree', 'PhD', 'Other', 'Prefer not to say'];
const SOURCE_OPTIONS = ['Doctor or Healthcare Provider', 'Friend or Family', 'App Store', 'Play Store', 'Social media', 'Search engine', 'Other'];
const START_CHOICES = [
  { id: 'new', label: 'New', level: 1 },
  { id: 'occasional', label: 'Occasional', level: 3 },
  { id: 'regular', label: 'Regular', level: 5 },
  { id: 'challenge', label: 'Challenge', level: 8 },
];
function ageFromBirthdate(value) {
  if (!value) return null;
  const b = new Date(value + 'T00:00:00');
  if (Number.isNaN(b.getTime())) return null;
  const now = new Date();
  let age = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) age -= 1;
  return age >= 0 && age < 130 ? age : null;
}

export function WelcomePage() {
  const { user, data, updateSettings, setFocus, saveSetup } = useApp();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    birthdate: '',
    name: user?.name || '',
    timezone: '',
    goals: [],
    dailyGoal: 20,
    roundLength: 8,
    q1: null, q2: null, q3: null, q4: null, q5: null,
    gender: '',
    education: '',
    source: '',
    startChoice: '',
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const toggleGoal = (g) => setForm((f) => ({ ...f, goals: f.goals.includes(g) ? f.goals.filter((x) => x !== g) : [...f.goals, g] }));
  const age = ageFromBirthdate(form.birthdate);
  const tzList = [TZ_DETECTED, ...TZ_OPTIONS.filter((z) => z !== TZ_DETECTED)];

  const finish = () => {
    updateSettings({ dailyGoal: form.dailyGoal, sessionLength: form.roundLength });
    setFocus(form.goals.map((g) => GOAL_SKILL[g]).filter(Boolean).slice(0, 4));
    // Q1-Q4 get worse as the index goes up; Q5 is reversed, so a higher index is better.
    const assessmentScore = [form.q1, form.q2, form.q3, form.q4].reduce((a, v) => a + (v == null ? 0 : v), 0)
      + (form.q5 == null ? 0 : 4 - form.q5);
    const choice = START_CHOICES.find((c) => c.id === form.startChoice) || null;
    saveSetup({
      done: true,
      name: (form.name || user?.name || '').trim(),
      birthdate: form.birthdate,
      timezone: form.timezone || TZ_DETECTED,
      goals: form.goals,
      assessmentScore,
      dailyGoal: form.dailyGoal,
      roundLength: form.roundLength,
      gender: form.gender,
      education: form.education,
      source: form.source,
      startChoice: choice ? choice.id : null,
      startLevel: choice ? choice.level : null,
      finished: new Date().toISOString(),
    });
    nav('/app');
  };
  const next = () => { if (step < SETUP_STEPS - 1) setStep(step + 1); else finish(); };
  const back = () => setStep((s) => Math.max(0, s - 1));

  return (
    <div className="page setupflow">
      <div className="card">
        <div className="row between wrap"><span className="pill">Step {step + 1} of {SETUP_STEPS}</span><span className="muted small">{Math.round(((step + 1) / SETUP_STEPS) * 100)}% complete</span></div>
        <div className="bar" style={{ margin: '10px 0 18px' }}><div className="barfill" style={{ width: Math.round(((step + 1) / SETUP_STEPS) * 100) + '%' }} /></div>

        {step === 0 && (
          <>
            <h2>When were you born?</h2>
            <p className="muted">This step is optional. Your birthdate is saved with your profile and is never shown to anyone else. The setup questions below set your starting level; age does not change your scores.</p>
            <label className="field"><span>Date of birth (optional)</span><input type="date" value={form.birthdate} onChange={(e) => set({ birthdate: e.target.value })} placeholder="Choose your date of birth" aria-label="Date of birth" /></label>
            <p className="muted small">Skip it if you prefer. You can continue with Next.</p>
            {age !== null && <p className="pill">That makes you {age} years old.</p>}
          </>
        )}

        {step === 1 && (
          <>
            <h2>What should we call you?</h2>
            <p className="muted">Your coach greets you by name, and it is how you will appear on challenge boards.</p>
            <label className="field"><span>Your name</span><input value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="e.g. Alex" /></label>
          </>
        )}

        {step === 2 && (
          <>
            <h2>Where are you training from?</h2>
            <p className="muted">Every time and date in the app is shown in your own zone. We guessed from this device, so change it if we got it wrong.</p>
            <label className="field">
              <span>Your time zone</span>
              <select value={form.timezone} onChange={(e) => set({ timezone: e.target.value })}>
                {!form.timezone && <option value="">Choose your time zone</option>}
                {tzList.map((z) => <option key={z} value={z}>{z === TZ_DETECTED ? `${z} — detected on this device` : z}</option>)}
              </select>
            </label>
            <p className="muted small">Times, streaks and your daily reset all follow this zone. We read it from your device, so change it only if it is wrong.</p>
            {form.timezone && <p className="muted small">Using {form.timezone} — tap to change</p>}
          </>
        )}

        {step === 3 && (
          <>
            <h2>Welcome</h2>
            <p className="muted">Let's build a personalized plan to help you improve cognition so you can think sharper over time.</p>
            <ol className="howlist">
              <li><b>Your Goals</b> — Tell us what you want to work on, so your training leans that way from the first session.</li>
              <li><b>A Quick Self-Assessment</b> — Five short questions about everyday focus and memory. They shape your plan but are not a diagnosis.</li>
              <li><b>Your Brain Performance Baseline</b> — Three short games set the starting point we measure your progress against.</li>
            </ol>
          </>
        )}

        {step === 4 && (
          <>
            <h2>What would you like to improve?</h2>
            <p className="muted">Select all that apply. Your workouts, challenges and coach lean this way, and you can change it any time in Settings.</p>
            <div className="chips">
              {GOALS.map((g) => (
                <button type="button" key={g} className={'chip' + (form.goals.includes(g) ? ' on' : '')} onClick={() => toggleGoal(g)}>{g}</button>
              ))}
            </div>
            <label className="field">
              <span>Minutes per day: <b>{form.dailyGoal} minutes</b> (5 to 120)</span>
              <input type="range" min="5" max="120" step="5" value={form.dailyGoal} onChange={(e) => set({ dailyGoal: Number(e.target.value) })} />
              <em className="muted small">Your daily training target</em>
            </label>
            <label className="field">
              <span>Minutes per round: <b>{form.roundLength} minutes</b> (3 to 30)</span>
              <input type="range" min="3" max="30" step="1" value={form.roundLength} onChange={(e) => set({ roundLength: Number(e.target.value) })} />
              <em className="muted small">How long one drill block lasts</em>
            </label>
          </>
        )}

        {step === 5 && (
          <>
            <h2>A quick self-assessment</h2>
            <p className="muted">Take a moment to reflect on your everyday cognitive habits. These answers describe how things feel day to day, and they help shape your plan. They are not a diagnosis.</p>
            {ASSESSMENT.map((q) => (
              <div key={q.key} style={{ marginBottom: 14 }}>
                <h3 style={{ marginBottom: 6 }}>{q.text}</h3>
                <div className="chips">
                  {q.options.map((o, i) => (
                    <button type="button" key={o} className={'chip' + (form[q.key] === i ? ' on' : '')} onClick={() => set({ [q.key]: i })}>{o}</button>
                  ))}
                </div>
              </div>
            ))}
          </>
        )}

        {step === 6 && (
          <>
            <h2>You're in the right place.</h2>
            <p className="muted">Cognitive training is practice. Just as physical exercise builds strength through repeated effort, mental exercise asks a specific skill to work harder than it usually would, then lets it adapt.</p>
            <h3>Consistent practice beats long sessions</h3>
            <p className="muted">The gains people report are strongest in the skills they actually practice, and they build from regular short sessions rather than occasional long ones. Fifteen minutes you repeat is worth more than an hour you do once.</p>
            <h3>Measured progress is easier to trust</h3>
            <p className="muted">That is why we start with a baseline before training you, then record every session so you can see change over weeks instead of guessing from day to day.</p>
            <div className="notice"><b>What we do not claim</b><p style={{ margin: '6px 0 0' }}>Brain training is not a treatment for any medical condition. No game here can promise a specific gain in intelligence, and none of them prevent cognitive decline. What Wiastro offers is structured practice, honest measurement and a clear record of your own progress.</p></div>
          </>
        )}

        {step === 7 && (
          <>
            <h2>Attention and cognitive health</h2>
            <p className="muted">Attention is the gateway skill: what you notice, hold in mind and work with all depends on it. It also moves around more than most people expect.</p>
            <h3>Your attention varies day to day</h3>
            <p className="muted">Sleep, stress, mood, medication and how much you have already done that day all shift how well you concentrate. One score on one day says very little, which is why we compare each session with your own history rather than with a single number.</p>
            <h3>Prescription therapeutics are a different thing</h3>
            <p className="muted">Prescription digital therapeutics are regulated medical products, cleared for a named condition and available only on prescription. Wiastro is not one of them, is not cleared by any regulator as a treatment, and cannot diagnose attention deficit hyperactivity disorder or any other condition.</p>
            <div className="notice"><b>If something worries you</b><p style={{ margin: '6px 0 0' }}>If you are concerned about your attention, memory or thinking, speak with a qualified clinician. Wiastro is a training and measurement tool, and it is not a substitute for medical advice.</p></div>
          </>
        )}

        {step === 8 && (
          <>
            <h2>Now, a bit about you.</h2>
            <p className="muted">Cognitive performance varies with age, background and experience, so these details help us put your scores in the right context. Answer only what you are comfortable sharing.</p>
            <div style={{ marginBottom: 14 }}>
              <h3 style={{ marginBottom: 6 }}>First, what is your gender?</h3>
              <div className="chips">
                {GENDER_OPTIONS.map((o) => <button type="button" key={o} className={'chip' + (form.gender === o ? ' on' : '')} onClick={() => set({ gender: o })}>{o}</button>)}
              </div>
            </div>
            <div style={{ marginBottom: 14 }}>
              <h3 style={{ marginBottom: 6 }}>What's the highest level of education you've completed?</h3>
              <div className="chips">
                {EDUCATION_OPTIONS.map((o) => <button type="button" key={o} className={'chip' + (form.education === o ? ' on' : '')} onClick={() => set({ education: o })}>{o}</button>)}
              </div>
            </div>
            <div style={{ marginBottom: 14 }}>
              <h3 style={{ marginBottom: 6 }}>How did you hear about Wiastro?</h3>
              <div className="chips">
                {SOURCE_OPTIONS.map((o) => <button type="button" key={o} className={'chip' + (form.source === o ? ' on' : '')} onClick={() => set({ source: o })}>{o}</button>)}
              </div>
            </div>
          </>
        )}

        {step === 9 && (
          <>
            <h2>Where are you starting from?</h2>
            <p className="muted">This sets how hard your first round feels. Every drill adapts as you play, so nothing here is locked in.</p>
            <div className="optionlist">
              {START_CHOICES.map((c) => (
                <button type="button" key={c.id} className={'optionbtn wide' + (form.startChoice === c.id ? ' good' : '')} onClick={() => set({ startChoice: c.id })}>
                  {c.label} · Level {c.level}
                </button>
              ))}
            </div>
          </>
        )}

        <div className="row between wrap" style={{ marginTop: 18 }}>
          <button className="btn ghost" onClick={back} disabled={step === 0}>← Back</button>
          <div className="row gap wrap">
            {(step === 8 || step === 9) && <button className="btn ghost" type="button" onClick={finish}>Skip remaining questions</button>}
            <button className="btn primary" onClick={next}>{step === SETUP_STEPS - 1 ? 'Finish setup' : 'Next →'}</button>
          </div>
        </div>
        {(step === 8 || step === 9) && <p className="muted small" style={{ marginTop: 8 }}>These last questions are optional. Skip them and your plan still works from your goals and first sessions; you can change your starting level later in Personalize.</p>}
      </div>
    </div>
  );
}

/* ================= /plan — full daily plan ================= */
export function PlanPage() {
  const { data, derived } = useApp();
  const { plan } = derived;
  const pathOf = (item) => (item.type === 'learn' ? `/app/learn/${item.courseId}` : `/app/games/${item.slug}`);
  return (
    <div className="page">
      <Head kicker="DAILY PLAN" title="Today's plan" sub="Six items: five drills and one lesson. The coach orders them from your numbers. Finishing all six closes the day." />
      <div className="card">
        <div className="row between wrap"><span className="pill">{plan.doneCount} of {plan.items.length} done</span><span className="muted small">about {plan.totalMinutes} min in total · daily goal {plan.goal} min · session length {plan.slot} min</span></div>
        <div className="bar" style={{ margin: '10px 0' }}><div className="barfill" style={{ width: Math.round((plan.doneCount / Math.max(1, plan.items.length)) * 100) + '%' }} /></div>
        {plan.closed ? (
          <div className="notice"><b>Day closed.</b> You finished all six items today. A new plan is built tomorrow. <Link to="/app/train">Train more anyway ›</Link></div>
        ) : (
          <p className="muted small">Items are in the order your coach set. Each item shows its reason and a status. <Link to="/app/account" className="link">Change settings ›</Link></p>
        )}
        <ol className="planlist">
          {plan.items.map((item, i) => {
            const status = item.done ? 'Done' : item === plan.upNext ? 'Next up' : 'To do';
            return (
              <li key={i} className={item.done ? 'done' : ''}>
                <span className="plannum">{item.done ? '✓' : i + 1}</span>
                <div>
                  <strong>{item.type === 'learn' ? `Lesson: ${item.label}` : item.label}</strong>
                  <div className="muted small">{item.sub}</div>
                  <div className="muted small planreason">{item.reason}</div>
                  {!item.done && <Link to={pathOf(item)} className="link">{item.type === 'learn' ? 'Read the lesson ›' : 'Start this drill ›'}</Link>}
                </div>
                <span className="muted small">{status}</span>
              </li>
            );
          })}
        </ol>
      </div>
      <p className="muted small">Plan logic: five drills from your focus areas and weakest skills, plus your next unread lesson. Each reason uses your saved numbers from when today’s plan was built.</p>
    </div>
  );
}

/* ================= /personalize — separate 10-step flow ================= */
const P_STEPS = 10;
const P_MEMORY = ['Faces and names', 'Word lists and stories', 'Pictures and pairs', 'Sequences and orders', 'Where I left things', 'Numbers and dates'];
const P_FOCUS = ['Finding a target in a busy scene', 'Staying focused on one thing', 'Doing two things at once', 'Quick reactions'];
const P_REASONING = ['Logic puzzles', 'Number puzzles', 'Spotting patterns', 'Word analogies and odd one out'];
const P_FLEX = ['Switching between rules', 'Sorting and categorizing', 'Juggling two tasks at once', 'Puzzles that change halfway through'];
const P_SPEED = ['Quick matching', 'Timed sums', 'Fast decisions', 'Reaction taps'];
const P_DIFFICULTY = ['Standard — start gently and climb', 'Advanced — start where it feels hard'];
const P_MOTIVATION = ['Encouragement — tell me I am improving', 'Competition — scores, rankings and challenges', 'Company — training alongside other people', 'Progress — charts, streaks and milestones'];
const P_SLEEP = ['4 hours or less', '5-6 hours', '7-8 hours', '9 hours or more'];
const P_MOVEMENT = ['Daily or almost daily', 'A few times per week', 'Once a week or less', 'Rarely or never'];
const P_DAYS = ['3 days a week', '4 days a week', '5 days a week', '6 days a week', 'Every day'];

export function PersonalizePage() {
  const { data, savePersonalize } = useApp();
  const nav = useNavigate();
  const saved = data.personalize || {};
  const [step, setStep] = useState(0);
  const [form, setForm] = useState({
    memory: saved.memory || [],
    focus: saved.focus || [],
    reasoning: saved.reasoning || [],
    flexibility: saved.flexibility || [],
    speed: saved.speed || [],
    difficulty: saved.difficulty || '',
    motivation: saved.motivation || '',
    sleep: saved.sleep || '',
    movement: saved.movement || '',
    reminder: !!saved.reminder,
    days: saved.days || '',
  });
  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const toggle = (key, value) => setForm((f) => ({ ...f, [key]: f[key].includes(value) ? f[key].filter((x) => x !== value) : [...f[key], value] }));
  const chips = (field, options, single) => (
    <div className="chips">
      {options.map((o) => {
        const on = single ? form[field] === o : form[field].includes(o);
        return (
          <button type="button" key={o} className={'chip' + (on ? ' on' : '')} onClick={() => (single ? set({ [field]: o }) : toggle(field, o))}>{o}</button>
        );
      })}
    </div>
  );
  const finish = () => {
    savePersonalize({ ...form, done: true, finished: new Date().toISOString() });
    nav('/app');
  };
  const next = () => { if (step < P_STEPS - 1) setStep(step + 1); else finish(); };
  const back = () => setStep((s) => Math.max(0, s - 1));

  return (
    <div className="page setupflow">
      <div className="card">
        <div className="row between wrap"><span className="pill">Step {step + 1} of {P_STEPS}</span><span className="muted small">{Math.round(((step + 1) / P_STEPS) * 100)}% complete</span></div>
        <div className="bar" style={{ margin: '10px 0 18px' }}><div className="barfill" style={{ width: Math.round(((step + 1) / P_STEPS) * 100) + '%' }} /></div>

        {step === 0 && (
          <>
            <h2>What kind of memory training do you enjoy?</h2>
            <p className="muted">Memory is not one skill. Pick the kinds of remembering you would actually be happy to practice, and your workouts will lean that way.</p>
            {chips('memory', P_MEMORY, false)}
            <p className="muted small">Select all that apply. Choosing none is fine, and you can change this later.</p>
          </>
        )}
        {step === 1 && (
          <>
            <h2>How do you like to be tested on focus?</h2>
            <p className="muted">Attention training can feel like searching, like holding on, or like reacting fast. Pick the ones that sound least annoying to you.</p>
            {chips('focus', P_FOCUS, false)}
            <p className="muted small">Select all that apply.</p>
          </>
        )}
        {step === 2 && (
          <>
            <h2>Which puzzles sound like fun?</h2>
            <p className="muted">Reasoning training is where working things out gets easier. These are the flavors of puzzle we can build into your plan.</p>
            {chips('reasoning', P_REASONING, false)}
            <p className="muted small">Select all that apply.</p>
          </>
        )}
        {step === 3 && (
          <>
            <h2>How do you feel about rules changing?</h2>
            <p className="muted">Flexibility training asks you to drop one rule and pick up another. Some people love that, some find it maddening. Tell us which side you are on.</p>
            {chips('flexibility', P_FLEX, false)}
            <p className="muted small">Select all that apply.</p>
          </>
        )}
        {step === 4 && (
          <>
            <h2>How fast do you want to move?</h2>
            <p className="muted">Speed training puts a clock on things. It is the most exciting kind for some people and the most stressful for others, so pick what you can live with.</p>
            {chips('speed', P_SPEED, false)}
            <p className="muted small">Select all that apply. Every workout still starts gently and speeds up only as you get things right.</p>
          </>
        )}
        {step === 5 && (
          <>
            <h2>How hard should training feel?</h2>
            <p className="muted">Every game adjusts to how you are doing. This only sets where it starts, so pick the one that sounds like a fair challenge rather than a comfortable one.</p>
            {chips('difficulty', P_DIFFICULTY, true)}
            <p className="muted small">You can switch this in Settings whenever you like.</p>
          </>
        )}
        {step === 6 && (
          <>
            <h2>What keeps you coming back?</h2>
            <p className="muted">People stick with training for different reasons. Tell us yours and the app will lead with the things that actually pull you in.</p>
            {chips('motivation', P_MOTIVATION, true)}
            <p className="muted small">Pick the strongest one.</p>
          </>
        )}
        {step === 7 && (
          <>
            <h2>Two quick questions about your days</h2>
            <p className="muted">Neither is a test. Sleep and movement change how anyone performs on a given morning, so your answers help us read your scores fairly, and know when to suggest the shorter workouts.</p>
            <div style={{ marginBottom: 14 }}>
              <h3 style={{ marginBottom: 6 }}>How much do you usually sleep?</h3>
              {chips('sleep', P_SLEEP, true)}
            </div>
            <div>
              <h3 style={{ marginBottom: 6 }}>How often do you move your body?</h3>
              {chips('movement', P_MOVEMENT, true)}
            </div>
          </>
        )}
        {step === 8 && (
          <>
            <h2>Would a reminder help?</h2>
            <p className="muted">A short nudge on the days you train is the single most reliable thing that keeps a plan going. You can turn it off again at any time.</p>
            <label className="row gap" style={{ alignItems: 'center' }}>
              <input type="checkbox" checked={form.reminder} onChange={(e) => set({ reminder: e.target.checked })} />
              <span>Remind me to train on my chosen days</span>
            </label>
          </>
        )}
        {step === 9 && (
          <>
            <h2>How many days a week can you train?</h2>
            <p className="muted">Short and regular beats long and occasional every time. Choose the number of days you can genuinely keep, not the number you wish you could.</p>
            {chips('days', P_DAYS, true)}
            <p className="muted small">Most people do best on four or five days.</p>
          </>
        )}

        <div className="row between wrap" style={{ marginTop: 18 }}>
          <button className="btn ghost" onClick={back} disabled={step === 0}>← Back</button>
          <button className="btn primary" onClick={next}>{step === P_STEPS - 1 ? 'Finish' : 'Next →'}</button>
        </div>
      </div>
    </div>
  );
}

/* ================= /premium and /premium/thank-you ================= */
const PREMIUM_PROMISES = [
  ['It reads your real record', 'Sessions, accuracy, badges and your weakest brain skill, fetched fresh every time you ask.'],
  ['It answers in plain words', 'No jargon. It explains what your numbers mean and what has changed since last week.'],
  ['It ends with your next move', 'Every reply points at the drill or lesson that fits today, so you always know where to start.'],
];

export function PremiumPage() {
  const { isPremium, user } = useApp();
  const [config, setConfig] = useState(null);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let live = true;
    (async () => {
      const [c, s] = await Promise.all([
        api('/api/billing/config'),
        user ? api('/api/billing/status') : Promise.resolve({ ok: false, data: {} }),
      ]);
      if (!live) return;
      if (c.ok) setConfig(c.data); else { setConfig({ configured: false, paymentsEnabled: false, mode: 'off' }); setLoadError('Could not check payment status. Reload the page to try again.'); }
      if (s.ok) setStatus(s.data);
      const q = new URLSearchParams(window.location.search);
      if (q.get('checkout') === 'cancel') setNotice('Checkout was cancelled. You were not charged.');
    })();
    return () => { live = false; };
  }, [user && user.id, isPremium]);

  const redirect = (url) => { window.location.assign(url); };

  const openCheckout = async (interval) => {
    if (busy) return;
    setError(''); setNotice(''); setBusy(interval);
    const res = await api('/api/billing/checkout', { method: 'POST', body: { interval } });
    if (res.ok && res.data && res.data.url) { redirect(res.data.url); return; }
    setBusy('');
    setError((res.data && res.data.error) || 'Could not open checkout. Try again later.');
  };

  const openPortal = async () => {
    if (busy) return;
    setError(''); setBusy('portal');
    const res = await api('/api/billing/portal', { method: 'POST', body: {} });
    if (res.ok && res.data && res.data.url) { redirect(res.data.url); return; }
    setBusy('');
    setError((res.data && res.data.error) || 'Could not open the billing portal. Try again later.');
  };

  const paymentsOpen = !!(config && config.paymentsEnabled);
  const testMode = config && config.mode === 'test';
  const display = (config && config.display) || { monthly: { price: '$7.99' }, yearly: { price: '$59' } };
  const sub = status && status.subscription;
  const canManage = !!(status && status.canManage);
  const periodEnd = sub && sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : null;
  const intervalLabel = sub && sub.interval === 'year' ? 'Yearly' : sub && sub.interval === 'month' ? 'Monthly' : null;
  const statusLabel = sub && sub.status ? sub.status.replace(/_/g, ' ') : null;

  return (
    <div className="page">
      <Head kicker="Premium" title="Premium" sub="More programs, longer workouts, deeper analytics and the coach. Free training stays free." />

      {isPremium ? (
        <div className="card">
          <div className="row between wrap"><h2>You are a Premium member</h2><span className="pill">{user.role === 'admin' ? 'Admin · Premium' : 'Premium'}</span></div>
          {sub ? (
            <p className="muted">
              {intervalLabel ? `${intervalLabel} subscription` : 'Subscription'} · status: {statusLabel || 'active'}
              {periodEnd ? sub.cancelAtPeriodEnd ? ` · access ends ${periodEnd}` : ` · renews ${periodEnd}` : ''}.
            </p>
          ) : user.role === 'admin' ? (
            <p className="muted">Admin accounts count as Premium. No paid subscription is linked to this account.</p>
          ) : (
            <p className="muted">Premium was switched on by the WIASTRO team. No paid subscription is linked to this account.</p>
          )}
          {sub && sub.cancelAtPeriodEnd && <p className="muted small">This subscription is set to cancel at the end of the paid period. It will not renew.</p>}
          {sub && sub.status === 'past_due' && <div className="notice">The last payment did not go through. Stripe will try again. Update your card in Manage billing to keep Premium.</div>}
          {loadError && <div className="error" role="alert">{loadError}</div>}
          {error && <div className="error" role="alert">{error}</div>}
          <div className="row gap wrap" style={{ marginTop: 8 }}>
            {canManage && <button className="btn primary" type="button" onClick={openPortal} disabled={busy === 'portal'}>{busy === 'portal' ? 'Opening…' : 'Manage billing'}</button>}
            <Link className="btn ghost" to="/app/coach">Open the coach</Link>
            <Link className="btn ghost" to="/app/analytics">See advanced analytics</Link>
            <Link className="btn ghost" to="/app">Back to Home</Link>
          </div>
        </div>
      ) : (
        <>
          {notice && <div className="notice" role="status">{notice}</div>}
          {paymentsOpen && testMode && (
            <div className="notice"><b>Test mode</b><p style={{ margin: '6px 0' }}>Card payments are being tested with Stripe test cards. No real money is taken. Use card 4242 4242 4242 4242, any future date and any CVC.</p></div>
          )}
          {paymentsOpen && !testMode && (
            <div className="notice"><b>Secure checkout by Stripe</b><p style={{ margin: '6px 0' }}>You will finish payment on Stripe's secure page. You can cancel any time in Account → Manage billing. See the <Link to="/subscription-policy" style={{ textDecoration: 'underline' }}>Subscription &amp; Cancellation Policy</Link>.</p></div>
          )}
          <div className="twocol">
            <div className="card">
              <div className="kicker">Monthly</div>
              <h2>{display.monthly.price}</h2>
              <p className="muted">per month</p>
              <p className="muted small">Billed each month. Cancel any time before the next renewal in Manage billing.</p>
              {paymentsOpen ? (
                <button className="btn primary" type="button" onClick={() => openCheckout('monthly')} disabled={!!busy}>{busy === 'monthly' ? 'Opening Stripe…' : `Subscribe monthly — ${display.monthly.price}`}</button>
              ) : (
                <button className="btn primary" type="button" disabled>Payments not open yet</button>
              )}
            </div>
            <div className="card levelcard">
              <div className="row between wrap"><div className="kicker">Yearly</div><span className="pill">Best value</span></div>
              <h2>{display.yearly.price}</h2>
              <p className="muted">per year</p>
              <p className="muted small">Works out at $4.92 a month — a saving of $36.88 over paying monthly.</p>
              {paymentsOpen ? (
                <button className="btn primary" type="button" onClick={() => openCheckout('yearly')} disabled={!!busy}>{busy === 'yearly' ? 'Opening Stripe…' : `Subscribe yearly — ${display.yearly.price}`}</button>
              ) : (
                <button className="btn primary" type="button" disabled>Payments not open yet</button>
              )}
            </div>
          </div>
          {error && <div className="error" role="alert">{error}</div>}
          {!paymentsOpen && config && (
            <div className="notice">
              <b>Card payments are not open yet</b>
              <p style={{ margin: '6px 0' }}>WIASTRO is still setting up card payments. Premium is switched on by the WIASTRO team for selected accounts. No card details are asked for, and you are not charged.</p>
            </div>
          )}
          {!paymentsOpen && !config && <p className="muted small">Checking payment status…</p>}
        </>
      )}

      <div className="twocol">
        <div className="card">
          <h2>Free plan</h2>
          <ul className="howlist">{FREE_FEATURES.map((f) => <li key={f}>{f}</li>)}</ul>
          <p className="muted small">Free workouts are capped at {FREE_MAX_SESSION_MINUTES} minutes.</p>
        </div>
        <div className="card">
          <div className="row between wrap"><h2>Premium adds</h2><span className="pill">$7.99 / month or $59 / year</span></div>
          <ul className="howlist">{PREMIUM_FEATURES.map((f) => <li key={f}>{f}</li>)}</ul>
          <p className="muted small">Premium workouts are capped at {PREMIUM_MAX_SESSION_MINUTES} minutes. The coach is rule-based, not AI. An AI coach is not built yet.</p>
        </div>
      </div>

      <div className="card">
        <h2>What Premium is not</h2>
        <p className="muted small">Premium does not claim to raise IQ, prevent memory loss or treat any medical condition. Scores measure performance on these tasks only. Read the <Link to="/disclaimer" style={{ textDecoration: 'underline' }}>brain-training disclaimer</Link>.</p>
      </div>
      <p className="muted small">Prices are in US dollars. When card payments open, Stripe handles payment and billing. Cancel any time; access continues to the end of the paid period. See the <Link to="/subscription-policy" style={{ textDecoration: 'underline' }}>Subscription &amp; Cancellation Policy</Link> and <Link to="/terms" style={{ textDecoration: 'underline' }}>Terms of Service</Link>.</p>
    </div>
  );
}

export function PremiumThanksPage() {
  const { isPremium, user, refreshUser } = useApp();
  const nav = useNavigate();
  const [checking, setChecking] = useState(!isPremium);

  useEffect(() => {
    if (isPremium) { setChecking(false); return undefined; }
    let live = true;
    let tries = 0;
    let timer = null;
    const tick = async () => {
      const u = await refreshUser();
      if (!live) return;
      if (u && (u.role === 'admin' || u.plan === 'premium')) { setChecking(false); return; }
      tries += 1;
      if (tries < 8) { timer = setTimeout(tick, 1500); return; }
      setChecking(false);
    };
    tick();
    return () => { live = false; if (timer) clearTimeout(timer); };
  }, []);

  return (
    <div className="page">
      <Head kicker="PREMIUM" title="Thank you" sub="Your Premium access is confirmed by the server." />
      <div className="card empty">
        {checking ? (
          <div role="status">
            <h2>Confirming your payment with Stripe…</h2>
            <p className="muted">This page updates by itself when Stripe confirms the subscription. It takes a few seconds.</p>
          </div>
        ) : isPremium ? (
          <>
            <div style={{ fontSize: 46, ariaHidden: true }}>🎉</div>
            <h2>Welcome to Premium{user?.name ? `, ${user.name}` : ''}.</h2>
            <p className="muted">Your Premium features are open: all 12 programs, longer workouts, advanced analytics and the rule-based coach. An AI coach is not built yet.</p>
            <div className="row gap wrap"><Link className="btn primary" to="/app/workouts">Open programs</Link><Link className="btn ghost" to="/app/coach">Open the coach</Link><Link className="btn ghost" to="/app">Back to Home</Link></div>
          </>
        ) : (
          <>
            <h2>Payment not confirmed yet</h2>
            <p className="muted">Stripe has not confirmed a subscription for this account. If you paid, wait a minute and reload this page, or check Manage billing on your Account page. You can also contact support@wiastro.com.</p>
            <div className="row gap wrap"><Link className="btn primary" to="/app/account">Go to Account</Link><Link className="btn ghost" to="/premium">Back to Premium</Link><button className="btn ghost" type="button" onClick={() => nav('/app')}>Back to Home</button></div>
          </>
        )}
      </div>
    </div>
  );
}

/* ================= /fit-test — 6 steps =================
   The three games reuse the rule-switch, mental-math and memory-matrix engines
   at difficulty 3 with 12 trials. */
const FIT_STEPS = 6;
const FIT_LEVEL = START_LEVEL;
const FIT_GAMES = [
  {
    key: 'rule-switch',
    name: 'Flow Shift',
    area: 'Flexibility',
    skill: 'mental-flexibility',
    family: 'Rule-Switching',
    primaryDomain: 'cognitive-flexibility',
    engine: 'rule-switch',
    game: { slug: 'fit-test-flow-shift', name: 'Flow Shift', engine: 'rule-switch' },
    intro: 'The rule changes as you play. Measures mental flexibility.',
    body: 'The rule changes as you play. Follow the rule on screen, switch when it changes, and keep your answers accurate rather than fast.',
    steps: [
      'A rule appears at the top of the screen, for example "tap the shape that matches the color".',
      'Choose the answer that fits the rule.',
      'The rule switches partway through, so read it before every answer.',
      'Twelve answers make one game. It takes about three minutes.',
    ],
    note: 'Nothing here is timed against a clock you have to beat. Accuracy counts for more than speed.',
  },
  {
    key: 'mental-math',
    name: 'Number Quest',
    area: 'Number skills',
    skill: 'number-skills',
    family: 'Numerical',
    primaryDomain: 'quantitative-reasoning',
    engine: 'mental-math',
    game: { slug: 'fit-test-number-quest', name: 'Number Quest', engine: 'mental-math' },
    intro: 'Work sums out in your head. Measures number skills.',
    body: 'Work out each answer in your head. The numbers get harder as you go, and a quick, roughly right answer is often worth more than a slow, exact one.',
    steps: [
      'A sum or a number problem appears.',
      'Pick the answer you think is right.',
      'Some questions ask you to estimate rather than calculate exactly, so choose the closest option.',
      'Twelve answers make one game. It takes about three minutes.',
    ],
    note: 'No calculator, and no time limit per question. Answer with the math you can do in your head.',
  },
  {
    key: 'memory-matrix',
    name: 'Pattern Recall',
    area: 'Working memory',
    skill: 'working-memory',
    family: 'Matching',
    primaryDomain: 'working-memory',
    engine: 'memory-matrix',
    game: { slug: 'fit-test-pattern-recall', name: 'Pattern Recall', engine: 'memory-matrix' },
    intro: 'Rebuild a pattern from memory. Measures working memory.',
    body: 'A pattern lights up for a moment, then disappears. Your job is to hold it in your head and rebuild it exactly.',
    steps: [
      'Watch the squares that light up on the grid.',
      'When the pattern disappears, tap the same squares in the same order.',
      'Each round adds one square, so the pattern grows as you go.',
      'Twelve rounds make one game. It takes about three minutes.',
    ],
    note: 'If a round is too long to hold, that is expected. Most people lose the pattern somewhere between five and eight squares.',
  },
];

const FIT_AREA = { 'rule-switch': 'cognitive-flexibility', 'mental-math': 'quantitative-reasoning', 'memory-matrix': 'working-memory' };

export function FitTestPage() {
  const { setFocus, recordFitSession, saveFitBaseline, data, noteRecentItem } = useApp();
  const nav = useNavigate();
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [roundKey, setRoundKey] = useState(0);
  const [results, setResults] = useState({});
  const [guess, setGuess] = useState('');
  const startedRef = useRef(0);

  const restart = () => {
    setStep(0); setPlaying(false); setResults({}); setGuess('');
  };
  // Each game saves a fit-test session row as it finishes, with the live field names.
  const onEngineFinish = (res) => {
    const gm = FIT_GAMES[step - 1];
    const pctCorrect = res.total ? Math.round((res.correct / res.total) * 100) : 0;
    const completedMs = Date.now();
    const elapsed = startedRef.current ? completedMs - startedRef.current : 0;
    const durationSeconds = Math.min(1200, Math.max(1, Math.round(elapsed / 1000)));
    const trials = res.total || SESSION_TRIALS;
    recordFitSession({
      gameSlug: gm.game.slug,
      gameName: gm.name,
      family: gm.family,
      primaryDomain: gm.primaryDomain,
      startedAt: new Date(completedMs - durationSeconds * 1000).toISOString(),
      completedAt: new Date(completedMs).toISOString(),
      durationSeconds,
      startingDifficulty: FIT_LEVEL,
      endingDifficulty: res.finalLevel ?? res.level,
      trials,
      correct: res.correct || 0,
      incorrect: Math.max(0, trials - (res.correct || 0)),
      accuracy: res.accuracy || 0,
      rawScore: res.score || 0,
      personalBest: false,
      completionStatus: 'completed',
      scoreVersion: 'score-v1',
      source: 'fit-test',
    });
    setResults((r) => ({
      ...r,
      [gm.key]: {
        pct: pctCorrect, levels: res.level, correct: res.correct, total: res.total,
        score: res.score, accuracy: res.accuracy, medianMs: res.medianMs,
      },
    }));
    setPlaying(false);
    setStep((s) => s + 1);
  };

  const cards = FIT_GAMES.map((g) => ({ ...g, ...(results[g.key] || { pct: 0, levels: FIT_LEVEL, score: 0, accuracy: 0, medianMs: 0 }) }));
  const top = [...cards].sort((a, b) => b.pct - a.pct)[0];
  const guessCard = cards.find((c) => c.name === guess);
  const saveBaseline = () => {
    const focus = [];
    if (guessCard && SKILL_MAP[guessCard.skill]) focus.push(guessCard.skill);
    if (top && SKILL_MAP[top.skill] && !focus.includes(top.skill)) focus.push(top.skill);
    if (focus.length) setFocus(focus);
    // Three assessment runs, one per game, each with its own domain and 12 items.
    const takenAt = new Date().toISOString();
    const runs = cards.map((c) => ({
      assessmentSlug: 'fit-test',
      domainKey: FIT_AREA[c.key],
      score: c.score,
      confidence: c.accuracy,
      itemCount: SESSION_TRIALS,
      accuracy: c.accuracy,
      medianReactionMs: c.medianMs,
      takenAt,
      version: 'fit-test-v1',
    }));
    const acc = (key) => {
      const c = cards.find((x) => x.key === key);
      return c && typeof c.accuracy === 'number' ? c.accuracy : 0;
    };
    // Brain-profile snapshot: four whole percents. The store adds sessionsCount: 3.
    const snapshot = {
      overall: Math.round(((acc('rule-switch') + acc('mental-math') + acc('memory-matrix')) / 3) * 100),
      memory: Math.round(acc('memory-matrix') * 100),
      flexibility: Math.round(acc('rule-switch') * 100),
      math: Math.round(acc('mental-math') * 100),
    };
    saveFitBaseline({
      fitTest: {
        scores: Object.fromEntries(cards.map((c) => [c.key, { pct: c.pct, levels: c.levels, correct: c.correct, total: c.total, score: c.score, accuracy: c.accuracy }])),
        guess,
        top: top ? top.key : null,
      },
      runs,
      snapshot,
    });
    nav('/personalize');
  };

  const gm = step >= 1 && step <= 3 ? FIT_GAMES[step - 1] : null;
  const Engine = gm ? ENGINES[gm.engine] : null;

  return (
    <div className="page">
      <Head kicker="FIT TEST" title="Find your starting point" sub="Three short games, about ten minutes in total. They measure where you are today, so every workout after this starts from the right place instead of a guess." />
      {step === 0 && (
        <div className="card">
          <div className="pill">Step 1 of {FIT_STEPS}</div>
          <div className="statgrid three" style={{ marginTop: 12 }}>
            {FIT_GAMES.map((g) => (
              <div key={g.key} className="stat">
                <span>{g.name.toUpperCase()}</span>
                <em>{g.intro}</em>
              </div>
            ))}
          </div>
          <div className="notice">Sit somewhere quiet and do the three games in one sitting. You can take a break, but the scores are only comparable if you finish them close together.</div>
          <button className="btn primary big" onClick={() => setStep(1)}>Begin the fit test</button>
        </div>
      )}

      {gm && (
        <div className="card">
          <div className="row between wrap"><span className="pill">Step {step + 1} of {FIT_STEPS}</span><span className="muted small">{gm.name}</span></div>
          <h2>{gm.name}</h2>
          {!playing ? (
            <>
              <p className="muted">{gm.body}</p>
              <h3>What you will do</h3>
              <ol className="howlist">{gm.steps.map((s, i) => <li key={i}>{s}</li>)}</ol>
              <div className="notice">{gm.note}</div>
              <button className="btn primary big" onClick={() => { startedRef.current = Date.now(); setPlaying(true); setRoundKey((k) => k + 1); }}>Start {gm.name}</button>
              <p className="muted small">Level {FIT_LEVEL} · {SESSION_TRIALS} trials</p>
            </>
          ) : (
            <Engine key={roundKey} game={gm.game} level={FIT_LEVEL} onFinish={onEngineFinish} recent={data.antiRepetition} onRecent={noteRecentItem} />
          )}
        </div>
      )}

      {step === 4 && (
        <div className="card">
          <div className="pill">Step 5 of {FIT_STEPS}</div>
          <h2>Which felt strongest?</h2>
          <p className="muted">Before you see the scores, take a guess. Comparing what you expected with what you scored is usually the most interesting part of the test.</p>
          <div className="optionlist">
            {[...FIT_GAMES.map((g) => g.name), 'Not sure'].map((o) => (
              <button type="button" key={o} className={'optionbtn wide' + (guess === o ? ' good' : '')} onClick={() => setGuess(o)}>{o}</button>
            ))}
          </div>
          <button className="btn primary" style={{ marginTop: 12 }} disabled={!guess} onClick={() => setStep(5)}>See the scores</button>
        </div>
      )}

      {step === 5 && (
        <div className="card">
          <div className="pill">Step 6 of {FIT_STEPS}</div>
          <h2>Your starting point</h2>
          <p className="muted">These three numbers are your baseline. Every workout from here is measured against them, so improvement shows up as a change from this day.</p>
          <div className="statgrid three">
            {cards.map((c) => (
              <div key={c.key} className="stat">
                <span>{c.area.toUpperCase()}</span>
                <b>{c.pct}%</b>
                <em>{c.pct}% correct · {c.levels} levels</em>
              </div>
            ))}
          </div>
          <p className="muted" style={{ marginTop: 14 }}>You guessed {guess || 'Not sure'}. Your workouts will start by leaning on that, and on the score that came out highest.</p>
          <div className="row gap wrap">
            <button className="btn primary" onClick={saveBaseline}>Save baseline</button>
            <button className="btn ghost" onClick={restart}>Retake the fit test</button>
          </div>
          <p className="muted small">You can retake the Fit Test whenever you like, and your history keeps every attempt.</p>
        </div>
      )}
    </div>
  );
}

/* ================= /tests, /tests/span, /tests/digit-symbol, /tests/report ================= */
const runsOf = (t, key) => {
  const v = (t || {})[key];
  if (Array.isArray(v)) return v;
  return v ? [v] : [];
};

// Links between the four test pages, so the two other tests are reachable without typing a URL.
const TEST_LINKS = [
  ['/tests', 'Trail Making'],
  ['/tests/span', 'Memory span'],
  ['/tests/digit-symbol', 'Digit symbol coding'],
  ['/tests/report', 'Test report'],
];
function TestNav({ current }) {
  return (
    <div className="row gap wrap" style={{ marginBottom: 14 }}>
      {TEST_LINKS.map(([to, label]) => (
        <Link key={to} to={to} className={'chip' + (current === to ? ' on' : '')} style={{ textDecoration: 'none' }}>{label}</Link>
      ))}
    </div>
  );
}

/* ================= /tests — Trail Making test ================= */
const TRAIL_TOTAL = 20;
const trailTargets = (part) => (part === 'A'
  ? Array.from({ length: TRAIL_TOTAL }, (_, i) => String(i + 1))
  : Array.from({ length: TRAIL_TOTAL }, (_, i) => (i % 2 === 0 ? String(i / 2 + 1) : String.fromCharCode(65 + (i - 1) / 2))));

export function TrailMakingPage() {
  const { saveTest } = useApp();
  const [part, setPart] = useState('A');
  const [phase, setPhase] = useState('idle'); // idle | play | done
  const [tiles, setTiles] = useState(() => shuffle(trailTargets('A')));
  const [nextIdx, setNextIdx] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [result, setResult] = useState(null);
  const startedRef = useRef(0);
  const order = trailTargets(part);

  const deal = (p) => {
    setTiles(shuffle(trailTargets(p)));
    setNextIdx(0); setMistakes(0); setResult(null);
    startedRef.current = 0;
    setPhase('idle');
  };
  const start = () => {
    setTiles(shuffle(order));
    setNextIdx(0); setMistakes(0); setResult(null);
    startedRef.current = 0;
    setPhase('play');
  };
  const switchPart = () => {
    const p = part === 'A' ? 'B' : 'A';
    setPart(p);
    deal(p);
  };
  const tap = (label) => {
    if (phase !== 'play') return;
    if (!startedRef.current) startedRef.current = Date.now();
    if (label !== order[nextIdx]) { setMistakes((m) => m + 1); return; }
    const next = nextIdx + 1;
    if (next >= TRAIL_TOTAL) {
      const ms = Math.max(1, Date.now() - startedRef.current);
      const seconds = Math.round(ms / 100) / 10;
      const perTile = Math.round(ms / TRAIL_TOTAL);
      const acc = (TRAIL_TOTAL - mistakes) / TRAIL_TOTAL;
      const res = {
        assessmentSlug: part === 'A' ? 'trail-making-a' : 'trail-making-b',
        domainKey: 'processing-speed',
        score: seconds,
        confidence: acc,
        itemCount: TRAIL_TOTAL,
        accuracy: acc,
        medianReactionMs: perTile,
        takenAt: new Date().toISOString(),
        version: 'trail-v1',
        part, seconds, mistakes, msPerTile: perTile,
      };
      saveTest(part === 'A' ? 'trail-making-a' : 'trail-making-b', res);
      setResult(res);
      setNextIdx(next);
      setPhase('done');
    } else {
      setNextIdx(next);
    }
  };

  const instruction = part === 'A'
    ? 'Press Start, then tap the numbers in order, 1 to 20, as quickly as you can without mistakes. The clock starts on your first tile.'
    : 'Press Start, then tap 1, A, 2, B, 3, C and so on up to 10 and J. Keep the alternation going and work as quickly as you can without mistakes.';
  const clockNote = phase === 'idle'
    ? 'Nothing is timed until you press Start.'
    : phase === 'play'
      ? 'The clock is running.'
      : `Finished in ${result ? result.seconds : 0} seconds`;

  return (
    <div className="page">
      <TestNav current="/tests" />
      <Head
        kicker="Tests"
        title="Trail Making"
        sub="A timed connecting task. Part A asks for numbers in order; Part B asks you to alternate between numbers and letters. It measures how quickly you search, sequence and shift your attention."
      />
      <div className="card">
        <p className="muted">{instruction}</p>
        <div className="row between wrap" style={{ marginTop: 10 }}>
          <div className="row gap wrap">
            <span className="pill">Part {part}</span>
            <span className="muted small">{nextIdx} of {TRAIL_TOTAL} tiles</span>
          </div>
          <span className="muted small">{clockNote}</span>
        </div>

        {tiles.length === 0 ? (
          <div className="notice">The board could not be dealt. Switch part to try again.</div>
        ) : (
          <div className="trailgrid">
            {tiles.map((label) => {
              const cleared = order.indexOf(label) < nextIdx;
              return (
                <button key={label} type="button" className={'optionbtn' + (cleared ? ' good' : '')} onClick={() => tap(label)} disabled={phase !== 'play' || cleared}>{label}</button>
              );
            })}
          </div>
        )}

        <div className="row gap wrap" style={{ marginTop: 14 }}>
          <button className="btn primary" onClick={start}>{phase === 'idle' ? 'Start' : 'Start again'}</button>
          <button className="btn ghost" onClick={switchPart}>Switch part</button>
        </div>

        {phase === 'done' && result && (
          <div className="resultcard" style={{ border: 0, marginTop: 12 }}>
            <h2>Trail complete in {result.seconds} seconds</h2>
            <p className="muted">You finished part {result.part} in {result.seconds} seconds with {result.mistakes} {result.mistakes === 1 ? 'mistake' : 'mistakes'}. That is about {result.msPerTile} milliseconds per tile.</p>
            <div className="row gap wrap" style={{ justifyContent: 'center' }}>
              <button className="btn primary" onClick={start}>Start again</button>
              <Link className="btn ghost" to="/tests/report">See your test report</Link>
            </div>
          </div>
        )}
      </div>
      <p className="muted small">This is a training measurement, not a diagnosis. Compare your own runs over time rather than against anyone else, and always use the same device where you can.</p>
      <p className="muted small">Your saved runs add up to a report you can compare over time. <Link to="/tests/report" className="link">See your test report</Link></p>
    </div>
  );
}

export function SpanTestPage() {
  const { saveTest } = useApp();
  const [mode, setMode] = useState('forward');
  const [len, setLen] = useState(3);
  const [seq, setSeq] = useState(null);
  const [phase, setPhase] = useState('ready'); // ready | show | input | done
  const [input, setInput] = useState('');
  const [completed, setCompleted] = useState(0);
  const [correctRounds, setCorrectRounds] = useState(0);
  const [best, setBest] = useState(0);
  const [saved, setSaved] = useState(false);
  const [failed, setFailed] = useState(false);

  const newSeq = (n) => Array.from({ length: n }, () => 1 + Math.floor(Math.random() * 9)).join('');
  const resetRun = (nextMode = mode) => {
    setMode(nextMode);
    setLen(3); setSeq(null); setPhase('ready'); setInput('');
    setCompleted(0); setCorrectRounds(0); setBest(0); setSaved(false); setFailed(false);
  };
  const showDigits = () => {
    if (phase !== 'ready') return;
    setSeq(newSeq(len));
    setInput('');
    setPhase('show');
  };
  const hideDigits = () => { if (phase === 'show') setPhase('input'); };

  const evaluate = (ok) => {
    const nextCompleted = completed + 1;
    setCompleted(nextCompleted);
    setCorrectRounds(correctRounds + (ok ? 1 : 0));
    setFailed(!ok);
    if (ok) {
      const nextBest = Math.max(best, len);
      setBest(nextBest);
      if (len + 1 > 10) { setPhase('done'); setInput(''); return; }
      setLen(len + 1);
    }
    setSeq(null);
    setInput('');
    setPhase(ok ? 'ready' : 'done');
  };

  const press = (d) => {
    if (phase !== 'input' || !seq) return;
    const next = input + d;
    setInput(next);
    if (next.length >= len) {
      const expected = mode === 'reverse' ? seq.split('').reverse().join('') : seq;
      evaluate(next === expected);
    }
  };

  const saveRun = () => {
    if (saved || phase !== 'done') return;
    // Live save rules for span: score = longest span recalled, itemCount = rounds
    // finished (the failed round does not count), accuracy and confidence = 1,
    // medianReactionMs = 0, version = span-v1.
    const roundsFinished = failed ? Math.max(0, completed - 1) : completed;
    saveTest(mode === 'reverse' ? 'digit-span-backward' : 'digit-span-forward', {
      assessmentSlug: mode === 'reverse' ? 'digit-span-backward' : 'digit-span-forward',
      domainKey: 'working-memory',
      score: best,
      confidence: 1,
      itemCount: roundsFinished,
      accuracy: 1,
      medianReactionMs: 0,
      takenAt: new Date().toISOString(),
      version: 'span-v1',
      best, rounds: completed, correctRounds, mode, area: 'working-memory',
    });
    setSaved(true);
  };

  const done = phase === 'done';
  const answerLabel = mode === 'reverse' ? 'Your answer, backwards' : 'Your answer';
  const digitWord = (n) => `${n} ${n === 1 ? 'digit' : 'digits'}`;
  const roundWord = (n) => `${n} completed ${n === 1 ? 'round' : 'rounds'}`;

  return (
    <div className="page">
      <TestNav current="/tests/span" />
      <Head
        kicker="Tests"
        title="Memory span"
        sub="How many digits you can hold in mind at once. Forward span asks for the digits back in order; reverse span asks for them backwards, which is a harder job for the same memory."
      />
      <div className="card">
        <div className="row between wrap">
          <div className="row gap wrap">
            <button type="button" className={'chip' + (mode === 'forward' ? ' on' : '')} onClick={() => resetRun('forward')}>Forward</button>
            <button type="button" className={'chip' + (mode === 'reverse' ? ' on' : '')} onClick={() => resetRun('reverse')}>Reverse</button>
          </div>
          <span className="muted small">{done ? 'Run complete' : `Round ${completed + 1} · ${len} digits`}</span>
        </div>

        <p className="muted" style={{ marginTop: 12 }}>
          {done
            ? 'That is the end of this run. Save the result below, or start again for another go.'
            : 'Tap Show the digits, read them once, then hide them and key them back.'}
        </p>

        {!done && (
          <>
            <div className="nback-letter" style={{ margin: '10px auto', letterSpacing: 6, minWidth: 220 }}>
              {phase === 'show' && seq ? seq.split('').join(' ') : phase === 'input' ? '•'.repeat(len) : '—'}
            </div>
            <div className="row gap wrap" style={{ justifyContent: 'center', marginBottom: 12 }}>
              <button type="button" className="btn primary" onClick={showDigits} disabled={phase !== 'ready'}>Show the digits</button>
              <button type="button" className="btn" onClick={hideDigits} disabled={phase !== 'show'}>Hide</button>
              <button type="button" className="btn ghost" onClick={() => setInput('')} disabled={phase !== 'input' || !input}>Clear</button>
              <button type="button" className="btn ghost" onClick={() => resetRun()}>Start again</button>
            </div>
            <div className="muted small" style={{ textAlign: 'center', marginBottom: 4 }}>{answerLabel}</div>
            <div className="spandisplay" aria-live="polite">{input || '—'}</div>
            <div className="keypad">
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((d, i) => (
                <button key={d} type="button" className="optionbtn" style={i === 9 ? { gridColumn: 2 } : undefined} onClick={() => press(d)} disabled={phase !== 'input'}>{d}</button>
              ))}
            </div>
          </>
        )}

        {done && (
          <div className="resultcard" style={{ border: 0 }}>
            <h2>Your span this run: {digitWord(best)}</h2>
            <p className="muted">You recalled {digitWord(best)} correctly at your best, across {roundWord(completed)}. Most adults hold around seven forwards and five or six backwards.</p>
            <div className="row gap wrap" style={{ justifyContent: 'center' }}>
              <button type="button" className="btn primary" onClick={saveRun} disabled={saved}>{saved ? 'Saved' : 'Save the result'}</button>
              <button type="button" className="btn ghost" onClick={() => resetRun()}>Start again</button>
              <Link className="btn ghost" to="/tests/report">See the report</Link>
            </div>
          </div>
        )}
      </div>
      <p className="muted small">Digits are read once each round, so try not to rehearse them aloud. Forward and reverse span are saved separately, so you can watch each one change over time.</p>
    </div>
  );
}

const DS_KEY = [['1', '◆'], ['2', '●'], ['3', '▲'], ['4', '■'], ['5', '★'], ['6', '✚'], ['7', '✖'], ['8', '▼'], ['9', '◗']];
const DS_TOTAL = 20;

export function DigitSymbolTestPage() {
  const { saveTest } = useApp();
  const [phase, setPhase] = useState('intro'); // intro | play | done
  const [row, setRow] = useState([]);
  const [idx, setIdx] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [result, setResult] = useState(null);
  const startedRef = useRef(0);

  const begin = () => {
    const r = Array.from({ length: DS_TOTAL }, () => String(1 + Math.floor(Math.random() * 9)));
    setRow(r); setIdx(0); setMistakes(0); setResult(null);
    startedRef.current = Date.now();
    setPhase('play');
  };
  const choose = (symbol) => {
    if (phase !== 'play' || !row.length) return;
    const digit = row[idx];
    const answer = DS_KEY.find(([d]) => d === digit);
    const ok = !!answer && answer[1] === symbol;
    const nextMistakes = mistakes + (ok ? 0 : 1);
    setMistakes(nextMistakes);
    if (idx + 1 >= DS_TOTAL) {
      const ms = Math.max(1, Date.now() - startedRef.current);
      const seconds = Math.round(ms / 100) / 10;
      // Live save rules for digit symbol: score = cells per minute, itemCount = tiles,
      // accuracy = (tiles - mistakes) / tiles to two decimals, medianReactionMs = ms per cell.
      const acc = Math.round(((DS_TOTAL - nextMistakes) / DS_TOTAL) * 100) / 100;
      const res = {
        assessmentSlug: 'digit-symbol',
        domainKey: 'processing-speed',
        score: Math.round((DS_TOTAL / Math.max(0.1, seconds)) * 60),
        confidence: acc,
        itemCount: DS_TOTAL,
        accuracy: acc,
        medianReactionMs: Math.round((seconds * 1000) / DS_TOTAL),
        takenAt: new Date().toISOString(),
        version: 'digit-symbol-v1',
        digits: DS_TOTAL,
        seconds,
        mistakes: nextMistakes,
        msPerCell: Math.round(ms / DS_TOTAL),
        area: 'processing-speed',
      };
      saveTest('digit-symbol', res);
      setResult(res);
      setPhase('done');
    } else {
      setIdx(idx + 1);
    }
  };

  const stageLabel = phase === 'intro' ? 'Press start to begin' : phase === 'play' ? 'Code this digit' : 'Row complete';
  const clockNote = phase === 'intro'
    ? 'Nothing is timed until you press Start.'
    : phase === 'play'
      ? 'The clock is running.'
      : `Finished in ${result ? result.seconds : 0} seconds`;

  return (
    <div className="page">
      <TestNav current="/tests/digit-symbol" />
      <Head
        kicker="Tests"
        title="Digit symbol coding"
        sub="A speed test of pairing. Each digit has its own symbol — code a row of twenty digits by tapping the right symbol for each one, as quickly as you can without mistakes."
      />
      <div className="card">
        <div className="dskey nine">
          {DS_KEY.map(([d, s]) => <div key={d} className="dskeyitem"><b>{d}</b><span>{s}</span></div>)}
        </div>

        <div className="row between wrap">
          <span className="pill">{stageLabel}</span>
          <span className="muted small">{clockNote}</span>
        </div>

        {phase === 'intro' && (
          <div style={{ marginTop: 14 }}>
            <button className="btn primary big" onClick={begin}>Start</button>
          </div>
        )}

        {phase === 'play' && (
          <>
            <p className="muted small" style={{ marginTop: 12 }}>Digit {idx + 1} of {DS_TOTAL} · {mistakes} {mistakes === 1 ? 'mistake' : 'mistakes'}</p>
            <div className="dsquestion">{row[idx]}</div>
            <div className="symgrid">
              {DS_KEY.map(([d, s]) => (
                <button key={d + s} type="button" className="optionbtn shapebtn" onClick={() => choose(s)}>{s}</button>
              ))}
            </div>
          </>
        )}

        {phase === 'done' && result && (
          <div className="resultcard" style={{ border: 0, marginTop: 12 }}>
            <h2>Row coded in {result.seconds} seconds</h2>
            <p className="muted">You coded {result.digits} digits with {result.mistakes} {result.mistakes === 1 ? 'mistake' : 'mistakes'}. That is about {result.msPerCell} milliseconds per cell.</p>
            <div className="row gap wrap" style={{ justifyContent: 'center' }}>
              <button className="btn primary" onClick={begin}>Start again</button>
              <Link className="btn ghost" to="/tests/report">See the report</Link>
            </div>
          </div>
        )}
      </div>
      <p className="muted small">This measures how quickly you can pair a symbol with a digit and keep going, which is closer to real-world speed than raw reaction time. Compare your own runs on the same device.</p>
    </div>
  );
}

/* Report rules from the live app:
   - saved test names and the 12 area names match the live labels
   - only runs from the last 365 days count for area averages
   - the past-runs list is the latest 20 runs, whatever their date
   - areas sort by average, highest first; strongest = top two, monitor = bottom two
   - Trail Making saves seconds, which the live report averages and sorts highest first.
     Here each Trail Making run is turned into points first (lower time = more points).
     This is a deliberate improvement on the original report. */
const TEST_NAMES = {
  'fit-test': 'Brain Fit Test',
  'trail-making-a': 'Trail making A',
  'trail-making-b': 'Trail making B',
  'digit-span-forward': 'Digit span forward',
  'digit-span-backward': 'Digit span backward',
  'digit-symbol': 'Digit symbol coding',
};
const AREA_NAMES = {
  'working-memory': 'Working memory',
  'long-term-memory': 'Long-term memory',
  'processing-speed': 'Processing speed',
  'attention': 'Attention',
  'executive-function': 'Executive function',
  'cognitive-flexibility': 'Mental flexibility',
  'logical-reasoning': 'Logical reasoning',
  'problem-solving': 'Problem solving',
  'spatial-reasoning': 'Spatial reasoning',
  'verbal-intelligence': 'Verbal intelligence',
  'quantitative-reasoning': 'Number skills',
  'social-cognition': 'Social cognition',
};
const TEST_AREA = {
  'fit-test': 'working-memory',
  'trail-making-a': 'processing-speed',
  'trail-making-b': 'processing-speed',
  'digit-span-forward': 'working-memory',
  'digit-span-backward': 'working-memory',
  'digit-symbol': 'processing-speed',
};
const TRAIL_KEYS = ['trail-making-a', 'trail-making-b'];
const SPAN_KEYS = ['digit-span-forward', 'digit-span-backward'];

function ReportPanel({ title, list }) {
  return (
    <div className="card">
      <h2>{title}</h2>
      {list.length === 0 ? <p className="muted">No test has been recorded yet.</p> : list.map((a) => (
        <div key={a.key} className="historyrow">
          <strong>{a.name}</strong>
          <span className="muted small">{a.tests} {a.tests === 1 ? 'test' : 'tests'} · average score {a.avg.toFixed(1)}</span>
        </div>
      ))}
    </div>
  );
}

const runDate = (r) => r.takenAt || r.date;

export function TestsReportPage() {
  const { data } = useApp();
  const t = data.tests || {};
  const all = Object.keys(TEST_NAMES).flatMap((key) => runsOf(t, key).map((r) => ({
    ...r,
    key,
    testName: TEST_NAMES[key],
    areaKey: r.domainKey || r.area || TEST_AREA[key],
  })));
  const cutoff = Date.now() - 365 * 86400000;
  const recent = all.filter((r) => new Date(runDate(r)).getTime() >= cutoff);
  // Trail Making saves seconds. Convert to points so a faster time scores higher.
  const pointsOf = (r) => (TRAIL_KEYS.includes(r.key) ? Math.round(6000 / Math.max(0.1, Number(r.score) || 0.1)) : (Number(r.score) || 0));
  const map = {};
  recent.forEach((r) => {
    const a = map[r.areaKey] || (map[r.areaKey] = { key: r.areaKey, name: AREA_NAMES[r.areaKey] || r.areaKey, scores: [], last: runDate(r), tests: 0 });
    a.scores.push(pointsOf(r));
    a.tests += 1;
    if (new Date(runDate(r)).getTime() > new Date(a.last).getTime()) a.last = runDate(r);
  });
  const areas = Object.values(map)
    .map((a) => ({ ...a, avg: a.scores.reduce((s, v) => s + v, 0) / a.scores.length }))
    .sort((a, b) => b.avg - a.avg);
  const strongest = areas.slice(0, 2);
  const monitor = areas.slice(-2);
  const past = [...all].sort((a, b) => new Date(runDate(b)) - new Date(runDate(a))).slice(0, 20);

  return (
    <div className="page">
      <TestNav current="/tests/report" />
      <Head
        kicker="Tests"
        title="Your test report"
        sub="Every timed test you have taken, gathered in one place. Compare your own runs over time rather than against anyone else."
      />
      <div className="twocol">
        <ReportPanel title="Where you are strongest" list={strongest} />
        <ReportPanel title="Areas to monitor" list={monitor} />
      </div>
      <div className="card">
        <h2>Every area you have tested</h2>
        {areas.length === 0 ? (
          <p className="muted">No test has been recorded yet. Take one from the Tests page and it will appear here.</p>
        ) : (
          <table className="table">
            <thead><tr><th>Area</th><th>Average</th><th>Tests</th></tr></thead>
            <tbody>
              {areas.map((a) => (
                <tr key={a.key}>
                  <td><b>{a.name}</b><div className="muted small">{new Date(a.last).toLocaleDateString('en-GB')}</div></td>
                  <td>{a.avg.toFixed(1)}</td>
                  <td>{a.tests}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className="muted small">Trail Making runs are saved in seconds. This report turns each Trail Making run into a points score before averaging, where a lower time gives more points, so a faster average ranks higher. This is a deliberate improvement on the original report.</p>
      </div>
      <div className="card">
        <h2>Past runs</h2>
        {past.length === 0 ? (
          <p className="muted">Nothing here yet. Your first saved run will start the list.</p>
        ) : past.map((r, i) => (
          <div key={i} className="historyrow">
            <span><b>{r.testName}</b> <span className="muted small">{new Date(runDate(r)).toLocaleDateString('en-GB')}</span></span>
            <span className="muted small">{SPAN_KEYS.includes(r.key) ? `score ${r.score} ${Number(r.score) === 1 ? 'digit' : 'digits'}` : `score ${r.score}`} · accuracy {SPAN_KEYS.includes(r.key) ? '—' : pct(r.accuracy)}</span>
          </div>
        ))}
      </div>
      <p className="muted small">Scores from different tests are not directly comparable, so treat each area separately. <Link to="/tests" className="link">Take another test</Link></p>
    </div>
  );
}

/* ================= /discover/topics/:id ================= */
export function TopicDetailPage() {
  const { slug } = useParams();
  const topic = decodeURIComponent(slug || '');
  const list = ARTICLES.filter((a) => a.category === topic);
  return (
    <div className="page">
      <Link to="/app/discover/topics" className="backlink">← All topics</Link>
      <Head kicker="TOPIC" title={topic} sub={`${list.length} article${list.length === 1 ? '' : 's'} in this collection.`} />
      {list.length === 0 ? (
        <div className="card empty"><p>No articles in this topic yet.</p><Link className="btn primary" to="/app/discover">Browse all articles</Link></div>
      ) : (
        <div className="articlegrid">
          {list.map((a) => (
            <Link key={a.slug} to={`/app/discover/${a.slug}`} className="card articlecard">
              <div className="kicker">{a.category.toUpperCase()}</div>
              <h2>{a.title}</h2>
              <p className="muted small">{a.summary}</p>
              <span className="link">Read ›</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/* ================= /reset-password and /verify-email ================= */
function SimpleAuthShell({ title, lead, children }) {
  return (
    <div className="authpage">
      <div className="authhero">
        <div className="brandline"><img className="logoimg big" src={`${import.meta.env.BASE_URL}logo.png`} alt="Wiastro Mind Trainer logo" /><span className="brandcaps">MIND TRAINER</span></div>
        <h1>{title}</h1>
        <p className="hero-lead">{lead}</p>
      </div>
      <div className="authpanel">
        <div className="authcard">{children}</div>
      </div>
    </div>
  );
}

export function ResetPasswordPage() {
  const { resetPassword } = useApp();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [pass, setPass] = useState('');
  const [pass2, setPass2] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (pass !== pass2) { setError('The two passwords do not match.'); return; }
    setBusy(true);
    const err = await resetPassword(token, pass);
    setBusy(false);
    if (err) setError(err); else setDone(true);
  };
  return (
    <SimpleAuthShell title="Choose a new password." lead="Pick a new password for your WIASTRO account. All other devices are signed out.">
      <Link to="/login" className="backlink">← Back to sign in</Link>
      <h2>Reset your password</h2>
      {done ? (
        <div className="notice">Your password has been changed. <Link to="/login">Log in with the new password ›</Link></div>
      ) : !token ? (
        <div className="notice">This page needs a reset link. <Link to="/forgot-password">Ask for a new link ›</Link></div>
      ) : (
        <form onSubmit={submit}>
          <label className="field"><span>New password <b>*</b></span><input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder="At least 8 characters" required autoComplete="new-password" /></label>
          <label className="field"><span>Repeat new password <b>*</b></span><input type="password" value={pass2} onChange={(e) => setPass2(e.target.value)} placeholder="Repeat the password" required autoComplete="new-password" /></label>
          {error && <div className="error">{error}</div>}
          <button className="btn primary full" type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Change password'}</button>
        </form>
      )}
    </SimpleAuthShell>
  );
}

export function VerifyEmailPage() {
  const { verifyEmail, user, resendVerification, emailConfigured } = useApp();
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const [state, setState] = useState('working');
  const [error, setError] = useState('');
  const [resent, setResent] = useState('');

  useEffect(() => {
    if (!token) { setState('missing'); return; }
    let live = true;
    verifyEmail(token).then((err) => {
      if (!live) return;
      if (err) { setError(err); setState('failed'); } else setState('done');
    });
    return () => { live = false; };
  }, [token]);

  const resend = async () => {
    const res = await resendVerification();
    if (res.error) setResent(res.error);
    else if (res.devVerifyLink) setResent(`Email delivery is in development mode. Open this link: ${res.devVerifyLink}`);
    else setResent('A new link is on its way. Check your inbox.');
  };

  return (
    <SimpleAuthShell title="Verify your email." lead="A verified email keeps your account safe and lets you reset your password.">
      {state === 'working' && <p className="muted">Checking your link…</p>}
      {state === 'done' && (
        <div className="notice">
          Your email address is verified. {user ? <Link to="/app">Back to the app ›</Link> : <Link to="/login">Log in ›</Link>}
        </div>
      )}
      {state === 'failed' && (
        <div className="notice">
          {error}
          {user && emailConfigured && <div style={{ marginTop: 8 }}><button className="btn primary" onClick={resend}>Send a new link</button></div>}
          {resent && <p className="small" style={{ margin: '8px 0 0' }}>{resent}</p>}
          {!emailConfigured && <p className="small" style={{ margin: '8px 0 0' }}>Email sending is not switched on yet.</p>}
        </div>
      )}
      {state === 'missing' && (
        <div className="notice">
          This page needs the link from your verification email.
          {user && emailConfigured && <div style={{ marginTop: 8 }}><button className="btn primary" onClick={resend}>Send a new link</button></div>}
          {resent && <p className="small" style={{ margin: '8px 0 0' }}>{resent}</p>}
          {!emailConfigured && <p className="small" style={{ margin: '8px 0 0' }}>Email sending is not switched on yet.</p>}
          {!user && <p><Link to="/login">Back to sign in ›</Link></p>}
        </div>
      )}
    </SimpleAuthShell>
  );
}

export function GameAliasPage() {
  const { gameId } = useParams();
  const game = GAME_MAP[gameId];
  return <Link to={game ? `/app/games/${game.slug}` : '/app/games'} replace>{game ? game.name : 'Games'}</Link>;
}
