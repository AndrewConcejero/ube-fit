import { Platform } from "react-native";
import { api, type Me } from "./api";
import { installWay, isStandalone } from "./install";

/** Whether this device can get the evening reminder, and if not, why. */
export function reminderSupport(): "ok" | "install-first" | "unsupported" {
  if (Platform.OS !== "web" || typeof window === "undefined") return "unsupported";
  const ios = installWay() === "ios-safari" || installWay() === "ios-other" || (/iPhone|iPad/.test(navigator.userAgent) && isStandalone());
  // iPhones only allow notifications for web apps added to the home screen (iOS 16.4+)
  if (ios && !isStandalone()) return "install-first";
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) return "unsupported";
  return "ok";
}

/** What the browser says about notifications right now. "default" means it has never asked. Sent on each app open (it can change in settings without us knowing). */
export function permissionState(): "default" | "granted" | "denied" | "unsupported" {
  if (Platform.OS !== "web" || typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

export type Topic = "headsup" | "daily";

const toKey = (b64: string) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

/**
 * Asks the browser for permission (if it hasn't been asked) and signs this device up.
 * Turns on only `turnOn`: allowing notifications never switches anything else on. Throws a readable message when it can't.
 */
export async function allowNotifications(turnOn: Topic[]) {
  // already blocked: the browser won't even ask, so say how to undo it
  if (Notification.permission === "denied") {
    throw new Error(BLOCKED);
  }
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw new Error(BLOCKED);
  // Ube Fit's own worker, scoped to /fit/ so it never mixes with Ube Track's on the same site
  const reg = (await navigator.serviceWorker.getRegistration("/fit/")) ?? (await navigator.serviceWorker.register("/fit/sw.js", { scope: "/fit/" }));
  await navigator.serviceWorker.ready;
  const { publicKey } = await api<{ publicKey: string }>("/push/key");
  let sub: PushSubscription;
  try {
    sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: toKey(publicKey) }));
  } catch {
    throw new Error("This browser couldn't sign up for notifications. Try Chrome, or open Ube Fit from your home screen.");
  }
  await api("/me/push", { body: { subscription: sub.toJSON() } });
  if (turnOn.length) await setTopics(Object.fromEntries(turnOn.map((t) => [t, true])));
}

const BLOCKED = "Notifications are blocked. Allow them for this site in your browser settings, then try again.";

/** Flip switches in the Notification Center. */
export const setTopics = (on: Partial<Record<Topic, boolean>> & { hour?: number }) => api("/me", { method: "PUT", body: on.hour === undefined ? on : { ...on, remindHour: on.hour } });

/** Stops every notification on every device (the switches are kept for if they come back). */
export async function turnOffNotifications() {
  await api("/me/push", { method: "DELETE" });
  const reg = await navigator.serviceWorker?.getRegistration("/fit/");
  await (await reg?.pushManager.getSubscription())?.unsubscribe().catch(() => undefined);
}

/** For the Me tab row: a one-line summary of what's on. */
export function notificationSummary(n: Me["notifications"] | undefined) {
  if (!n || !n.devices) return "🔕 Off";
  const on = [n.headsup && "Heads-up", n.daily && "Daily"].filter(Boolean);
  return on.length ? `🔔 ${on.join(" · ")}` : "🔕 All switches off";
}
