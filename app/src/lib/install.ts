// Putting the web app on the phone's home screen. Same file in Ube Split (app/src/lib/install.ts).
//
// Android, and Chrome or Edge on a Mac or PC: the browser hands us an install prompt, so one tap installs it.
// Safari on a Mac: File > Add to Dock.
// iPhone: Apple offers no install API to web pages, so the best we can do is show exactly where
// Share > Add to Home Screen is. Inside Messenger, Instagram and other in-app browsers neither works,
// so we ask people to open the page in their real browser first.
import { useEffect, useState } from "react";
import { Platform } from "react-native";

type PromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

let deferred: PromptEvent | null = null;
let justInstalled = false;
let listening = false;
const listeners = new Set<() => void>();
const ping = () => listeners.forEach((f) => f());

/** Call once at startup. Chrome fires `beforeinstallprompt` early, often before any screen has mounted. */
export function listenForInstall() {
  if (Platform.OS !== "web" || typeof window === "undefined" || listening) return;
  listening = true;
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault(); // keep it for our own button instead of Chrome's mini-bar
    deferred = e as PromptEvent;
    ping();
  });
  window.addEventListener("appinstalled", () => {
    justInstalled = true;
    deferred = null;
    ping();
  });
}

/** Opened from the home screen icon, not a browser tab. */
export const isStandalone = () =>
  Platform.OS === "web" &&
  typeof window !== "undefined" &&
  ((typeof matchMedia === "function" && matchMedia("(display-mode: standalone)").matches) || (navigator as Navigator & { standalone?: boolean }).standalone === true);

export type InstallWay =
  | "installed" // already on the home screen
  | "prompt" // one tap: the browser's own install dialog
  | "ios-safari" // Share > Add to Home Screen
  | "ios-other" // Chrome/Edge/Firefox on iPhone: same, from their share button
  | "in-app" // Messenger, Instagram, Facebook, Viber...: open in the real browser first
  | "android-menu" // Android browser that hasn't offered the prompt (yet): ⋮ > Add to Home screen
  | "mac-safari" // Safari on a Mac (Sonoma or later): File > Add to Dock
  | "desktop-menu"
  | "native"; // the real phone app, nothing to do

export function installWay(): InstallWay {
  if (Platform.OS !== "web" || typeof navigator === "undefined") return "native";
  if (justInstalled || isStandalone()) return "installed";
  const ua = navigator.userAgent;
  if (/FBAN|FBAV|FB_IAB|FBIOS|Instagram|Messenger|Line\/|Viber|TikTok|musical_ly|Snapchat|Twitter|LinkedInApp|\bGSA\//.test(ua)) return "in-app";
  if (deferred) return "prompt";
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  if (ios) return /CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? "ios-other" : "ios-safari";
  if (/Android/.test(ua)) return "android-menu";
  if (/Macintosh/.test(ua) && /Safari/.test(ua) && !/Chrome|Chromium|Edg|Firefox|OPR/.test(ua)) return "mac-safari";
  return "desktop-menu";
}

/** Which way works here, and the one-tap install where the browser allows it. Re-renders when that changes. */
export function useInstall() {
  const [, bump] = useState(0);
  useEffect(() => {
    const f = () => bump((n) => n + 1);
    listeners.add(f);
    return () => {
      listeners.delete(f);
    };
  }, []);
  const way = installWay();
  /** Shows the browser's install dialog. True if they said yes. */
  const prompt = async () => {
    const d = deferred;
    if (!d) return false;
    await d.prompt();
    const { outcome } = await d.userChoice;
    deferred = null;
    if (outcome === "accepted") justInstalled = true;
    ping();
    return outcome === "accepted";
  };
  return { way, prompt };
}
