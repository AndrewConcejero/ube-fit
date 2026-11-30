// Dates are the phone's own calendar days, "YYYY-MM-DD".
const pad = (n: number) => String(n).padStart(2, "0");
export const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
const utc = (s: string) => {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d));
};
export const addDays = (s: string, n: number) => new Date(utc(s).getTime() + n * 86400000).toISOString().slice(0, 10);
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const dayLetter = (s: string) => DAYS[utc(s).getUTCDay()][0];
export const shortDate = (s: string) => `${MONTHS[utc(s).getUTCMonth()]} ${utc(s).getUTCDate()}`;
/** "Today", "Yesterday", "Tue", or "Nov 12". */
export function dayLabel(s: string, now = today()) {
  if (s === now) return "Today";
  if (s === addDays(now, -1)) return "Yesterday";
  if (s > addDays(now, -7)) return `${DAYS[utc(s).getUTCDay()]}, ${shortDate(s)}`;
  return shortDate(s);
}
export const clock = (sec: number) => {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = pad(s % 60);
  return h ? `${h}:${pad(m)}:${r}` : `${m}:${r}`;
};
export const kg = (n: number) => `${+n.toFixed(2)}`;
export const hourLabel = (h: number) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;

/**
 * A set list said once, the weight not repeated while it stays the same (same rules as compactSets in server/src/progress.ts):
 * "45 kg × 10, 9, 8", "3 × 45 kg × 8", "40 kg × 10 · 2 × 45 kg × 8", "20, 18 reps", "1:00, 0:45".
 */
export function compactSets(kind: string, sets: { weightKg?: number | null; reps?: number | null; seconds?: number | null }[]) {
  if (!sets.length) return "";
  const same = (xs: unknown[]) => xs.every((x) => x === xs[0]);
  const list = (xs: string[], unit = "") => (xs.length > 1 && same(xs) ? `${xs.length} × ${xs[0]}${unit}` : `${xs.join(", ")}${unit}`);
  if (kind === "weights") {
    const runs: { w: number; reps: number[] }[] = [];
    for (const s of sets) {
      const w = s.weightKg ?? 0;
      const last = runs[runs.length - 1];
      if (last && last.w === w) last.reps.push(s.reps ?? 0);
      else runs.push({ w, reps: [s.reps ?? 0] });
    }
    return runs.map((r) => (r.reps.length > 1 && same(r.reps) ? `${r.reps.length} × ${kg(r.w)} kg × ${r.reps[0]}` : `${kg(r.w)} kg × ${r.reps.join(", ")}`)).join(" · ");
  }
  if (kind === "reps") return list(sets.map((s) => String(s.reps ?? 0)), " reps");
  return list(sets.map((s) => clock(s.seconds ?? 0)));
}
