import { useEffect, useMemo, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { Btn, C, Sheet, Tappable, s } from "../design/src";
import { api, type Exercise, type Kind, type Saved, type SetIn } from "../lib/api";
import { addDays, clock, today } from "../lib/format";
import { useLog } from "../lib/log";
import { recall, remember } from "../lib/offline";
import { Stepper } from "./Stepper";

const GROUPS: { kind: Kind; title: string }[] = [
  { kind: "weights", title: "🏋️ Weights" },
  { kind: "reps", title: "🤸 Bodyweight" },
  { kind: "hold", title: "⏱️ Holds" },
  { kind: "cardio", title: "🏃 Cardio" },
  { kind: "swim", title: "🏊 Swim" },
];
const KIND_LABEL: Record<Kind, string> = { weights: "Weight × reps", reps: "Reps", hold: "Time held", cardio: "Distance + time", swim: "Distance + time" };

/** "1:30" or "90" → seconds. */
const parseClock = (t: string) => {
  const p = t.trim().split(":").map(Number);
  if (p.some((n) => !Number.isFinite(n))) return NaN;
  return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0];
};

type Vals = { weight: number; reps: number; sets: number; seconds: number; meters: number };
const startFrom = (e: Exercise, given?: SetIn, count?: number): Vals => {
  const l = e.lastSet;
  const pick = <T,>(...v: (T | null | undefined)[]) => v.find((x) => x !== null && x !== undefined) as T;
  return {
    weight: pick(given?.weightKg, l?.weightKg, 20),
    reps: pick(given?.reps, l?.reps, e.kind === "reps" ? 10 : 8),
    sets: count ?? (e.kind === "weights" || e.kind === "reps" ? 3 : 1),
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

  const load = () =>
    api<{ exercises: Exercise[] }>("/exercises")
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

  const done = (saved: Saved) => {
    log.setSaved(saved);
    log.changed();
    log.close();
  };

  const typed = async () => {
    setError(null);
    const r = await api<{ saved: Saved | null; needs: { exercise: string | null; sets: SetIn[]; missing: string[]; date: string } | null }>("/log", { body: { text, today: today() } });
    if (r.saved) return done(r.saved);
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
      done(await api<Saved>("/sets", { body: { exercise: picked.id, date, sets: Array.from({ length: vals.sets }, () => one) } }));
    } catch (e) {
      setError((e as Error).message);
    }
  };

  if (!log.open) return null;
  return (
    <Sheet title={picked ? `${picked.emoji} ${picked.name}` : "Log a workout"} onClose={log.close}>
      {picked && vals ? (
        <SetCard e={picked} vals={vals} setVals={setVals} date={date} setDate={setDate} note={note} error={error} onSave={save} onBack={() => (setPicked(null), setNote(null))} />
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
        const items = list.filter((e) => e.kind === g.kind && !recent.includes(e));
        return items.length ? (
          <View key={g.kind} style={{ gap: 10 }}>
            <Text style={s.h}>{g.title}</Text>
            {grid(items)}
          </View>
        ) : null;
      })}
      <Btn kind="ghost" label="＋ Add your own exercise" onPress={onAdd} style={{ marginTop: 6 }} />
    </View>
  );
}

function SetCard({ e, vals, setVals, date, setDate, note, error, onSave, onBack }: {
  e: Exercise; vals: Vals; setVals: (v: Vals) => void; date: string; setDate: (d: string) => void; note: string | null; error: string | null; onSave: () => unknown; onBack: () => void;
}) {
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
          {e.lastSet && <Text style={{ color: C.goldText, fontWeight: "700" }}>Last time: {e.lastSet.label}</Text>}
          {e.target && <Text style={{ color: C.goldText, fontWeight: "900", fontSize: 16 }}>🎯 {e.target}</Text>}
        </View>
      )}
      {note && <Text style={{ color: C.link, fontWeight: "700" }}>{note}</Text>}

      {e.kind === "weights" && <Stepper label="Weight" unit="kg" value={vals.weight} step={2.5} max={1000} onChange={set("weight")} />}
      {(e.kind === "weights" || e.kind === "reps") && <Stepper label="Reps" value={vals.reps} step={1} min={1} max={1000} keyboard="number-pad" onChange={set("reps")} />}
      {e.kind === "hold" && <Stepper label="Time held" unit="min:sec" value={vals.seconds} step={5} min={5} max={3600} format={clock} parse={parseClock} keyboard="numbers-and-punctuation" onChange={set("seconds")} />}
      {e.kind === "cardio" && <Stepper label="Distance" unit="km" value={vals.meters / 1000} step={0.5} min={0} max={500} onChange={(n) => set("meters")(Math.round(n * 1000))} />}
      {e.kind === "swim" && <Stepper label="Distance" unit="meters (one lap = 25 m)" value={vals.meters} step={25} min={0} max={20000} keyboard="number-pad" onChange={set("meters")} />}
      {(e.kind === "cardio" || e.kind === "swim") && <Stepper label="Time" unit="min:sec" value={vals.seconds} step={e.kind === "swim" ? 15 : 30} min={0} max={86400} format={clock} parse={parseClock} keyboard="numbers-and-punctuation" onChange={set("seconds")} />}
      {pace && <Text style={[s.display, { textAlign: "center", color: C.link, fontSize: 20 }]}>Pace {pace}</Text>}
      {(e.kind === "weights" || e.kind === "reps" || e.kind === "hold") && <Stepper label="Sets" value={vals.sets} step={1} min={1} max={20} keyboard="number-pad" onChange={set("sets")} />}

      <View style={[s.row, { justifyContent: "center", gap: 8 }]}>
        {[now, addDays(now, -1)].map((d) => (
          <Tappable key={d} role="radio" selected={date === d} label={d === now ? "Today" : "Yesterday"} onPress={() => setDate(d)}
            style={{ paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, backgroundColor: date === d ? C.primary : C.soft }}>
            <Text style={{ fontWeight: "800", color: date === d ? "#fff" : C.link }}>{d === now ? "Today" : "Yesterday"}</Text>
          </Tappable>
        ))}
      </View>
      {error && <Text style={{ color: C.owe, fontWeight: "700", textAlign: "center" }}>{error}</Text>}
      <Btn label={vals.sets > 1 && e.kind !== "cardio" && e.kind !== "swim" ? `Save ${vals.sets} sets` : "Save"} onPress={onSave} />
      <Tappable label="Pick another exercise" onPress={onBack} style={{ alignSelf: "center", padding: 8 }}>
        <Text style={{ color: C.link, fontWeight: "800" }}>← Another exercise</Text>
      </Tappable>
    </View>
  );
}

function AddOwn({ name: start, onDone, onCancel }: { name: string; onDone: (id: string) => unknown; onCancel: () => void }) {
  const [name, setName] = useState(start.replace(/[\d.:]+\s*\w*/g, "").trim());
  const [kind, setKind] = useState<Kind | null>(null);
  const [error, setError] = useState<string | null>(null);
  return (
    <View style={{ gap: 14 }}>
      <Text style={s.name}>What's it called?</Text>
      <TextInput value={name} onChangeText={setName} placeholder="e.g. Zumba, Kettlebell swing" placeholderTextColor={C.faint} style={s.input} />
      <Text style={s.name}>What do you track?</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {GROUPS.map((g) => (
          <Tappable key={g.kind} role="radio" selected={kind === g.kind} label={KIND_LABEL[g.kind]} onPress={() => setKind(g.kind)}
            style={{ paddingHorizontal: 14, paddingVertical: 10, borderRadius: 14, backgroundColor: kind === g.kind ? C.primary : C.soft }}>
            <Text style={{ fontWeight: "800", color: kind === g.kind ? "#fff" : C.link }}>{g.title.split(" ")[0]} {KIND_LABEL[g.kind]}</Text>
          </Tappable>
        ))}
      </View>
      {error && <Text style={{ color: C.owe, fontWeight: "700" }}>{error}</Text>}
      <Btn label="Add it" disabled={!name.trim() || !kind} onPress={async () => {
        try {
          onDone((await api<{ id: string }>("/exercises", { body: { name, kind } })).id);
        } catch (e) {
          setError((e as Error).message);
        }
      }} />
      <Btn kind="ghost" label="Cancel" onPress={onCancel} />
    </View>
  );
}
