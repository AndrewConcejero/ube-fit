import { useEffect, useState, type ReactNode } from "react";
import { Text, View } from "react-native";
import { C, Card, Chip, MOOD_COLOR, reducedMotion, s } from "../design/src";
import { ProgressChart } from "./Chart";
import { FitSplitty, type Form } from "./FitSplitty";

/** Everything here is a made-up but true-to-life copy of a real screen, so people see the product and not an illustration of it. */

/** A phone drawn around a screen of the app. Same as Ube Track's. */
export function Phone({ children, height = 430 }: { children: ReactNode; height?: number }) {
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: 296, height, alignSelf: "center", borderRadius: 38, borderWidth: 8, borderColor: C.ink, backgroundColor: C.bg, padding: 12, gap: 10, overflow: "hidden", boxShadow: "0 24px 48px rgba(60, 40, 140, 0.22)" }}
    >
      <View style={{ alignSelf: "center", width: 70, height: 6, borderRadius: 3, backgroundColor: C.line }} />
      {children}
    </View>
  );
}

/** A speech bubble with a little tail, for Splitty's lines. Same as Ube Track's. */
export function Bubble({ children, tail = "left", style }: { children: ReactNode; tail?: "left" | "top" | "none"; style?: object }) {
  return (
    <View style={[{ backgroundColor: C.card, borderWidth: 3, borderColor: C.ink, borderRadius: 28 }, style]}>
      {tail !== "none" && (
        <View
          style={[
            { position: "absolute", width: 22, height: 22, backgroundColor: C.card, borderColor: C.ink, transform: [{ rotate: "45deg" }] },
            tail === "left" ? { left: -13, top: "50%", marginTop: -11, borderLeftWidth: 3, borderBottomWidth: 3 } : { top: -13, left: "50%", marginLeft: -11, borderLeftWidth: 3, borderTopWidth: 3 },
          ]}
        />
      )}
      {children}
    </View>
  );
}

const Round = ({ sign, on }: { sign: string; on?: boolean }) => (
  <View style={{ width: 40, height: 40, borderRadius: 20, backgroundColor: on ? C.primary : C.soft, borderBottomWidth: 3, borderBottomColor: on ? C.primaryDark : C.softLine, alignItems: "center", justifyContent: "center" }}>
    <Text style={{ fontSize: 20, fontWeight: "900", color: on ? "#fff" : C.link, marginTop: -2 }}>{sign}</Text>
  </View>
);
function MiniStepper({ label, value, unit, pressed }: { label: string; value: string; unit?: string; pressed?: boolean }) {
  return (
    <View style={{ gap: 2 }}>
      <Text style={{ color: C.sub, fontWeight: "800", fontSize: 11, textAlign: "center" }}>{label}</Text>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        <Round sign="−" />
        <View style={{ alignItems: "center" }}>
          <Text style={[s.display, s.money, { fontSize: 28, color: pressed ? C.link : C.ink }]}>{value}</Text>
          {unit && <Text style={{ color: C.faint, fontSize: 10, fontWeight: "700", marginTop: -4 }}>{unit}</Text>}
        </View>
        <Round sign="+" on />
      </View>
    </View>
  );
}

/** The log card: last time's numbers, a tap on +, Save, and how it compares. Holds still for people who ask for less motion. */
export function LogPreview() {
  const still = reducedMotion();
  const [step, setStep] = useState(still ? 2 : 0);
  useEffect(() => {
    if (still) return;
    const t = setTimeout(() => setStep((step + 1) % 3), step === 2 ? 3200 : 1400);
    return () => clearTimeout(t);
  }, [step, still]);
  return (
    <Phone>
      <Text style={{ fontSize: 17, fontWeight: "900", color: C.ink }}>🏋️ Bench press</Text>
      <View style={{ backgroundColor: C.goldSoft, borderColor: C.goldSoftLine, borderWidth: 2, borderRadius: 14, padding: 8 }}>
        <Text style={{ color: C.goldText, fontWeight: "700", fontSize: 12 }}>Last time: 60 kg × 8</Text>
        <Text style={{ color: C.goldText, fontWeight: "900", fontSize: 13 }}>🎯 Try 62.5 kg × 8</Text>
      </View>
      <MiniStepper label="Weight" value={step === 0 ? "60" : "62.5"} unit="kg" pressed={step === 1} />
      <MiniStepper label="Reps" value="8" />
      <MiniStepper label="Sets" value="3" />
      {step < 2 ? (
        <View style={{ backgroundColor: C.primary, borderRadius: 14, paddingVertical: 11, alignItems: "center", borderBottomWidth: 4, borderBottomColor: C.primaryDark }}>
          <Text style={{ color: "#fff", fontWeight: "800" }}>Save 3 sets</Text>
        </View>
      ) : (
        <View style={[s.row, { backgroundColor: C.toast, borderRadius: 16, padding: 10, gap: 8 }]}>
          <FitSplitty form="buff" size={40} animate={false} />
          <View style={{ flex: 1 }}>
            <Text style={{ color: "#fff", fontWeight: "900", fontSize: 13 }}>New personal best! 🏆</Text>
            <Text style={{ color: "#7BE8BE", fontWeight: "800", fontSize: 12 }}>▲ +2.5 kg vs last time</Text>
          </View>
        </View>
      )}
    </Phone>
  );
}

/** The week card, mid-week and getting tight. */
export function WeekPreview() {
  const days = [
    { l: "M", st: "done" }, { l: "T", st: "missed" }, { l: "W", st: "done" }, { l: "T", st: "missed" }, { l: "F", st: "today" }, { l: "S", st: "ahead" }, { l: "S", st: "ahead" },
  ];
  return (
    <Phone height={400}>
      <View style={[s.row, { gap: 8 }]}>
        <FitSplitty form="toned" size={70} sweat />
        <View style={{ flex: 1, backgroundColor: C.tint, borderRadius: 14, borderTopLeftRadius: 4, padding: 8 }}>
          <Text style={{ color: C.ink, fontWeight: "800", fontSize: 12, lineHeight: 16 }}>1 workout to go and 3 days left. Don't leave it to Sunday.</Text>
        </View>
      </View>
      <Card style={{ padding: 12, gap: 10 }}>
        <Text style={{ color: C.sub, fontWeight: "800", fontSize: 12 }}>This week</Text>
        <Text style={{ color: C.ink, fontSize: 14, fontWeight: "800" }}><Text style={[s.display, { fontSize: 30 }]}>2</Text> of 3 workouts</Text>
        <View style={{ height: 10, borderRadius: 5, backgroundColor: C.mute }}>
          <View style={{ width: "66%", height: "100%", borderRadius: 5, backgroundColor: C.primary }} />
        </View>
        <View style={[s.row, { justifyContent: "space-between", gap: 2 }]}>
          {days.map((d, i) => (
            <View key={i} style={{ alignItems: "center", gap: 2 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: d.st === "done" ? C.primary : d.st === "missed" ? C.mute : C.card, borderWidth: d.st === "today" ? 3 : 2, borderColor: d.st === "done" ? C.primaryDark : d.st === "today" ? C.primary : C.line, borderStyle: d.st === "ahead" ? "dashed" : "solid" }}>
                <Text style={{ fontSize: 12 }}>{d.st === "done" ? "💪" : ""}</Text>
              </View>
              <Text style={{ fontSize: 10, fontWeight: "800", color: d.st === "today" ? C.link : C.faint }}>{d.l}</Text>
            </View>
          ))}
        </View>
      </Card>
      <View style={{ backgroundColor: C.card, borderRadius: 18, borderWidth: 2, borderColor: C.line, padding: 10, gap: 2 }}>
        <Text style={{ color: C.faint, fontSize: 11, fontWeight: "700" }}>🔔 UBE FIT · 6:00 PM</Text>
        <Text style={{ color: C.ink, fontWeight: "900", fontSize: 13 }}>Splitty</Text>
        <Text style={{ color: C.ink, fontSize: 12, lineHeight: 16 }}>Only 2 days left and 1 workout to go. Still on for 3 this week? Your 4-week streak is riding on it 🔥</Text>
      </View>
    </Phone>
  );
}

const RUNS = [
  { date: "2026-09-02", value: 375, label: "6:15/km", pr: false },
  { date: "2026-09-12", value: 368, label: "6:08/km", pr: true },
  { date: "2026-09-25", value: 371, label: "6:11/km", pr: false },
  { date: "2026-10-06", value: 360, label: "6:00/km", pr: true },
  { date: "2026-10-19", value: 352, label: "5:52/km", pr: true },
  { date: "2026-11-01", value: 355, label: "5:55/km", pr: false },
  { date: "2026-11-14", value: 345, label: "5:45/km", pr: true },
  { date: "2026-11-27", value: 342, label: "5:42/km", pr: true },
];
const mmss = (v: number) => `${Math.floor(v / 60)}:${String(Math.round(v % 60)).padStart(2, "0")}`;

/** A run getting faster: first time vs now, and the pace line with personal bests in gold. */
export function ProgressPreview() {
  return (
    <Phone height={420}>
      <Text style={[s.display, { fontSize: 20, color: C.ink }]}>🏃 Run</Text>
      <View style={[s.row, { gap: 6 }]}>
        <Card style={{ flex: 1, padding: 8 }}>
          <Text style={[s.meta, { fontSize: 11 }]}>First time</Text>
          <Text style={[s.display, { fontSize: 15, color: C.sub }]}>6:15/km</Text>
        </Card>
        <Text style={{ color: C.owed, fontWeight: "900" }}>→</Text>
        <Card style={{ flex: 1, padding: 8, borderColor: C.owed }}>
          <Text style={[s.meta, { fontSize: 11 }]}>Now</Text>
          <Text style={[s.display, { fontSize: 15, color: C.owed }]}>5:42/km</Text>
        </Card>
      </View>
      <Card style={{ padding: 8, gap: 4 }}>
        <Text style={{ color: C.sub, fontWeight: "800", fontSize: 11 }}>Pace per km (up = faster)</Text>
        <ProgressChart points={RUNS} invert format={mmss} />
      </Card>
      <View style={{ backgroundColor: C.goldSoft, borderColor: C.goldSoftLine, borderWidth: 2, borderRadius: 14, padding: 8 }}>
        <Text style={{ color: C.goldText, fontWeight: "900", fontSize: 13 }}>🎯 Next time: Beat 5:42/km</Text>
      </View>
    </Phone>
  );
}

export type FormDemo = { form: Form; label: string; when: string; says: string; good: boolean };
export const BUFF_DEMOS: FormDemo[] = [
  { form: "fresh", label: "Warmed up", when: "1 week in a row", says: "New headband. Feeling sporty.", good: true },
  { form: "toned", label: "Toned", when: "2 weeks in a row", says: "Is it me, or do I have arms now?", good: true },
  { form: "buff", label: "Buff", when: "4 weeks in a row", says: "Look at these arms! 4 weeks did this.", good: true },
  { form: "jacked", label: "Jacked", when: "8 weeks in a row", says: "I had to get a bigger banana.", good: true },
  { form: "legend", label: "Legend", when: "12 weeks in a row", says: "They'll write songs about this.", good: true },
];
export const DECAY_DEMOS: FormDemo[] = [
  { form: "sad", label: "Missing you", when: "1 week missed", says: "I miss you! One workout and I'll perk up.", good: false },
  { form: "frail", label: "Frail", when: "3 weeks missed", says: "My muscles filed a missing persons report.", good: false },
  { form: "skeleton", label: "Skin and bones", when: "4 weeks missed", says: "Rattle rattle. That's my bones asking for a jog.", good: false },
  { form: "ghost", label: "Ghost of gains past", when: "6 weeks missed", says: "Boo. I'm the ghost of your old routine.", good: false },
];

/** One of Splitty's shapes, like Ube Track's budget mood cards. */
export function FormCard({ d, size = 96 }: { d: FormDemo; size?: number }) {
  const color = d.good ? MOOD_COLOR.glowing : MOOD_COLOR.sad;
  return (
    <Card style={{ alignItems: "center", gap: 8, flex: 1, borderColor: color + "55" }}>
      <View style={{ height: size, justifyContent: "center" }}>
        <FitSplitty form={d.form} size={size} animate={false} />
      </View>
      <Chip label={d.label} color={color} style={{ alignSelf: "center" }} />
      <Text style={{ fontSize: 13, fontWeight: "800", color: C.sub }}>{d.when}</Text>
      <Text style={{ fontSize: 14, fontWeight: "700", color: C.ink, textAlign: "center", lineHeight: 20 }}>“{d.says}”</Text>
    </Card>
  );
}
