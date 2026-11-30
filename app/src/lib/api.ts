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

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function raw(path: string, init: { method?: string; body?: unknown } = {}) {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/api${path}`, {
      method: init.method ?? (init.body ? "POST" : "GET"),
      headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
      body: init.body ? JSON.stringify(init.body) : undefined,
    });
  } catch {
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
export type Exercise = { id: string; name: string; emoji: string; kind: Kind; custom: boolean; lastDate: string | null; sessions: number; lastSet: SetOut | null; target: string | null };
export type WeekState = "met" | "on-track" | "tight" | "every-day" | "out-of-reach" | "warm-up" | "no-goal";
export type Week = { start: string; goal: number | null; done: number; need: number; daysLeft: number; state: WeekState; days: { date: string; state: "done" | "missed" | "today" | "ahead" }[] };
export type Streak = { weeks: number; best: number; met: number; total: number; history: { start: string; done: number; goal: number; met: boolean }[] };
export type Home = {
  today: string; week: Week; streak: Streak; totalDays: number;
  /** Splitty's line, and his shape from the streak: buffer with weeks in a row, wasting away with weeks missed */
  splitty: { mood: Mood; line: string; form: import("../components/FitSplitty").Form; label: string; next: string | null; quips: string[] };
  recent: { date: string; exercises: { id: string; name: string; emoji: string; sets: SetOut[] }[] }[];
  prs: { exercise: string; name: string; emoji: string; date: string; label: string }[];
  /** the Get set up checklist, ticked from real data */
  setup: { goal: boolean; workout: boolean; reminders: boolean; goalMet: boolean; installed: boolean; hidden: boolean; installHidden: boolean };
  /** finished or skipped the first-run tour */
  welcomed: boolean;
};
export type Saved = { ids: string[]; exercise: { id: string; name: string; emoji: string }; date: string; label: string; pr: boolean; vs: string | null; up: boolean | null; line: string; week: { done: number; goal: number | null; justMet: boolean } };
export type Needs = { exercise: string | null; sets: SetIn[]; missing: string[]; date: string };
export type Summary = { id: string; name: string; emoji: string; kind: Kind; sessions: number; lastDate: string; latest: string; first: string; best: string; improving: boolean; flat: boolean; spark: number[]; prs: number };
export type Detail = {
  exercise: { id: string; name: string; emoji: string; kind: Kind; custom: boolean; lowerIsBetter: boolean };
  summary: Summary | null; target: string | null;
  sessions: { date: string; label: string; value: number; pr: boolean; sets: SetOut[] }[];
  chart: { date: string; value: number; label: string; pr: boolean }[];
};
export type Me = { id: string; email: string; name: string; picture: string | null; weeklyGoal: number | null; remindHour: number; notifications: { devices: number; headsup: boolean; daily: boolean } };
export type AuthConfig = { googleClientId: string | null; devLogin: boolean };
