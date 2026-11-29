import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { existsSync, readFileSync } from "node:fs";
import { createApp } from "./app.ts";
import { makeBackups } from "./backup.ts";
import { openDb } from "./db.ts";
import { startReminderLoop, webSender } from "./reminders.ts";

const DB_PATH = process.env.DB_PATH ?? "./data/ube-fit.db";
const db = openDb(DB_PATH);
const backups = makeBackups(db, DB_PATH);
const app = createApp({ db, googleClientId: process.env.GOOGLE_CLIENT_ID || null, devLogin: process.env.DEV_LOGIN === "1" });

// The web build, served from the same container. Its index.html gets the install-to-home-screen tags and Splitty's splash.
const WEB_DIST = process.env.WEB_DIST;
if (WEB_DIST) {
  const TITLE = "Ube Fit: work out, log it in a tap, get stronger with Splitty";
  const DESC = "Set a weekly goal. Splitty reminds you when it gets tight, and shows you getting stronger and faster.";
  const headTags = (origin: string) => `
<title>${TITLE}</title>
<meta property="og:type" content="website"><meta property="og:site_name" content="Ube Fit">
<meta property="og:title" content="${TITLE}"><meta property="og:description" content="${DESC}">
<meta property="og:url" content="${origin}/"><meta property="og:image" content="${origin}/og-image.png">
<meta name="twitter:card" content="summary_large_image">
<link rel="manifest" href="/manifest.webmanifest">
<meta name="theme-color" content="#6D3BD6">
<meta name="description" content="${DESC}">
<meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="default">
<meta name="apple-mobile-web-app-title" content="Ube Fit"><meta name="application-name" content="Ube Fit">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png">
<script>if("serviceWorker" in navigator)addEventListener("load",function(){navigator.serviceWorker.register("/sw.js").catch(function(){})})</script>`;
  const indexFile = `${WEB_DIST}/index.html`;
  const splash = `<div id="root"><div style="position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:18px;background:#F6F3FF;font-family:system-ui,-apple-system,sans-serif">
<style>html,body{background:#F6F3FF}@media (prefers-color-scheme:dark){html,body{background:#13101D}#root>div{background:#13101D!important}.ub-t{color:#B5AFCF!important}}@keyframes ub{0%,100%{transform:translateY(0)}50%{transform:translateY(-14px)}}
.ub-s{width:120px;height:120px;animation:ub 1s ease-in-out infinite}@media (prefers-reduced-motion:reduce){.ub-s{animation:none}}</style>
<img class="ub-s" src="/splitty-loading.webp" alt=""><div class="ub-t" style="color:#5F5A7A;font-weight:700;font-size:15px">Splitty is stretching…</div></div></div>`;
  const indexHtml = (origin: string) =>
    readFileSync(indexFile, "utf8").replace(/<title>[^<]*<\/title>/, "").replace(/(<meta name="viewport" content="[^"]*)"/, '$1, viewport-fit=cover, interactive-widget=resizes-content"').replace("</head>", `${headTags(origin)}\n</head>`).replace('<div id="root"></div>', splash);
  const originOf = (c: { req: { url: string; header: (n: string) => string | undefined } }) => {
    const u = new URL(c.req.url);
    const proto = c.req.header("x-forwarded-proto")?.split(",")[0].trim() || u.protocol.slice(0, -1);
    return `${proto}://${c.req.header("x-forwarded-host") ?? u.host}`;
  };
  app.use("/*", async (c, next) => {
    await next();
    if (c.req.path === "/" || c.req.path.endsWith(".html") || c.req.path === "/sw.js") c.header("cache-control", "no-cache");
  });
  app.use("/*", serveStatic({ root: WEB_DIST, rewriteRequestPath: (p) => (p === "/" ? "/__none__" : p) }));
  app.get("*", (c) => (existsSync(indexFile) ? c.html(indexHtml(originOf(c)), 200, { "cache-control": "no-cache" }) : c.text("Web build missing", 500)));
}

backups.start();
if (process.env.REMINDERS !== "0") startReminderLoop(db, webSender(db, process.env.PUBLIC_URL || "https://ube-fit-production.up.railway.app"));

const port = Number(process.env.PORT ?? 4200);
serve({ fetch: app.fetch, port, hostname: "0.0.0.0" });
console.log(`Ube Fit listening on :${port}${WEB_DIST ? " (serving web)" : ""}`);
