import { AwsClient } from "aws4fetch";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, statfsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { Db } from "./db.ts";

// Ported from Ube Split's backup.ts. A dated copy of the database each day, kept on the volume (the last BACKUP_KEEP).
// With BACKUP_S3_URL / BACKUP_S3_KEY / BACKUP_S3_SECRET set (a private Cloudflare R2 bucket, say), each copy also goes
// off-site, so losing the volume doesn't lose everyone's entries.
// With BACKUP_KEY set (32 random bytes, base64), every copy is sealed with AES-256-GCM before it's kept, downloaded or
// sent off-site, so a stray backup file is unreadable without the key. Restore with scripts/decrypt-backup.mjs.
// Without the key, copies stay plain on the volume (next to the live database, so nothing new is exposed) and never leave it.
const CHECK_MS = 60 * 60 * 1000;
const NAME = /^ube-fit-\d{4}-\d{2}-\d{2}\.db(\.enc)?$/;
const PLAIN = /^ube-fit-\d{4}-\d{2}-\d{2}\.db$/;
const MAGIC = Buffer.from("UBTB1");
const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const today = () => new Date().toISOString().slice(0, 10);
const nameFor = (day: string, sealed: boolean) => `ube-fit-${day}.db${sealed ? ".enc" : ""}`;

/** The backup key from BACKUP_KEY, or null when it isn't set. A key that isn't 32 bytes is an error, not a silent plain copy. */
export function backupKey(env: NodeJS.ProcessEnv = process.env): Buffer | null {
  if (!env.BACKUP_KEY) return null;
  const key = Buffer.from(env.BACKUP_KEY, "base64");
  if (key.length !== 32) throw new Error("BACKUP_KEY must be 32 random bytes in base64 (44 characters).");
  return key;
}

/** MAGIC, 12-byte IV, 16-byte auth tag, then the database encrypted with AES-256-GCM. */
export function seal(plain: Buffer, key: Buffer): Buffer {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([c.update(plain), c.final()]);
  return Buffer.concat([MAGIC, iv, c.getAuthTag(), body]);
}

export function unseal(sealed: Buffer, key: Buffer): Buffer {
  if (!sealed.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("Not an Ube Fit backup.");
  const at = MAGIC.length;
  const d = createDecipheriv("aes-256-gcm", key, sealed.subarray(at, at + 12));
  d.setAuthTag(sealed.subarray(at + 12, at + 28));
  return Buffer.concat([d.update(sealed.subarray(at + 28)), d.final()]);
}

type Status = { at: number; ok: boolean; offsite: boolean; encrypted?: boolean; error: string | null };
export type Backups = ReturnType<typeof makeBackups>;

export function makeBackups(db: Db, dbPath: string, env: NodeJS.ProcessEnv = process.env) {
  const dir = env.BACKUP_DIR ?? join(dirname(dbPath), "backups");
  const keep = Number(env.BACKUP_KEEP ?? 7);
  const offsiteConfigured = () => !!(env.BACKUP_S3_URL && env.BACKUP_S3_KEY && env.BACKUP_S3_SECRET);

  const list = () =>
    existsSync(dir)
      ? readdirSync(dir).filter((f) => NAME.test(f)).sort().reverse().map((name) => {
          const st = statSync(join(dir, name));
          return { name, sizeBytes: st.size, at: st.mtimeMs, encrypted: !PLAIN.test(name) };
        })
      : [];
  const status = () => {
    const row = db.prepare("SELECT v FROM kv WHERE k = 'backup_status'").get() as { v: string } | undefined;
    return row ? (JSON.parse(row.v) as Status) : null;
  };
  const saveStatus = (s: Status) => db.prepare("INSERT INTO kv (k, v) VALUES ('backup_status', ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v").run(JSON.stringify(s));

  /** Seven rolling copies off-site, one per weekday, so the bucket never grows and needs no clean-up. */
  async function uploadOffsite(body: Buffer) {
    const client = new AwsClient({ accessKeyId: env.BACKUP_S3_KEY!, secretAccessKey: env.BACKUP_S3_SECRET!, service: "s3", region: "auto" });
    const res = await client.fetch(`${env.BACKUP_S3_URL!.replace(/\/$/, "")}/ube-fit-${WEEKDAYS[new Date().getUTCDay()]}.db`, { method: "PUT", body: new Uint8Array(body) });
    if (!res.ok) throw new Error(`Off-site copy failed (${res.status})`);
  }

  async function now() {
    if (dbPath === ":memory:") throw new Error("Nothing to back up: this database is in memory.");
    let offsite = false;
    let sealed = false;
    try {
      const key = backupKey(env);
      sealed = !!key;
      mkdirSync(dir, { recursive: true });
      const { bavail, bsize } = statfsSync(dir);
      if (bavail * bsize < statSync(dbPath).size * 2.5) throw new Error("Not enough room on the volume for another backup.");
      const plainPath = join(dir, nameFor(today(), false));
      const partial = `${plainPath}.partial`;
      rmSync(partial, { force: true });
      db.exec(`VACUUM INTO '${partial.replace(/'/g, "''")}'`);
      if (key) {
        const out = seal(readFileSync(partial), key);
        rmSync(partial, { force: true });
        const path = join(dir, nameFor(today(), true));
        writeFileSync(`${path}.partial`, out);
        renameSync(`${path}.partial`, path);
        // a sealed copy exists, so the plain ones from before the key was set go
        for (const f of readdirSync(dir)) if (PLAIN.test(f)) rmSync(join(dir, f), { force: true });
        if (offsiteConfigured()) {
          await uploadOffsite(out);
          offsite = true;
        }
      } else {
        renameSync(partial, plainPath);
      }
      for (const old of list().slice(keep)) rmSync(join(dir, old.name), { force: true });
      if (!key && offsiteConfigured()) throw new Error("Saved on the volume, but not sent off-site: set BACKUP_KEY so copies only leave the server encrypted.");
      saveStatus({ at: Date.now(), ok: true, offsite, encrypted: sealed, error: null });
    } catch (e) {
      saveStatus({ at: Date.now(), ok: false, offsite, encrypted: sealed, error: (e as Error).message });
      throw e;
    }
  }

  return {
    list,
    status,
    offsiteConfigured,
    encrypted: () => { try { return !!backupKey(env); } catch { return false; } },
    now,
    /** Only sealed copies can be downloaded: a plain one never leaves the server. */
    bytes: (name: string) => (NAME.test(name) && !PLAIN.test(name) && existsSync(join(dir, name)) ? readFileSync(join(dir, name)) : null),
    /** Once a day: checks hourly, backs up when today's copy is missing. */
    start() {
      if (dbPath === ":memory:" || env.BACKUP_LOOP === "0") return;
      const check = () => {
        if (existsSync(join(dir, nameFor(today(), true))) || (!env.BACKUP_KEY && existsSync(join(dir, nameFor(today(), false))))) return;
        now().catch((e) => console.error("[backup]", (e as Error).message));
      };
      check();
      setInterval(check, CHECK_MS).unref();
    },
  };
}
