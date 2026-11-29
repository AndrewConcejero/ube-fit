// Only used before sign-in, for a friendlier line on the homepage.
export function looksPH() {
  if (typeof Intl === "undefined") return false;
  const lang = typeof navigator !== "undefined" ? navigator.language : "";
  return Intl.DateTimeFormat().resolvedOptions().timeZone === "Asia/Manila" || /^(fil|tl)\b/i.test(lang);
}
