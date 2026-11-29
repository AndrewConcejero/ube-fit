// "bench 60kg 3x8", "pushups 3x20", "plank 1:30", "ran 5k 28:30", "swim 20 laps 15 min".
// Free and rule-based. It finds the exercise, then reads the numbers the way that exercise's kind needs them.
// Anything it can't fill comes back as `missing`, and the app opens the tap-to-adjust card with what it did get.
import type { Kind } from "./exercises.ts";

export type Known = { id: string; name: string; kind: Kind; words: string[] };
export type ParsedSet = { weightKg?: number | null; reps?: number | null; seconds?: number | null; meters?: number | null };
export type Parsed = { exercise: Known | null; sets: ParsedSet[]; dayOffset: number; missing: string[] };

const LB_TO_KG = 0.45359237;
const POOL_M = 25;
const MAX_SETS = 20;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The exercise named in the text: the longest phrase that matches, so "romanian deadlift" beats "deadlift". */
export function findExercise(text: string, known: Known[]): { ex: Known; rest: string } | null {
  let best: { ex: Known; word: string; at: number } | null = null;
  for (const ex of known) {
    for (const w of [ex.name.toLowerCase(), ...ex.words]) {
      const m = new RegExp(`(^|[^a-z])${esc(w)}(?=$|[^a-z])`).exec(text);
      if (m && (!best || w.length > best.word.length)) best = { ex, word: w, at: m.index + m[1].length };
    }
  }
  if (!best) return null;
  return { ex: best.ex, rest: (text.slice(0, best.at) + " " + text.slice(best.at + best.word.length)).trim() };
}

/** "28:30" = 1710 s, "1:02:30" = 3750 s, "30 min", "45s", "1h 10m", "2 mins". */
export function readSeconds(t: string, mMeansMinutes: boolean): { seconds: number; rest: string } | null {
  const clock = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(t);
  if (clock) {
    const [a, b, c] = [clock[1], clock[2], clock[3]].map((x) => (x === undefined ? undefined : Number(x)));
    const seconds = c === undefined ? a! * 60 + b! : a! * 3600 + b! * 60 + c;
    return { seconds, rest: t.replace(clock[0], " ") };
  }
  let seconds = 0;
  let rest = t;
  const units: [RegExp, number][] = [
    [/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/, 3600],
    [/(\d+(?:\.\d+)?)\s*(?:min|mins|minute|minutes)\b/, 60],
    [/(\d+(?:\.\d+)?)\s*(?:s|sec|secs|second|seconds)\b/, 1],
  ];
  if (mMeansMinutes) units.splice(2, 0, [/(\d+(?:\.\d+)?)\s*m\b/, 60]);
  for (const [re, k] of units) {
    const m = re.exec(rest);
    if (m) {
      seconds += Number(m[1]) * k;
      rest = rest.replace(m[0], " ");
    }
  }
  return seconds > 0 ? { seconds: Math.round(seconds), rest } : null;
}

/** "5k", "5 km", "3.2km", "3 mi", "1000m", "20 laps" (25 m pool unless it says "50m pool"). */
export function readMeters(t: string, swim: boolean): { meters: number; rest: string } | null {
  let rest = t;
  let pool = POOL_M;
  const poolM = /(\d+)\s*m(?:eter)?\s*pool/.exec(rest);
  if (poolM) {
    pool = Number(poolM[1]);
    rest = rest.replace(poolM[0], " ");
  }
  const pats: [RegExp, (n: number) => number, boolean?][] = [
    [/(\d+(?:\.\d+)?)\s*(?:k|km|kms|kilometers?|kilometres?)\b/, (n) => n * 1000],
    [/(\d+(?:\.\d+)?)\s*(?:mi|mile|miles)\b/, (n) => n * 1609.34],
    [/(\d+)\s*(?:laps?)\b/, (n) => n * pool],
    [/(\d+(?:\.\d+)?)\s*(?:m|meters?|metres?)\b/, (n) => n, true],
  ];
  for (const [re, f, bareM] of pats) {
    const m = re.exec(rest);
    // a bare "30m" on a run is minutes, not 30 metres
    if (m && !(bareM && !swim && Number(m[1]) < 100)) return { meters: Math.round(f(Number(m[1]))), rest: rest.replace(m[0], " ") };
  }
  return null;
}

function dayOffsetOf(t: string): { offset: number; rest: string } {
  if (/\byesterday\b|\bkahapon\b/.test(t)) return { offset: -1, rest: t.replace(/\byesterday\b|\bkahapon\b/, " ") };
  return { offset: 0, rest: t.replace(/\btoday\b|\bngayon\b/, " ") };
}

export function parseLine(input: string, known: Known[]): Parsed {
  const lower = input.toLowerCase().replace(/[,;]/g, " ").replace(/\s+/g, " ").trim();
  const { offset, rest: noDay } = dayOffsetOf(lower);
  const found = findExercise(noDay, known);
  if (!found) return { exercise: null, sets: [], dayOffset: offset, missing: ["exercise"] };
  const { ex } = found;
  let t = ` ${found.rest} `.replace(/×/g, "x");

  if (ex.kind === "cardio" || ex.kind === "swim") {
    const swim = ex.kind === "swim";
    const d = readMeters(t, swim);
    if (d) t = d.rest;
    const s = readSeconds(t, true);
    // a distance needs its time (that's the pace); time alone is fine ("zumba 45 min")
    const missing = d && !s ? ["time"] : !d && !s ? ["distance", "time"] : [];
    return { exercise: ex, sets: [{ meters: d?.meters ?? null, seconds: s?.seconds ?? null }], dayOffset: offset, missing };
  }

  if (ex.kind === "hold") {
    const s = readSeconds(t, true);
    let n = 1;
    const sets = /(\d+)\s*(?:x|sets?)\b/.exec(t);
    if (sets && s) n = Math.min(MAX_SETS, Number(sets[1]));
    if (!s) {
      const bare = /\b(\d+)\b/.exec(t); // "plank 60" = 60 seconds
      if (bare) return { exercise: ex, sets: [{ seconds: Number(bare[1]) }], dayOffset: offset, missing: [] };
    }
    return { exercise: ex, sets: Array.from({ length: n }, () => ({ seconds: s?.seconds ?? null })), dayOffset: offset, missing: s ? [] : ["time"] };
  }

  // weights and reps
  let weight: number | null = null;
  const w = /(\d+(?:\.\d+)?)\s*(kg|kgs|kilos?|lb|lbs|pounds?)\b/.exec(t);
  if (w) {
    weight = Number(w[1]) * (/^(lb|lbs|pound)/.test(w[2]) ? LB_TO_KG : 1);
    t = t.replace(w[0], " ");
  }
  const at = /@\s*(\d+(?:\.\d+)?)/.exec(t); // "3x8 @ 60"
  if (weight === null && at) {
    weight = Number(at[1]);
    t = t.replace(at[0], " ");
  }
  let sets = 1;
  let reps: number | null = null;
  const nx = /(\d+(?:\.\d+)?)\s*x\s*(\d+)(?:\s*x\s*(\d+(?:\.\d+)?))?/.exec(t);
  const nums = () => [...t.matchAll(/\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  if (nx) {
    const [a, b, c] = [Number(nx[1]), Number(nx[2]), nx[3] === undefined ? null : Number(nx[3])];
    t = t.replace(nx[0], " ");
    const other = nums()[0];
    if (c !== null) {
      // "60x3x8": weight × sets × reps, or "3x8x60"
      if (a > c) [weight, sets, reps] = [weight ?? a, b, c];
      else [sets, reps, weight] = [a, b, weight ?? c];
    } else if (ex.kind === "weights" && weight === null && other === undefined && a > MAX_SETS) {
      [weight, reps] = [a, b]; // "60 x 8": one set of 8 at 60
    } else {
      [sets, reps] = [a, b];
      if (ex.kind === "weights" && weight === null && other !== undefined) weight = other;
    }
  } else {
    const r = /(\d+)\s*(?:reps?|times)\b/.exec(t);
    if (r) {
      reps = Number(r[1]);
      t = t.replace(r[0], " ");
    }
    const left = nums();
    if (ex.kind === "reps" && reps === null && left.length) reps = left[0];
    if (ex.kind === "weights") {
      if (weight === null && left.length >= 2) [weight, reps] = [left[0], reps ?? left[1]];
      else if (weight === null && left.length === 1 && reps !== null) weight = left[0];
      else if (weight !== null && reps === null && left.length) reps = left[0];
    }
    const s = /(\d+)\s*sets?\b/.exec(input.toLowerCase());
    if (s) sets = Number(s[1]);
  }
  sets = Math.max(1, Math.min(MAX_SETS, Math.round(sets)));
  if (weight !== null) weight = Math.round(weight * 4) / 4;
  const missing = [...(reps ? [] : ["reps"]), ...(ex.kind === "weights" && weight === null ? ["weight"] : [])];
  const one: ParsedSet = ex.kind === "weights" ? { weightKg: weight, reps } : { reps };
  return { exercise: ex, sets: Array.from({ length: sets }, () => ({ ...one })), dayOffset: offset, missing };
}
