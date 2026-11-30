import { Text, View } from "react-native";
import { router } from "expo-router";
import { C, Card, Tappable, s } from "../design/src";
import type { WorkoutDay } from "../lib/api";
import { dayLabel } from "../lib/format";

/** "60 kg × 8, 60 kg × 8, 60 kg × 7" reads better as "2 sets of 60 kg × 8 · 60 kg × 7". */
export function summarize(labels: string[]) {
  const out: { l: string; n: number }[] = [];
  for (const l of labels) {
    const last = out[out.length - 1];
    if (last && last.l === l) last.n++;
    else out.push({ l, n: 1 });
  }
  return out.map((o) => (o.n > 1 ? `${o.n} sets of ${o.l}` : o.l)).join(" · ");
}

/** One workout day: the date, then each muscle group trained, then the exercises under it. Tap an exercise for its progress. */
export function DayCard({ day, today }: { day: WorkoutDay; today?: string }) {
  const sets = day.groups.reduce((a, g) => a + g.exercises.reduce((b, e) => b + e.sets.length, 0), 0);
  return (
    <Card style={{ gap: 12 }}>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={{ color: C.ink, fontWeight: "900", fontSize: 16 }}>{dayLabel(day.date, today)}</Text>
        <Text style={s.meta}>{sets} {sets === 1 ? "set" : "sets"}</Text>
      </View>
      {day.groups.map((g) => (
        <View key={g.id} style={{ gap: 8 }}>
          <View style={[s.row, { gap: 6 }]}>
            <Text style={{ fontSize: 14 }}>{g.emoji}</Text>
            <Text style={{ color: C.link, fontWeight: "900", fontSize: 13 }}>{g.name}</Text>
            <View style={{ flex: 1, height: 1, backgroundColor: C.line }} />
          </View>
          {g.exercises.map((e) => (
            <Tappable key={e.id} label={`${e.name} progress`} onPress={() => router.push(`/exercise/${e.id}`)} style={[s.row, { gap: 10, alignItems: "flex-start", paddingLeft: 4 }]}>
              <Text style={{ fontSize: 24 }}>{e.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{e.name}</Text>
                <Text style={[s.meta, s.money]}>{e.summary ?? summarize(e.sets.map((x) => x.label))}</Text>
              </View>
              <Text style={{ color: C.faint, fontSize: 18 }}>›</Text>
            </Tappable>
          ))}
        </View>
      ))}
    </Card>
  );
}
