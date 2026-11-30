// Ube Fit's service worker: installable, opens with no signal, and shows Splitty's reminder.
//  - Pages: always from the network when there is one (a new deploy reaches people at once); the saved copy only when there isn't.
//  - The app's own files (/fit/_expo, /fit/assets, icons): their names change whenever their contents do, so a saved copy is always right.
//  - The API is never saved here. The app keeps what each screen last showed itself (app/src/lib/offline.ts).
// Ube Fit lives under /fit/ on the same site as Ube Track, so this worker only ever looks at /fit/ (its scope).
const CACHE = "ube-fit-v2"; // v2: new app icons
const B = "/fit";
const SHELL = B + "/";
const ICONS = ["/icon-192.png", "/icon-512.png", "/icon-maskable-512.png", "/apple-touch-icon.png"].map((p) => B + p);
const isAppFile = (p) => p.startsWith(B + "/_expo/") || p.startsWith(B + "/assets/") || p.startsWith(B + "/icon-") || p === B + "/apple-touch-icon.png" || p === B + "/favicon.ico" || p === B + "/manifest.webmanifest";

// Saves the page and every script it names, so the very next visit works offline (not the one after).
async function saveShell() {
  const cache = await caches.open(CACHE);
  const res = await fetch(SHELL, { cache: "no-store" });
  if (!res.ok) return;
  const html = await res.clone().text();
  await cache.put(SHELL, res);
  const files = [...html.matchAll(/(?:src|href)="(\/fit\/_expo\/[^"]+)"/g)].map((m) => m[1]);
  await Promise.all([...files, ...ICONS].map((f) => cache.add(f).catch(() => undefined)));
}

self.addEventListener("install", (e) => e.waitUntil(saveShell().catch(() => undefined).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) =>
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())),
);

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(B + "/") || url.pathname.startsWith(B + "/api/") || url.pathname === B + "/sw.js") return;
  if (req.mode === "navigate") {
    // any page of the app is the same shell
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) caches.open(CACHE).then((c) => c.put(SHELL, res.clone())).catch(() => undefined);
          return res.clone();
        })
        .catch(() => caches.match(SHELL).then((r) => r || Response.error())),
    );
    return;
  }
  if (isAppFile(url.pathname)) {
    e.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) caches.open(CACHE).then((c) => c.put(req, res.clone())).catch(() => undefined);
            return res.clone();
          }),
      ),
    );
  }
  // everything else goes straight to the network
});

// Splitty's evening reminder and live alerts like "a friend joined" (server/src/reminders.ts). Each alert has its own tag so one doesn't replace another.
self.addEventListener("push", (e) => {
  let data = { title: "Splitty", body: "Anything to log today?", url: "/fit/", tag: "ube-fit-reminder" };
  try {
    data = { ...data, ...e.data.json() };
  } catch {}
  // the number on the app icon: workouts left this week (iPhone home-screen apps and installed Android/desktop apps)
  const setBadge = typeof data.badge === "number" && self.navigator && "setAppBadge" in self.navigator
    ? (data.badge > 0 ? self.navigator.setAppBadge(data.badge) : self.navigator.clearAppBadge()).catch(() => undefined)
    : Promise.resolve();
  e.waitUntil(Promise.all([setBadge, self.registration.showNotification(data.title, { body: data.body, icon: "/fit/icon-192.png", badge: "/fit/icon-192.png", tag: data.tag, data: { url: data.url } })]));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "/fit/";
  e.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((list) => {
      const open = list.find((c) => { const u = new URL(c.url); return u.origin === self.location.origin && u.pathname.startsWith(B + "/"); });
      return open ? open.focus() : self.clients.openWindow(url);
    }),
  );
});
