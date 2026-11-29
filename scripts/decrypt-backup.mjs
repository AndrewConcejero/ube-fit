// Turns a sealed backup (ube-fit-YYYY-MM-DD.db.enc) back into a database you can open or restore.
// Usage: BACKUP_KEY=... node scripts/decrypt-backup.mjs ube-fit-2026-11-22.db.enc [out.db]
// The format matches seal() in server/src/backup.ts: "UBTB1", 12-byte IV, 16-byte tag, AES-256-GCM body.
import { createDecipheriv } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";

const [input, output = input?.replace(/\.enc$/, "") ?? ""] = process.argv.slice(2);
const key = Buffer.from(process.env.BACKUP_KEY ?? "", "base64");
if (!input || output === input) {
  console.error("Usage: BACKUP_KEY=... node scripts/decrypt-backup.mjs <file.db.enc> [out.db]");
  process.exit(1);
}
if (key.length !== 32) {
  console.error("Set BACKUP_KEY to the same 32-byte base64 key the server uses.");
  process.exit(1);
}
const sealed = readFileSync(input);
if (sealed.subarray(0, 5).toString() !== "UBTB1") {
  console.error("That isn't a sealed Ube Fit backup.");
  process.exit(1);
}
const d = createDecipheriv("aes-256-gcm", key, sealed.subarray(5, 17));
d.setAuthTag(sealed.subarray(17, 33));
try {
  writeFileSync(output, Buffer.concat([d.update(sealed.subarray(33)), d.final()]));
} catch {
  console.error("Couldn't open it: wrong key, or the file was changed.");
  process.exit(1);
}
console.log(`Wrote ${output}`);
