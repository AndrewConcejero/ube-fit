import { useSyncExternalStore } from "react";
import type { Form } from "../components/FitSplitty";

// Splitty's current shape (buff to ghost), for the logo in the corner. Home sets it whenever it loads; it's kept on the
// device so the logo is right from the first frame next time.
const KEY = "ubefit.form";
let form: Form = (() => {
  try {
    return (localStorage.getItem(KEY) as Form | null) ?? "plain";
  } catch {
    return "plain";
  }
})();
const subs = new Set<() => void>();
export function setShape(f: Form) {
  if (f === form) return;
  form = f;
  try {
    localStorage.setItem(KEY, f);
  } catch {}
  subs.forEach((s) => s());
}
export const useShape = () => useSyncExternalStore((cb) => (subs.add(cb), () => void subs.delete(cb)), () => form, () => form);
