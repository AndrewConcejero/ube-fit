// Expo serves app/public as the site root, but the shared Splitty clips live in the vendored design folder.
// This copies them over before every start/build so /clips/*.webp resolves.
import { cpSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const app = join(dirname(fileURLToPath(import.meta.url)), "..", "app");
const from = join(app, "src", "design", "public");
if (existsSync(from)) cpSync(from, join(app, "public"), { recursive: true });
