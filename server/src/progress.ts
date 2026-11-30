// Getting better, measured per exercise. Each session (all of one exercise's sets on one day) boils down to one
// number that's easy to chart, plus a plain-words comparison with last time:
//   weights  heaviest weight (reps at that weight break ties)      higher is better
//   reps     most reps in one set                                  higher is better
//   hold     longest hold                                          higher is better
//   cardio   pace, seconds per km                                  LOWER is better
//   swim     pace, seconds per 100 m                               LOWER is better
import type { Kind } from "./exercises.ts";

export type SetRow = { id: string; exercise: string; date: string; weight_kg: number | null; reps: number | null; seconds: number | null; meters: number | null; created_at: number };
export type Session = { date: string; value: number; label: string; sets: number; /** cardio: how far */ meters?: number; /** weights: reps at the top weight */ reps?: number; pr: boolean };

const lowerIsBetter = (k: Kind) => k === "cardio" || k === "swim";

export const kg = (n: number) => `${+n.toFixed(2)} kg`;
export const clock = (sec: number) => {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = String(s % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`;
};
export const dist = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(m % 1000 ? 2 : 0).replace(/(\.\d)0$/, "$1")} km` : `${m} m`);
export const paceUnit = (k: Kind) => (k === "swim" ? "/100m" : "/km");

/** One set, said the way you'd say it at the gym. */
export function setLabel(kind: Kind, r: Pick<SetRow, "weight_kg" | "reps" | "seconds" | "meters">) {
  if (kind === "weights") return `${kg(r.weight_kg ?? 0)} × ${r.reps ?? 0}`;
  if (kind === "reps") return `${r.reps ?? 0} reps`;
  if (kind === "hold") return clock(r.seconds ?? 0);
  const p = pace(kind, r);
  return `${dist(r.meters ?? 0)} in ${clock(r.seconds ?? 0)}${p ? ` · ${clock(p)}${paceUnit(kind)}` : ""}`;
}

export function pace(kind: Kind, r: Pick<SetRow, "seconds" | "meters">) {
  if (!r.seconds || !r.meters) return null;
  return r.seconds / (r.meters / (kind === "swim" ? 100 : 1000));
}

/** The session's one number. */
function scoreOf(kind: Kind, sets: SetRow[]): Omit<Session, "date" | "pr"> {
  if (kind === "weights") {
    const top = Math.max(...sets.map((s) => s.weight_kg ?? 0));
    const reps = Math.max(...sets.filter((s) => (s.weight_kg ?? 0) === top).map((s) => s.reps ?? 0));
    return { value: top, reps, label: `${kg(top)} × ${reps}`, sets: sets.length };
  }
  if (kind === "reps") {
    const top = Math.max(...sets.map((s) => s.reps ?? 0));
    return { value: top, label: `${top} reps`, sets: sets.length };
  }
  if (kind === "hold") {
    const top = Math.max(...sets.map((s) => s.seconds ?? 0));
    return { value: top, label: clock(top), sets: sets.length };
  }
  // cardio and swim: the fastest piece of the day, and how far it all went
  const paced = sets.map((s) => ({ s, p: pace(kind, s) })).filter((x) => x.p !== null) as { s: SetRow; p: number }[];
  const meters = sets.reduce((a, s) => a + (s.meters ?? 0), 0);
  if (!paced.length) return { value: 0, label: dist(meters), meters, sets: sets.length };
  const best = paced.reduce((a, b) => (b.p < a.p ? b : a));
  return { value: Math.round(best.p), label: `${clock(best.p)}${paceUnit(kind)}`, meters, sets: sets.length };
}

const better = (kind: Kind, a: Omit<Session, "date" | "pr">, b: Omit<Session, "date" | "pr"> | null) => {
  if (!b) return true;
  if (lowerIsBetter(kind)) return a.value > 0 && (b.value === 0 || a.value < b.value);
  if (a.value !== b.value) return a.value > b.value;
  return kind === "weights" && (a.reps ?? 0) > (b.reps ?? 0);
};

/** Every session of one exercise, oldest first, each flagged when it beat everything before it. */
export function sessionsOf(kind: Kind, rows: SetRow[]): Session[] {
  const byDay = new Map<string, SetRow[]>();
  for (const r of rows) byDay.set(r.date, [...(byDay.get(r.date) ?? []), r]);
  const out: Session[] = [];
  let best: Omit<Session, "date" | "pr"> | null = null;
  for (const date of [...byDay.keys()].sort()) {
    const sc = scoreOf(kind, byDay.get(date)!);
    const pr = out.length > 0 && better(kind, sc, best);
    if (better(kind, sc, best)) best = sc;
    out.push({ date, ...sc, pr });
  }
  return out;
}

/** "+2.5 kg vs last time", "2 more reps", "8 s faster per km". Null when it's the first time or no change. */
export function versus(kind: Kind, now: Omit<Session, "date" | "pr">, last: Omit<Session, "date" | "pr"> | null): { text: string; up: boolean } | null {
  if (!last) return null;
  const d = now.value - last.value;
  if (kind === "weights") {
    if (d) return { text: `${d > 0 ? "+" : "−"}${kg(Math.abs(d))} vs last time`, up: d > 0 };
    const r = (now.reps ?? 0) - (last.reps ?? 0);
    if (r) return { text: `${Math.abs(r)} ${r > 0 ? "more" : "fewer"} rep${Math.abs(r) === 1 ? "" : "s"} at ${kg(now.value)}`, up: r > 0 };
    return { text: "Same as last time", up: false };
  }
  if (kind === "reps") return d ? { text: `${Math.abs(d)} ${d > 0 ? "more" : "fewer"} rep${Math.abs(d) === 1 ? "" : "s"} than last time`, up: d > 0 } : { text: "Same as last time", up: false };
  if (kind === "hold") return d ? { text: `${Math.abs(d)} s ${d > 0 ? "longer" : "shorter"} than last time`, up: d > 0 } : { text: "Same as last time", up: false };
  if (!now.value || !last.value) return null;
  return d ? { text: `${Math.abs(d)} s ${d < 0 ? "faster" : "slower"}${paceUnit(kind)} than last time`, up: d < 0 } : { text: "Same pace as last time", up: false };
}

// ---- what to try next time ----
// Double progression, the standard way to apply progressive overload (ACSM 2009 position stand; NSCA/NASM practice):
//  - work in a rep range (8 to 12: good for both size and strength when sets are taken close to failure)
//  - first bring EVERY working set up to the top of the range, a rep at a time
//  - once every set reaches the top, add load and start again at the bottom
//  - add about 2 to 10% at a time: here 5% for upper body, 7.5% for legs, rounded to 1.25 kg (the smallest common plate)
// Bodyweight works the same with reps; holds add a few seconds; runs and swims go a little further at an easy pace,
// since most endurance work is best done easy and speed follows (Seiler's 80/20).
export const REP_RANGE = { low: 8, high: 12 };
const STEP_KG = 1.25;
/** A set lighter than this share of the session's top weight is a warm-up. */
const WARM_UP_BELOW = 0.8;
const roundTo = (n: number, step: number) => Math.round(n / step) * step;

/** The next load: about 5% more (7.5% for legs), never less than one 1.25 kg step. */
export function nextLoad(kgNow: number, lower: boolean) {
  return kgNow + Math.max(STEP_KG, roundTo(kgNow * (lower ? 0.075 : 0.05), STEP_KG));
}

const onAll = (n: number) => (n > 2 ? ` on all ${n} sets` : n === 2 ? " on both sets" : "");

/** What to try next time, from the last session's sets: a small step up, never a leap. `lower`: a legs exercise. */
export function nextTarget(kind: Kind, last: Pick<SetRow, "weight_kg" | "reps" | "seconds" | "meters">[], lower = false): string | null {
  if (!last.length) return null;
  if (kind === "weights" || kind === "reps") {
    // Working sets: anything at 80% of the top weight or more. Below that it's a warm-up (usually 50 to 75%) and doesn't
    // count. Working sets at a lighter weight come up to the top weight first, at the reps done there:
    // 17.5 × 10, 17.5 × 10, 20 × 10 → "20 kg × 10 on all 3 sets".
    const top = Math.max(...last.map((s) => s.weight_kg ?? 0));
    const working = last.filter((s) => (s.weight_kg ?? 0) >= top * WARM_UP_BELOW);
    const atTop = working.filter((s) => (s.weight_kg ?? 0) === top).map((s) => s.reps ?? 0);
    if (kind === "weights" && working.length > atTop.length) return `Try ${kg(top)} × ${Math.min(...atTop)}${onAll(working.length)}`;
    const work = atTop;
    const most = Math.max(...work);
    const least = Math.min(...work);
    const each = onAll(work.length);
    if (kind === "reps") {
      if (most >= 25) return "Try adding weight or a harder variation";
      return least < most ? `Try ${most} reps${each}` : `Try ${most + 1} reps${each}`;
    }
    if (least >= REP_RANGE.high) return `Try ${kg(nextLoad(top, lower))} × ${REP_RANGE.low}`;
    // bring the weaker sets up to the best one first; once they match, one more rep each
    const goal = least < most ? Math.min(most, REP_RANGE.high) : Math.min(most + 1, REP_RANGE.high);
    return `Try ${kg(top)} × ${goal}${each}`;
  }
  if (kind === "hold") {
    const best = Math.max(...last.map((s) => s.seconds ?? 0));
    return best >= 90 ? "Try a harder variation" : `Try ${clock(best + 5)}`;
  }
  // runs and swims: a little further, easy pace
  const far = Math.max(...last.map((s) => s.meters ?? 0));
  if (!far) return null;
  const next = kind === "swim" ? roundTo(far * 1.1, 50) || far + 50 : roundTo(far * 1.1, 100);
  return `Try ${dist(Math.max(next, far + (kind === "swim" ? 50 : 100)))} at an easy pace`;
}

/**
 * A session's sets, said once: the weight isn't repeated when it stays the same.
 *   45 × 10, 45 × 9, 45 × 8        → "45 kg × 10, 9, 8"
 *   45 × 8, 45 × 8, 45 × 8         → "3 × 45 kg × 8"
 *   40 × 10, 45 × 8, 45 × 8        → "40 kg × 10 · 2 × 45 kg × 8"
 *   20, 18, 15 reps / 3 × 20 reps; 1:00, 0:45; runs and swims one per piece
 */
export function compactSets(kind: Kind, sets: Pick<SetRow, "weight_kg" | "reps" | "seconds" | "meters">[]): string {
  if (!sets.length) return "";
  const same = <T,>(xs: T[]) => xs.every((x) => x === xs[0]);
  const list = (xs: string[], unit = "") => (xs.length > 1 && same(xs) ? `${xs.length} × ${xs[0]}${unit}` : `${xs.join(", ")}${unit}`);
  if (kind === "weights") {
    const runs: { w: number; reps: number[] }[] = [];
    for (const s of sets) {
      const w = s.weight_kg ?? 0;
      const last = runs[runs.length - 1];
      if (last && last.w === w) last.reps.push(s.reps ?? 0);
      else runs.push({ w, reps: [s.reps ?? 0] });
    }
    return runs.map((r) => (r.reps.length > 1 && same(r.reps) ? `${r.reps.length} × ${kg(r.w)} × ${r.reps[0]}` : `${kg(r.w)} × ${r.reps.join(", ")}`)).join(" · ");
  }
  if (kind === "reps") return list(sets.map((s) => String(s.reps ?? 0)), " reps");
  if (kind === "hold") return list(sets.map((s) => clock(s.seconds ?? 0)));
  return sets.map((s) => setLabel(kind, s)).join(" · ");
}

/** How far it's come since the first session: "+5 kg", "3 more reps", "25 s faster/km". Null when no better. */
export function sinceFirst(kind: Kind, first: Session, last: Session): string | null {
  if (first === last) return null;
  const d = last.value - first.value;
  if (kind === "weights") {
    if (d > 0) return `+${kg(d)}`;
    const r = (last.reps ?? 0) - (first.reps ?? 0);
    return d === 0 && r > 0 ? `${r} more rep${r === 1 ? "" : "s"} at ${kg(last.value)}` : null;
  }
  if (kind === "reps") return d > 0 ? `${d} more rep${d === 1 ? "" : "s"}` : null;
  if (kind === "hold") return d > 0 ? `${clock(d)} longer` : null;
  return last.value && first.value && d < 0 ? `${clock(-d)} faster${paceUnit(kind)}` : null;
}

export { lowerIsBetter };
