#!/usr/bin/env node
// Keeps the shared design folder (ube-design) and an app's vendored copy in step, in both directions.
//
//   node scripts/design-sync.mjs status            what differs, and which way it should flow
//   node scripts/design-sync.mjs sync              copy every non-conflicting change (the usual command)
//   node scripts/design-sync.mjs pull|push         only canonical -> app, or only app -> canonical
//   node scripts/design-sync.mjs sync --prefer canonical|app   settle conflicts by picking a side
//
// How it knows which side changed: after every sync it saves each file's fingerprint in
// <vendored>/.design-base.json. A file changed on one side only is copied to the other. A file
// changed on BOTH sides since the last sync is a conflict: it's listed and left alone (exit code 1).
//
// Paths: --canonical <dir> (default: $UBE_DESIGN_DIR, else ../ube-design next to this repo)
//        --vendored <dir>  (default: app/src/design inside this repo)
// The same file lives in both places; copy it into a repo's scripts/ folder to use it there.
import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const SYNCED = ["src", "assets", "public"]; // top-level folders that are shared
const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const flag = (n) => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
const cmd = args.find((a) => ["status", "sync", "pull", "push"].includes(a)) ?? "status";
const repo = resolve(here, "..");
const canonical = resolve(flag("--canonical") ?? process.env.UBE_DESIGN_DIR ?? join(repo, "..", "ube-design"));
const vendored = resolve(flag("--vendored") ?? join(repo, "app", "src", "design"));
const prefer = flag("--prefer");
const baseFile = join(vendored, ".design-base.json");

function walk(root) {
  const out = new Map();
  const go = (dir) => {
    if (!existsSync(dir)) return;
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) go(p);
      else out.set(relative(root, p).split("\\").join("/"), createHash("sha1").update(readFileSync(p)).digest("hex"));
    }
  };
  for (const d of SYNCED) go(join(root, d));
  return out;
}

if (!existsSync(canonical)) {
  console.error(`Can't find the shared design folder at ${canonical}`);
  process.exit(2);
}
mkdirSync(vendored, { recursive: true });
const C = walk(canonical);
const V = walk(vendored);
const base = existsSync(baseFile) ? JSON.parse(readFileSync(baseFile, "utf8")) : null;
const nextBase = {};
const plan = { pull: [], push: [], conflict: [], same: 0 };

for (const f of [...new Set([...C.keys(), ...V.keys()])].sort()) {
  const c = C.get(f) ?? null;
  const v = V.get(f) ?? null;
  const b = base ? (base[f] ?? null) : undefined; // undefined = never synced before
  if (c === v) { plan.same++; if (c) nextBase[f] = c; continue; }
  if (b === undefined) { (v === null ? plan.pull : c === null ? plan.push : plan.conflict).push(f); continue; } // first run: copy into the empty side
  if (c !== b && v === b) plan.pull.push(f);
  else if (v !== b && c === b) plan.push.push(f);
  else plan.conflict.push(f);
}

const copy = (from, to, f) => {
  const src = join(from, f), dst = join(to, f);
  if (existsSync(src)) { mkdirSync(dirname(dst), { recursive: true }); copyFileSync(src, dst); }
  else rmSync(dst, { force: true });
};

if (cmd === "status") {
  console.log(`shared:   ${canonical}\nvendored: ${vendored}\n`);
  for (const f of plan.pull) console.log(`  shared changed   ${f}   (sync copies it into the app)`);
  for (const f of plan.push) console.log(`  app changed      ${f}   (sync copies it to the shared folder)`);
  for (const f of plan.conflict) console.log(`  CONFLICT         ${f}   (changed on both sides)`);
  console.log(`\n${plan.same} files identical, ${plan.pull.length} to pull, ${plan.push.length} to push, ${plan.conflict.length} conflicts.`);
  process.exit(plan.conflict.length ? 1 : 0);
}

const doPull = cmd === "sync" || cmd === "pull";
const doPush = cmd === "sync" || cmd === "push";
const left = [];
for (const f of plan.conflict) {
  if (prefer === "canonical" && doPull) plan.pull.push(f);
  else if (prefer === "app" && doPush) plan.push.push(f);
  else left.push(f);
}
if (doPull) for (const f of plan.pull) { copy(canonical, vendored, f); console.log(`pulled  ${f}`); }
if (doPush) for (const f of plan.push) { copy(vendored, canonical, f); console.log(`pushed  ${f}`); }
for (const f of left) console.log(`CONFLICT ${f}: changed on both sides. Re-run with --prefer canonical or --prefer app, or merge by hand.`);

// remember the new agreed state, keeping the old record for anything we didn't resolve
const after = walk(vendored), afterC = walk(canonical);
for (const f of new Set([...after.keys(), ...afterC.keys()])) {
  if (after.get(f) === afterC.get(f) && after.get(f)) nextBase[f] = after.get(f);
  else if (base && base[f] !== undefined) nextBase[f] = base[f];
}
writeFileSync(baseFile, JSON.stringify(nextBase, null, 2) + "\n");
const skipped = [...(cmd === "pull" ? plan.push : cmd === "push" ? plan.pull : [])];
if (skipped.length) console.log(`(${skipped.length} change(s) go the other way; run "sync" to copy those too.)`);
process.exit(left.length ? 1 : 0);
