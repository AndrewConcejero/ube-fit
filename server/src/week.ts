// The weekly goal and the weekly streak. Weeks run Monday to Sunday. A workout day is any day with at least one set.
//  - This week: how many done, how many to go, how many days are left, and how tight that is.
//  - Streak: weeks in a row the goal was met (this week joins it the moment it's met).
//  - Record: "met 7 of 8 weeks" since the first week they logged anything.
import type { Db } from "./db.ts";
import { addDays, weekday } from "./dates.ts";

export type WeekState = "met" | "on-track" | "tight" | "every-day" | "out-of-reach" | "warm-up" | "no-goal";
export type DayState = "done" | "missed" | "today" | "ahead";
export type Week = {
  start: string; goal: number | null; done: number; need: number; daysLeft: number; state: WeekState;
  days: { date: string; state: DayState }[];
};
export type Streak = { weeks: number; best: number; met: number; total: number; /** weeks in a row missed, up to last week */ missed: number; history: { start: string; done: number; goal: number; met: boolean }[] };

export const weekStart = (d: string) => addDays(d, -((weekday(d) + 6) % 7));

/** Starting mid-week with the goal already out of reach isn't a failure: the first week is a warm-up. */
export function warmUp(week: Week, firstWorkout: string | undefined): Week {
  const first = firstWorkout ? weekStart(firstWorkout) : week.start;
  return week.state === "out-of-reach" && first >= week.start ? { ...week, state: "warm-up" } : week;
}

/** Days with any set, from `from` on. */
export function workoutDays(db: Db, userId: string, from = "0000-00-00"): Set<string> {
  const rows = db.prepare("SELECT DISTINCT date FROM sets WHERE user_id=? AND date>=?").all(userId, from) as { date: string }[];
  return new Set(rows.map((r) => r.date));
}

/** The goal that applied in a given week: changing the goal never rewrites how past weeks are judged. */
export function goalFor(db: Db, userId: string, start: string): number | null {
  const row = db.prepare("SELECT goal FROM goal_weeks WHERE user_id=? AND week<=? ORDER BY week DESC LIMIT 1").get(userId, start) as { goal: number } | undefined;
  if (row) return row.goal;
  // weeks before the first goal was set are judged by that first goal
  const first = db.prepare("SELECT goal FROM goal_weeks WHERE user_id=? ORDER BY week ASC LIMIT 1").get(userId) as { goal: number } | undefined;
  return first?.goal ?? null;
}

export function setGoal(db: Db, userId: string, goal: number, today: string) {
  db.prepare("INSERT INTO goal_weeks (user_id, week, goal) VALUES (?,?,?) ON CONFLICT (user_id, week) DO UPDATE SET goal=excluded.goal").run(userId, weekStart(today), goal);
  db.prepare("UPDATE users SET weekly_goal=? WHERE id=?").run(goal, userId);
}

export function weekOf(days: Set<string>, goal: number | null, today: string): Week {
  const start = weekStart(today);
  const list = Array.from({ length: 7 }, (_, i) => addDays(start, i)).map((date) => ({
    date,
    state: (days.has(date) ? "done" : date < today ? "missed" : date === today ? "today" : "ahead") as DayState,
  }));
  const done = list.filter((d) => d.state === "done").length;
  // days still open: today (if nothing logged yet) and every day after it
  const daysLeft = list.filter((d) => d.state === "today" || d.state === "ahead").length;
  if (!goal) return { start, goal: null, done, need: 0, daysLeft, state: "no-goal", days: list };
  const need = Math.max(0, goal - done);
  const slack = daysLeft - need;
  const state: WeekState = need === 0 ? "met" : slack < 0 ? "out-of-reach" : slack === 0 ? "every-day" : slack === 1 ? "tight" : "on-track";
  return { start, goal, done, need, daysLeft, state, days: list };
}

export function streakOf(db: Db, userId: string, today: string, days = workoutDays(db, userId)): Streak {
  const thisWeek = weekStart(today);
  const first = [...days].sort()[0];
  if (!first) return { weeks: 0, best: 0, met: 0, total: 0, missed: 0, history: [] };
  const history: Streak["history"] = [];
  for (let w = weekStart(first); w <= thisWeek; w = addDays(w, 7)) {
    const goal = goalFor(db, userId, w) ?? 0;
    let done = 0;
    for (let i = 0; i < 7; i++) if (days.has(addDays(w, i))) done++;
    history.push({ start: w, done, goal, met: goal > 0 && done >= goal });
  }
  // the week in progress only counts once it's met: an unfinished week hasn't failed yet.
  // The very first week is a warm-up (people start mid-week): it counts if met, never as a miss.
  const judged = history.filter((h, i) => (h.start < thisWeek && i > 0) || h.met);
  let weeks = 0;
  for (let i = judged.length - 1; i >= 0 && judged[i].met; i--) weeks++;
  let missed = 0;
  for (let i = judged.length - 1; i >= 0 && !judged[i].met; i--) missed++;
  let best = 0;
  let run = 0;
  for (const h of judged) {
    run = h.met ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return { weeks, best, met: judged.filter((h) => h.met).length, total: judged.length, missed, history: history.slice(-8) };
}

// ---- Splitty's shape ----
// Weeks in a row make Splitty buffer; weeks missed in a row wear him down, all the way to a ghost.
// Every workout this week heals him one step, so coming back always shows.
export type Form = "plain" | "fresh" | "toned" | "buff" | "jacked" | "legend" | "sad" | "crying" | "frail" | "skeleton" | "dusting" | "ghost";
export const BUFF_LADDER: { form: Form; from: number; label: string }[] = [
  { form: "legend", from: 12, label: "Legend" },
  { form: "jacked", from: 8, label: "Jacked" },
  { form: "buff", from: 4, label: "Buff" },
  { form: "toned", from: 2, label: "Toned" },
  { form: "fresh", from: 1, label: "Warmed up" },
];
export const DECAY_LADDER: { form: Form; from: number; label: string }[] = [
  { form: "ghost", from: 6, label: "Ghost of gains past" },
  { form: "dusting", from: 5, label: "Crumbling" },
  { form: "skeleton", from: 4, label: "Skin and bones" },
  { form: "frail", from: 3, label: "Frail" },
  { form: "crying", from: 2, label: "Out of shape" },
  { form: "sad", from: 1, label: "Missing you" },
];

export function formOf(streak: Streak, week: Week): { form: Form; label: string; next: string | null } {
  if (streak.weeks > 0) {
    const i = BUFF_LADDER.findIndex((l) => streak.weeks >= l.from);
    const up = BUFF_LADDER[i - 1];
    return { form: BUFF_LADDER[i].form, label: BUFF_LADDER[i].label, next: up ? `Next for Splitty: ${up.label} at ${up.from} weeks in a row` : "Splitty is at his peak. Keep the crown!" };
  }
  const steps = Math.max(0, streak.missed - week.done);
  const d = DECAY_LADDER.find((l) => steps >= l.from);
  if (!d) return { form: "plain", label: "", next: "Meet this week's goal and Splitty starts getting buff" };
  return { form: d.form, label: d.label, next: "Every workout this week brings Splitty back a step" };
}
