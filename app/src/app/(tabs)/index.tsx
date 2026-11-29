import { useEffect } from "react";
import { ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { Btn, C, Card, H, Loading, Splitty, Tappable, s, useWide } from "../../design/src";
import { GoalPicker, StreakCard, WeekCard } from "../../components/WeekCards";
import { api, type Home } from "../../lib/api";
import { dayLabel, shortDate, today } from "../../lib/format";
import { useLog } from "../../lib/log";
import { useLoad } from "../../lib/useLoad";

export default function HomeScreen() {
  const log = useLog();
  const { data, error, reload } = useLoad<Home>(`/home?today=${today()}`);
  const wide = useWide();
  useEffect(() => {
    if (log.version) reload();
  }, [log.version]);
  if (!data) return <Loading error={error} onRetry={reload} />;
  const setGoal = async (n: number) => {
    await api("/me", { method: "PUT", body: { weeklyGoal: n, today: today() } });
    reload();
  };

  const left = (
    <>
      {/* Splitty says how the week is going */}
      <View style={[s.row, { gap: 12, alignItems: "center" }]}>
        <Splitty mood={data.splitty.mood} size={wide ? 140 : 110} bump={log.version} />
        <View style={{ flex: 1, backgroundColor: C.tint, borderRadius: 20, borderTopLeftRadius: 6, padding: 14 }}>
          <Text style={{ color: C.ink, fontWeight: "800", fontSize: 16, lineHeight: 22 }}>{data.splitty.line}</Text>
        </View>
      </View>
      {data.week.goal ? <WeekCard week={data.week} /> : <GoalPicker onPick={setGoal} />}
      {data.week.goal && <Btn label={data.week.days.find((d) => d.date === data.today)?.state === "done" ? "＋ Log more" : "💪 Log a workout"} onPress={() => log.show()} />}
      <StreakCard streak={data.streak} />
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
