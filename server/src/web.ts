import { serveStatic } from "@hono/node-server/serve-static";
import { existsSync, readFileSync } from "node:fs";
import type { Context } from "hono";
import { createApp } from "./app.ts";
import { makeBackups } from "./backup.ts";
import { openDb } from "./db.ts";
import { startReminderLoop, webSender } from "./reminders.ts";

/**
 * Ube Fit always lives under /fit, so it can share one server (and one Railway service) with Ube Track:
 * Ube Track's server mounts this with `app.route(FIT_BASE, createFit(...))`. Running on its own (index.ts) works the same way.
 * Everything Ube Fit owns is under /fit: the API, the web build, its service worker, its manifest.
 */
export const FIT_BASE = "/fit";

export type FitOptions = {
  dbPath: string;
  /** the exported web build (app/dist); null serves the API only */
  webDist?: string | null;
  googleClientId?: string | null;
  devLogin?: boolean;
  /** the push services want a contact address; the app's own is enough */
  publicUrl?: string;
  /** false: no reminder loop (tests, REMINDERS=0) */
  reminders?: boolean;
};

export function createFit(o: FitOptions) {
  const db = openDb(o.dbPath);
  const backups = makeBackups(db, o.dbPath);
  const app = createApp({ db, googleClientId: o.googleClientId ?? null, devLogin: !!o.devLogin });
  backups.start();
  if (o.reminders !== false) startReminderLoop(db, webSender(db, o.publicUrl || "https://ube-track-production.up.railway.app"));

  const dist = o.webDist;
  if (dist) {
    const B = FIT_BASE;
    const TITLE = "Ube Fit: work out, log it in a tap, get stronger with Splitty";
    const DESC = "Set a weekly goal. Splitty reminds you when it gets tight, and shows you getting stronger and faster.";
    const headTags = (origin: string) => `
<title>${TITLE}</title>
<meta property="og:type" content="website"><meta property="og:site_name" content="Ube Fit">
<meta property="og:title" content="${TITLE}"><meta property="og:description" content="${DESC}">
<meta property="og:url" content="${origin}${B}/"><meta property="og:image" content="${origin}${B}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="${B}/manifest.webmanifest">
<meta name="theme-color" content="#6D3BD6">
<meta name="description" content="${DESC}">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Ube Fit"><meta name="application-name" content="Ube Fit">
<link rel="apple-touch-icon" sizes="180x180" href="${B}/apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="192x192" href="${B}/icon-192.png">
<script>if("serviceWorker" in navigator)addEventListener("load",function(){navigator.serviceWorker.register("${B}/sw.js",{scope:"${B}/"}).catch(function(){})})</script>`;
    const indexFile = `${dist}/index.html`;
    const splash = `<div id="root"><div style="position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#F6F3FF;font-family:system-ui,-apple-system,sans-serif">
<style>html,body{background:#F6F3FF}@media (prefers-color-scheme:dark){html,body{background:#13101D}#root>div{background:#13101D!important}.ub-t{color:#B5AFCF!important}}@keyframes ub{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}
.ub-s{width:120px;height:120px;animation:ub 1s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.ub-s{animation:none}}</style>
<img class="ub-s" src="${B}/splitty-loading.webp" alt=""><div class="ub-t" style="color:#5F5A7A;font-weight:700;font-size:15px">Splitty is stretching…</div></div></div>`;
    const indexHtml = (origin: string) =>
      readFileSync(indexFile, "utf8").replace(/<title>[^<]*<\/title>/, "").replace(/(<meta name="viewport" content="[^"]*)"/, '$1, viewport-fit=cover, interactive-widget=resizes-content"').replace("</head>", `${headTags(origin)}\n</head>`).replace('<div id="root"></div>', splash);
    // behind Railway the request says http, so trust the forwarded scheme and host
    const originOf = (c: { req: { url: string; header: (n: string) => string | undefined } }) => {
      const u = new URL(c.req.url);
      const proto = c.req.header("x-forwarded-proto")?.split(",")[0].trim() || u.protocol.slice(0, -1);
      return `${proto}://${c.req.header("x-forwarded-host") ?? u.host}`;
    };
    const page = (c: Context) =>
      existsSync(indexFile) ? c.html(indexHtml(originOf(c)), 200, { "cache-control": "no-cache" }) : c.text("Web build missing", 500);
    // the app shell and service worker must never be stale, or a new deploy would not reach phones
    app.use("/*", async (c, next) => {
      await next();
      if (c.req.path.endsWith("/sw.js") || c.req.path.endsWith(".html")) c.header("cache-control", "no-cache");
    });
    app.get("/", page);
    // "/fit" and "/fit/" are the page itself (with the tags above), never the bare build file
    app.use("/*", serveStatic({ root: dist, rewriteRequestPath: (p) => (p.slice(B.length).replace(/^\/$/, "") || "/__none__") }));
    app.get("*", page);
  }
  return app;
}
