// What Splitty says about the week, on Home and in reminders. Moods are the shared Splitty art (design/src/moods.ts).
import type { Streak, Week } from "./week.ts";

export type Mood = "glowing" | "chill" | "hopeful" | "raised" | "worried" | "sweating" | "sad" | "crying" | "wrecked" | "dusting" | "ghost";

const pick = <T>(list: T[], seed: string) => {
  let h = 0;
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return list[Math.abs(h) % list.length];
};
const fill = (s: string, v: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? ""));
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

const LINES: Record<Week["state"], { mood: Mood; lines: string[] }> = {
  "no-goal": { mood: "hopeful", lines: ["How many workouts a week are we going for?"] },
  "warm-up": { mood: "hopeful", lines: ["Warm-up week! It doesn't count against you. Your first full week starts Monday.", "This week is a warm-up. Get a feel for it, the real count starts Monday."] },
  met: { mood: "glowing", lines: ["Goal met! {done} of {goal} this week. Anything extra is a bonus.", "{goal} for {goal}. That's the week done, and done well.", "Week's in the bag. Look at you go!"] },
  "on-track": { mood: "chill", lines: ["{done} of {goal} so far, {left} to go. Plenty of time.", "On track: {togo} left and {days} still open.", "Nice and steady. {togo} more this week."] },
  tight: { mood: "worried", lines: ["{togo} to go and only {days} left. Don't leave it to Sunday.", "It's getting tight: {togo}, {days}. Today would be a good day.", "{days} left for {togo}. One rest day, max."] },
  "every-day": { mood: "sweating", lines: ["{togo}, {days} left. Every day from here!", "No more rest days this week: {togo} in {days}.", "It's now or never: {togo} to go, {days} left."] },
  "out-of-reach": { mood: "sad", lines: ["This week's out of reach. Get one in anyway, it still counts.", "We'll get the next one. A workout today still helps.", "Can't make {goal} this week, but every rep still counts."] },
};

/** Splitty's mood and line for Home. */
export function homeLine(week: Week, streak: Streak, loggedToday: boolean, seed: string): { mood: Mood; line: string } {
  const vars = { done: week.done, goal: week.goal ?? 0, left: week.need, togo: plural(week.need, "workout"), days: plural(week.daysLeft, "day") };
  if (loggedToday && (week.state === "out-of-reach" || week.state === "warm-up")) {
    return { mood: "glowing", line: pick(week.state === "warm-up" ? ["Great start! This week's a warm-up, the real count starts Monday."] : ["Nice one today! The goal's out of reach this week, but every workout still counts."], seed) };
  }
  if (week.state !== "no-goal" && week.state !== "met" && loggedToday) {
    return { mood: "glowing", line: fill(pick(["Nice one today! {togo} more this week.", "That's {done} of {goal}. Rest up, you earned it.", "Done for today. {togo} left this week."], seed), vars) };
  }
  const { mood, lines } = LINES[week.state];
  let line = fill(pick(lines, seed), vars);
  if (streak.weeks >= 2 && week.state !== "met" && week.state !== "out-of-reach") line += ` Your ${streak.weeks}-week streak is on the line.`;
  if (week.state === "met" && streak.weeks >= 2) line += ` That's ${streak.weeks} weeks in a row.`;
  return { mood, line };
}

/** The heads-up push: only when the week is getting tight. Null means stay quiet. */
export function headsUp(week: Week, streak: Streak, seed: string): string | null {
  if (!week.goal || week.need === 0 || !["tight", "every-day"].includes(week.state)) return null;
  const vars = { days: plural(week.daysLeft, "day"), togo: plural(week.need, "workout"), goal: week.goal };
  const base = fill(pick(["Only {days} left and {togo} to go. Still on for {goal} this week?", "Heads up: {togo} to go, {days} left. Can you still make {goal}?", "{days} left, {togo} to go. Today's a good day for one."], seed), vars);
  return streak.weeks >= 1 ? `${base} Your ${plural(streak.weeks, "week")} streak is riding on it 🔥` : base;
}

/** The everyday nudge (off unless switched on): any day nothing's logged and the week isn't done. */
export function dailyNudge(week: Week, seed: string): string | null {
  if (!week.goal || week.need === 0 || week.state === "out-of-reach") return null;
  return fill(pick(["Workout today? {togo} to go this week.", "Your sneakers miss you. {togo} left this week.", "Quick one today? {done} of {goal} so far."], seed), { togo: plural(week.need, "workout"), done: week.done, goal: week.goal });
}

/** Said right after a save. */
export function savedLine(pr: boolean, up: boolean | null, seed: string) {
  if (pr) return pick(["New personal best! 🏆", "That's a PR! 🏆", "Best ever! 🏆"], seed);
  if (up) return pick(["Better than last time 💪", "Stronger already 💪", "Progress! 💪"], seed);
  return pick(["Saved! 💪", "Logged. Keep going!", "Got it 💪"], seed);
}
