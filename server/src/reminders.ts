import webpush from "web-push";
import type { Db } from "./db.ts";
import { manilaToday, weekday } from "./dates.ts";
import { comeback, dailyNudge, headsUp } from "./voice.ts";
import { formOf, goalFor, streakOf, weekOf, weekStart, workoutDays } from "./week.ts";

// Splitty's pushes, at the hour each person picks (Manila time), one a day at most, never on a day they already worked out:
//  - headsup (on by default): only when the week gets tight. "Only 2 days left and 2 workouts to go. Still on for 3?"
//    Also, when weeks have been missed and Splitty is wasting away, a comeback nudge on Wednesdays and Saturdays.
//  - daily (off by default): any day the week isn't done yet.
// Works on Android, desktop, and on iPhone once the app is on the home screen (iOS 16.4+).

export const TOPICS = ["headsup", "daily"] as const;
export type Topic = (typeof TOPICS)[number];
export const TOPIC_COLUMN: Record<Topic, string> = { headsup: "notif_headsup", daily: "notif_daily" };
const LOOP_MS = 10 * 60 * 1000;

const manilaHour = () => Number(new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Manila", hour: "numeric", hourCycle: "h23" }).format(new Date()));

/** The keys that sign our pushes. Made once and kept in the database, so there's nothing to configure. */
export function vapidKeys(db: Db) {
  const row = db.prepare("SELECT v FROM kv WHERE k='vapid'").get() as { v: string } | undefined;
  if (row) return JSON.parse(row.v) as { publicKey: string; privateKey: string };
  const keys = webpush.generateVAPIDKeys();
  db.prepare("INSERT INTO kv (k, v) VALUES ('vapid', ?)").run(JSON.stringify(keys));
  return keys;
}

type Sub = { endpoint: string; p256dh: string; auth: string };
export type Sender = (sub: Sub, payload: string) => Promise<void>;

/** What to say to one person today, or null to stay quiet. */
export function reminderFor(db: Db, userId: string, today: string): string | null {
  const u = db.prepare("SELECT notif_headsup h, notif_daily d FROM users WHERE id=?").get(userId) as { h: number; d: number } | undefined;
  if (!u) return null;
  const days = workoutDays(db, userId);
  if (days.has(today)) return null;
  const week = weekOf(days, goalFor(db, userId, weekStart(today)), today);
  const seed = userId + today;
  const streak = streakOf(db, userId, today, days);
  const tight = u.h ? headsUp(week, streak, seed) : null;
  // Splitty wasting away (weeks missed) and nothing logged this week: he says so on Wednesdays and Saturdays
  const wasting = u.h && week.done === 0 && [3, 6].includes(weekday(today)) ? comeback(formOf(streak, week).form, seed) : null;
  return tight ?? wasting ?? (u.d ? dailyNudge(week, seed) : null);
}

/** The number on the app icon: workouts left this week. 0 clears it (goal met, or no goal yet). */
export function badgeFor(db: Db, userId: string, today: string): number {
  const week = weekOf(workoutDays(db, userId), goalFor(db, userId, weekStart(today)), today);
  return week.goal ? week.need : 0;
}

/** Run several times an hour; sends to people whose hour it is. No hour: everyone (tests). Returns how many went out. */
export async function sendReminders(db: Db, send: Sender, today = manilaToday(), hour?: number) {
  const due = db
    .prepare("SELECT DISTINCT u.id FROM users u JOIN push_subscriptions p ON p.user_id=u.id WHERE (u.reminded_on IS NULL OR u.reminded_on < ?) AND (? IS NULL OR u.remind_hour = ?)")
    .all(today, hour ?? null, hour ?? null) as { id: string }[];
  let sent = 0;
  for (const { id } of due) {
    const body = reminderFor(db, id, today);
    db.prepare("UPDATE users SET reminded_on=? WHERE id=?").run(today, id); // first, so a crash can't double-send
    // each reminder also refreshes the number on the app icon (workouts left this week)
    if (body) sent += await pushTo(db, send, id, JSON.stringify({ title: "Splitty", body, url: "/fit/", tag: "ube-fit-reminder", badge: badgeFor(db, id, today) }));
  }
  return sent;
}

/** Sends one payload to every device someone signed up. Dead subscriptions are dropped. Returns how many got it. */
export async function pushTo(db: Db, send: Sender, userId: string, payload: string) {
  let sent = 0;
  for (const sub of db.prepare("SELECT endpoint, p256dh, auth FROM push_subscriptions WHERE user_id=?").all(userId) as Sub[]) {
    try {
      await send(sub, payload);
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) db.prepare("DELETE FROM push_subscriptions WHERE endpoint=?").run(sub.endpoint);
      else console.error("[push]", (e as Error).message);
    }
  }
  return sent;
}

export function webSender(db: Db, subject: string): Sender {
  const keys = vapidKeys(db);
  return async (sub, payload) => {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, { vapidDetails: { subject, ...keys }, TTL: 3 * 3600 });
  };
}

export function startReminderLoop(db: Db, send: Sender) {
  if (process.env.REMINDERS === "0") return;
  const tick = () => {
    sendReminders(db, send, manilaToday(), manilaHour()).then((n) => n && console.log(`[remind] sent ${n}`)).catch((e) => console.error("[remind]", (e as Error).message));
  };
  tick();
  setInterval(tick, LOOP_MS).unref();
}
