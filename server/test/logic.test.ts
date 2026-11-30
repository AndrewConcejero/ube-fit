import { test } from "node:test";
import assert from "node:assert/strict";
import { EXERCISES } from "../src/exercises.ts";
import { parseLine } from "../src/parser.ts";
import { compactSets, nextLoad, nextTarget, sessionsOf, sinceFirst, versus, type SetRow } from "../src/progress.ts";
import { formOf, weekOf, weekStart, type Streak } from "../src/week.ts";
import { headsUp } from "../src/voice.ts";
import * as voice from "../src/voice.ts";

const p = (t: string) => {
  const r = parseLine(t, EXERCISES);
  return { ex: r.exercise?.id ?? null, sets: r.sets, missing: r.missing, day: r.dayOffset };
};

test("weights: the usual ways people write a set", () => {
  assert.deepEqual(p("bench 60kg 3x8"), { ex: "bench", sets: Array(3).fill({ weightKg: 60, reps: 8 }), missing: [], day: 0 });
  assert.deepEqual(p("Bench 60 x 8").sets, [{ weightKg: 60, reps: 8 }]);
  assert.deepEqual(p("squat 3x5 @ 100").sets, Array(3).fill({ weightKg: 100, reps: 5 }));
  assert.deepEqual(p("deadlift 140kg 5 reps").sets, [{ weightKg: 140, reps: 5 }]);
  assert.deepEqual(p("squat 3x5 100").sets, Array(3).fill({ weightKg: 100, reps: 5 }));
  assert.deepEqual(p("curl 12.5kg 3 x 12").sets.length, 3);
  assert.equal(p("romanian deadlift 60kg 3x10").ex, "rdl");
  assert.equal(p("bench 135lbs 1x5").sets[0].weightKg, 61.25);
  assert.deepEqual(p("bench 3x8").missing, ["weight"]);
  assert.equal(p("yesterday squat 80kg 5x5").day, -1);
});

test("bodyweight, holds, cardio, swim", () => {
  assert.deepEqual(p("pushups 3x20").sets, Array(3).fill({ reps: 20 }));
  assert.deepEqual(p("pull ups 12").sets, [{ reps: 12 }]);
  assert.deepEqual(p("plank 1:30").sets, [{ seconds: 90 }]);
  assert.deepEqual(p("plank 60s").sets, [{ seconds: 60 }]);
  assert.deepEqual(p("plank 2 min").sets, [{ seconds: 120 }]);
  assert.deepEqual(p("ran 5k 28:30").sets, [{ meters: 5000, seconds: 1710 }]);
  assert.deepEqual(p("run 3.2 km in 20 min").sets, [{ meters: 3200, seconds: 1200 }]);
  assert.deepEqual(p("jog 30m 4km").sets, [{ meters: 4000, seconds: 1800 }]);
  assert.deepEqual(p("swim 1000m 25min").sets, [{ meters: 1000, seconds: 1500 }]);
  assert.deepEqual(p("swim 20 laps 15:00").sets, [{ meters: 500, seconds: 900 }]);
  assert.deepEqual(p("swim 10 laps 50m pool 12:00").sets, [{ meters: 500, seconds: 720 }]);
  assert.deepEqual(p("run 5k").missing, ["time"]);
  assert.equal(p("zumba 30 min").ex, null);
});

const row = (date: string, w: number | null, reps: number | null, seconds: number | null = null, meters: number | null = null): SetRow => ({ id: date + w + reps + seconds, exercise: "x", date, weight_kg: w, reps, seconds, meters, created_at: 0 });

test("progress: sessions, personal bests, vs last time, next target", () => {
  const s = sessionsOf("weights", [row("2026-11-01", 60, 8), row("2026-11-01", 60, 7), row("2026-11-04", 60, 9), row("2026-11-08", 62.5, 8), row("2026-11-11", 60, 10)]);
  assert.deepEqual(s.map((x) => [x.label, x.pr]), [["60 kg × 8", false], ["60 kg × 9", true], ["62.5 kg × 8", true], ["60 kg × 10", false]]);
  assert.equal(versus("weights", s[2], s[1])?.text, "+2.5 kg vs last time");
  assert.equal(versus("weights", s[1], s[0])?.text, "1 more rep at 60 kg");

  const runs = sessionsOf("cardio", [row("2026-11-01", null, null, 1800, 5000), row("2026-11-03", null, null, 1710, 5000)]);
  assert.deepEqual(runs.map((r) => [r.label, r.pr]), [["6:00/km", false], ["5:42/km", true]]);
  assert.equal(versus("cardio", runs[1], runs[0])?.text, "18 s faster/km than last time");
  const swims = sessionsOf("swim", [row("2026-11-01", null, null, 900, 500)]);
  assert.equal(swims[0].label, "3:00/100m");
});

test("week: how tight it is, Monday to Sunday", () => {
  assert.equal(weekStart("2026-11-29"), "2026-11-23"); // a Sunday belongs to the week that started Monday
  const days = new Set(["2026-11-23", "2026-11-25"]);
  const thu = weekOf(days, 4, "2026-11-26"); // Thu: 2 done, 2 to go, Thu..Sun = 4 open
  assert.deepEqual([thu.done, thu.need, thu.daysLeft, thu.state], [2, 2, 4, "on-track"]);
  assert.equal(weekOf(days, 4, "2026-11-27").state, "tight"); // Fri: 3 days, 2 to go
  assert.equal(weekOf(days, 4, "2026-11-28").state, "every-day"); // Sat: 2 days, 2 to go
  assert.equal(weekOf(days, 4, "2026-11-29").state, "out-of-reach");
  assert.equal(weekOf(days, 2, "2026-11-29").state, "met");
  const w = weekOf(days, 4, "2026-11-28");
  assert.match(headsUp(w, { weeks: 3, best: 3, met: 3, total: 3, missed: 0, history: [] }, "x")!, /2 days.*2 workouts|2 workouts.*2 days/);
  assert.match(headsUp(w, { weeks: 3, best: 3, met: 3, total: 3, missed: 0, history: [] }, "x")!, /3-week streak|3 weeks|muscles/);
  assert.equal(headsUp(weekOf(days, 4, "2026-11-26"), { weeks: 0, best: 0, met: 0, total: 0, missed: 0, history: [] }, "x"), null);
});

test("Splitty's shape: buffer with each week in a row, wasting away with each week missed", () => {
  const st = (weeks: number, missed: number): Streak => ({ weeks, best: weeks, met: weeks, total: weeks + missed, missed, history: [] });
  const w = weekOf(new Set(), 3, "2026-11-25");
  assert.deepEqual([1, 2, 4, 8, 12, 30].map((n) => formOf(st(n, 0), w).form), ["fresh", "toned", "buff", "jacked", "legend", "legend"]);
  assert.equal(formOf(st(5, 0), w).next, "Next for Splitty: Jacked at 8 weeks in a row");
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map((n) => formOf(st(0, n), w).form), ["plain", "sad", "crying", "frail", "skeleton", "dusting", "ghost"]);
  // each workout this week heals one step
  const twoDone = weekOf(new Set(["2026-11-23", "2026-11-24"]), 3, "2026-11-25");
  assert.equal(formOf(st(0, 4), twoDone).form, "crying");
});

test("every line fills in cleanly, in every state", () => {
  const { homeLine, headsUp, dailyNudge, comeback, quipsFor } = voice;
  const forms = ["plain", "fresh", "toned", "buff", "jacked", "legend", "sad", "crying", "frail", "skeleton", "dusting", "ghost"] as const;
  const out: string[] = [];
  for (const today of ["2026-11-23", "2026-11-25", "2026-11-27", "2026-11-28", "2026-11-29"])
    for (const done of [[], ["2026-11-23"], ["2026-11-23", "2026-11-24", "2026-11-25"]])
      for (const weeks of [0, 1, 3, 13])
        for (let i = 0; i < 16; i++) {
          const w = weekOf(new Set(done.filter((d) => d <= today)), 3, today);
          const st = { weeks, best: weeks, met: weeks, total: weeks, missed: 0, history: [] };
          const seed = `s${i}`;
          for (const f of forms) out.push(homeLine(w, st, i % 2 === 0, seed, f).line, comeback(f, seed) ?? "", ...quipsFor(f, seed));
          out.push(headsUp(w, st, seed) ?? "", dailyNudge(w, seed) ?? "");
        }
  for (const l of out) {
    assert.doesNotMatch(l, /[{}]|undefined|NaN|—/, l);
    assert.doesNotMatch(l, /\b1 (workouts|days|weeks)\b|-week (of|in a row)/, l);
  }
  assert.ok(new Set(out).size > 150, `only ${new Set(out).size} different lines`);
});

test("sets are said once: the weight isn't repeated", () => {
  const w = (weight_kg: number, reps: number) => ({ weight_kg, reps, seconds: null, meters: null });
  assert.equal(compactSets("weights", [w(45, 10), w(45, 9), w(45, 8)]), "45 kg × 10, 9, 8");
  assert.equal(compactSets("weights", [w(45, 8), w(45, 8), w(45, 8)]), "3 × 45 kg × 8");
  assert.equal(compactSets("weights", [w(40, 10), w(45, 8), w(45, 8)]), "40 kg × 10 · 2 × 45 kg × 8");
  assert.equal(compactSets("weights", [w(60, 5)]), "60 kg × 5");
  const r = (reps: number) => ({ weight_kg: null, reps, seconds: null, meters: null });
  assert.equal(compactSets("reps", [r(20), r(18), r(15)]), "20, 18, 15 reps");
  assert.equal(compactSets("reps", [r(20), r(20)]), "2 × 20 reps");
  assert.equal(compactSets("hold", [{ weight_kg: null, reps: null, seconds: 60, meters: null }]), "1:00");
  const s = sessionsOf("weights", [row("2026-11-01", 40, 8), row("2026-11-08", 45, 8)]);
  assert.equal(sinceFirst("weights", s[0], s[1]), "+5 kg");
  assert.equal(sinceFirst("weights", s[1], s[0]), null);
});

test("next target: double progression, small steps (ACSM: +2 to 10% once past the rep range)", () => {
  const w = (weight_kg: number, reps: number) => ({ weight_kg, reps, seconds: null, meters: null });
  // the screenshots' sets: lighter working sets come up to the top weight, weaker sets come up before the weight does
  assert.equal(nextTarget("weights", [w(17.5, 10), w(17.5, 10), w(20, 10)]), "Try 20 kg × 10 on all 3 sets");
  assert.equal(nextTarget("weights", [w(45, 10), w(45, 9), w(45, 8)]), "Try 45 kg × 10 on all 3 sets");
  assert.equal(nextTarget("weights", [w(45, 10), w(45, 10), w(45, 10)]), "Try 45 kg × 11 on all 3 sets");
  // a real warm-up (under 80% of the top weight) doesn't count
  assert.equal(nextTarget("weights", [w(20, 10), w(40, 8), w(40, 8)]), "Try 40 kg × 9 on both sets");
  // every set at the top of 8 to 12: add about 5% (legs 7.5%), in 1.25 kg steps, back to 8 reps
  assert.equal(nextTarget("weights", [w(45, 12), w(45, 12), w(45, 12)]), "Try 47.5 kg × 8");
  assert.equal(nextTarget("weights", [w(17.5, 12)]), "Try 18.75 kg × 8");
  assert.equal(nextTarget("weights", [w(100, 12), w(100, 12)], true), "Try 107.5 kg × 8");
  for (const kgNow of [10, 17.5, 45, 60, 100, 140]) {
    const up = (nextLoad(kgNow, false) - kgNow) / kgNow;
    assert.ok(kgNow < 25 || (up >= 0.02 && up <= 0.1), `${kgNow} kg goes up ${Math.round(up * 100)}%`);
  }
  const r = (reps: number) => ({ weight_kg: null, reps, seconds: null, meters: null });
  assert.equal(nextTarget("reps", [r(20), r(18)]), "Try 20 reps on both sets");
  assert.equal(nextTarget("reps", [r(12)]), "Try 13 reps");
  assert.equal(nextTarget("hold", [{ weight_kg: null, reps: null, seconds: 60, meters: null }]), "Try 1:05");
  // runs and swims: a little further at an easy pace, not a faster pace every time
  assert.equal(nextTarget("cardio", [{ weight_kg: null, reps: null, seconds: 930, meters: 2000 }]), "Try 2.2 km at an easy pace");
  assert.equal(nextTarget("swim", [{ weight_kg: null, reps: null, seconds: 900, meters: 500 }]), "Try 550 m at an easy pace");
});

test("the new exercises type in naturally", () => {
  assert.deepEqual(p("hanging leg raise 3x10").sets, Array(3).fill({ reps: 10 }));
  assert.deepEqual(p("side plank 45s").sets, [{ seconds: 45 }]);
  assert.equal(p("crunches 3x20").ex, "situps");
  assert.equal(p("sit ups 20").ex, "situps");
  assert.equal(p("seated row 50kg 3x10").ex, "row");
  assert.equal(p("rowing machine 2km 9:00").ex, "rower");
  assert.equal(p("goblet squat 20kg 3x10").ex, "squat");
});
