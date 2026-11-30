// Offline mode, in three small parts:
//  1. what each screen last loaded is kept on this device, and shown when the network is gone (useLoad)
//  2. entries typed with no signal wait in an outbox and are sent, in order, when the network is back (log.tsx)
//  3. the app itself opens with no signal because the service worker keeps its files (public/sw.js)
// Nothing here talks to the server: api.ts reports whether it got through, log.tsx does the sending.
import { useSyncExternalStore } from "react";

const store = (() => {
  try {
    return typeof localStorage !== "undefined" ? localStorage : null;
  } catch {
    return null; // private mode
  }
})();

/** The request never reached the server (no signal, airplane mode, server unreachable). */
export class OfflineError extends Error {
  constructor() {
    super("You're offline. This will work again once you're connected.");
  }
}

// ---- are we getting through? ----
let online = typeof navigator === "undefined" || navigator.onLine !== false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
/** api.ts calls this after every request: the browser's own "online" flag says yes to wifi with no internet. */
export function setReachable(ok: boolean) {
  if (ok === online) return;
  online = ok;
  tell();
}
if (typeof addEventListener === "function") {
  addEventListener("online", () => setReachable(true));
  addEventListener("offline", () => setReachable(false));
}

// ---- 1. what screens last loaded ----
// Saved copies only count for the build that saved them: after a deploy, a screen's shape can change, and an old copy
// could crash the new code (this happened once: a blank screen after an update). EXPO_PUBLIC_BUILD is stamped at build time.
const ALL_CACHES = "ubefit.cache.";
const CACHE = `${ALL_CACHES}${process.env.EXPO_PUBLIC_BUILD || "dev"}.`;
// drop copies saved by older builds, so they don't take up the space
try {
  if (store) for (const k of Object.keys(store)) if (k.startsWith(ALL_CACHES) && !k.startsWith(CACHE)) store.removeItem(k);
} catch {}
const MAX_CHARS = 400_000;
/** "today" changes every day and searches are endless: one slot per screen, not per day or per search. */
const slot = (path: string) => (/[?&]q=/.test(path) ? null : CACHE + path.replace(/([?&]today=)\d{4}-\d{2}-\d{2}/, "$1"));
export function remember(path: string, data: unknown) {
  const key = slot(path);
  if (!store || !key) return;
  try {
    const json = JSON.stringify(data);
    if (json.length <= MAX_CHARS) store.setItem(key, json);
  } catch {} // full: the old copy stays
}
/** One-time news (a trophy, the month's recap, the survey) must not pop up again from an old copy. */
const QUIET: Record<string, unknown> = { newAchievements: [], recap: null, celebrate: null, askNps: false };
export function recall<T>(path: string): T | null {
  const key = slot(path);
  if (!store || !key) return null;
  try {
    const data = JSON.parse(store.getItem(key) ?? "null");
    if (data && typeof data === "object") for (const k of Object.keys(QUIET)) if (k in data) data[k] = QUIET[k];
    return data as T | null;
  } catch {
    return null;
  }
}

// ---- 2. the outbox ----
export type Waiting = { id: string; text: string; kind?: string; today: string };
const OUTBOX = "ubefit.outbox";
let waiting: Waiting[] = (() => {
  try {
    const list = JSON.parse(store?.getItem(OUTBOX) ?? "[]");
    return Array.isArray(list) ? (list as Waiting[]) : [];
  } catch {
    return [];
  }
})();
const keep = () => {
  try {
    store?.setItem(OUTBOX, JSON.stringify(waiting));
  } catch {}
  tell();
};
export function queue(item: Omit<Waiting, "id">) {
  waiting = [...waiting, { ...item, id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` }];
  keep();
}
export const waitingCount = () => waiting.length;

let flushing = false;
/**
 * Sends what's waiting, oldest first. `post` throws OfflineError when it still can't get through (everything stays
 * for next time); any other error means the server read it and said no, so that one is dropped and counted.
 */
export async function flush(post: (w: Waiting) => Promise<void>): Promise<{ sent: number; refused: number }> {
  const out = { sent: 0, refused: 0 };
  if (flushing) return out;
  flushing = true;
  try {
    while (waiting.length) {
      const next = waiting[0];
      try {
        await post(next);
        out.sent++;
      } catch (e) {
        if (e instanceof OfflineError) break;
        out.refused++;
      }
      waiting = waiting.filter((w) => w.id !== next.id);
      keep();
    }
  } finally {
    flushing = false;
  }
  return out;
}

/** The error screen's Reload: throw away every saved copy of every screen (the sign-in stays). */
export function forgetSavedScreens() {
  try {
    if (store) for (const k of Object.keys(store)) if (k.startsWith(ALL_CACHES)) store.removeItem(k);
  } catch {}
}

/** Signing out: nothing of this person's stays on the device. */
export function forgetEverything() {
  waiting = [];
  if (store) {
    try {
      for (const k of Object.keys(store)) if (k.startsWith(ALL_CACHES) || k === OUTBOX) store.removeItem(k);
    } catch {}
  }
  tell();
}

const sub = (cb: () => void) => {
  listeners.add(cb);
  return () => void listeners.delete(cb);
};
/** For the banner: are we offline, and how many entries are waiting to be sent. */
export function useOffline() {
  const off = useSyncExternalStore(sub, () => !online, () => false);
  const count = useSyncExternalStore(sub, waitingCount, () => 0);
  return { offline: off, waiting: count };
}
