import { useEffect, useMemo, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Btn, C, Sheet, Tappable, s } from "../design/src";
import { GROUPS, api, type Exercise, type Group, type Kind, type Saved, type SetIn } from "../lib/api";
import { addDays, clock, compactSets, today } from "../lib/format";
import { useLog } from "../lib/log";
import { recall, remember } from "../lib/offline";
import { Stepper } from "./Stepper";

/** What an exercise of your own tracks. Swimming is its own kind (pace per 100 m) but sits under Cardio. */
const TRACKS: { kind: Kind; label: string }[] = [
  { kind: "weights", label: "🏋️ Weight × reps" },
  { kind: "reps", label: "🤸 Reps" },
  { kind: "hold", label: "⏱️ Time held" },
  { kind: "cardio", label: "🏃 Distance + time" },
  { kind: "swim", label: "🏊 Swim laps + time" },
];

/**
 * Typed time → seconds. "1:30" works, and so does the number pad with no colon: "430" is 4:30, "12500" is 1:25:00.
 * One or two digits alone are minutes for a run or swim ("45"), seconds for a hold ("90").
 */
const clockParser = (shortIsSeconds: boolean) => (t: string) => {
  const s = t.trim();
  if (s.includes(":")) {
    const p = s.split(":").map(Number);
    if (p.some((n) => !Number.isFinite(n))) return NaN;
    return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p[0] * 60 + p[1];
  }
  if (!/^\d+$/.test(s)) return NaN;
  if (s.length <= 2) return Number(s) * (shortIsSeconds ? 1 : 60);
  const sec = Number(s.slice(-2));
  const rest = s.slice(0, -2);
  return rest.length > 2 ? Number(rest.slice(0, -2)) * 3600 + Number(rest.slice(-2)) * 60 + sec : Number(rest) * 60 + sec;
};
const parseHold = clockParser(true);
const parseRun = clockParser(false);

type Vals = { weight: number; reps: number; sets: number; seconds: number; meters: number };
const startFrom = (e: Exercise, given?: SetIn, count?: number): Vals => {
  const l = e.start ?? e.lastSet;
  const pick = <T,>(...v: (T | null | undefined)[]) => v.find((x) => x !== null && x !== undefined) as T;
  return {
    weight: pick(given?.weightKg, l?.weightKg, 20),
    reps: pick(given?.reps, l?.reps, e.kind === "reps" ? 10 : 8),
    sets: count ?? 1,
    seconds: pick(given?.seconds, l?.seconds, e.kind === "hold" ? 30 : e.kind === "swim" ? 600 : 1800),
    meters: pick(given?.meters, l?.meters, e.kind === "swim" ? 500 : 5000),
  };
};

/** The log pop-up: pick an exercise (or type it), adjust last time's numbers with + and −, save. */
export function LogSheet() {
  const log = useLog();
  const [list, setList] = useState<Exercise[] | null>(() => recall<{ exercises: Exercise[] }>("/exercises")?.exercises ?? null);
  const [picked, setPicked] = useState<Exercise | null>(null);
  const [vals, setVals] = useState<Vals | null>(null);
  const [date, setDate] = useState(today());
  const [text, setText] = useState("");
  const [note, setNote] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  // set by set: what's been saved for the picked exercise this session, and the last save's news
  const [done, setDone] = useState<SetIn[]>([]);
  const [lastSave, setLastSave] = useState<Saved | null>(null);

  const load = () =>
    api<{ exercises: Exercise[] }>(`/exercises?today=${today()}`)
      .then((r) => {
        remember("/exercises", r);
        setList(r.exercises);
        return r.exercises;
      })
      .catch((e) => (setError((e as Error).message), null));

  const pick = (e: Exercise, given?: SetIn, count?: number) => {
    setPicked(e);
    setVals(startFrom(e, given, count));
    setError(null);
    setDone(e.today ?? []);
    setLastSave(null);
  };

  // opening: fresh list, and straight to the exercise when one was asked for
  useEffect(() => {
    if (!log.open) return;
    setPicked(null);
    setText("");
    setError(null);
    setNote(log.open.note ?? null);
    setAdding(false);
    setDate(log.open.date ?? today());
    const want = log.open.exercise;
    const given = log.open.sets?.[0];
    const count = log.open.sets?.length || undefined;
    const from = list?.find((e) => e.id === want);
    if (from) pick(from, given, count);
    load().then((fresh) => {
      const e = fresh?.find((x) => x.id === want);
      if (e && !from) pick(e, given, count);
    });
  }, [log.open]);

  const finish = (saved: Saved) => {
    log.setSaved(saved);
    log.changed();
    log.close();
  };

  const typed = async () => {
    setError(null);
    const r = await api<{ saved: Saved | null; needs: { exercise: string | null; sets: SetIn[]; missing: string[]; date: string } | null }>("/log", { body: { text, today: today() } });
    if (r.saved) return finish(r.saved);
    const n = r.needs!;
    setDate(n.date);
    const e = list?.find((x) => x.id === n.exercise);
    if (!e) return setNote("Which exercise was that? Pick it below, or add it as your own.");
    pick(e, n.sets[0], n.sets.length || undefined);
    setNote(`Got it: ${e.name}. Check the ${n.missing.join(" and ")} and save.`);
  };

  const save = async () => {
    if (!picked || !vals) return;
    const one: SetIn =
      picked.kind === "weights" ? { weightKg: vals.weight, reps: vals.reps } : picked.kind === "reps" ? { reps: vals.reps } : picked.kind === "hold" ? { seconds: vals.seconds } : { meters: vals.meters, seconds: vals.seconds };
    try {
      const saved = await api<Saved>("/sets", { body: { exercise: picked.id, date, sets: Array.from({ length: vals.sets }, () => one) } });
      // a run or a swim is one piece: save and close. Sets stay open for the next one, starting from this one.
      if (picked.kind === "cardio" || picked.kind === "swim") return finish(saved);
      log.changed();
      setDone((d) => [...(date === today() ? d : []), ...Array.from({ length: vals.sets }, () => one)]);
      setLastSave(saved);
      setVals({ ...vals, sets: 1 });
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (!log.open) return null;
  return (
    <Sheet title={picked ? `${picked.emoji} ${picked.name}` : "Log a workout"} onClose={log.close}>
      {picked && vals ? (
        <SetCard e={picked} vals={vals} setVals={setVals} date={date} setDate={setDate} note={note} error={error} onSave={save} onBack={() => (setPicked(null), setNote(null))}
          done={done} lastSave={lastSave} onDone={log.close}
          onUndo={async () => {
            if (!lastSave) return;
            await log.undo(lastSave);
            setDone((d) => d.slice(0, Math.max(0, d.length - lastSave.ids.length)));
            setLastSave(null);
          }} />
      ) : adding ? (
        <AddOwn name={text} onDone={async (id) => {
          const fresh = await load();
          const e = fresh?.find((x) => x.id === id);
          setAdding(false);
          if (e) pick(e);
        }} onCancel={() => setAdding(false)} />
      ) : (
        <View style={{ gap: 14 }}>
          <View style={[s.row, { gap: 8 }]}>
            <TextInput value={text} onChangeText={setText} onSubmitEditing={() => text.trim() && typed().catch((e) => setError(e.message))} returnKeyType="go" placeholder="Or type it: bench 60kg 3x8" placeholderTextColor={C.faint} style={[s.input, { flex: 1 }]} />
            <Btn small label="Go" disabled={!text.trim()} onPress={() => typed().catch((e) => setError(e.message))} />
          </View>
          {note && <Text style={{ color: C.goldText, fontWeight: "700" }}>{note}</Text>}
          {error && <Text style={{ color: C.owe, fontWeight: "700" }}>{error}</Text>}
          {!list ? <Text style={s.meta}>Loading your exercises…</Text> : <Picker list={list} onPick={(e) => pick(e)} onAdd={() => setAdding(true)} />}
        </View>
      )}
    </Sheet>
  );
}

function Tile({ e, onPress }: { e: Exercise; onPress: () => void }) {
  return (
    <Tappable label={e.name} onPress={onPress} style={{ width: "31.5%", minHeight: 96, padding: 8, borderRadius: 18, backgroundColor: C.card, borderWidth: 2, borderColor: C.line, alignItems: "center", justifyContent: "center", gap: 2 }}>
      <Text style={{ fontSize: 30 }}>{e.emoji}</Text>
      <Text numberOfLines={2} style={{ fontWeight: "800", color: C.ink, fontSize: 13, textAlign: "center" }}>{e.name}</Text>
      {e.lastSet && <Text numberOfLines={1} style={{ color: C.faint, fontSize: 11, fontWeight: "700" }}>{e.lastSet.label.split(" · ")[0]}</Text>}
    </Tappable>
  );
}

function Picker({ list, onPick, onAdd }: { list: Exercise[]; onPick: (e: Exercise) => void; onAdd: () => void }) {
  const recent = list.filter((e) => e.lastDate).slice(0, 6);
  const grid = (items: Exercise[]) => <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{items.map((e) => <Tile key={e.id} e={e} onPress={() => onPick(e)} />)}</View>;
  return (
    <View style={{ gap: 10 }}>
      {recent.length > 0 && (
        <>
          <Text style={s.h}>Recent</Text>
          {grid(recent)}
        </>
      )}
      {GROUPS.map((g) => {
        const items = list.filter((e) => (e.group ?? "cardio") === g.id && !recent.includes(e));
        return items.length ? (
          <View key={g.id} style={{ gap: 10 }}>
            <Text style={s.h}>{g.emoji} {g.name}</Text>
            {grid(items)}
          </View>
        ) : null;
      })}
      <Btn kind="ghost" label="＋ Add your own exercise" onPress={onAdd} style={{ marginTop: 6 }} />
    </View>
  );
}

function SetCard({ e, vals, setVals, date, setDate, note, error, onSave, onBack, done, lastSave, onDone, onUndo }: {
  e: Exercise; vals: Vals; setVals: (v: Vals) => void; date: string; setDate: (d: string) => void; note: string | null; error: string | null; onSave: () => unknown; onBack: () => void;
  /** sets saved today for this exercise, oldest first */
  done: SetIn[];
  lastSave: Saved | null;
  onDone: () => void;
  onUndo: () => unknown;
}) {
  const sets = e.kind === "weights" || e.kind === "reps" || e.kind === "hold";
  const next = done.length + 1;
  const set = (k: keyof Vals) => (n: number) => setVals({ ...vals, [k]: n });
  const now = today();
  const pace = useMemo(() => {
    if (e.kind !== "cardio" && e.kind !== "swim") return null;
    if (!vals.meters || !vals.seconds) return null;
    return `${clock(vals.seconds / (vals.meters / (e.kind === "swim" ? 100 : 1000)))}${e.kind === "swim" ? " /100m" : " /km"}`;
  }, [e.kind, vals.meters, vals.seconds]);
  return (
    <View style={{ gap: 18 }}>
      {(e.lastSet || e.target) && (
        <View style={{ backgroundColor: C.goldSoft, borderColor: C.goldSoftLine, borderWidth: 2, borderRadius: 16, padding: 12, gap: 2 }}>
          {(e.lastTime || e.lastSet) && <Text style={{ color: C.goldText, fontWeight: "700" }}>Last time: {e.lastTime?.summary ?? e.lastSet?.label}</Text>}
          {e.target && <Text style={{ color: C.goldText, fontWeight: "900", fontSize: 16 }}>🎯 {e.target}</Text>}
        </View>
      )}
      {note && <Text style={{ color: C.link, fontWeight: "700" }}>{note}</Text>}
      {/* today so far, and how the set just saved went */}
      {sets && done.length > 0 && date === today() && (
        <View style={{ backgroundColor: C.tint, borderRadius: 16, padding: 12, gap: 4 }}>
          <Text style={{ color: C.sub, fontWeight: "800", fontSize: 13 }}>Today · {done.length} {done.length === 1 ? "set" : "sets"}</Text>
          <Text style={[s.money, { color: C.ink, fontWeight: "900", fontSize: 17 }]}>{compactSets(e.kind, done)}</Text>
          {lastSave && (
            <View style={[s.row, { gap: 8, marginTop: 4, flexWrap: "wrap" }]}>
              <Text style={{ flex: 1, minWidth: 160, color: lastSave.pr || lastSave.up ? C.owed : C.link, fontWeight: "800" }}>
                ✓ {lastSave.line}{lastSave.vs ? ` ${lastSave.up ? "▲" : "·"} ${lastSave.vs}` : ""}
              </Text>
              <Tappable label="Undo the last set" hitSlop={8} onPress={onUndo}>
                <Text style={{ color: C.sub, fontWeight: "800" }}>Undo</Text>
              </Tappable>
            </View>
          )}
        </View>
      )}

      {e.kind === "weights" && <Stepper label="Weight" unit="kg" value={vals.weight} step={2.5} max={1000} onChange={set("weight")} />}
      {(e.kind === "weights" || e.kind === "reps") && <Stepper label="Reps" value={vals.reps} step={1} min={1} max={1000} keyboard="number-pad" onChange={set("reps")} />}
      {e.kind === "hold" && <Stepper label="Time held" unit="min:sec" value={vals.seconds} step={5} min={5} max={3600} format={clock} parse={parseHold} keyboard="number-pad" onChange={set("seconds")} />}
      {e.kind === "cardio" && <Stepper label="Distance" unit="km" value={vals.meters / 1000} step={0.5} min={0} max={500} onChange={(n) => set("meters")(Math.round(n * 1000))} />}
      {e.kind === "swim" && <Stepper label="Distance" unit="meters (one lap = 25 m)" value={vals.meters} step={25} min={0} max={20000} keyboard="number-pad" onChange={set("meters")} />}
      {(e.kind === "cardio" || e.kind === "swim") && <Stepper label="Time" unit="min:sec" value={vals.seconds} step={e.kind === "swim" ? 15 : 30} min={0} max={86400} format={clock} parse={parseRun} keyboard="number-pad" onChange={set("seconds")} />}
      {pace && <Text style={[s.display, { textAlign: "center", color: C.link, fontSize: 20 }]}>Pace {pace}</Text>}
      {/* one set at a time is the norm; doing the same set several times (5×5) is tucked away */}
      {sets && (vals.sets > 1 ? (
        <View style={[s.row, { justifyContent: "center", gap: 10 }]}>
          <Text style={{ color: C.sub, fontWeight: "800" }}>Same for</Text>
          <Tappable label="Fewer sets" hitSlop={8} onPress={() => set("sets")(vals.sets - 1)} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: C.link, fontWeight: "900", fontSize: 18 }}>−</Text>
          </Tappable>
          <Text style={[s.display, s.money, { fontSize: 22, color: C.ink, minWidth: 20, textAlign: "center" }]}>{vals.sets}</Text>
          <Tappable label="More sets" hitSlop={8} onPress={() => set("sets")(Math.min(20, vals.sets + 1))} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ color: C.link, fontWeight: "900", fontSize: 18 }}>+</Text>
          </Tappable>
          <Text style={{ color: C.sub, fontWeight: "800" }}>sets</Text>
        </View>
      ) : (
        <Tappable label="Same set more than once" onPress={() => set("sets")(2)} style={{ alignSelf: "center", padding: 4 }}>
          <Text style={{ color: C.faint, fontWeight: "700", fontSize: 13 }}>＋ Same set more than once?</Text>
        </Tappable>
      ))}

      <View style={[s.row, { justifyContent: "center", gap: 8 }]}>
        {[now, addDays(now, -1)].map((d) => (
          <Tappable key={d} role="radio" selected={date === d} label={d === now ? "Today" : "Yesterday"} onPress={() => setDate(d)}
            style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: date === d ? C.primary : C.soft }}>
            <Text style={{ fontWeight: "800", color: date === d ? "#fff" : C.link }}>{d === now ? "Today" : "Yesterday"}</Text>
          </Tappable>
        ))}
      </View>
      {error && <Text style={{ color: C.owe, fontWeight: "700", textAlign: "center" }}>{error}</Text>}
      <Btn label={!sets ? "Save" : vals.sets > 1 ? `Save ${vals.sets} sets` : `Save set ${next}`} onPress={onSave} />
      {sets && done.length > 0 && <Btn kind="ghost" label={`Done with ${e.name}`} onPress={onDone} />}
      <Tappable label="Pick another exercise" onPress={onBack} style={{ alignSelf: "center", padding: 8 }}>
        <Text style={{ color: C.link, fontWeight: "800" }}>← Another exercise</Text>
      </Tappable>
    </View>
  );
}

function AddOwn({ name: start, onDone, onCancel }: { name: string; onDone: (id: string) => unknown; onCancel: () => void }) {
  const [name, setName] = useState(start.replace(/[\d.:]+\s*\w*/g, "").trim());
  const [kind, setKind] = useState<Kind | null>(null);
  const [group, setGroup] = useState<Group | null>(null);
  const chip = (on: boolean, label: string, onPress: () => void) => (
    <Tappable key={label} role="radio" selected={on} label={label} onPress={onPress}
      style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: on ? C.primary : C.soft }}>
      <Text style={{ fontWeight: "800", color: on ? "#fff" : C.link }}>{label}</Text>
    </Tappable>
  );
  const [error, setError] = useState<string | null>(null);
  return (
    <View style={{ gap: 14 }}>
      <Text style={s.name}>What's it called?</Text>
      <TextInput value={name} onChangeText={setName} placeholder="e.g. Zumba, Kettlebell swing" placeholderTextColor={C.faint} style={s.input} />
      <Text style={s.name}>What do you track?</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {TRACKS.map((t) => chip(kind === t.kind, t.label, () => {
          setKind(t.kind);
          if (t.kind === "cardio" || t.kind === "swim") setGroup("cardio");
        }))}
      </View>
      <Text style={s.name}>Which muscle group?</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {GROUPS.map((g) => chip(group === g.id, `${g.emoji} ${g.name}`, () => setGroup(g.id)))}
      </View>
      {error && <Text style={{ color: C.owe, fontWeight: "700" }}>{error}</Text>}
      <Btn label="Add it" disabled={!name.trim() || !kind || !group} onPress={async () => {
        try {
          onDone((await api<{ id: string }>("/exercises", { body: { name, kind, group } })).id);
        } catch (e) {
          setError((e as Error).message);
        }
      }} />
      <Btn kind="ghost" label="Cancel" onPress={onCancel} />
    </View>
  );
}
