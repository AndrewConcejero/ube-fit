// The Insights tab: the bigger picture, in a few pictures and plain words.
//  - weeks: the last 12 weeks against the goal
//  - groups: muscle balance over the last 30 days, and when each group was last trained
//  - month: this month against last month (workouts, sets, kg lifted, km, swim)
//  - weekdays: which days you actually work out (last 12 weeks)
//  - improved: the exercise that's come furthest
//  - comments: Splitty's take, at most four lines
import type { Db } from "./db.ts";
import { addDays, monthOf, weekday } from "./dates.ts";
import { GROUPS, type Group, type Kind } from "./exercises.ts";
import { lowerIsBetter, sessionsOf, type SetRow } from "./progress.ts";
import { goalFor, weekStart, workoutDays } from "./week.ts";

type Ex = { id: string; name: string; emoji: string; kind: Kind; group: Group };
export type Comment = { emoji: string; tone: "good" | "watch" | "info"; text: string };

const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
/** A group not trained for this many days gets a gentle mention. */
const NEGLECT_DAYS = 10;
const daysBetween = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
const plural = (n: number, one: string, many = one + "s") => `${n} ${n === 1 ? one : many}`;

export function buildInsights(db: Db, userId: string, today: string, exercises: Ex[]) {
  const exOf = new Map(exercises.map((e) => [e.id, e]));
  const rows = db.prepare("SELECT * FROM sets WHERE user_id=? ORDER BY date, created_at").all(userId) as SetRow[];
  const days = workoutDays(db, userId);

  // ---- the last 12 weeks against the goal ----
  const thisWeek = weekStart(today);
  const weeks = Array.from({ length: 12 }, (_, i) => addDays(thisWeek, (i - 11) * 7)).map((start) => {
    let done = 0;
    for (let d = 0; d < 7; d++) if (days.has(addDays(start, d))) done++;
    const goal = goalFor(db, userId, start);
    return { start, done, goal, met: !!goal && done >= goal, current: start === thisWeek };
  });
  const first = [...days].sort()[0];
  const judged = weeks.filter((w) => !w.current && first && addDays(w.start, 6) >= first && w.goal);

  // ---- muscle balance, last 30 days ----
  const since = addDays(today, -29);
  const groups = GROUPS.map((g) => {
    const mine = rows.filter((r) => exOf.get(r.exercise)?.group === g.id);
    const recent = mine.filter((r) => r.date >= since);
    const last = mine.at(-1)?.date ?? null;
    return { id: g.id, name: g.name, emoji: g.emoji, sets: recent.length, days: new Set(recent.map((r) => r.date)).size, lastDate: last, daysAgo: last ? daysBetween(last, today) : null };
  });

  // ---- this month against last month ----
  const month = monthOf(today);
  const prevMonth = monthOf(addDays(`${month}-01`, -1));
  const totals = (m: string) => {
    const r = rows.filter((x) => x.date.startsWith(m));
    const kindOf = (x: SetRow) => exOf.get(x.exercise)?.kind;
    return {
      workouts: new Set(r.map((x) => x.date)).size,
      sets: r.length,
      kgLifted: Math.round(r.filter((x) => kindOf(x) === "weights").reduce((a, x) => a + (x.weight_kg ?? 0) * (x.reps ?? 0), 0)),
      km: Math.round(r.filter((x) => kindOf(x) === "cardio").reduce((a, x) => a + (x.meters ?? 0), 0) / 100) / 10,
      swimM: r.filter((x) => kindOf(x) === "swim").reduce((a, x) => a + (x.meters ?? 0), 0),
    };
  };
  const monthNow = totals(month);
  const monthBefore = totals(prevMonth);

  // ---- which days you work out, last 12 weeks (Monday first) ----
  const from = weeks[0].start;
  const weekdays = [1, 2, 3, 4, 5, 6, 0].map((wd) => ({ day: DAY_NAMES[wd].slice(0, 3), count: [...days].filter((d) => d >= from && weekday(d) === wd).length }));

  // ---- the exercise that's come furthest (two sessions at least) ----
  let improved: { id: string; name: string; emoji: string; from: string; to: string; pct: number } | null = null;
  for (const e of exercises) {
    const s = sessionsOf(e.kind, rows.filter((r) => r.exercise === e.id)).filter((x) => x.value > 0);
    if (s.length < 2) continue;
    const a = s[0].value;
    const b = s.at(-1)!.value;
    const pct = lowerIsBetter(e.kind) ? (a - b) / a : (b - a) / a;
    if (pct > 0 && (!improved || pct > improved.pct)) improved = { id: e.id, name: e.name, emoji: e.emoji, from: s[0].label, to: s.at(-1)!.label, pct: Math.round(pct * 100) / 100 };
  }

  // ---- Splitty's take ----
  const comments: Comment[] = [];
  if (judged.length >= 2) {
    const hit = judged.filter((w) => w.met).length;
    comments.push(hit / judged.length >= 0.75
      ? { emoji: "🎯", tone: "good", text: `You hit your goal ${hit} of the last ${plural(judged.length, "week")}. That's a real habit.` }
      : { emoji: "🎯", tone: "watch", text: `You hit your goal ${hit} of the last ${plural(judged.length, "week")}. A smaller goal you always hit beats a big one you miss.` });
  }
  const trained = groups.filter((g) => g.lastDate);
  const neglected = trained.filter((g) => (g.daysAgo ?? 0) >= NEGLECT_DAYS).sort((a, b) => (b.daysAgo ?? 0) - (a.daysAgo ?? 0))[0];
  if (neglected) comments.push({ emoji: neglected.emoji, tone: "watch", text: `You haven't trained ${neglected.name.toLowerCase()} in ${plural(neglected.daysAgo!, "day")}.` });
  else if (trained.length >= 3 && trained.length < GROUPS.length) {
    const never = groups.find((g) => !g.lastDate)!;
    comments.push({ emoji: never.emoji, tone: "info", text: `No ${never.name.toLowerCase()} yet. Worth adding one?` });
  }
  if (improved) comments.push({ emoji: "📈", tone: "good", text: `Most improved: ${improved.name}, from ${improved.from} to ${improved.to}.` });
  const diff = monthNow.workouts - monthBefore.workouts;
  if (monthBefore.workouts && diff) comments.push({ emoji: diff > 0 ? "🔺" : "🔻", tone: diff > 0 ? "good" : "watch", text: `${plural(monthNow.workouts, "workout")} this month, ${Math.abs(diff)} ${diff > 0 ? "more" : "fewer"} than last month.` });
  const top = [...weekdays].sort((a, b) => b.count - a.count)[0];
  if (top.count >= 3 && comments.length < 4) comments.push({ emoji: "📅", tone: "info", text: `Your go-to day is ${DAY_NAMES[[1, 2, 3, 4, 5, 6, 0][weekdays.indexOf(top)]]}.` });

  const good = comments.filter((c) => c.tone === "good").length;
  const watch = comments.filter((c) => c.tone === "watch").length;
  return {
    weeks, groups, weekdays, improved, comments: comments.slice(0, 4),
    month: { now: monthNow, before: monthBefore },
    mood: !rows.length ? "hopeful" : good > watch ? "glowing" : watch > good ? "worried" : "chill",
    empty: !rows.length,
  };
}
