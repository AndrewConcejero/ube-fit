// Ube Fit on its own (local dev). In production it runs inside Ube Track's server, which mounts createFit at /fit.
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { Hono } from "hono";
import { FIT_BASE, createFit } from "./web.ts";

const WEB_DIST = process.env.WEB_DIST || null;
const fit = createFit({
  dbPath: process.env.DB_PATH ?? "./data/ube-fit.db",
  webDist: WEB_DIST,
  googleClientId: process.env.GOOGLE_CLIENT_ID || null,
  devLogin: process.env.DEV_LOGIN === "1",
  publicUrl: process.env.PUBLIC_URL,
  reminders: process.env.REMINDERS !== "0",
});

const root = new Hono();
root.route(FIT_BASE, fit);
root.get("/", (c) => c.redirect(`${FIT_BASE}/`));
// Splitty's shared clips are asked for at /clips (design/src/Splitty.tsx); Ube Track serves the same files there
if (WEB_DIST) root.use("/clips/*", serveStatic({ root: WEB_DIST }));

const port = Number(process.env.PORT ?? 4200);
serve({ fetch: root.fetch, port, hostname: "0.0.0.0" });
console.log(`Ube Fit listening on :${port}${FIT_BASE}${WEB_DIST ? " (serving web)" : ""}`);
