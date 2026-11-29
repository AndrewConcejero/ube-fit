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
