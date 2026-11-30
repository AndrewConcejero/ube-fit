import { test } from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.ts";
import { openDb } from "../src/db.ts";
import { sendReminders } from "../src/reminders.ts";

async function setup() {
  const db = openDb(":memory:");
  const app = createApp({ db, devLogin: true });
  const call = async (path: string, body?: unknown, method?: string, token?: string) => {
    const res = await app.request(`/api${path}`, { method: method ?? (body ? "POST" : "GET"), headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined });
    return { status: res.status, json: (await res.json()) as any };
  };
  const { json } = await call("/auth/dev-login", { email: "andy@example.com" });
  const as = (path: string, body?: unknown, method?: string) => call(path, body, method, json.token);
  return { db, as, call };
}

test("log a week, see the goal, the streak and the progress", async () => {
  const { as, call } = await setup();
  assert.equal((await call("/home")).status, 401);
  // last week: goal 2, met
  await as("/me", { weeklyGoal: 2, today: "2026-11-16" }, "PUT");
  let r = await as("/log", { text: "bench 60kg 3x8", today: "2026-11-16" });
  assert.equal(r.json.saved.label, "3 × 60 kg × 8");
  assert.equal(r.json.saved.pr, false);
  r = await as("/log", { text: "bench 62.5kg 3x8", today: "2026-11-19" });
  assert.equal(r.json.saved.pr, true);
  assert.equal(r.json.saved.vs, "+2.5 kg vs last time");
  assert.equal(r.json.saved.week.justMet, true);
  // this week: goal 3
  await as("/me", { weeklyGoal: 3, today: "2026-11-23" }, "PUT");
  await as("/sets", { exercise: "run", date: "2026-11-24", sets: [{ meters: 5000, seconds: 1710 }] });
  let home = (await as("/home?today=2026-11-28")).json;
  assert.deepEqual([home.week.done, home.week.goal, home.week.need, home.week.daysLeft, home.week.state], [1, 3, 2, 2, "every-day"]);
  assert.deepEqual([home.streak.weeks, home.streak.met, home.streak.total], [1, 1, 1]);
  assert.equal(home.splitty.mood, "sweating");
  // the checklist ticks itself off; the tour is remembered once finished
  let st = (await as("/home?today=2026-11-28")).json;
  assert.deepEqual([st.setup.goal, st.setup.workout, st.setup.reminders, st.setup.goalMet, st.setup.hidden], [true, true, false, true, false]);
  assert.equal(st.welcomed, false);
  await as("/me", { welcomed: true, hideSetup: true, installed: true }, "PUT");
  st = (await as("/home?today=2026-11-28")).json;
  assert.deepEqual([st.welcomed, st.setup.hidden, st.setup.installed], [true, true, true]);
  // a brand-new person starting on a Sunday: a warm-up, not a failure
  const fresh = await call("/auth/dev-login", { email: "new@example.com" });
  const nw = (p: string, b?: unknown, m?: string) => call(p, b, m, fresh.json.token);
  await nw("/me", { weeklyGoal: 3, today: "2026-11-29" }, "PUT");
  await nw("/log", { text: "run 5k 30:00", today: "2026-11-29" });
  let h = (await nw("/home?today=2026-11-29")).json;
  assert.deepEqual([h.week.state, h.splitty.mood], ["warm-up", "glowing"]);
  h = (await nw("/home?today=2026-12-02")).json; // next week: the warm-up isn't a missed week
  assert.deepEqual([h.streak.met, h.streak.total, h.week.state], [0, 0, "on-track"]);
  // typed but incomplete: comes back for the tap card
  r = await as("/log", { text: "squat 3x5", today: "2026-11-28" });
  assert.deepEqual([r.json.saved, r.json.needs.exercise, r.json.needs.missing], [null, "squat", ["weight"]]);
  r = await as("/log", { text: "zumba", today: "2026-11-28" });
  assert.deepEqual(r.json.needs.missing, ["exercise"]);
  // own exercise
  const x = (await as("/exercises", { name: "Zumba", kind: "cardio" })).json.id;
  r = await as("/log", { text: "zumba 45 min", today: "2026-11-28" });
  assert.equal(r.json.needs, null);
  assert.equal(r.json.saved.exercise.id, x);

  const ex = (await as("/exercises")).json.exercises;
  assert.equal(ex[0].id, x); // most recent first
  const bench = ex.find((e: any) => e.id === "bench");
  const ex2 = (await as("/exercises?today=2026-11-28")).json.exercises.find((e: any) => e.id === "bench");
  assert.deepEqual([ex2.lastTime.summary, ex2.start.weightKg, ex2.today.length], ["3 × 62.5 kg × 8", 62.5, 0]);
  const prog0 = (await as("/progress")).json.exercises.find((e: any) => e.id === "bench");
  assert.deepEqual([prog0.lastSets, prog0.since, prog0.group, prog0.target], ["3 × 62.5 kg × 8", "+2.5 kg", "chest", "Try 62.5 kg × 9 on all 3 sets"]);
  assert.equal(bench.target, "Try 62.5 kg × 9 on all 3 sets");
  assert.equal(bench.lastSet.weightKg, 62.5);

  const prog = (await as("/progress")).json.exercises;
  assert.deepEqual(prog.map((p: any) => p.id), [x, "run", "bench"]);
  assert.equal(prog[2].improving, true);
  const detail = (await as("/progress/bench")).json;
  assert.deepEqual(detail.chart.map((c: any) => c.value), [60, 62.5]);
  assert.equal(detail.sessions[0].sets.length, 3);

  // the offered list: about five per muscle group; a retired exercise only shows for someone who logged it
  const fresh2 = (await call("/auth/dev-login", { email: "newbie@example.com" })).json.token;
  const offered = (await call("/exercises", undefined, undefined, fresh2)).json.exercises;
  const per = ["chest", "back", "legs", "core", "cardio"].map((g) => offered.filter((e: any) => e.group === g).length);
  assert.deepEqual(per, [5, 5, 5, 4, 5]);
  assert.equal(offered.some((e: any) => e.id === "wallsit"), false);
  await call("/sets", { exercise: "wallsit", date: "2026-11-28", sets: [{ seconds: 45 }] }, undefined, fresh2);
  assert.equal((await call("/exercises", undefined, undefined, fresh2)).json.exercises.some((e: any) => e.id === "wallsit"), true);
  // groups, history by day then muscle group, insights
  const exs = (await as("/exercises")).json;
  assert.equal(exs.groups.length, 5);
  assert.equal(exs.exercises.find((e: any) => e.id === "swim").group, "cardio");
  assert.equal(exs.exercises.find((e: any) => e.id === x).group, "cardio"); // own cardio exercise, no group given
  const legs = (await as("/exercises", { name: "Calf raise", kind: "reps", group: "legs" })).json.id;
  await as("/sets", { exercise: legs, date: "2026-11-28", sets: [{ reps: 20 }] });
  const hist = (await as("/history")).json;
  assert.equal(hist.more, false);
  assert.deepEqual(hist.days.map((d: any) => d.date), ["2026-11-28", "2026-11-24", "2026-11-19", "2026-11-16"]);
  assert.deepEqual(hist.days[0].groups.map((g: any) => g.id), ["legs", "cardio"]);
  assert.equal(hist.days[0].groups[0].exercises[0].name, "Calf raise");
  assert.equal((await as("/history?before=2026-11-20")).json.days.length, 2);
  const ins = (await as("/insights?today=2026-11-28")).json;
  assert.equal(ins.weeks.length, 12);
  assert.deepEqual(ins.weeks.slice(-2).map((w: any) => [w.done, w.goal]), [[2, 2], [2, 3]]);
  assert.equal(ins.groups.find((g: any) => g.id === "chest").sets, 6);
  assert.equal(ins.month.now.workouts, 4);
  assert.equal(ins.month.now.kgLifted, 60 * 8 * 3 + 62.5 * 8 * 3);
  assert.equal(ins.improved.name, "Bench press");
  assert.ok(ins.comments.length > 0);
  assert.ok(ins.comments.every((cm: any) => !/undefined|NaN|[{}]/.test(cm.text)), JSON.stringify(ins.comments));
  // deleting a set
  const id = detail.sessions[0].sets[0].id;
  assert.equal((await as(`/sets/${id}`, undefined, "DELETE")).status, 200);
  assert.equal((await as(`/sets/${id}`, undefined, "DELETE")).status, 404);
  // nonsense is refused
  assert.equal((await as("/sets", { exercise: "bench", date: "2026-11-28", sets: [{ weightKg: -5, reps: 5 }] })).status, 400);
  assert.equal((await as("/me", { weeklyGoal: 9 }, "PUT")).status, 400);
});

test("reminders: a heads-up only when the week gets tight, never on a workout day", async () => {
  const { db, as } = await setup();
  await as("/me", { weeklyGoal: 3, today: "2026-11-23" }, "PUT");
  await as("/me/push", { subscription: { endpoint: "https://push.example/1", keys: { p256dh: "k", auth: "a" } } });
  const got: string[] = [];
  const badges: number[] = [];
  const send = async (_: unknown, payload: string) => void (got.push(JSON.parse(payload).body), badges.push(JSON.parse(payload).badge));
  await as("/log", { text: "run 5k 30:00", today: "2026-11-23" });
  assert.equal(await sendReminders(db, send, "2026-11-25"), 0); // Wed: 1 of 3, 5 days left, relaxed
  assert.equal(await sendReminders(db, send, "2026-11-28"), 1); // Sat: 2 to go, 2 days left
  assert.match(got[0], /2 workouts/);
  assert.deepEqual(badges, [2]); // the app icon shows workouts left this week
  assert.equal(await sendReminders(db, send, "2026-11-28"), 0); // once a day
  await as("/log", { text: "pushups 3x20", today: "2026-11-29" });
  assert.equal(await sendReminders(db, send, "2026-11-29"), 0); // worked out today: quiet
});
