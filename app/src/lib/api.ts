import { Platform } from "react-native";
import type { Mood } from "../design/src";
import { OfflineError, setReachable } from "./offline";

/** Ube Fit lives under /fit (it shares Ube Track's server). Same origin in production; the API port when running `expo start` on the laptop. */
function resolveBaseUrl() {
  if (process.env.EXPO_PUBLIC_API_URL) return process.env.EXPO_PUBLIC_API_URL;
  if (Platform.OS === "web") return window.location.port === "8081" ? "http://localhost:4200/fit" : `${window.location.origin}/fit`;
  return "http://localhost:4200/fit";
}
export const API_URL = resolveBaseUrl();

let token: string | null = null;
export const setToken = (t: string | null) => {
  token = t;
};
let onUnauthorized: (() => void) | null = null;
export const setOnUnauthorized = (fn: (() => void) | null) => {
  onUnauthorized = fn;
};

/** How long a request may take before it counts as no signal. */
const REQUEST_TIMEOUT_MS = 15000;

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function raw(path: string, init: { method?: string; body?: unknown } = {}) {
  let res: Response;
  // a weak signal can leave a request hanging with no answer: give up after a while, like no signal at all
  const stop = typeof AbortController === "function" ? new AbortController() : null;
  const timer = setTimeout(() => stop?.abort(), REQUEST_TIMEOUT_MS);
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: init.body ? JSON.stringify(init.body) : undefined,
      signal: stop?.signal,
    });
    clearTimeout(timer);
  } catch {
    clearTimeout(timer);
    // fetch only throws when the request never got an answer
    setReachable(false);
    throw new OfflineError();
  }
  setReachable(true);
  if (res.status === 401 && token) onUnauthorized?.();
  return res;
}

export async function api<T = any>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await raw(path, init);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, json.error ?? `Request failed (${res.status})`);
  return json as T;
}

// ---- shapes returned by the server ----
export type Kind = "weights" | "reps" | "hold" | "cardio" | "swim";
export type SetOut = { id: string; exercise: string; date: string; weightKg: number | null; reps: number | null; seconds: number | null; meters: number | null; label: string };
export type SetIn = { weightKg?: number | null; reps?: number | null; seconds?: number | null; meters?: number | null };
export type Group = "chest" | "back" | "legs" | "core" | "cardio";
/** The five muscle groups exercises are shown under, in order. Same as server/src/exercises.ts. */
export const GROUPS: { id: Group; name: string; emoji: string }[] = [
  { id: "chest", name: "Chest & shoulders", emoji: "🏋️" },
  { id: "back", name: "Back & arms", emoji: "💪" },
  { id: "legs", name: "Legs", emoji: "🦵" },
  { id: "core", name: "Core", emoji: "🧘" },
  { id: "cardio", name: "Cardio", emoji: "🏃" },
];
export type Exercise = { id: string; name: string; emoji: string; kind: Kind; group: Group; custom: boolean; lastDate: string | null; sessions: number; lastSet: SetOut | null; target: string | null;
  /** the last session before today, said once ("45 kg × 10, 9, 8") */
  lastTime?: { date: string; summary: string } | null;
  /** where + and − start: the set just done today, else the first set of last time */
  start?: SetOut | null;
  /** sets already logged today */
  today?: SetOut[];
};
export type WeekState = "met" | "on-track" | "tight" | "every-day" | "out-of-reach" | "warm-up" | "no-goal";
export type Week = { start: string; goal: number | null; done: number; need: number; daysLeft: number; state: WeekState; days: { date: string; state: "done" | "missed" | "today" | "ahead" }[] };
export type Streak = { weeks: number; best: number; met: number; total: number; history: { start: string; done: number; goal: number; met: boolean }[] };
/** A workout day, split by muscle group, then exercise. */
export type WorkoutDay = { date: string; groups: { id: Group; name: string; emoji: string; exercises: { id: string; name: string; emoji: string; summary?: string; sets: SetOut[] }[] }[] };
export type Home = {
  today: string; week: Week; streak: Streak; totalDays: number;
  /** Splitty's line, and his shape from the streak: buffer with weeks in a row, wasting away with weeks missed */
  splitty: { mood: Mood; line: string; form: import("../components/FitSplitty").Form; label: string; next: string | null; quips: string[] };
  /** the last few workout days (History has them all) */
  recent: WorkoutDay[];
  prs: { exercise: string; name: string; emoji: string; date: string; label: string }[];
  /** the Get set up checklist, ticked from real data */
  setup: { goal: boolean; workout: boolean; reminders: boolean; goalMet: boolean; installed: boolean; hidden: boolean; installHidden: boolean };
  /** finished or skipped the first-run tour */
  welcomed: boolean;
};
export type Saved = { ids: string[]; exercise: { id: string; name: string; emoji: string }; date: string; label: string; pr: boolean; vs: string | null; up: boolean | null; line: string; week: { done: number; goal: number | null; justMet: boolean } };
export type Needs = { exercise: string | null; sets: SetIn[]; missing: string[]; date: string };
export type Summary = {
  id: string; name: string; emoji: string; kind: Kind; group?: Group; sessions: number; lastDate: string; latest: string; first: string; best: string; improving: boolean; flat: boolean; spark: number[]; prs: number;
  /** the latest session's sets, said once */
  lastSets?: string;
  /** "+5 kg" since the first session (firstDate); null when not better */
  since?: string | null; firstDate?: string; target?: string | null;
};
export type Detail = {
  exercise: { id: string; name: string; emoji: string; kind: Kind; custom: boolean; lowerIsBetter: boolean };
  summary: Summary | null; target: string | null;
  sessions: { date: string; label: string; value: number; pr: boolean; sets: SetOut[] }[];
  chart: { date: string; value: number; label: string; pr: boolean }[];
};
export type Me = { id: string; email: string; name: string; picture: string | null; weeklyGoal: number | null; remindHour: number; notifications: { devices: number; headsup: boolean; daily: boolean } };
export type AuthConfig = { googleClientId: string | null; devLogin: boolean };

/** The Insights tab (server/src/insights.ts). */
export type MonthTotals = { workouts: number; sets: number; kgLifted: number; km: number; swimM: number };
export type Insights = {
  empty: boolean; mood: Mood;
  comments: { emoji: string; tone: "good" | "watch" | "info"; text: string }[];
  weeks: { start: string; done: number; goal: number | null; met: boolean; current: boolean }[];
  groups: { id: Group; name: string; emoji: string; sets: number; days: number; lastDate: string | null; daysAgo: number | null }[];
  weekdays: { day: string; count: number }[];
  month: { now: MonthTotals; before: MonthTotals };
  improved: { id: string; name: string; emoji: string; from: string; to: string; pct: number } | null;
};
