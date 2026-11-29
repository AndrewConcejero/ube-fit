// Dates are plain "YYYY-MM-DD" strings in the person's own calendar. The phone says what "today" is,
// so nothing here depends on the server's time zone.
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const utc = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, day));
};
const fmt = (t: Date) => t.toISOString().slice(0, 10);

export const addDays = (d: string, n: number) => fmt(new Date(utc(d).getTime() + n * 86400000));
/** 0 = Sunday */
export const weekday = (d: string) => utc(d).getUTCDay();
export const monthOf = (d: string) => d.slice(0, 7);
export const dayOfMonth = (d: string) => Number(d.slice(8, 10));
export const daysInMonth = (month: string) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
};
export const addMonths = (month: string, n: number) => {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7);
};
export const isRealDate = (d: string) => DATE_RE.test(d) && fmt(utc(d)) === d;

/** Today in the Philippines, for requests that don't say. */
export const manilaToday = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
export const validDay = (d: unknown): string => (typeof d === "string" && isRealDate(d) ? d : manilaToday());
