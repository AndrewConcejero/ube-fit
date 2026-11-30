// The number on the app icon: workouts left this week, cleared when the goal is met.
// Works for the home-screen app on iPhone (iOS 16.4+, once notifications are allowed) and installed apps on
// Android and desktop. Anywhere else it quietly does nothing. The reminders refresh it too (public/sw.js).
export function showWorkoutsLeft(n: number) {
  if (typeof navigator === "undefined") return;
  const nav = navigator as Navigator & { setAppBadge?: (n?: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  try {
    if (n > 0) nav.setAppBadge?.(n)?.catch(() => undefined);
    else nav.clearAppBadge?.()?.catch(() => undefined);
  } catch {}
}
