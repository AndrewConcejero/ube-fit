// Everything Splitty says: Home, the "Saved" bubble, tap-for-a-quip, and the pushes. English only.
// Lines are picked by a seed (person + day, or the saved set's id), so they change day to day but stay put within a day.
// Rule of thumb for adding lines: short, kind, a bit cheeky, never guilt-trippy. No long dashes.
import type { Form, Streak, Week } from "./week.ts";

export type Mood = "glowing" | "chill" | "hopeful" | "raised" | "worried" | "sweating" | "sad" | "crying" | "wrecked" | "dusting" | "ghost";

const hash = (seed: string) => {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
};
export const pick = <T>(list: T[], seed: string) => list[hash(seed) % list.length];
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;
const varsOf = (week: Week, streak?: Streak) => ({
  done: week.done, goal: week.goal ?? 0, togo: plural(week.need, "workout"), days: plural(week.daysLeft, "day"),
  weeks: plural(streak?.weeks ?? 0, "week"), streak: `${streak?.weeks ?? 0}-week`, run: streak?.weeks ?? 0,
});

// ---- Home: how the week is going ----
const WEEK: Record<Week["state"], { mood: Mood; lines: string[] }> = {
  "no-goal": { mood: "hopeful", lines: ["How many workouts a week are we going for?", "Pick a weekly goal and I'll keep you honest.", "First things first: how many a week?"] },
  "warm-up": { mood: "hopeful", lines: [
    "Warm-up week! It doesn't count against you. Your first full week starts Monday.",
    "This week is a warm-up. Get a feel for it, the real count starts Monday.",
    "Practice round! Nothing counts against you until Monday.",
    "We're just stretching this week. Monday, we go for real.",
  ] },
  met: { mood: "glowing", lines: [
    "Goal met! {done} of {goal} this week. Anything extra is a bonus.",
    "{goal} for {goal}. That's the week done, and done well.",
    "Week's in the bag. Look at you go!",
    "Goal smashed. Rest, stretch, or show off. Your call.",
    "Done and dusted. I'm doing a little victory wiggle.",
    "That's the week. You kept your promise to yourself.",
    "Weekly goal: complete. Bonus workouts earn bonus respect.",
    "You did it! I'd high-five you if I had free hands.",
  ] },
  "on-track": { mood: "chill", lines: [
    "{done} of {goal} so far, {togo} to go. Plenty of time.",
    "On track: {togo} left and {days} still open.",
    "Nice and steady. {togo} more this week.",
    "Cruising. {togo} to go, no rush yet.",
    "Right on schedule. {done} down, {togo} to go.",
    "Looking good this week. {days} left for {togo}.",
    "You've got room. Just don't get too comfy.",
    "Plenty of week left. {togo} to fill it with.",
  ] },
  tight: { mood: "worried", lines: [
    "{togo} to go and only {days} left. Don't leave it to Sunday.",
    "It's getting tight: {togo}, {days}. Today would be a good day.",
    "{days} left for {togo}. One rest day, max.",
    "Not panicking. Just mildly concerned. {togo}, {days}.",
    "The week is running out faster than my patience. {togo} to go.",
    "One rest day left in the bank. Spend it wisely.",
    "Tick tock. {togo} in {days}.",
    "If today's a rest day, tomorrow can't be.",
  ] },
  "every-day": { mood: "sweating", lines: [
    "{togo}, {days} left. Every day from here!",
    "No more rest days this week: {togo} in {days}.",
    "It's now or never: {togo} to go, {days} left.",
    "Every day counts now. Literally every day.",
    "Zero wiggle room. {togo} in {days}. Let's go!",
    "Rest days are cancelled. {togo} to go.",
    "I'm sweating and I'm not even the one working out.",
    "Full send: {togo} in {days}.",
  ] },
  "out-of-reach": { mood: "sad", lines: [
    "This week's out of reach. Get one in anyway, it still counts.",
    "We'll get the next one. A workout today still helps.",
    "Can't make {goal} this week, but every rep still counts.",
    "This week got away. Next Monday is a clean slate.",
    "The goal's gone, but your muscles don't know that. Go anyway.",
    "Not this week. That's okay. One workout keeps the rust off.",
  ] },
};
const LOGGED_TODAY = [
  "Nice one today! {togo} more this week.",
  "That's {done} of {goal}. Rest up, you earned it.",
  "Done for today. {togo} left this week.",
  "Today: handled. {togo} to go.",
  "Look who showed up! {done} of {goal} now.",
  "Another one in the books. {togo} left.",
  "You moved today. I'm proud of you. {togo} to go.",
  "That workout counted. {done} down.",
];
const LOGGED_OUT_OF_REACH = ["Nice one today! The goal's out of reach this week, but every workout still counts.", "Love that you went anyway. That's how habits stick.", "A workout in a lost week is the best kind. Respect."];
const LOGGED_WARM_UP = ["Great start! This week's a warm-up, the real count starts Monday.", "First workout logged! Monday we start counting for real.", "Off to a flying start. Keep this energy for Monday."];
const AT_RISK = [" Your {streak} streak is on the line.", " Don't break the {streak} streak!", " {weeks} in a row is riding on this.", " Protect the streak: {weeks} and counting."];
const STREAK_MET = [" That's {weeks} in a row.", " {weeks} in a row now!", " Streak: {weeks} and growing.", " {weeks} straight. Unreal."];

/** What Splitty says when it's his shape talking, not the week. Shown on some days instead of the week line. */
const FORM_LINES: Partial<Record<Form, string[]>> = {
  toned: ["Feeling toned! Two weeks in and my arms are showing up.", "Is it me, or do I have arms now?"],
  buff: ["Look at these arms! {weeks} did this.", "I'm getting buff. My banana feels lighter.", "Buff mode unlocked. Don't stop now."],
  jacked: ["I'm JACKED. I had to get a bigger banana.", "{weeks} straight. I bench my own body weight. Probably.", "These arms didn't build themselves. Well, you built them."],
  legend: ["Legend status. {weeks}. They'll write songs about this.", "I wear the crown because you earned it.", "{weeks} in a row. I don't even recognize myself. I love it."],
  frail: ["I'm getting a bit wobbly. One workout would help.", "Feeling frail. Even my banana feels heavy.", "My muscles filed a missing persons report."],
  skeleton: ["I'm literally skin and bones. Please, one workout.", "Rattle rattle. That's my bones asking for a jog.", "I can see my own ribs. Help."],
  dusting: ["I'm crumbling away here. A workout would glue me back.", "Bits of me are blowing away. Catch me with a workout?"],
  ghost: ["Boo. I'm the ghost of your old routine.", "I've passed on. A workout can bring me back.", "Ooooo... remember when we used to work out?"],
};

export const FORM_MOOD: Record<Form, Mood> = { plain: "chill", fresh: "glowing", toned: "glowing", buff: "glowing", jacked: "glowing", legend: "glowing", sad: "sad", crying: "crying", frail: "wrecked", skeleton: "sad", dusting: "dusting", ghost: "ghost" };
const DECAYED = new Set<Form>(["frail", "skeleton", "dusting", "ghost"]);
const BIG = new Set<Form>(["buff", "jacked", "legend"]);

/** Splitty's mood and line for Home. */
export function homeLine(week: Week, streak: Streak, loggedToday: boolean, seed: string, form: Form = "plain"): { mood: Mood; line: string } {
  const vars = varsOf(week, streak);
  if (loggedToday && week.state === "warm-up") return { mood: "glowing", line: pick(LOGGED_WARM_UP, seed) };
  if (loggedToday && week.state === "out-of-reach") return { mood: "glowing", line: pick(LOGGED_OUT_OF_REACH, seed) };
  if (loggedToday && week.state !== "no-goal" && week.state !== "met") return { mood: "glowing", line: fill(pick(LOGGED_TODAY, seed), vars) };
  // a worn-down Splitty always says so; a buff one shows off on about half the days, when the week is going fine
  const formLines = FORM_LINES[form];
  if (formLines && (DECAYED.has(form) || (BIG.has(form) && ["met", "on-track"].includes(week.state) && pick([true, false], seed + "form")))) {
    return { mood: FORM_MOOD[form], line: fill(pick(formLines, seed), vars) };
  }
  const { mood, lines } = WEEK[week.state];
  let line = fill(pick(lines, seed), vars);
  if (streak.weeks >= 2 && week.state !== "met" && week.state !== "out-of-reach") line += fill(pick(AT_RISK, seed + "s"), vars);
  if (week.state === "met" && streak.weeks >= 2) line += fill(pick(STREAK_MET, seed + "s"), vars);
  return { mood, line };
}

// ---- tap Splitty for a quip ----
const QUIPS = [
  "Fun fact: I've never skipped leg day. I don't have legs.",
  "Hydrate! I'm mostly ube and a little bit water.",
  "The hardest part is putting your shoes on. You've got this.",
  "Progress is slow until it isn't.",
  "Sore today, strong tomorrow.",
  "Rest days count too. Just not every day.",
  "A short workout beats a perfect plan you never start.",
  "I believe in you. Also in snacks after.",
  "One more rep. Okay, maybe two.",
  "Your future self is cheering. Quietly. Out of breath.",
  "Stretch! Your hamstrings will send a thank-you note.",
  "Motivation comes and goes. Habits stay.",
  "Swimming laps works muscles you forgot you had.",
  "Small plates add up. 2.5 kg at a time.",
  "Consistency beats intensity. Show up, then show off.",
  "Tap me again. I dare you.",
  "Running late? Run there.",
  "I'm a purple yam. If I can do it, you can do it.",
  "Breathe out on the hard part.",
  "Sleep is a workout supplement. Free, too.",
];
const FORM_QUIPS: Partial<Record<Form, string[]>> = {
  fresh: ["New headband. Feeling sporty.", "One week down. Headband on."],
  toned: ["Check out these guns. Small guns. Water pistols. But guns."],
  buff: ["Flexing counts as cardio, right?", "I had to get my banana resized."],
  jacked: ["Spot me? Kidding, I've got this dumbbell.", "Do you even lift? Oh wait, you do. A lot."],
  legend: ["Bow before the ube king.", "This crown is heavy. Good thing I'm jacked."],
  frail: ["Careful, I'm fragile.", "Gently please. I bruise easily now."],
  skeleton: ["Spooky scary skeleton. Not by choice.", "Got milk? My bones would like some."],
  dusting: ["Don't sneeze, I'll blow away."],
  ghost: ["Boo! Okay, a workout would really cheer me up.", "I'm see-through now. Thanks for that."],
};
/** A handful of quips for tapping Splitty on Home, his shape's own first, the rest shuffled by day. */
export function quipsFor(form: Form, seed: string): string[] {
  const score = (s: string) => hash(seed + s);
  return [...(FORM_QUIPS[form] ?? []), ...[...QUIPS].sort((a, b) => score(a) - score(b))].slice(0, 8);
}

// ---- pushes ----
const HEADS_UP = [
  "Only {days} left and {togo} to go. Still on for {goal} this week?",
  "Heads up: {togo} to go, {days} left. Can you still make {goal}?",
  "{days} left, {togo} to go. Today's a good day for one.",
  "Quick check: {togo} still to go this week, {days} left. Got a slot?",
  "Your week is getting tight. {togo} in {days}.",
  "Psst. {togo} to go and the week's nearly over.",
  "Still on for {goal}? You'll need {togo} in {days}.",
  "Today's the day to keep the week alive. {togo} to go.",
  "Sneakers on? {togo} left, {days} to do it.",
  "Don't let the week win. {togo} in {days}.",
  "It's crunch time (the good kind). {togo} to go.",
  "Your goal of {goal} needs {togo} more. {days} left.",
];
const STREAK_TAIL = [" Your {streak} streak is riding on it 🔥", " Keep the {streak} streak alive 🔥", " {weeks} in a row on the line 🔥", " Don't let {weeks} of work slip 🔥", " Splitty's muscles depend on it 💪"];
const DAILY = [
  "Workout today? {togo} to go this week.",
  "Your sneakers miss you. {togo} left this week.",
  "Quick one today? {done} of {goal} so far.",
  "Even 20 minutes counts. {togo} left this week.",
  "Move a little today? Future you says thanks.",
  "A walk, a swim, a set. Anything counts. {togo} to go.",
  "Splitty here. Is today a gym day?",
  "{done} of {goal} so far. Let's make it {next}.",
  "No pressure. Okay, a little pressure. {togo} to go.",
  "Today's forecast: 100% chance of feeling good after a workout.",
  "Your muscles called. They want to hang out.",
  "Got 30 minutes? That's a workout.",
];
const COMEBACK: Partial<Record<Form, string[]>> = {
  sad: ["I miss you! One workout this week and I'll perk right up.", "Haven't seen you in a while. A quick one this week?"],
  crying: ["I'm getting out of shape without you 😢 One workout heals me a step.", "Two weeks without a workout. I'm crying into my banana."],
  frail: ["I'm getting frail 😟 One workout this week brings me back a step.", "My arms are noodles now. Help me out with a workout?"],
  skeleton: ["I'm skin and bones 💀 A workout this week puts some meat back on.", "Rattle rattle. That's me. A workout would really help."],
  dusting: ["I'm crumbling into dust. Save me with a workout this week?", "Bits of me are blowing away. One workout?"],
  ghost: ["Boo 👻 I'm the ghost of your old routine. One workout brings me back.", "I've turned into a ghost. Any workout, any size, revives me."],
};

/** The heads-up push: only when the week is getting tight. Null means stay quiet. */
export function headsUp(week: Week, streak: Streak, seed: string): string | null {
  if (!week.goal || week.need === 0 || !["tight", "every-day"].includes(week.state)) return null;
  const base = fill(pick(HEADS_UP, seed), varsOf(week, streak));
  return streak.weeks >= 1 ? base + fill(pick(STREAK_TAIL, seed + "t"), varsOf(week, streak)) : base;
}

/** The everyday nudge (off unless switched on): any day nothing's logged and the week isn't done. */
export function dailyNudge(week: Week, seed: string): string | null {
  if (!week.goal || week.need === 0 || week.state === "out-of-reach" || week.state === "warm-up") return null;
  return fill(pick(DAILY, seed), { ...varsOf(week), next: week.done + 1 });
}

/** When Splitty is wearing down (weeks missed) and nothing's logged this week yet. */
export function comeback(form: Form, seed: string): string | null {
  const lines = COMEBACK[form];
  return lines ? pick(lines, seed) : null;
}

// ---- right after a save ----
const SAVED = {
  pr: ["New personal best! 🏆", "That's a PR! 🏆", "Best ever! 🏆", "Record broken! 🏆", "You've never done that before! 🏆", "PR alert! 🏆", "Personal best, baby! 🏆", "New high score! 🏆", "Look at that, a new best! 🏆", "History made! 🏆"],
  up: ["Better than last time 💪", "Stronger already 💪", "Progress! 💪", "Up from last time 💪", "That's an improvement 💪", "Leveling up 💪", "Getting better every time 💪", "Nice step up 💪", "You beat last time 💪", "Moving in the right direction 💪"],
  same: ["Matched last time. Solid 💪", "Same as last time. Next time, a tiny bit more?", "Holding steady 💪", "Consistent! That's the foundation.", "Right where you left off 💪", "Locked in 💪"],
  down: ["Logged. Off days happen 💪", "Saved. Showing up is what counts.", "Not every day is a PR day. Still counts!", "Got it. Lighter days build stronger weeks.", "Saved! Rest well tonight.", "Logged. Some days are for maintenance."],
  first: ["First one logged! Next time I'll start you from here.", "Saved! Now we have a baseline.", "Logged! Next time, beat this.", "First entry. The journey begins 💪", "Got it! This is your starting line."],
};
const GOAL_MET = ["🎉 Weekly goal met!", "🎉 That's the week done!", "🎉 Goal smashed!", "🎉 Week complete!", "🎉 You did it! Goal met!", "🎉 Week: conquered!"];

/** Said right after a save. `up` is null the first time, else whether it beat last time; `same` when it matched exactly. */
export function savedLine(pr: boolean, up: boolean | null, seed: string, same = false) {
  if (pr) return pick(SAVED.pr, seed);
  if (up === null) return pick(SAVED.first, seed);
  if (up) return pick(SAVED.up, seed);
  return pick(same ? SAVED.same : SAVED.down, seed);
}
export function goalMetLine(streakWeeks: number, seed: string) {
  const base = pick(GOAL_MET, seed);
  return streakWeeks >= 2 ? `${base} ${streakWeeks} weeks in a row 🔥` : base;
}
