import { router } from "expo-router";
import { useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Btn, C, FadeIn, SplittyEntrance, Tappable, s } from "../design/src";
import { FitSplitty, type Form } from "../components/FitSplitty";
import { LogPreview } from "../components/LandingPreviews";
import { api } from "../lib/api";
import { hourLabel, today } from "../lib/format";
import { tour, useLog } from "../lib/log";
import { allowNotifications, reminderSupport } from "../lib/reminders";

// The first-run tour, same shape as Ube Track's and Ube Split's, but it sets you up as it goes:
// meet Splitty, pick a weekly goal, pick a reminder time, see how logging works, then log the first workout.
// Shown once after signing in (Home sends people here), and any time from the Me tab.
type Step = "meet" | "goal" | "remind" | "log";
const STEPS: Step[] = ["meet", "goal", "remind", "log"];
const HOURS = [6, 7, 12, 17, 18, 19, 20];
const hidden = { accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" as const, pointerEvents: "none" as const };

/** Splitty buff, plain and worn down, side by side: what the streak does to him. */
function Shapes() {
  const forms: { form: Form; label: string; color: string }[] = [
    { form: "buff", label: "Goal hit", color: C.owed },
    { form: "plain", label: "Starting out", color: C.link },
    { form: "skeleton", label: "Weeks skipped", color: C.owe },
  ];
  return (
    <View {...hidden} style={{ flexDirection: "row", gap: 8, alignSelf: "stretch" }}>
      {forms.map((f) => (
        <View key={f.form} style={{ flex: 1, alignItems: "center", gap: 6, backgroundColor: C.card, borderRadius: 18, borderWidth: 2, borderColor: f.color + "55", paddingVertical: 10 }}>
          <FitSplitty form={f.form} size={64} animate={false} />
          <Text style={{ fontSize: 12, fontWeight: "900", color: f.color }}>{f.label}</Text>
        </View>
      ))}
    </View>
  );
}

const Pill = ({ on, label, onPress, big }: { on: boolean; label: string; onPress: () => void; big?: boolean }) => (
  <Tappable role="radio" selected={on} label={label} onPress={onPress}
    style={big
      ? { width: 64, height: 64, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: on ? C.primary : C.soft, borderBottomWidth: 4, borderBottomColor: on ? C.primaryDark : C.softLine }
      : { paddingHorizontal: 14, paddingVertical: 9, borderRadius: 999, backgroundColor: on ? C.primary : C.soft }}>
    <Text style={[big ? [s.display, { fontSize: 28 }] : { fontWeight: "800" }, { color: on ? "#fff" : C.link }]}>{label}</Text>
  </Tappable>
);

export default function Welcome() {
  const log = useLog();
  const [i, setI] = useState(0);
  const [entered, setEntered] = useState(false); // Splitty makes his entrance first
  const [goal, setGoal] = useState(3);
  const [hour, setHour] = useState(18);
  const [remind, setRemind] = useState<"off" | "on" | "busy">("off");
  const [note, setNote] = useState<string | null>(null);
  const step = STEPS[i];
  const last = i === STEPS.length - 1;
  const support = reminderSupport();

  const save = (body: object) => api("/me", { method: "PUT", body: { ...body, today: today() } }).catch(() => undefined);
  // saves go in the background, so a slow signal never holds up the tour
  const next = () => {
    if (step === "goal") save({ weeklyGoal: goal });
    if (step === "remind") save({ remindHour: hour });
    setNote(null);
    setI(i + 1);
  };
  // Nothing here waits on the network: on a weak signal the save can take a while, and the button must just work.
  // "Log my first workout" is handed to Home, which opens the log sheet once the tour has closed (see `tour` in log.tsx).
  const finish = (logNow: boolean) => {
    tour.done = true;
    tour.logNext = logNow;
    save({ welcomed: true }); // in the background; worst case, the tour shows once more next time
    if (router.canGoBack()) router.back();
    else router.replace("/");
  };
  const turnOn = async () => {
    setRemind("busy");
    try {
      await save({ remindHour: hour });
      await allowNotifications(["headsup"]);
      setRemind("on");
    } catch (e) {
      setRemind("off");
      setNote((e as Error).message);
    }
  };

  const body: Record<Step, { form: Form; title: string; text: string; extra: React.ReactNode }> = {
    meet: {
      form: "fresh",
      title: "Meet Splitty",
      text: "I'm your workout buddy. Hit your weekly goal and I get buff. Skip weeks and I waste away. No pressure. 🙂",
      extra: <Shapes />,
    },
    goal: {
      form: "toned",
      title: "How many workouts a week?",
      text: "Any workout counts: the gym, a run, a swim, push-ups at home. Start small. You can change it any time.",
      extra: (
        <View style={{ gap: 10, alignItems: "center" }}>
          <View style={{ flexDirection: "row", gap: 10 }}>{[2, 3, 4, 5].map((n) => <Pill key={n} big on={goal === n} label={String(n)} onPress={() => setGoal(n)} />)}</View>
          <View style={{ flexDirection: "row", gap: 8 }}>{[1, 6, 7].map((n) => <Pill key={n} on={goal === n} label={String(n)} onPress={() => setGoal(n)} />)}</View>
          <Text style={{ color: C.link, fontWeight: "800" }}>{goal} {goal === 1 ? "workout" : "workouts"} a week{goal === 3 ? ", a great start" : goal >= 6 ? ", ambitious!" : ""}</Text>
        </View>
      ),
    },
    remind: {
      form: "buff",
      title: "When should I nudge you?",
      text: "I only ping when your week gets tight, like “2 days left, 1 to go”. Never on a day you already worked out. Your app icon also shows how many workouts are left this week, and clears when you hit your goal.",
      extra: (
        <View style={{ gap: 12, alignItems: "center", alignSelf: "stretch" }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
            {HOURS.map((h) => <Pill key={h} on={hour === h} label={hourLabel(h)} onPress={() => setHour(h)} />)}
          </View>
          {remind === "on" ? (
            <Text style={{ color: C.owed, fontWeight: "900", fontSize: 16 }}>🔔 Reminders on, around {hourLabel(hour)}</Text>
          ) : support === "ok" ? (
            <Btn kind="gold" label={remind === "busy" ? "Asking your browser…" : "🔔 Turn on reminders"} disabled={remind === "busy"} onPress={turnOn} style={{ alignSelf: "stretch" }} />
          ) : support === "install-first" ? (
            <Text style={{ color: C.goldText, fontWeight: "700", textAlign: "center" }}>On iPhone, add Ube Fit to your home screen first. Then turn reminders on from the Me tab.</Text>
          ) : (
            <Text style={{ color: C.sub, textAlign: "center" }}>This browser can't show notifications. You can turn them on later from the Me tab on your phone.</Text>
          )}
          {note && <Text style={{ color: C.owe, fontWeight: "700", textAlign: "center" }}>{note}</Text>}
        </View>
      ),
    },
    log: {
      form: "jacked",
      title: "Log it in a tap",
      text: "Tap + after a set, run or swim. I start you from last time's numbers and suggest a small step up. Beat it, and you'll hear about it.",
      extra: <View {...hidden} style={{ transform: [{ scale: 0.85 }], marginVertical: -30 }}><LogPreview /></View>,
    },
  };
  const b = body[step];

  return (
    <View style={s.screen}>
      <ScrollView style={s.screen} contentContainerStyle={[s.content, { flexGrow: 1, justifyContent: "center", alignItems: "center", gap: 18 }]}>
        <FadeIn key={`${i}${entered}`} style={{ alignItems: "center", gap: 12, maxWidth: 440, alignSelf: "stretch" }}>
          <FitSplitty form={b.form} size={96} />
          <Text style={[{ fontSize: 26, color: C.ink, textAlign: "center" }, s.display]}>{b.title}</Text>
          <Text style={{ fontSize: 17, lineHeight: 25, color: C.sub, textAlign: "center" }}>{b.text}</Text>
          {b.extra}
        </FadeIn>

        <View style={[s.row, { gap: 8 }]} accessibilityLabel={`Step ${i + 1} of ${STEPS.length}`}>
          {STEPS.map((x, n) => (
            <View key={x} style={{ width: n === i ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: n === i ? C.primary : C.line }} />
          ))}
        </View>

        <View style={{ alignSelf: "stretch", gap: 10, maxWidth: 440, width: "100%" }}>
          {last ? (
            <>
              <Btn label="💪 Log my first workout" onPress={() => finish(true)} />
              <Btn kind="ghost" label="Later" onPress={() => finish(false)} />
            </>
          ) : (
            <Btn label={step === "remind" && remind !== "on" ? "Maybe later" : "Next"} kind={step === "remind" && remind !== "on" ? "ghost" : "primary"} onPress={next} />
          )}
          <View style={[s.row, { justifyContent: "space-between" }]}>
            {i > 0 ? (
              <Tappable label="Back" onPress={() => setI(i - 1)} style={{ padding: 10 }}>
                <Text style={{ color: C.sub, fontWeight: "700" }}>Back</Text>
              </Tappable>
            ) : (
              <View />
            )}
            {!last && step !== "goal" && (
              <Tappable label="Skip the tour" onPress={() => finish(false)} style={{ padding: 10 }}>
                <Text style={{ color: C.sub, fontWeight: "700" }}>Skip</Text>
              </Tappable>
            )}
          </View>
        </View>
      </ScrollView>
      {!entered && <SplittyEntrance line="Hi, I'm Splitty!" onDone={() => setEntered(true)} />}
    </View>
  );
}
