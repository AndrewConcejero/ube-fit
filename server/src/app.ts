import { Hono } from "hono";
import { cors } from "hono/cors";
import type { Db } from "./db.ts";
import { addDays, isRealDate, validDay } from "./dates.ts";
import { BUILTIN, EXERCISES, GROUPS, GROUP_IDS, KINDS, KIND_EMOJI, groupForKind, type Group, type Kind } from "./exercises.ts";
import { buildInsights } from "./insights.ts";
import { googleKeys, verifyGoogleIdToken, type KeySource } from "./google.ts";
import { parseLine, type Known, type ParsedSet } from "./parser.ts";
import { compactSets, lowerIsBetter, nextTarget, sessionsOf, setLabel, sinceFirst, versus, type Session, type SetRow } from "./progress.ts";
import { TOPICS, TOPIC_COLUMN, vapidKeys, type Topic } from "./reminders.ts";
import { goalMetLine, homeLine, quipsFor, savedLine } from "./voice.ts";
import { formOf, goalFor, setGoal, streakOf, warmUp, weekOf, weekStart, workoutDays } from "./week.ts";

export type AppOptions = { db: Db; googleClientId?: string | null; googleKeys?: KeySource; devLogin?: boolean };
type User = { id: string; email: string; name: string; picture: string | null; weekly_goal: number | null; remind_hour: number; notif_headsup: number; notif_daily: number; created_at: number; welcomed_at: number | null; setup_hidden: number; install_hidden: number; installed_at: number | null };
type Env = { Variables: { user: User } };
type Ex = Known & { emoji: string; custom: boolean; group: Group };

const uid = (p: string) => p + crypto.randomUUID().replace(/-/g, "").slice(0, 16);
const SESSION_DAYS = 90;
const MAX_SETS_PER_SAVE = 20;
/** When the first-run tour shipped (people who signed up and logged before then skip it). */
const TOUR_SINCE = Date.UTC(2026, 10, 30);

class HttpError extends Error {
  constructor(public status: 400 | 401 | 404, message: string) {
    super(message);
  }
}

/** Keeps a typed number sane, or null when it's missing. Throws on nonsense. */
function num(v: unknown, what: string, max: number, int = true): number | null {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0 || n > max) throw new HttpError(400, `That ${what} doesn't look right.`);
  return int ? Math.round(n) : Math.round(n * 100) / 100;
}

export function createApp(opts: AppOptions) {
  const { db } = opts;
  const api = new Hono<Env>();
  api.onError((e, c) => (e instanceof HttpError ? c.json({ error: e.message }, e.status) : (console.error(e), c.json({ error: "Something went wrong on our side." }, 500))));

  const newSession = (userId: string) => {
    const token = crypto.randomUUID() + crypto.randomUUID();
    db.prepare("INSERT INTO sessions (token, user_id, created_at) VALUES (?,?,?)").run(token, userId, Date.now());
    return token;
  };
  const signIn = (sub: string | null, email: string, name: string, picture: string | null) => {
    let u = db.prepare(sub ? "SELECT id FROM users WHERE google_sub=?" : "SELECT id FROM users WHERE email=?").get(sub ?? email) as { id: string } | undefined;
    if (!u) {
      u = { id: uid("u_") };
      db.prepare("INSERT INTO users (id, google_sub, email, name, picture, created_at) VALUES (?,?,?,?,?,?)").run(u.id, sub, email, name, picture, Date.now());
    } else db.prepare("UPDATE users SET name=?, picture=?, email=? WHERE id=?").run(name, picture, email, u.id);
    return newSession(u.id);
  };

  // ---- public ----
  api.get("/auth/config", (c) => c.json({ googleClientId: opts.googleClientId ?? null, devLogin: !!opts.devLogin }));
  api.post("/auth/google", async (c) => {
    if (!opts.googleClientId) throw new HttpError(400, "Google sign-in isn't set up on this server yet.");
    const { credential } = await c.req.json<{ credential?: string }>().catch(() => ({ credential: undefined }));
    try {
      const g = await verifyGoogleIdToken(credential ?? "", opts.googleClientId, opts.googleKeys ?? googleKeys);
      return c.json({ token: signIn(g.sub, g.email, g.name, g.picture) });
    } catch (e) {
      throw new HttpError(401, `Couldn't verify your Google sign-in: ${(e as Error).message}`);
    }
  });
  api.post("/auth/dev-login", async (c) => {
    if (!opts.devLogin) throw new HttpError(404, "Not here.");
    const { email } = await c.req.json<{ email?: string }>().catch(() => ({ email: undefined }));
    const e = (email || "dev@example.com").toLowerCase();
    return c.json({ token: signIn(null, e, e.split("@")[0], null) });
  });
  api.get("/push/key", (c) => c.json({ publicKey: vapidKeys(db).publicKey }));

  // ---- signed in ----
  api.use("/*", async (c, next) => {
    const token = c.req.header("authorization")?.replace(/^Bearer /, "");
    const row = token ? (db.prepare("SELECT u.*, s.created_at s_at FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token=?").get(token) as (User & { s_at: number }) | undefined) : undefined;
    if (!row || row.s_at < Date.now() - SESSION_DAYS * 86400000) throw new HttpError(401, "Please sign in again.");
    c.set("user", row);
    await next();
  });
  api.post("/auth/logout", (c) => {
    db.prepare("DELETE FROM sessions WHERE token=?").run(c.req.header("authorization")!.replace(/^Bearer /, ""));
    return c.json({ ok: true });
  });

  /** Built-in plus the person's own, each with what the app needs to draw it. */
  const exercisesFor = (userId: string): Ex[] => [
    ...EXERCISES.map((e) => ({ ...e, custom: false })),
    ...(db.prepare("SELECT id, name, emoji, kind, grp FROM custom_exercises WHERE user_id=? ORDER BY created_at").all(userId) as { id: string; name: string; emoji: string; kind: Kind; grp: Group | null }[]).map(
      ({ grp, ...e }) => ({ ...e, group: grp && GROUP_IDS.includes(grp) ? grp : groupForKind(e.kind), words: [e.name.toLowerCase()], custom: true }),
    ),
  ];
  const exerciseOf = (userId: string, id: string) => exercisesFor(userId).find((e) => e.id === id) ?? null;
  const setsOf = (userId: string, exercise: string) => db.prepare("SELECT * FROM sets WHERE user_id=? AND exercise=? ORDER BY date, created_at").all(userId, exercise) as SetRow[];
  /** Workout days, newest first, each split by muscle group (in the usual order), then exercise, then sets. */
  const byDayAndGroup = (userId: string, rows: SetRow[]) => {
    const exOf = new Map(exercisesFor(userId).map((e) => [e.id, e]));
    const days = new Map<string, Map<string, SetRow[]>>();
    for (const r of rows) {
      const d = days.get(r.date) ?? new Map<string, SetRow[]>();
      d.set(r.exercise, [...(d.get(r.exercise) ?? []), r]);
      days.set(r.date, d);
    }
    return [...days.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([date, exs]) => ({
      date,
      groups: GROUPS.map((g) => ({
        id: g.id, name: g.name, emoji: g.emoji,
        exercises: [...exs.entries()].flatMap(([id, sets]) => {
          const e = exOf.get(id);
          return e && e.group === g.id ? [{ id, name: e.name, emoji: e.emoji, summary: compactSets(e.kind, sets), sets: sets.map((r) => setJson(e, r)) }] : [];
        }),
      })).filter((g) => g.exercises.length),
    }));
  };
  const setJson = (ex: Ex, r: SetRow) => ({ id: r.id, exercise: ex.id, date: r.date, weightKg: r.weight_kg, reps: r.reps, seconds: r.seconds, meters: r.meters, label: setLabel(ex.kind, r) });

  api.get("/me", (c) => {
    const u = c.get("user");
    const devices = (db.prepare("SELECT COUNT(*) n FROM push_subscriptions WHERE user_id=?").get(u.id) as { n: number }).n;
    return c.json({ id: u.id, email: u.email, name: u.name, picture: u.picture, weeklyGoal: u.weekly_goal, remindHour: u.remind_hour, notifications: { devices, headsup: !!u.notif_headsup, daily: !!u.notif_daily } });
  });
  api.put("/me", async (c) => {
    const u = c.get("user");
    const b = await c.req.json<{ weeklyGoal?: number; remindHour?: number; headsup?: boolean; daily?: boolean; today?: string; welcomed?: boolean; hideSetup?: boolean; hideInstall?: boolean; installed?: boolean }>();
    if (b.welcomed) db.prepare("UPDATE users SET welcomed_at = COALESCE(welcomed_at, ?) WHERE id=?").run(Date.now(), u.id);
    if (b.hideSetup) db.prepare("UPDATE users SET setup_hidden = 1 WHERE id=?").run(u.id);
    if (b.hideInstall) db.prepare("UPDATE users SET install_hidden = 1 WHERE id=?").run(u.id);
    if (b.installed) db.prepare("UPDATE users SET installed_at = COALESCE(installed_at, ?) WHERE id=?").run(Date.now(), u.id);
    if (b.weeklyGoal !== undefined) {
      const g = Number(b.weeklyGoal);
      if (!Number.isInteger(g) || g < 1 || g > 7) throw new HttpError(400, "Pick 1 to 7 workouts a week.");
      setGoal(db, u.id, g, validDay(b.today));
    }
    if (b.remindHour !== undefined) {
      const h = Number(b.remindHour);
      if (!Number.isInteger(h) || h < 0 || h > 23) throw new HttpError(400, "Pick an hour.");
      db.prepare("UPDATE users SET remind_hour=? WHERE id=?").run(h, u.id);
    }
    for (const t of TOPICS) if (typeof b[t] === "boolean") db.prepare(`UPDATE users SET ${TOPIC_COLUMN[t as Topic]}=? WHERE id=?`).run(b[t] ? 1 : 0, u.id);
    return c.json({ ok: true });
  });

  api.post("/me/push", async (c) => {
    const { subscription: s } = await c.req.json<{ subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } } }>();
    if (!s?.endpoint || !s.keys?.p256dh || !s.keys.auth) throw new HttpError(400, "That device didn't sign up properly.");
    db.prepare("INSERT INTO push_subscriptions (endpoint, user_id, p256dh, auth, created_at) VALUES (?,?,?,?,?) ON CONFLICT (endpoint) DO UPDATE SET user_id=excluded.user_id, p256dh=excluded.p256dh, auth=excluded.auth").run(s.endpoint, c.get("user").id, s.keys.p256dh, s.keys.auth, Date.now());
    return c.json({ ok: true });
  });
  api.delete("/me/push", (c) => {
    db.prepare("DELETE FROM push_subscriptions WHERE user_id=?").run(c.get("user").id);
    return c.json({ ok: true });
  });

  // ---- exercises: most recently used first, each with last time's numbers to start from ----
  api.get("/exercises", (c) => {
    const u = c.get("user");
    const last = new Map((db.prepare("SELECT exercise, MAX(date) d, COUNT(DISTINCT date) n FROM sets WHERE user_id=? GROUP BY exercise").all(u.id) as { exercise: string; d: string; n: number }[]).map((r) => [r.exercise, r]));
    const today = validDay(c.req.query("today"));
    const list = exercisesFor(u.id).map((e) => {
      const l = last.get(e.id);
      let lastSet = null;
      let lastTime = null;
      let start = null;
      let target = null;
      let todaySets: ReturnType<typeof setJson>[] = [];
      if (l) {
        const rows = setsOf(u.id, e.id);
        const r = rows[rows.length - 1];
        lastSet = setJson(e, r);
        // "Last time" is the last session before today, said once; today's sets so far are listed apart
        const before = rows.filter((x) => x.date < today);
        const lastDay = before.at(-1)?.date;
        const lastSession = before.filter((x) => x.date === lastDay);
        const todays = rows.filter((x) => x.date === today);
        todaySets = todays.map((x) => setJson(e, x));
        if (lastSession.length) lastTime = { date: lastDay!, summary: compactSets(e.kind, lastSession) };
        // where the + and − start: the set just done today, else the FIRST set of last time (the last one was the most tired)
        start = setJson(e, todays.at(-1) ?? lastSession[0] ?? r);
        const basis = before.length ? before : rows;
        target = nextTarget(e.kind, basis.filter((x) => x.date === basis.at(-1)!.date), e.group === "legs");
      }
      return { id: e.id, name: e.name, emoji: e.emoji, kind: e.kind, group: e.group, custom: e.custom, lastDate: l?.d ?? null, sessions: l?.n ?? 0, lastSet, lastTime, start, today: todaySets, target };
    });
    // retired exercises only stay in the picker for people who logged them
    const offered = list.filter((x) => x.sessions > 0 || !BUILTIN.get(x.id)?.retired);
    offered.sort((a, b) => (b.lastDate ?? "").localeCompare(a.lastDate ?? "") || b.sessions - a.sessions);
    return c.json({ exercises: offered, kinds: KINDS, groups: GROUPS });
  });
  api.post("/exercises", async (c) => {
    const u = c.get("user");
    const b = await c.req.json<{ name?: string; kind?: Kind; emoji?: string; group?: Group }>();
    const name = (b.name ?? "").trim().slice(0, 40);
    if (!name) throw new HttpError(400, "Give it a name.");
    if (!KINDS.includes(b.kind as Kind)) throw new HttpError(400, "Pick what you track.");
    if (b.group !== undefined && !GROUP_IDS.includes(b.group)) throw new HttpError(400, "Pick a muscle group.");
    const clash = exercisesFor(u.id).find((e) => e.name.toLowerCase() === name.toLowerCase());
    if (clash) return c.json({ id: clash.id });
    const id = uid("x_");
    db.prepare("INSERT INTO custom_exercises (id, user_id, name, emoji, kind, grp, created_at) VALUES (?,?,?,?,?,?,?)").run(id, u.id, name, (b.emoji ?? "").trim().slice(0, 8) || KIND_EMOJI[b.kind as Kind], b.kind!, b.group ?? groupForKind(b.kind as Kind), Date.now());
    return c.json({ id });
  });

  /** Saves sets and says how it compares: vs last time, and whether it's a personal best. */
  const save = (u: User, ex: Ex, date: string, sets: ParsedSet[], raw: string | null) => {
    if (!sets.length || sets.length > MAX_SETS_PER_SAVE) throw new HttpError(400, "Add between 1 and 20 sets.");
    const clean = sets.map((s) => {
      const r = { weight_kg: num(s.weightKg, "weight", 1000, false), reps: num(s.reps, "rep count", 1000), seconds: num(s.seconds, "time", 86400), meters: num(s.meters, "distance", 1_000_000) };
      const ok = ex.kind === "weights" ? r.weight_kg !== null && !!r.reps : ex.kind === "reps" ? !!r.reps : ex.kind === "hold" ? !!r.seconds : !!r.meters || !!r.seconds;
      if (!ok) throw new HttpError(400, ex.kind === "weights" ? "Add the weight and the reps." : ex.kind === "reps" ? "How many reps?" : ex.kind === "hold" ? "How long?" : "Add the distance and the time.");
      return r;
    });
    const before = sessionsOf(ex.kind, setsOf(u.id, ex.id));
    const goal = goalFor(db, u.id, weekStart(date)) ?? u.weekly_goal;
    const metBefore = weekOf(workoutDays(db, u.id), goal, date).state === "met";
    const ids: string[] = [];
    const now = Date.now();
    clean.forEach((r, i) => {
      const id = uid("s_");
      ids.push(id);
      db.prepare("INSERT INTO sets (id, user_id, exercise, date, weight_kg, reps, seconds, meters, raw, created_at) VALUES (?,?,?,?,?,?,?,?,?,?)").run(id, u.id, ex.id, date, r.weight_kg, r.reps, r.seconds, r.meters, raw, now + i);
    });
    const after = sessionsOf(ex.kind, setsOf(u.id, ex.id));
    const today = after.find((s) => s.date === date)!;
    const prevSessions = before.filter((s) => s.date < date);
    const last = prevSessions.at(-1) ?? null;
    const vs = versus(ex.kind, today, last);
    // a PR is only news when it's this save that set it
    const prBefore = before.find((s) => s.date === date)?.pr ?? false;
    const bestBefore = before.filter((s) => s.date !== date);
    const pr = bestBefore.length > 0 && today.pr && !prBefore;
    const days = workoutDays(db, u.id);
    const week = weekOf(days, goal, date);
    const justMet = !metBefore && week.state === "met";
    // first time with this exercise: null; otherwise whether it beat last time, and whether it matched exactly
    const up = last ? (vs?.up ?? false) : null;
    const line = justMet ? goalMetLine(streakOf(db, u.id, date, days).weeks, ids[0]) : savedLine(pr, up, ids[0], !!vs?.text.startsWith("Same"));
    return {
      ids, exercise: { id: ex.id, name: ex.name, emoji: ex.emoji }, date, label: compactSets(ex.kind, clean),
      pr, vs: vs?.text ?? null, up: vs?.up ?? null, line,
      week: { done: week.done, goal: week.goal, justMet },
    };
  };

  api.post("/sets", async (c) => {
    const u = c.get("user");
    const b = await c.req.json<{ exercise?: string; date?: string; sets?: ParsedSet[] }>();
    const ex = exerciseOf(u.id, b.exercise ?? "");
    if (!ex) throw new HttpError(400, "Pick an exercise.");
    if (!b.date || !isRealDate(b.date)) throw new HttpError(400, "Which day was it?");
    return c.json(save(u, ex, b.date, b.sets ?? [], null));
  });

  /** Typed: "bench 60kg 3x8". Saves when it's all there; otherwise says what's missing, for the tap card to fill in. */
  api.post("/log", async (c) => {
    const u = c.get("user");
    const b = await c.req.json<{ text?: string; today?: string }>();
    const text = (b.text ?? "").trim().slice(0, 200);
    if (!text) throw new HttpError(400, "Type what you did, like “bench 60kg 3x8”.");
    const p = parseLine(text, exercisesFor(u.id));
    const date = addDays(validDay(b.today), p.dayOffset);
    if (!p.exercise) return c.json({ saved: null, needs: { exercise: null, sets: [], missing: ["exercise"], date } });
    if (p.missing.length) return c.json({ saved: null, needs: { exercise: p.exercise.id, sets: p.sets, missing: p.missing, date } });
    return c.json({ saved: save(u, p.exercise as Ex, date, p.sets, text), needs: null });
  });

  api.delete("/sets/:id", (c) => {
    const r = db.prepare("DELETE FROM sets WHERE id=? AND user_id=?").run(c.req.param("id"), c.get("user").id);
    if (!r.changes) throw new HttpError(404, "That set is already gone.");
    return c.json({ ok: true });
  });

  // ---- Home: the week, the streak, today's sets ----
  api.get("/home", (c) => {
    const u = c.get("user");
    const today = validDay(c.req.query("today"));
    const days = workoutDays(db, u.id);
    const week = warmUp(weekOf(days, goalFor(db, u.id, weekStart(today)) ?? u.weekly_goal, today), [...days].sort()[0]);
    const streak = streakOf(db, u.id, today, days);
    const shape = formOf(streak, week);
    const splitty = { ...homeLine(week, streak, days.has(today), u.id + today, shape.form), ...shape, quips: quipsFor(shape.form, u.id + today) };
    // the last few workout days, by muscle group (History has the rest)
    const lastDays = (db.prepare("SELECT DISTINCT date FROM sets WHERE user_id=? ORDER BY date DESC LIMIT 3").all(u.id) as { date: string }[]).map((r) => r.date);
    const recent = byDayAndGroup(u.id, lastDays.length ? (db.prepare(`SELECT * FROM sets WHERE user_id=? AND date IN (${lastDays.map(() => "?").join(",")}) ORDER BY created_at`).all(u.id, ...lastDays) as SetRow[]) : []);
    const exOf = new Map(exercisesFor(u.id).map((e) => [e.id, e]));
    // personal bests from the last 30 days
    const prs: { exercise: string; name: string; emoji: string; date: string; label: string }[] = [];
    for (const id of new Set((db.prepare("SELECT DISTINCT exercise FROM sets WHERE user_id=? AND date>=?").all(u.id, addDays(today, -30)) as { exercise: string }[]).map((r) => r.exercise))) {
      const e = exOf.get(id);
      if (!e) continue;
      for (const s of sessionsOf(e.kind, setsOf(u.id, id))) if (s.pr && s.date >= addDays(today, -30)) prs.push({ exercise: id, name: e.name, emoji: e.emoji, date: s.date, label: s.label });
    }
    prs.sort((a, b) => b.date.localeCompare(a.date));
    // the Get set up checklist ticks itself off from real data
    const devices = (db.prepare("SELECT COUNT(*) n FROM push_subscriptions WHERE user_id=?").get(u.id) as { n: number }).n;
    const setup = {
      goal: week.goal !== null, workout: days.size > 0, reminders: devices > 0, goalMet: streak.met > 0 || week.state === "met",
      installed: !!u.installed_at, hidden: !!u.setup_hidden, installHidden: !!u.install_hidden,
    };
    // the tour is for new people: anyone who already logged workouts before it existed skips it
    const welcomed = !!u.welcomed_at || (days.size > 0 && u.created_at < TOUR_SINCE);
    return c.json({ today, week, streak, splitty, recent, prs: prs.slice(0, 5), totalDays: days.size, setup, welcomed });
  });

  // ---- History: every workout day, newest first, a page at a time ----
  api.get("/history", (c) => {
    const u = c.get("user");
    const before = c.req.query("before");
    const PAGE = 14;
    const dates = (db.prepare("SELECT DISTINCT date FROM sets WHERE user_id=? AND date < ? ORDER BY date DESC LIMIT ?").all(u.id, before && isRealDate(before) ? before : "9999-12-31", PAGE + 1) as { date: string }[]).map((r) => r.date);
    const page = dates.slice(0, PAGE);
    const rows = page.length ? (db.prepare(`SELECT * FROM sets WHERE user_id=? AND date IN (${page.map(() => "?").join(",")}) ORDER BY created_at`).all(u.id, ...page) as SetRow[]) : [];
    return c.json({ days: byDayAndGroup(u.id, rows), more: dates.length > PAGE });
  });

  // ---- Insights: the bigger picture ----
  api.get("/insights", (c) => {
    const u = c.get("user");
    const today = validDay(c.req.query("today"));
    return c.json(buildInsights(db, u.id, today, exercisesFor(u.id)));
  });

  // ---- Progress: every exercise you've done, and how it's going ----
  const summary = (userId: string, e: Ex, sessions: Session[]) => {
    const first = sessions[0];
    const last = sessions.at(-1)!;
    const best = sessions.reduce((a, s) => (lowerIsBetter(e.kind) ? (s.value && (!a.value || s.value < a.value) ? s : a) : s.value > a.value ? s : a));
    const change = sessions.length > 1 ? last.value - first.value : 0;
    const improving = sessions.length > 1 && (lowerIsBetter(e.kind) ? change < 0 : change > 0);
    const rows = setsOf(userId, e.id).filter((r) => r.date === last.date);
    return {
      id: e.id, name: e.name, emoji: e.emoji, kind: e.kind, group: e.group, sessions: sessions.length, lastDate: last.date, latest: last.label, first: first.label, best: best.label,
      improving, flat: change === 0, spark: sessions.slice(-12).map((s) => s.value), prs: sessions.filter((s) => s.pr).length,
      /** the latest session's sets, said once: "45 kg × 10, 9, 8" */
      lastSets: compactSets(e.kind, rows),
      /** "+5 kg" since the first session (on firstDate); null when not better */
      since: sinceFirst(e.kind, first, last), firstDate: first.date,
      target: nextTarget(e.kind, rows, e.group === "legs"),
    };
  };
  api.get("/progress", (c) => {
    const u = c.get("user");
    const used = (db.prepare("SELECT exercise, MAX(date) d FROM sets WHERE user_id=? GROUP BY exercise ORDER BY d DESC").all(u.id) as { exercise: string }[]).map((r) => r.exercise);
    const all = new Map(exercisesFor(u.id).map((e) => [e.id, e]));
    const list = used.flatMap((id) => {
      const e = all.get(id);
      return e ? [summary(u.id, e, sessionsOf(e.kind, setsOf(u.id, id)))] : [];
    });
    return c.json({ exercises: list });
  });
  api.get("/progress/:id", (c) => {
    const u = c.get("user");
    const e = exerciseOf(u.id, c.req.param("id"));
    if (!e) throw new HttpError(404, "No such exercise.");
    const rows = setsOf(u.id, e.id);
    const sessions = sessionsOf(e.kind, rows);
    const byDate = new Map<string, ReturnType<typeof setJson>[]>();
    for (const r of rows) byDate.set(r.date, [...(byDate.get(r.date) ?? []), setJson(e, r)]);
    return c.json({
      exercise: { id: e.id, name: e.name, emoji: e.emoji, kind: e.kind, custom: e.custom, lowerIsBetter: lowerIsBetter(e.kind) },
      summary: sessions.length ? summary(u.id, e, sessions) : null,
      sessions: sessions.map((s) => ({ ...s, sets: byDate.get(s.date) ?? [] })).reverse(),
      chart: sessions.map((s) => ({ date: s.date, value: s.value, label: s.label, pr: s.pr })),
      target: nextTarget(e.kind, rows.filter((x) => x.date === rows.at(-1)?.date), e.group === "legs"),
    });
  });

  const root = new Hono();
  root.use("/api/*", cors());
  root.route("/api", api);
  return root;
}

export { BUILTIN };
