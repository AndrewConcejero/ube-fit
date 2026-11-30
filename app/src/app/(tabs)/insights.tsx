import { useEffect, useState } from "react";
import { ScrollView, Text, View } from "react-native";
import { router } from "expo-router";
import { Btn, C, Card, H, Loading, Splitty, Tappable, s, useWide } from "../../design/src";
import type { Insights, MonthTotals } from "../../lib/api";
import { shortDate, today } from "../../lib/format";
import { useLog } from "../../lib/log";
import { useLoad } from "../../lib/useLoad";

// Charts here each show one measure, so each uses one hue: thin bars with rounded tops on the baseline, a quiet axis,
// values in text colours, and a tap to read any bar. The goal is a marker, not a second colour.
const TONE = { good: C.owed, watch: C.goldText, info: C.link } as const;

export default function InsightsScreen() {
  const log = useLog();
  const { data, error, reload } = useLoad<Insights>(`/insights?today=${today()}`);
  const wide = useWide();
  useEffect(() => {
    if (log.version) reload();
  }, [log.version]);
  if (!data) return <Loading error={error} onRetry={reload} />;
  if (data.empty)
    return (
      <View style={[s.screen, { alignItems: "center", justifyContent: "center", padding: 24, gap: 14 }]}>
        <Splitty mood="hopeful" size={150} />
        <Text style={[s.display, { fontSize: 22, color: C.ink, textAlign: "center" }]}>Insights need a few workouts</Text>
        <Text style={[s.meta, { textAlign: "center", maxWidth: 340 }]}>Log a week or two and Splitty shows how your weeks are going, which muscles you favour, and what's improving.</Text>
        <Btn label="💪 Log a workout" onPress={() => log.show()} />
      </View>
    );

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, s.contentFab, wide && s.contentMid]}>
      {/* Splitty's take */}
      <View style={[s.row, { gap: 12, alignItems: "flex-start" }]}>
        <Splitty mood={data.mood} size={wide ? 110 : 84} />
        <View style={{ flex: 1, gap: 8 }}>
          {data.comments.length ? (
            data.comments.map((c) => (
              <View key={c.text} style={[s.row, { gap: 10, alignItems: "flex-start", backgroundColor: C.card, borderRadius: 16, borderWidth: 2, borderColor: TONE[c.tone] + "55", padding: 10 }]}>
                <Text style={{ fontSize: 18 }}>{c.emoji}</Text>
                <Text style={{ flex: 1, color: C.ink, fontWeight: "700", lineHeight: 20 }}>{c.text}</Text>
              </View>
            ))
          ) : (
            <View style={{ backgroundColor: C.tint, borderRadius: 16, padding: 12 }}>
              <Text style={{ color: C.ink, fontWeight: "700" }}>Keep logging. I'll have more to say after a couple of weeks.</Text>
            </View>
          )}
        </View>
      </View>

      <H>This month</H>
      <MonthTiles now={data.month.now} before={data.month.before} />

      <H>Your weeks</H>
      <WeeksChart weeks={data.weeks} />

      <H>Muscle balance</H>
      <Balance groups={data.groups} />

      <H>Your workout days</H>
      <Weekdays days={data.weekdays} />

      {data.improved && (
        <>
          <H>Most improved</H>
          <Tappable label={`${data.improved.name} progress`} onPress={() => router.push(`/exercise/${data.improved!.id}`)}>
            <Card style={{ ...s.row, gap: 12 }}>
              <Text style={{ fontSize: 34 }}>{data.improved.emoji}</Text>
              <View style={{ flex: 1 }}>
                <Text style={s.name}>{data.improved.name}</Text>
                <Text style={[s.money, { color: C.sub, fontWeight: "700" }]}>{data.improved.from} → <Text style={{ color: C.ink }}>{data.improved.to}</Text></Text>
              </View>
              <Text style={[s.display, { fontSize: 22, color: C.owed }]}>▲ {Math.round(data.improved.pct * 100)}%</Text>
            </Card>
          </Tappable>
        </>
      )}
    </ScrollView>
  );
}

/** Hero numbers for this month, each with how it compares to last month. Only the ones that have anything in them. */
function MonthTiles({ now, before }: { now: MonthTotals; before: MonthTotals }) {
  const fmt = (n: number) => (n >= 10000 ? `${Math.round(n / 1000)}k` : n.toLocaleString());
  const tiles = [
    { key: "workouts", label: "Workouts", v: now.workouts, p: before.workouts, show: fmt },
    { key: "sets", label: "Sets", v: now.sets, p: before.sets, show: fmt },
    { key: "kg", label: "Kg lifted", v: now.kgLifted, p: before.kgLifted, show: fmt },
    { key: "km", label: "Km run, walked, ridden", v: now.km, p: before.km, show: (n: number) => String(n) },
    { key: "swim", label: "Metres swum", v: now.swimM, p: before.swimM, show: fmt },
  ].filter((t) => t.v || t.p);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
      {tiles.map((t) => {
        const d = Math.round((t.v - t.p) * 10) / 10;
        return (
          <Card key={t.key} style={{ flexGrow: 1, flexBasis: "30%", minWidth: 100, padding: 12, gap: 2 }}>
            <Text style={[s.display, s.money, { fontSize: 28, color: C.ink }]}>{t.show(t.v)}</Text>
            <Text style={{ color: C.sub, fontWeight: "700", fontSize: 13 }}>{t.label}</Text>
            {t.p > 0 && d !== 0 && <Text style={{ color: d > 0 ? C.owed : C.sub, fontWeight: "800", fontSize: 12 }}>{d > 0 ? "▲" : "▼"} {t.show(Math.abs(d))} vs last month</Text>}
          </Card>
        );
      })}
    </View>
  );
}

/** The last 12 weeks: a bar per week (workouts), the goal as a tick across each bar, met weeks in green with a check. */
function WeeksChart({ weeks }: { weeks: Insights["weeks"] }) {
  const [sel, setSel] = useState(weeks.length - 1);
  const top = Math.max(3, ...weeks.map((w) => Math.max(w.done, w.goal ?? 0)));
  const H_PX = 120;
  const y = (n: number) => (n / top) * H_PX;
  const w = weeks[sel];
  const met = weeks.filter((x) => x.met).length;
  return (
    <Card style={{ gap: 10 }}>
      <Text style={{ color: C.sub, fontWeight: "800" }}>
        {w.current ? "This week" : `Week of ${shortDate(w.start)}`}: <Text style={{ color: C.ink }}>{w.done}{w.goal ? ` of ${w.goal}` : ""} workouts{w.met ? " ✓" : ""}</Text>
      </Text>
      <View style={{ flexDirection: "row", alignItems: "flex-end", height: H_PX + 4, gap: 4, borderBottomWidth: 1, borderBottomColor: C.line }}>
        {weeks.map((x, i) => (
          <Tappable key={x.start} label={`Week of ${shortDate(x.start)}: ${x.done} workouts`} onPress={() => setSel(i)} style={{ flex: 1, height: "100%", justifyContent: "flex-end", alignItems: "center" }}>
            {/* the goal: a tick at its height */}
            {x.goal ? <View style={{ position: "absolute", bottom: y(x.goal) - 1, left: 0, right: 0, height: 2, backgroundColor: C.ink, opacity: 0.35, borderRadius: 1 }} /> : null}
            <View
              style={{
                width: "70%", maxWidth: 22, height: Math.max(y(x.done), x.done ? 4 : 2), borderTopLeftRadius: 4, borderTopRightRadius: 4,
                backgroundColor: x.met ? C.owedFill : C.primary, opacity: x.current && !x.met ? 0.55 : 1,
                outlineStyle: i === sel ? "solid" : undefined, outlineWidth: i === sel ? 2 : 0, outlineColor: C.ink, outlineOffset: 2,
              } as object}
            />
          </Tappable>
        ))}
      </View>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Text style={[s.meta, { marginTop: 0 }]}>{shortDate(weeks[0].start)}</Text>
        <Text style={[s.meta, { marginTop: 0 }]}>now</Text>
      </View>
      <Text style={s.meta}>Green ✓ = goal met ({met} of {weeks.length} weeks). The line across each bar is that week's goal.</Text>
    </Card>
  );
}

/** Sets per muscle group over the last 30 days, and how long since each was trained. */
function Balance({ groups }: { groups: Insights["groups"] }) {
  const max = Math.max(1, ...groups.map((g) => g.sets));
  return (
    <Card style={{ gap: 14 }}>
      {groups.map((g) => {
        const stale = g.daysAgo !== null && g.daysAgo >= 10;
        return (
          <View key={g.id} style={{ gap: 5 }}>
            <View style={[s.row, { justifyContent: "space-between" }]}>
              <Text style={{ color: C.ink, fontWeight: "800" }}>{g.emoji} {g.name}</Text>
              <Text style={[s.money, { color: C.sub, fontWeight: "700", fontSize: 13 }]}>{g.sets ? `${g.sets} sets · ${g.days} ${g.days === 1 ? "day" : "days"}` : "none"}</Text>
            </View>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: C.mute, overflow: "hidden" }}>
              <View style={{ width: `${(g.sets / max) * 100}%`, height: "100%", backgroundColor: C.primary, borderRadius: 5 }} />
            </View>
            <Text style={{ fontSize: 12, fontWeight: "700", color: stale ? C.goldText : C.faint }}>
              {g.daysAgo === null ? "Never trained yet" : g.daysAgo === 0 ? "Trained today" : `${stale ? "⚠️ " : ""}Last trained ${g.daysAgo === 1 ? "yesterday" : `${g.daysAgo} days ago`}`}
            </Text>
          </View>
        );
      })}
      <Text style={s.meta}>Last 30 days.</Text>
    </Card>
  );
}

/** Which days of the week you actually work out, over the last 12 weeks. */
function Weekdays({ days }: { days: Insights["weekdays"] }) {
  const max = Math.max(1, ...days.map((d) => d.count));
  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", height: 96, gap: 8 }}>
        {days.map((d) => (
          <View key={d.day} style={{ flex: 1, alignItems: "center", justifyContent: "flex-end", height: "100%", gap: 4 }}>
            <Text style={[s.money, { fontSize: 12, fontWeight: "800", color: C.sub }]}>{d.count || ""}</Text>
            <View style={{ width: "60%", maxWidth: 26, height: Math.max((d.count / max) * 64, 2), backgroundColor: d.count === max && max > 0 ? C.primary : C.softLine, borderTopLeftRadius: 4, borderTopRightRadius: 4 }} />
          </View>
        ))}
      </View>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {days.map((d) => <Text key={d.day} style={{ flex: 1, textAlign: "center", fontSize: 12, fontWeight: "700", color: C.faint }}>{d.day}</Text>)}
      </View>
      <Text style={s.meta}>Workouts per weekday, last 12 weeks. Your busiest day is highlighted.</Text>
    </Card>
  );
}
