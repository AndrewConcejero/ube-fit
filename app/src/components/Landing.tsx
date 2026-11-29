import { useEffect, useState } from "react";
import { Platform, ScrollView, Text, useWindowDimensions, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Btn, C, Card, FadeIn, Splitty, s, type Mood } from "../design/src";
import { api, type AuthConfig } from "../lib/api";
import { useAuth } from "../lib/auth";
import { looksPH } from "../lib/region";
import { GoogleButton } from "./GoogleButton";

const STEPS: { mood: Mood; title: string; body: string; demo: string }[] = [
  { mood: "hopeful", title: "Pick a weekly goal", body: "3 workouts a week? Any workout counts: gym, a run, a swim, push-ups at home.", demo: "Mon 💪  Wed 💪  Fri ○   2 of 3 this week" },
  { mood: "glowing", title: "Log it in a tap", body: "Splitty starts you from last time's numbers. Tap + or −, save. Or type “bench 60kg 3x8”.", demo: "🏋️ Bench press  62.5 kg × 8  ▲ +2.5 kg" },
  { mood: "worried", title: "A heads-up when it's tight", body: "“Only 2 days left and 2 workouts to go. Still on for 3?” Never on a day you already worked out.", demo: "🔥 6 weeks in a row · goal met 9 of 10" },
  { mood: "chill", title: "Watch yourself improve", body: "Heavier lifts, more reps, faster laps. Every exercise gets its own line, with your personal bests in gold.", demo: "🏊 Swim  2:35/100m  🏆 personal best" },
];

/** What people see before signing in. Google is the only way in, same as Ube Track and Ube Split. */
export function Landing() {
  const { signInWithGoogle, devLogin } = useAuth();
  const wide = useWindowDimensions().width >= 900;
  const [cfg, setCfg] = useState<AuthConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    api<AuthConfig>("/auth/config").then(setCfg).catch((e) => setError((e as Error).message));
  }, []);
  const google = () => (cfg?.googleClientId ? <GoogleButton clientId={cfg.googleClientId} onCredential={(c) => signInWithGoogle(c).catch((e) => setError((e as Error).message))} /> : null);
  return (
    <SafeAreaView style={s.screen}>
      <ScrollView contentContainerStyle={{ width: "100%", maxWidth: 1000, alignSelf: "center", padding: 20, paddingBottom: 48, gap: 28 }}>
        <View style={[s.row, { gap: 8 }]}>
          <Splitty scene="logo" size={40} animate={false} />
          <Text style={{ fontSize: 20, fontWeight: "900", color: C.ink }}>Ube Fit</Text>
        </View>
        <FadeIn style={wide ? { flexDirection: "row", alignItems: "center", gap: 40 } : { alignItems: "center", gap: 18 }}>
          <Splitty mood="glowing" size={wide ? 280 : 190} />
          <View style={{ flex: wide ? 1 : undefined, gap: 14, alignItems: wide ? "flex-start" : "center" }}>
            <Text accessibilityRole="header" style={[s.display, { fontSize: wide ? 44 : 32, lineHeight: wide ? 52 : 40, color: C.ink, textAlign: wide ? "left" : "center" }]}>
              {looksPH() ? "Tara, galaw-galaw! Let's get you moving." : "Let's get you moving."}
            </Text>
            <Text style={{ fontSize: 17, lineHeight: 25, color: C.sub, textAlign: wide ? "left" : "center", maxWidth: 460 }}>
              Splitty reminds you to work out, and shows you getting stronger and faster, week after week.
            </Text>
            {google()}
            {cfg && !cfg.googleClientId && <Text style={{ color: C.sub }}>Google sign-in isn't set up on this server yet.</Text>}
            {cfg?.devLogin && Platform.OS === "web" && <Btn small kind="ghost" label="Dev login (local only)" onPress={() => devLogin("dev@example.com")} />}
            {error && <Text style={{ color: C.owe }}>{error}</Text>}
          </View>
        </FadeIn>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
          {STEPS.map((st) => (
            <Card key={st.title} style={{ width: wide ? "48.5%" : "100%", gap: 8 }}>
              <View style={[s.row, { gap: 10 }]}>
                <Splitty mood={st.mood} size={56} animate={false} />
                <Text style={[s.display, { fontSize: 20, color: C.ink, flex: 1 }]}>{st.title}</Text>
              </View>
              <Text style={{ color: C.sub, fontSize: 15, lineHeight: 22 }}>{st.body}</Text>
              <View style={{ backgroundColor: C.tint, borderRadius: 12, padding: 10 }}>
                <Text style={[s.money, { color: C.link, fontWeight: "800" }]}>{st.demo}</Text>
              </View>
            </Card>
          ))}
        </View>
        <View style={{ alignItems: "center", gap: 12 }}>
          {google()}
          <Text style={[s.meta, { textAlign: "center" }]}>Free. Your workouts are private. Part of the Ube family, with Ube Track and Ube Split.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
