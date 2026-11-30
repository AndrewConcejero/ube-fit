import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { Btn, C, Loading, Splitty, s, useWide } from "../../design/src";
import { DayCard } from "../../components/DayCard";
import { api, type WorkoutDay } from "../../lib/api";
import { today } from "../../lib/format";
import { useLog } from "../../lib/log";
import { useLoad } from "../../lib/useLoad";

type Page = { days: WorkoutDay[]; more: boolean };

/** Every workout day, newest first: the date, then each muscle group, then the exercises. Two weeks of workout days at a time. */
export default function HistoryScreen() {
  const log = useLog();
  const { data, error, reload } = useLoad<Page>("/history");
  const wide = useWide();
  const [older, setOlder] = useState<Page | null>(null);
  useEffect(() => {
    if (log.version) {
      setOlder(null);
      reload();
    }
  }, [log.version]);
  if (!data) return <Loading error={error} onRetry={reload} />;
  const days = [...data.days, ...(older?.days ?? [])];
  const more = older ? older.more : data.more;
  if (!days.length)
    return (
      <View style={[s.screen, { alignItems: "center", justifyContent: "center", padding: 24, gap: 14 }]}>
        <Splitty scene="planner" size={140} />
        <Text style={[s.display, { fontSize: 22, color: C.ink, textAlign: "center" }]}>No workouts yet</Text>
        <Text style={[s.meta, { textAlign: "center", maxWidth: 320 }]}>Every workout you log shows up here, day by day, sorted by muscle group.</Text>
        <Btn label="💪 Log a workout" onPress={() => log.show()} />
      </View>
    );
  const loadMore = async () => {
    const page = await api<Page>(`/history?before=${days[days.length - 1].date}`);
    setOlder((o) => ({ days: [...(o?.days ?? []), ...page.days], more: page.more }));
  };
  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, s.contentFab, wide && s.contentMid]}>
      {days.map((d) => <DayCard key={d.date} day={d} today={today()} />)}
      {more && <Btn kind="ghost" label="Show older workouts" onPress={loadMore} />}
    </ScrollView>
  );
}
