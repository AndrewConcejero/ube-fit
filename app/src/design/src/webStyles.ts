import { Platform } from "react-native";
import { C, isDark, themePref } from "./ui";

// Web-only interaction states that React Native styles can't express:
// pointer cursor, hover tint (only on devices that really hover), a visible keyboard focus ring,
// not-allowed cursor on disabled controls, and no motion for people who ask for reduced motion.
const CSS = `
[role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="link"], a { cursor: pointer; }
[aria-disabled="true"] { cursor: not-allowed !important; }
@media (hover: hover) and (pointer: fine) {
  [role="button"], [role="tab"], [role="radio"], [role="checkbox"], [role="link"] { transition: filter .12s ease, transform .12s ease, box-shadow .12s ease; }
  [role="button"]:not([aria-disabled="true"]):hover,
  [role="radio"]:not([aria-disabled="true"]):hover,
  [role="checkbox"]:not([aria-disabled="true"]):hover,
  [role="tab"]:not([aria-selected="true"]):hover { filter: brightness(0.95); }
  [role="button"]:not([aria-disabled="true"]):hover { transform: translateY(-1px); box-shadow: 0 4px 14px rgba(60, 40, 140, .12); }
  [role="button"]:not([aria-disabled="true"]):active { transform: none; box-shadow: none; }
}
*:focus { outline: none; }
*:focus-visible { outline: 3px solid rgba(108, 92, 231, .55) !important; outline-offset: 2px; border-radius: 12px; }
input:focus-visible, textarea:focus-visible { outline-offset: 0; }
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { transition: none !important; animation: none !important; }
}
`;

export function installWebStyles() {
  if (Platform.OS !== "web" || typeof document === "undefined" || document.getElementById("ube-ui")) return;
  const el = document.createElement("style");
  el.id = "ube-ui";
  // the page behind the app, the scrollbars and the browser's own controls follow the theme too
  el.textContent = `${CSS}\nhtml, body { background: ${C.bg}; color-scheme: ${isDark ? "dark" : "light"}; }`;
  if (isDark) document.querySelector('meta[name="theme-color"]')?.setAttribute("content", C.bg);
  // following the device: when it flips (sunset), restart in the new theme, but never under someone's typing
  if (themePref === "system" && typeof matchMedia === "function") {
    const flip = () => {
      const typing = /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? "");
      if (!typing) location.reload();
      else addEventListener("visibilitychange", () => document.visibilityState === "visible" && location.reload(), { once: true });
    };
    matchMedia("(prefers-color-scheme: dark)").addEventListener?.("change", flip);
  }
  document.head.appendChild(el);
}
