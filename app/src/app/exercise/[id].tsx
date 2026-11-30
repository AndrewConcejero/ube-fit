import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { Btn, C, Card, H, Loading, Tappable, s } from "../../design/src";
import { ProgressChart } from "../../components/Chart";
import { api, type Detail, type Kind } from "../../lib/api";
import { clock, dayLabel, kg } from "../../lib/format";
import { useLog } from "../../lib/log";
import { useLoad } from "../../lib/useLoad";
import { NowhereScreen } from "../../components/Escape";

const AXIS: Record<Kind, { title: string; format: (v: number) => string }> = {
  weights: { title: "Heaviest set each session (kg)", format: (v) => kg(Math.round(v * 2) / 2) },
  reps: { title: "Most reps in one set", format: (v) => String(Math.round(v)) },
  hold: { title: "Longest hold", format: clock },
  cardio: { title: "Pace per km (up = faster)", format: clock },
  swim: { title: "Pace per 100 m (up = faster)", format: clock },
};

export default function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const log = useLog();
  const { data, error, reload } = useLoad<Detail>(`/progress/${id}`);
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    if (log.version) reload();
  }, [log.version]);
  // an exercise that doesn't exist (an old link, a deleted own exercise): nothing to retry, so the way Home
  if (!data && error?.startsWith("No such")) return <NowhereScreen title="No such exercise" body="It may have been an old link. Your workouts are safe." />;
  if (!data) return <Loading error={error} onRetry={reload} />;
  const { exercise: e, summary } = data;
  const axis = AXIS[e.kind];
  const del = async (setId: string) => {
    await api(`/sets/${setId}`, { method: "DELETE" });
    log.changed();
    reload();
  };
  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, s.contentMid]}>
      <Stack.Screen options={{ title: e.name }} />
      <View style={[s.row, { gap: 14 }]}>
        <Text style={{ fontSize: 54 }}>{e.emoji}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[s.display, { fontSize: 26, color: C.ink }]}>{e.name}</Text>
          {summary && <Text style={s.meta}>{summary.sessions} {summary.sessions === 1 ? "session" : "sessions"} · best {summary.best}</Text>}
        </View>
      </View>

      {summary && summary.sessions > 1 && (
        <View style={[s.row, { gap: 10 }]}>
          <Card style={{ flex: 1, padding: 12 }}>
            <Text style={s.meta}>First time</Text>
            <Text style={[s.display, s.money, { fontSize: 18, color: C.sub }]}>{summary.first}</Text>
          </Card>
          <Text style={{ fontSize: 22, color: summary.improving ? C.owed : C.faint }}>→</Text>
          <Card style={{ flex: 1, padding: 12, borderColor: summary.improving ? C.owed : C.line }}>
            <Text style={s.meta}>Now</Text>
            <Text style={[s.display, s.money, { fontSize: 18, color: summary.improving ? C.owed : C.ink }]}>{summary.latest}</Text>
          </Card>
        </View>
      )}

      {data.chart.length > 0 && (
        <Card style={{ gap: 8 }}>
          <Text style={{ color: C.sub, fontWeight: "800" }}>{axis.title}</Text>
          <ProgressChart points={data.chart} invert={e.lowerIsBetter} format={axis.format} />
          <Text style={[s.meta, { textAlign: "center" }]}>🟡 personal best · tap a dot to see it</Text>
        </Card>
      )}

      {data.target && (
        <View style={{ backgroundColor: C.goldSoft, borderColor: C.goldSoftLine, borderWidth: 2, borderRadius: 16, padding: 14 }}>
          <Text style={{ color: C.goldText, fontWeight: "900", fontSize: 17 }}>🎯 Next time: {data.target.replace(/^Try /, "")}</Text>
          <Text style={{ color: C.goldText }}>A small step up from last time. That's how progress happens.</Text>
        </View>
      )}
      <Btn label={`Log ${e.name}`} onPress={() => log.show({ exercise: e.id })} />

      <H>Every session</H>
      {data.sessions.map((x) => (
        <Card key={x.date} style={{ gap: 8, padding: 14 }}>
          <Tappable label={`${dayLabel(x.date)} sets`} onPress={() => setOpen(open === x.date ? null : x.date)} style={[s.row, { justifyContent: "space-between" }]}>
            <View>
              <Text style={s.name}>{dayLabel(x.date)}{x.pr ? "  🏆" : ""}</Text>
              <Text style={[s.meta, s.money]}>{x.label} · {x.sets.length} {x.sets.length === 1 ? "set" : "sets"}</Text>
            </View>
            <Text style={{ color: C.link, fontWeight: "900" }}>{open === x.date ? "Hide" : "Sets"}</Text>
          </Tappable>
          {open === x.date &&
            x.sets.map((st, i) => (
              <View key={st.id} style={[s.row, { justifyContent: "space-between", paddingLeft: 6 }]}>
                <Text style={[s.money, { color: C.ink, fontWeight: "700" }]}>{i + 1}. {st.label}</Text>
                <Tappable label="Delete this set" hitSlop={8} onPress={() => del(st.id)} style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, backgroundColor: C.soft }}>
                  <Text style={{ color: C.owe, fontWeight: "800" }}>Delete</Text>
                </Tappable>
              </View>
            ))}
        </Card>
      ))}
    </ScrollView>
  );
}
