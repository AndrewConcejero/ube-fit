import { useEffect } from "react";
import { ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { Btn, C, Card, Chip, Loading, MOOD_COLOR, Splitty, Tappable, s, useWide } from "../../design/src";
import { Spark } from "../../components/Chart";
import { GROUPS, type Summary } from "../../lib/api";
import { dayLabel, shortDate } from "../../lib/format";
import { useLog } from "../../lib/log";
import { useLoad } from "../../lib/useLoad";

const LOWER_BETTER = new Set(["cardio", "swim"]);

export default function ProgressScreen() {
  const log = useLog();
  const { data, error, reload } = useLoad<{ exercises: Summary[] }>("/progress");
  const wide = useWide();
  useEffect(() => {
    if (log.version) reload();
  }, [log.version]);
  if (!data) return <Loading error={error} onRetry={reload} />;
  if (!data.exercises.length)
    return (
      <View style={[s.screen, { alignItems: "center", justifyContent: "center", padding: 24, gap: 14 }]}>
        <Splitty mood="hopeful" size={150} />
        <Text style={[s.display, { fontSize: 22, color: C.ink, textAlign: "center" }]}>Your progress lives here</Text>
        <Text style={[s.meta, { textAlign: "center", maxWidth: 340 }]}>Log a workout and Splitty starts drawing the line: heavier lifts, more reps, faster laps.</Text>
        <Btn label="💪 Log a workout" onPress={() => log.show()} />
      </View>
    );
  const improving = data.exercises.filter((e) => e.improving).length;
  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, s.contentFab, wide && s.contentMid]}>
      {improving > 0 && (
        <View style={[s.row, { gap: 12 }]}>
          <Splitty mood="glowing" size={80} />
          <Text style={{ flex: 1, color: C.ink, fontWeight: "800", fontSize: 16 }}>
            You're better than when you started at {improving} {improving === 1 ? "exercise" : "exercises"}. Keep it up!
          </Text>
        </View>
      )}
      {GROUPS.map((g) => {
        const items = data.exercises.filter((e) => (e.group ?? "cardio") === g.id);
        if (!items.length) return null;
        return (
          <View key={g.id} style={{ gap: 10 }}>
            <Text style={s.h}>{g.emoji} {g.name}</Text>
            {items.map((e) => <ProgressCard key={e.id} e={e} />)}
          </View>
        );
      })}
    </ScrollView>
  );
}

/** One exercise: the latest session in full, the best, how far it's come, what to try next, and the trend. */
function ProgressCard({ e }: { e: Summary }) {
  const tag = e.sessions < 2 ? { text: "First session", color: C.sub } : e.improving ? { text: "▲ Improving", color: MOOD_COLOR.glowing } : e.flat ? { text: "→ Holding steady", color: MOOD_COLOR.hopeful } : { text: "▼ Below your start", color: MOOD_COLOR.worried };
  return (
    <Tappable label={`${e.name} progress`} onPress={() => router.push(`/exercise/${e.id}`)}>
      <Card style={{ gap: 10 }}>
        <View style={[s.row, { gap: 12 }]}>
          <Text style={{ fontSize: 32 }}>{e.emoji}</Text>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={s.name}>{e.name}</Text>
            <View style={[s.row, { gap: 6, flexWrap: "wrap" }]}>
              <Chip label={tag.text} color={tag.color} />
              {e.prs > 0 && <Chip label={`🏆 ${e.prs}`} color={C.goldText} />}
            </View>
          </View>
          {e.spark.length > 1 ? <Spark values={e.spark} invert={LOWER_BETTER.has(e.kind)} color={e.improving ? C.owed : C.primary} /> : <Text style={{ color: C.faint, fontSize: 18 }}>›</Text>}
        </View>
        <View style={{ backgroundColor: C.tint, borderRadius: 14, padding: 10, gap: 2 }}>
          <Text style={{ color: C.sub, fontWeight: "800", fontSize: 12 }}>{dayLabel(e.lastDate)}</Text>
          <Text style={[s.display, s.money, { fontSize: 19, color: C.link }]}>{e.lastSets ?? e.latest}</Text>
        </View>
        <View style={[s.row, { flexWrap: "wrap", gap: 14 }]}>
          <Text style={[s.money, { color: C.sub, fontWeight: "700" }]}>Best <Text style={{ color: C.ink }}>{e.best}</Text></Text>
          {e.since && e.firstDate && <Text style={[s.money, { color: C.owed, fontWeight: "800" }]}>▲ {e.since} since {shortDate(e.firstDate)}</Text>}
        </View>
        {e.target && <Text style={{ color: C.goldText, fontWeight: "800" }}>🎯 Next: {e.target.replace(/^Try /, "")}</Text>}
      </Card>
    </Tappable>
  );
}
