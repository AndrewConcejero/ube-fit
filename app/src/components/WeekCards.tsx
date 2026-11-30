import { Text, View } from "react-native";
import { Btn, C, Card, CountUp, MOOD_COLOR, Tappable, s } from "../design/src";
import type { Streak, Week } from "../lib/api";
import { dayLetter } from "../lib/format";

const STATE_TAG: Record<Week["state"], { text: string; color: string }> = {
  met: { text: "Goal met 🎉", color: MOOD_COLOR.glowing },
  "on-track": { text: "On track", color: MOOD_COLOR.chill },
  tight: { text: "Getting tight", color: MOOD_COLOR.worried },
  "every-day": { text: "Every day from here", color: MOOD_COLOR.sweating },
  "out-of-reach": { text: "Out of reach this week", color: MOOD_COLOR.sad },
  "warm-up": { text: "Warm-up week", color: MOOD_COLOR.hopeful },
  "no-goal": { text: "", color: C.sub },
};

/** This week at a glance: 2 of 3, the seven days, and how much room is left. */
export function WeekCard({ week }: { week: Week }) {
  const goal = week.goal ?? 0;
  const tag = STATE_TAG[week.state];
  const share = goal ? Math.min(1, week.done / goal) : 0;
  return (
    <Card style={{ gap: 14 }}>
      <View style={[s.row, { justifyContent: "space-between", alignItems: "flex-end" }]}>
        <View>
          <Text style={{ color: C.sub, fontWeight: "800" }}>This week</Text>
          <Text style={[s.money, { color: C.ink, fontSize: 18, fontWeight: "800" }]}>
            <CountUp value={week.done} format={String} style={[s.display, { fontSize: 44, color: C.ink }]} /> of {goal} workouts
          </Text>
        </View>
        {tag.text ? <Text style={{ color: tag.color, fontWeight: "900", marginBottom: 8 }}>{tag.text}</Text> : null}
      </View>
      <View style={{ height: 14, borderRadius: 7, backgroundColor: C.mute, overflow: "hidden" }}>
        <View style={{ width: `${share * 100}%`, height: "100%", borderRadius: 7, backgroundColor: week.state === "met" ? C.owedFill : C.primary }} />
      </View>
      <View style={[s.row, { justifyContent: "space-between", gap: 4 }]}>
        {week.days.map((d) => {
          const done = d.state === "done";
          const isToday = d.state === "today" || (done && d.date === week.days.find((x) => x.state === "today")?.date);
          return (
            <View key={d.date} style={{ alignItems: "center", gap: 4, flex: 1 }}>
              <View
                accessibilityLabel={`${d.date}: ${done ? "worked out" : d.state === "missed" ? "rest day" : d.state === "today" ? "today" : "ahead"}`}
                style={{
                  width: 38, height: 38, borderRadius: 19, alignItems: "center", justifyContent: "center",
                  backgroundColor: done ? C.primary : d.state === "missed" ? C.mute : C.card,
                  borderWidth: d.state === "today" ? 3 : 2, borderColor: done ? C.primaryDark : d.state === "today" ? C.primary : C.line,
                  borderStyle: d.state === "ahead" ? "dashed" : "solid",
                }}>
                <Text style={{ fontSize: done ? 18 : 14, color: done ? "#fff" : C.faint, fontWeight: "900" }}>{done ? "💪" : d.state === "missed" ? "·" : ""}</Text>
              </View>
              <Text style={{ fontSize: 12, fontWeight: isToday ? "900" : "700", color: isToday ? C.link : C.faint }}>{dayLetter(d.date)}</Text>
            </View>
          );
        })}
      </View>
      {week.need > 0 && week.state !== "out-of-reach" && week.state !== "warm-up" && (
        <Text style={{ color: C.sub, fontWeight: "700", textAlign: "center" }}>
          {week.need} to go · {week.daysLeft} {week.daysLeft === 1 ? "day" : "days"} left
        </Text>
      )}
    </Card>
  );
}

/** Weeks in a row the goal was met, and the record so far. The last 8 weeks as little bars. */
export function StreakCard({ streak, next }: { streak: Streak; next?: string | null }) {
  if (!streak.total && !streak.history.length) return null;
  return (
    <Card style={{ gap: 12 }}>
      <View style={[s.row, { gap: 14 }]}>
        <Text style={{ fontSize: 44 }}>{streak.weeks ? "🔥" : "🌱"}</Text>
        <View style={{ flex: 1 }}>
          <Text style={[s.display, { fontSize: 24, color: C.ink }]}>{streak.weeks ? `${streak.weeks} ${streak.weeks === 1 ? "week" : "weeks"} in a row` : "Start a streak"}</Text>
          <Text style={s.meta}>
            {streak.total ? `Goal met ${streak.met} of ${streak.total} ${streak.total === 1 ? "week" : "weeks"}` : "Meet this week's goal to start one"}
            {streak.best > streak.weeks ? ` · best ${streak.best}` : ""}
          </Text>
        </View>
      </View>
      {streak.history.length > 1 && (
        <View style={[s.row, { alignItems: "flex-end", gap: 6, height: 54 }]}>
          {streak.history.map((h, i) => {
            const last = i === streak.history.length - 1;
            const k = h.goal ? Math.min(1, h.done / h.goal) : 0;
            return (
              <View key={h.start} style={{ flex: 1, alignItems: "center", gap: 3 }}>
                <View style={{ width: "100%", height: 40, justifyContent: "flex-end", borderRadius: 8, backgroundColor: C.mute, overflow: "hidden" }}>
                  <View style={{ height: `${Math.max(k, 0.06) * 100}%`, backgroundColor: h.met ? C.gold : last ? C.primary : C.ghost, borderRadius: 8 }} />
                </View>
                <Text style={{ fontSize: 10, fontWeight: "800", color: last ? C.link : C.faint }}>{last ? "now" : h.met ? "✓" : `${h.done}/${h.goal}`}</Text>
              </View>
            );
          })}
        </View>
      )}
      {next && <Text style={{ color: C.link, fontWeight: "800", textAlign: "center" }}>💪 {next}</Text>}
    </Card>
  );
}

/** First open: one question, big buttons. */
export function GoalPicker({ onPick, current }: { onPick: (n: number) => unknown; current?: number | null }) {
  return (
    <Card style={{ gap: 14 }}>
      <Text style={[s.display, { fontSize: 22, color: C.ink, textAlign: "center" }]}>How many workouts a week?</Text>
      <Text style={[s.meta, { textAlign: "center" }]}>Any workout counts: gym, a run, a swim, push-ups at home. You can change it any time.</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10, justifyContent: "center" }}>
        {[2, 3, 4, 5].map((n) => (
          <Tappable key={n} label={`${n} a week`} onPress={() => onPick(n)}
            style={{ width: 70, height: 70, borderRadius: 20, backgroundColor: current === n ? C.primary : C.soft, borderBottomWidth: 4, borderBottomColor: current === n ? C.primaryDark : C.softLine, alignItems: "center", justifyContent: "center" }}>
            <Text style={[s.display, { fontSize: 30, color: current === n ? "#fff" : C.link }]}>{n}</Text>
          </Tappable>
        ))}
      </View>
      <View style={[s.row, { justifyContent: "center", gap: 8 }]}>
        {[1, 6, 7].map((n) => <Btn key={n} small kind="ghost" label={`${n}`} onPress={() => onPick(n)} />)}
      </View>
    </Card>
  );
}
