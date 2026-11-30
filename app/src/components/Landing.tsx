import { useEffect, useRef, useState, type ComponentRef, type ReactNode } from "react";
import { Platform, ScrollView, Text, useWindowDimensions, View, type ViewStyle } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Btn, C, FadeIn, Splitty, Tappable, reducedMotion, s } from "../design/src";
import { api, type AuthConfig } from "../lib/api";
import { useAuth } from "../lib/auth";
import { FitSplitty, type Form } from "./FitSplitty";
import { GoogleButton } from "./GoogleButton";
import { BUFF_DEMOS, Bubble, DECAY_DEMOS, FormCard, LogPreview, ProgressPreview, WeekPreview } from "./LandingPreviews";

const NAV_HEIGHT = 64;
const PAGE: ViewStyle = { width: "100%", maxWidth: 1120, alignSelf: "center", paddingHorizontal: 20 };

/** The hero: Splitty says the headline, then follows up, getting buffer as he goes. */
const SAYS: { line: string; form: Form }[] = [
  { line: "Hi, I'm Splitty! Work out with me and I'll keep you on track.", form: "fresh" },
  { line: "Hit your weekly goal and I get buff. Skip it and, well, I don't.", form: "buff" },
  { line: "Three workouts a week. I'll remind you when it gets tight.", form: "jacked" },
];

/** A section title with a short line under it. */
function Heading({ title, sub, wide, light }: { title: string; sub: string; wide: boolean; light?: boolean }) {
  return (
    <View style={{ alignItems: "center", gap: 6 }}>
      <Text accessibilityRole="header" style={{ fontSize: wide ? 36 : 28, lineHeight: wide ? 44 : 35, fontWeight: "900", color: light ? "#fff" : C.ink, textAlign: "center" }}>{title}</Text>
      <Text style={{ fontSize: 17, lineHeight: 25, color: light ? C.soft : C.sub, textAlign: "center", maxWidth: 560 }}>{sub}</Text>
    </View>
  );
}

/** Text on one side, a preview on the other. On a phone they stack. */
function Feature({ wide, flip, kicker, title, body, children }: { wide: boolean; flip?: boolean; kicker: string; title: string; body: string; children: ReactNode }) {
  return (
    <View style={wide ? { flexDirection: flip ? "row-reverse" : "row", alignItems: "center", gap: 72 } : { gap: 24 }}>
      <View style={wide ? { flex: 1 } : undefined}>
        <Text style={{ fontSize: 15, fontWeight: "900", color: C.link }}>{kicker}</Text>
        <Text accessibilityRole="header" style={{ fontSize: wide ? 32 : 25, lineHeight: wide ? 40 : 32, fontWeight: "900", color: C.ink, marginTop: 4 }}>{title}</Text>
        <Text style={{ fontSize: 17, lineHeight: 26, color: C.sub, marginTop: 10 }}>{body}</Text>
      </View>
      <View style={wide ? { flex: 1 } : undefined}>{children}</View>
    </View>
  );
}

/** What people see before signing in. Also where signing in happens: Google is the only way in, same as Ube Track and Ube Split. */
export function Landing() {
  const { signInWithGoogle, devLogin } = useAuth();
  const width = useWindowDimensions().width;
  const wide = width >= 900;
  const [cfg, setCfg] = useState<AuthConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [beat, setBeat] = useState(0);
  const page = useRef<ComponentRef<typeof ScrollView>>(null);
  const [howY, setHowY] = useState(0);

  useEffect(() => {
    api<AuthConfig>("/auth/config").then(setCfg).catch((e) => setError((e as Error).message));
  }, []);
  useEffect(() => {
    if (reducedMotion()) return;
    const t = setInterval(() => setBeat((b) => (b + 1) % SAYS.length), 5000);
    return () => clearInterval(t);
  }, []);

  const google = (compact?: boolean) =>
    cfg?.googleClientId ? <GoogleButton compact={compact} clientId={cfg.googleClientId} onCredential={(c) => signInWithGoogle(c).catch((e) => setError((e as Error).message))} /> : null;
  const cols = width >= 900 ? 5 : width >= 560 ? 2 : 1;
  const colW = (n: number) => (cols === 1 ? "100%" : cols === 2 ? "48.8%" : `${(100 - (n - 1) * 1.6) / n}%`) as ViewStyle["width"];

  return (
    <SafeAreaView style={s.screen}>
      {/* the navbar stays put because only what's below it scrolls */}
      <View style={{ height: NAV_HEIGHT, justifyContent: "center", backgroundColor: C.card, borderBottomWidth: 2, borderBottomColor: C.line, zIndex: 10 }}>
        <View style={[PAGE, s.row, { justifyContent: "space-between" }]}>
          <View style={[s.row, { gap: 8 }]}>
            <Splitty scene="logo" size={40} animate={false} />
            {/* Google's button can't go below 200 wide, so the smallest phones lose the name */}
            {width >= 400 && <Text style={{ fontSize: 20, fontWeight: "900", color: C.ink }}>Ube Fit</Text>}
          </View>
          <View style={[s.row, { gap: 20 }]}>
            {wide && (
              <Tappable role="link" label="How it works" onPress={() => page.current?.scrollTo({ y: howY - 12, animated: true })}>
                <Text style={{ color: C.sub, fontWeight: "700" }}>How it works</Text>
              </Tappable>
            )}
            {wide && <Text style={{ color: C.ink, fontWeight: "800" }}>Sign in or sign up</Text>}
            {google(true)}
          </View>
        </View>
      </View>

      <ScrollView ref={page}>
        {/* hero */}
        <FadeIn style={{ ...PAGE, paddingTop: wide ? 64 : 32, paddingBottom: 56 }}>
          <View style={wide ? { flexDirection: "row", alignItems: "center", gap: 40 } : { alignItems: "center", gap: 22 }}>
            <View style={{ alignItems: "center", justifyContent: "center", height: wide ? 300 : 190 }}>
              <FitSplitty form={SAYS[beat].form} size={wide ? 280 : 180} bump={beat} />
            </View>
            <Bubble tail={wide ? "left" : "top"} style={wide ? { flex: 1, padding: 36, minHeight: 230, justifyContent: "center" } : { alignSelf: "stretch", padding: 22, minHeight: 150, justifyContent: "center" }}>
              <Text accessibilityRole="header" style={{ fontSize: wide ? 40 : 26, lineHeight: wide ? 50 : 34, fontWeight: "900", color: beat === 0 ? C.ink : C.link }}>{SAYS[beat].line}</Text>
            </Bubble>
          </View>
          <View style={{ alignItems: "center", gap: 10, marginTop: 36 }}>
            <Text style={{ fontSize: 17, lineHeight: 25, color: C.sub, textAlign: "center", maxWidth: 500 }}>
              Your workout buddy that keeps it simple. Set a weekly goal, log it in a tap, and watch yourself get stronger and faster.
            </Text>
            {google()}
            <Text style={{ fontSize: 15, color: C.sub, textAlign: "center" }}>Free. Your workouts are private: nobody at Ube Fit reads them, and we never sell them.</Text>
            {cfg && !cfg.googleClientId && <Text style={{ color: C.sub, textAlign: "center" }}>Google sign-in isn't set up on this server yet.</Text>}
            {cfg?.devLogin && Platform.OS === "web" && <Btn small kind="ghost" label="Dev login (local only)" onPress={() => devLogin("dev@example.com")} />}
            {error && <Text accessibilityLiveRegion="polite" style={{ color: C.owe, textAlign: "center" }}>{error}</Text>}
          </View>
        </FadeIn>

        {/* step 1: logging */}
        <View onLayout={(e) => setHowY(e.nativeEvent.layout.y)} style={{ backgroundColor: C.card, borderTopWidth: 2, borderBottomWidth: 2, borderColor: C.line, paddingVertical: wide ? 72 : 48 }}>
          <View style={[PAGE, { gap: wide ? 56 : 36 }]}>
            <Heading wide={wide} title="Built for the gym floor" sub="Sweaty thumbs, no typing. Big buttons, last time's numbers, done." />
            <Feature wide={wide} kicker="Step 1" title="Log it in a tap" body="Pick the exercise and Splitty starts you from last time, with a small step up to try. Tap + or −, save. Lifting, bodyweight, runs and swims all work. Prefer typing? “bench 60kg 3x8” works too.">
              <LogPreview />
            </Feature>
          </View>
        </View>

        {/* step 2: the weekly goal */}
        <View style={{ paddingVertical: wide ? 72 : 48 }}>
          <View style={[PAGE, { gap: wide ? 56 : 36 }]}>
            <Feature wide={wide} flip kicker="Step 2" title="One weekly goal, one gentle nudge" body="Pick how many workouts a week. Any workout counts. When the week gets tight, Splitty gives you a heads-up, never on a day you already went. Hit the goal week after week and the streak grows.">
              <WeekPreview />
            </Feature>
          </View>
        </View>

        {/* Splitty's shapes */}
        <View style={{ backgroundColor: C.card, borderTopWidth: 2, borderBottomWidth: 2, borderColor: C.line, paddingVertical: wide ? 72 : 48 }}>
          <View style={[PAGE, { gap: wide ? 40 : 28 }]}>
            <Heading wide={wide} title="Splitty gets buff with you" sub="Every week you hit your goal, Splitty bulks up. Miss weeks and he wastes away, all the way to a ghost. Each workout brings him back." />
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
              {BUFF_DEMOS.map((d) => (
                <View key={d.form} style={{ width: colW(5) }}>
                  <FormCard d={d} size={wide ? 100 : 120} />
                </View>
              ))}
            </View>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 14 }}>
              {DECAY_DEMOS.map((d) => (
                <View key={d.form} style={{ width: cols === 5 ? "23.8%" : colW(4) }}>
                  <FormCard d={d} size={wide ? 100 : 120} />
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* step 3: progress */}
        <View style={{ paddingVertical: wide ? 72 : 48 }}>
          <View style={[PAGE, { gap: wide ? 56 : 36 }]}>
            <Feature wide={wide} kicker="Step 3" title="See yourself get stronger" body="Heavier lifts, more reps, faster laps. Every exercise gets its own line, your personal bests light up gold, and after every save Splitty tells you how it compares to last time.">
              <ProgressPreview />
            </Feature>
          </View>
        </View>

        {/* last call */}
        <View style={{ backgroundColor: C.primary, paddingVertical: 56 }}>
          <View style={[PAGE, { alignItems: "center", gap: 20 }]}>
            <FitSplitty form="legend" size={wide ? 150 : 120} />
            <Heading light wide={wide} title="Let's get moving." sub="Sign in with Google and log your first workout in seconds." />
            {google()}
          </View>
        </View>

        <View style={[PAGE, { alignItems: "center", gap: 8, paddingVertical: 36 }]}>
          <Text style={[s.meta, { textAlign: "center" }]}>© 2026 Ube Fit. Part of the Ube family, with Ube Track and Ube Split.</Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
