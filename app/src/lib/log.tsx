import { createContext, useCallback, useContext, useState, type ReactNode } from "react";
import { api, type Saved, type SetIn } from "./api";

// The log pop-up and the "Saved" bubble float over every tab, so any screen can open them.
type Open = { exercise?: string; sets?: SetIn[]; date?: string; note?: string } | null;
type Log = {
  open: Open;
  show: (o?: NonNullable<Open>) => void;
  close: () => void;
  saved: Saved | null;
  setSaved: (s: Saved | null) => void;
  /** bumps after every save or undo, so screens reload their numbers */
  version: number;
  changed: () => void;
  undo: (s: Saved) => Promise<void>;
};
const Ctx = createContext<Log>(null as unknown as Log);

/**
 * Set the moment the tour ends, so Home never sends someone back to it from an older copy of their data.
 * `logNext`: the tour ended with "Log my first workout". Home opens the log sheet once it's back on screen; opening it
 * before the tour has closed doesn't work, because closing the tour goes back in history, and going back closes sheets.
 */
export const tour = { done: false, logNext: false };

export function LogProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState<Open>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [version, setVersion] = useState(0);
  const changed = useCallback(() => setVersion((v) => v + 1), []);
  const undo = useCallback(
    async (s: Saved) => {
      for (const id of s.ids) await api(`/sets/${id}`, { method: "DELETE" }).catch(() => undefined);
      setSaved(null);
      changed();
    },
    [changed],
  );
  return (
    <Ctx.Provider value={{ open, show: (o) => setOpen(o ?? {}), close: () => setOpen(null), saved, setSaved, version, changed, undo }}>
      {children}
    </Ctx.Provider>
  );
}

export const useLog = () => useContext(Ctx);
