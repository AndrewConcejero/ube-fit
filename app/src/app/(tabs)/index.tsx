import { useEffect, useRef, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { Btn, C, Card, Chip, H, Loading, Sheet, Splitty, Tappable, haptic, s, useWide } from "../../design/src";
import { SetupCard } from "../../components/SetupCard";
import { isStandalone } from "../../lib/install";
import { allowNotifications, reminderSupport } from "../../lib/reminders";
import { FitSplitty } from "../../components/FitSplitty";
import { GoalPicker, StreakCard, WeekCard } from "../../components/WeekCards";
import { api, type Home } from "../../lib/api";
import { dayLabel, shortDate, today } from "../../lib/format";
import { useLog } from "../../lib/log";
import { useLoad } from "../../lib/useLoad";

const NO_SETUP: Home["setup"] = { goal: true, workout: true, reminders: true, goalMet: true, installed: true, hidden: true, installHidden: true };

/** Fills in anything an older server or saved copy didn't have, so a missing field can never blank the screen. */
function complete(h: Home | null): Home | null {
  if (!h) return null;
  return { ...h, setup: h.setup ?? NO_SETUP, welcomed: h.welcomed ?? true, splitty: { ...h.splitty, form: h.splitty?.form ?? "plain", label: h.splitty?.label ?? "", next: h.splitty?.next ?? null, quips: h.splitty?.quips ?? [] } };
}

export default function HomeScreen() {
  const log = useLog();
  const loaded = useLoad<Home>(`/home?today=${today()}`);
  const { error, reload } = loaded;
  const data = complete(loaded.data);
  const wide = useWide();
  // tap Splitty: a quip, and a little hop. -1 is his line about the week.
  const [quip, setQuip] = useState(-1);
  const [hops, setHops] = useState(0);
  const [goalSheet, setGoalSheet] = useState(false);
  useEffect(() => {
    if (log.version) reload();
  }, [log.version]);
  // new here: the tour first, once. Opened from the home screen: the checklist's optional step ticks itself.
  const toured = useRef(false);
  useEffect(() => {
    if (!data) return;
    if (!data.welcomed && !toured.current) {
      toured.current = true;
      router.push("/welcome");
    }
    if (!data.setup.installed && isStandalone()) put({ installed: true });
  }, [data?.welcomed, data?.setup.installed]);
  if (!data) return <Loading error={error} onRetry={reload} />;
  async function put(body: object) {
    await api("/me", { method: "PUT", body: { ...body, today: today() } }).catch(() => undefined);
    reload();
  }
  const setGoal = (n: number) => put({ weeklyGoal: n });
  const reminders = () =>
    reminderSupport() === "ok" ? allowNotifications(["headsup"]).then(reload).catch(() => router.push("/me")) : router.push("/me");
  const setup = (part: "checklist" | "install") => (
    <SetupCard part={part} setup={data.setup} week={data.week} onGoal={() => setGoalSheet(true)} onLog={() => log.show()} onReminders={reminders}
      onHide={() => put({ hideSetup: true })} onHideInstall={() => put({ hideInstall: true })} onInstalled={() => put({ installed: true })} />
  );

  const left = (
    <>
      {/* Splitty says how the week is going */}
      <View style={[s.row, { gap: 8, alignItems: "center" }]}>
        <Tappable label="Splitty. Tap for a quip." onPress={() => {
          haptic();
          setHops((h) => h + 1);
          setQuip((q) => (q + 1) % (data.splitty.quips.length + 1 || 1));
        }} style={{ alignItems: "center", gap: 4 }}>
          <FitSplitty form={data.splitty.form} size={wide ? 140 : 104} bump={log.version + hops} sweat={["tight", "every-day"].includes(data.week.state) && ["fresh", "toned", "buff", "jacked", "legend"].includes(data.splitty.form)} />
          {data.splitty.label ? <Chip label={data.splitty.label} color={["sad", "crying", "frail", "skeleton", "dusting", "ghost"].includes(data.splitty.form) ? C.sub : C.link} style={{ alignSelf: "center" }} /> : null}
        </Tappable>
        <View style={{ flex: 1, backgroundColor: C.tint, borderRadius: 20, borderTopLeftRadius: 6, padding: 14 }}>
          <Text accessibilityLiveRegion="polite" style={{ color: C.ink, fontWeight: "800", fontSize: 16, lineHeight: 22 }}>
            {quip >= 0 && quip < data.splitty.quips.length ? data.splitty.quips[quip] : data.splitty.line}
          </Text>
        </View>
      </View>
      {setup("checklist")}
      {data.week.goal ? <WeekCard week={data.week} /> : <GoalPicker onPick={setGoal} />}
      {data.week.goal && <Btn label={data.week.days.find((d) => d.date === data.today)?.state === "done" ? "＋ Log more" : "💪 Log a workout"} onPress={() => log.show()} />}
      <StreakCard streak={data.streak} next={data.splitty.next} />
      {setup("install")}
      {goalSheet && (
        <Sheet title="Weekly goal" onClose={() => setGoalSheet(false)}>
          <GoalPicker current={data.week.goal} onPick={async (n) => (setGoalSheet(false), await setGoal(n))} />
        </Sheet>
      )}
    </>
  );

  const right = (
    <>
      {data.prs.length > 0 && (
        <>
          <H>Personal bests 🏆</H>
          <Card style={{ gap: 10, backgroundColor: C.goldSoft, borderColor: C.goldSoftLine }}>
            {data.prs.map((p) => (
              <Tappable key={p.exercise + p.date} label={`${p.name} progress`} onPress={() => router.push(`/exercise/${p.exercise}`)} style={[s.row, { gap: 10 }]}>
                <Text style={{ fontSize: 24 }}>{p.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={[s.name, { color: C.goldText }]}>{p.name}: {p.label}</Text>
                  <Text style={[s.meta, { color: C.goldText }]}>{shortDate(p.date)}</Text>
                </View>
              </Tappable>
            ))}
          </Card>
        </>
      )}
      <H>Recent workouts</H>
      {data.recent.length === 0 ? (
        <Card style={{ alignItems: "center", gap: 10 }}>
          <Splitty scene="planner" size={110} animate={false} />
          <Text style={[s.name, { textAlign: "center" }]}>Nothing logged yet</Text>
          <Text style={[s.meta, { textAlign: "center" }]}>Tap + after your next set, run or swim. Next time, Splitty starts you from last time's numbers.</Text>
        </Card>
      ) : (
        data.recent.map((d) => (
          <Card key={d.date} style={{ gap: 10 }}>
            <Text style={{ color: C.sub, fontWeight: "900" }}>{dayLabel(d.date, data.today)}</Text>
            {d.exercises.map((e) => (
              <Tappable key={e.id} label={`${e.name} progress`} onPress={() => router.push(`/exercise/${e.id}`)} style={[s.row, { gap: 10, alignItems: "flex-start" }]}>
                <Text style={{ fontSize: 26 }}>{e.emoji}</Text>
                <View style={{ flex: 1 }}>
                  <Text style={s.name}>{e.name}</Text>
                  <Text style={[s.meta, s.money]}>{summarize(e.sets.map((x) => x.label))}</Text>
                </View>
                <Text style={{ color: C.faint, fontSize: 18 }}>›</Text>
              </Tappable>
            ))}
          </Card>
        ))
      )}
    </>
  );

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, s.contentFab, wide && s.contentWide]}>
      {wide ? (
        <View style={{ flexDirection: "row", gap: 24, alignItems: "flex-start" }}>
          <View style={{ flex: 1, gap: 14 }}>{left}</View>
          <View style={{ flex: 1, gap: 14 }}>{right}</View>
        </View>
      ) : (
        <>
          {left}
          {right}
        </>
      )}
    </ScrollView>
  );
}

/** "60 kg × 8, 60 kg × 8, 60 kg × 7" reads better as "60 kg × 8 ×2 · 60 kg × 7". */
function summarize(labels: string[]) {
  const out: { l: string; n: number }[] = [];
  for (const l of labels) {
    const last = out[out.length - 1];
    if (last && last.l === l) last.n++;
    else out.push({ l, n: 1 });
  }
  return out.map((o) => (o.n > 1 ? `${o.n} sets of ${o.l}` : o.l)).join(" · ");
}
