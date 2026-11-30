import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";
import { C, Card, Chip, Tappable, s, useWide } from "../design/src";
import type { Home } from "../lib/api";
import { FitSplitty } from "./FitSplitty";
import { PopIn, StarBurst, TodoMark } from "./Flair";
import { InstallButton, installLabel } from "./InstallApp";

// Ube Track's "Get set up" card, for working out: ticks itself off from real data, and each tick earns a moment.
const CHEER_MS = 7000;
const FINAL_CHEER_MS = 9000;

type Setup = Home["setup"];
type Step = "goal" | "workout" | "reminders" | "goalMet" | "installed";
const CHEERS: { step: Step; line: string }[] = [
  { step: "goal", line: "Goal set! Now I know what we're aiming for 🎯" },
  { step: "workout", line: "First workout logged. The hardest one is done 💪" },
  { step: "reminders", line: "Reminders on! I'll only ping when it matters 🔔" },
  { step: "goalMet", line: "First weekly goal hit! Headband: earned 🏅" },
  { step: "installed", line: "Installed! I have my own icon now 🏡" },
];

/** Four things worth doing first, plus the home screen as an optional extra that doesn't count. */
export function SetupCard({ part, setup, week, onGoal, onLog, onReminders, onHide, onHideInstall, onInstalled }: {
  /** "checklist" sits near the top of Home while there are things to do; "install" is the optional leftover, lower down */
  part: "checklist" | "install";
  setup: Setup;
  week: Home["week"];
  onGoal: () => void;
  onLog: () => void;
  onReminders: () => void;
  onHide: () => void;
  onHideInstall: () => void;
  onInstalled: () => void;
}) {
  const wide = useWide();
  const allDone = setup.goal && setup.workout && setup.reminders && setup.goalMet;
  // a step that was open last time and is done now earns a moment
  const before = useRef(setup);
  const [cheer, setCheer] = useState<{ n: number; line: string; final: boolean } | null>(null);
  useEffect(() => {
    const newly = CHEERS.find((c) => !before.current[c.step] && setup[c.step]);
    before.current = setup;
    if (!newly) return;
    const final = allDone && newly.step !== "installed";
    setCheer((c) => ({ n: (c?.n ?? 0) + 1, line: final ? "All set. You're officially an Ube Fit regular 🎉" : newly.line, final }));
  }, [setup, allDone]);
  useEffect(() => {
    if (!cheer) return;
    const t = setTimeout(() => setCheer(null), cheer.final ? FINAL_CHEER_MS : CHEER_MS);
    return () => clearTimeout(t);
  }, [cheer]);

  const items = [
    { done: setup.goal, label: "Pick your weekly goal", why: "How many workouts a week? Any workout counts, and you can change it later.", go: onGoal },
    { done: setup.workout, label: "Log your first workout", why: "Tap +, pick an exercise, save. Ten seconds, tops.", go: onLog },
    { done: setup.reminders, label: "Turn on reminders", why: "Splitty only pings when your week gets tight. Never on a day you already went.", go: onReminders },
    {
      done: setup.goalMet,
      label: "Hit your weekly goal once",
      why: week.goal ? `This week: ${week.done} of ${week.goal}. Splitty gets his headband when you do.` : "Splitty gets his headband the first time you do.",
      go: onLog,
    },
  ];
  // the home screen suggestion is optional, so it outlives the checklist until it's done or dismissed
  const installPending = !setup.installed && !setup.installHidden;
  const installRow = (
    <View style={[s.row, { flexWrap: "wrap" }]}>
      <Text style={{ flex: 1, minWidth: 160, fontSize: 14, color: C.faint }}>Optional: put Ube Fit on your home screen, so logging between sets is one tap away.</Text>
      <InstallButton small kind="ghost" label={installLabel().startsWith("📲") ? "📲 Add it" : "💻 Install"} onInstalled={onInstalled} />
      <Tappable label="Dismiss the home screen suggestion" hitSlop={10} onPress={onHideInstall}>
        <Text style={{ fontSize: 14, color: C.faint, fontWeight: "700" }}>Dismiss</Text>
      </Tappable>
    </View>
  );
  if (setup.hidden) return null;
  if (part === "install") return allDone && installPending ? <Card style={{ gap: 8 }}>{installRow}</Card> : null;
  if (allDone && !cheer?.final) return null;
  if (cheer?.final) {
    return (
      <Card style={{ alignItems: "center", gap: 8, borderColor: C.owed + "55" }}>
        <View>
          <FitSplitty form="fresh" size={110} />
          <StarBurst key={cheer.n} radius={130} />
        </View>
        <Text style={{ fontSize: 18, fontWeight: "900", color: C.ink, textAlign: "center" }}>{cheer.line}</Text>
      </Card>
    );
  }
  return (
    <Card style={{ gap: 8, borderColor: C.primary + "55" }}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <View style={[s.row, { gap: 8 }]}>
          <Text style={{ fontSize: 18, fontWeight: "900", color: C.ink }}>Get set up</Text>
          <Chip label={`${items.filter((x) => x.done).length} of ${items.length} done`} color={C.link} style={{ alignSelf: "center" }} />
        </View>
        <Tappable label="Hide this checklist" hitSlop={10} onPress={onHide}>
          <Text style={{ color: C.sub, fontWeight: "700" }}>Hide</Text>
        </Tappable>
      </View>
      {/* a bar that fills as the steps get done */}
      <View style={{ height: 8, borderRadius: 4, backgroundColor: C.mute, overflow: "hidden" }}>
        <View style={{ width: `${(items.filter((x) => x.done).length / items.length) * 100}%`, height: "100%", backgroundColor: C.primary, borderRadius: 4 }} />
      </View>
      {cheer && (
        <PopIn key={cheer.n} style={[s.row, { backgroundColor: C.owedFill + "1A", borderRadius: 14, padding: 8, gap: 10 }]}>
          <View>
            <FitSplitty form="fresh" size={44} animate={false} />
            <StarBurst radius={70} />
          </View>
          <Text style={{ flex: 1, fontSize: 15, fontWeight: "900", color: C.owed }}>{cheer.line}</Text>
        </PopIn>
      )}
      {/* a phone screen is short: just what's left */}
      {items.filter((x) => wide || !x.done).map((x) => (
        <Tappable key={x.label} role="link" label={x.label} disabled={x.done} onPress={x.go} style={[s.row, { paddingVertical: 8 }]}>
          <TodoMark done={x.done} />
          <View style={{ flex: 1 }}>
            <Text style={[s.name, { fontSize: 15 }, x.done && { color: C.faint, textDecorationLine: "line-through" }]}>{x.label}</Text>
            {!x.done && <Text style={s.meta}>{x.why}</Text>}
          </View>
          {!x.done && <Text style={{ color: C.link, fontWeight: "900" }}>›</Text>}
        </Tappable>
      ))}
      {installPending && <View style={{ borderTopWidth: 1, borderTopColor: C.line, paddingTop: 10 }}>{installRow}</View>}
    </Card>
  );
}
