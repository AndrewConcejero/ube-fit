import { useEffect, useRef } from "react";
import { Platform } from "react-native";

// Android's back button (and the browser's) closes the sheet or pop-up on top, like a native app, instead of leaving
// the screen behind it or closing the app. Each open one adds a history entry with the same address; going back pops
// it and closes that one. Closed any other way, it takes its own entry back out, so history stays as it was.

const web = Platform.OS === "web" && typeof window !== "undefined";
type Open = { id: number; close: () => void };
const stack: Open[] = [];
let seq = 0;
/** Our own history.back() calls, so their popstate isn't read as the back button. */
let ours = 0;

if (web) {
  addEventListener("popstate", (e) => {
    if (ours > 0) {
      ours--;
      return;
    }
    const top = stack[stack.length - 1];
    // landed on an entry from before the top one opened: back was pressed while it was up
    if (top && ((e.state as { ubeSheet?: number } | null)?.ubeSheet ?? 0) < top.id) {
      stack.pop();
      top.close();
    }
  });
}

/** While mounted, the back button calls `onClose` instead of navigating. */
export function useBackToClose(onClose: (() => void) | undefined) {
  const ref = useRef(onClose);
  ref.current = onClose;
  useEffect(() => {
    if (!web || !ref.current) return;
    const entry: Open = { id: ++seq, close: () => ref.current?.() };
    // keep the router's own state on the entry, so it sees the same screen and does nothing
    history.pushState({ ...(history.state ?? {}), ubeSheet: entry.id }, "");
    stack.push(entry);
    return () => {
      const i = stack.indexOf(entry);
      if (i < 0) return; // closed by back: its entry is already gone
      stack.splice(i, 1);
      // closed by ✕, saving or tapping outside: take the entry back out, unless something has navigated since
      if ((history.state as { ubeSheet?: number } | null)?.ubeSheet === entry.id) {
        ours++;
        history.back();
      }
    };
  }, []);
}
