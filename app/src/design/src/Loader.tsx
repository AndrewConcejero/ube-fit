import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Text, View } from "react-native";
import { Splitty } from "./Splitty";
import { Btn, C, reducedMotion, s } from "./ui";

const native = Platform.OS !== "web";
/** What Splitty is up to while the screen loads. A new line every couple of seconds so a slow load still feels alive. */
const LINES = ["Counting the coins…", "Polishing the numbers…", "Checking the receipts…", "Almost there…"];

/** Three dots that bounce one after another under Splitty. */
function Dots() {
  const v = useRef([0, 1, 2].map(() => new Animated.Value(0))).current;
  useEffect(() => {
    if (reducedMotion()) return;
    const loops = v.map((d, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 140),
          Animated.timing(d, { toValue: 1, duration: 280, easing: Easing.out(Easing.quad), useNativeDriver: native }),
          Animated.timing(d, { toValue: 0, duration: 280, easing: Easing.in(Easing.quad), useNativeDriver: native }),
          Animated.delay((2 - i) * 140 + 300),
        ]),
      ),
    );
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [v]);
  return (
    <View style={{ flexDirection: "row", gap: 8, height: 20, alignItems: "flex-end" }}>
      {v.map((d, i) => (
        <Animated.View key={i} style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: C.primary, opacity: 0.85, transform: [{ translateY: d.interpolate({ inputRange: [0, 1], outputRange: [0, -9] }) }] }} />
      ))}
    </View>
  );
}

/**
 * A screen that's still loading: Splitty bobbing, bouncing dots and a line that changes, instead of a blank page or a
 * spinner. `message` replaces the rotating lines (an import: "Splitty is reading your file…"). With `error`, the
 * reason and a way to try again.
 */
export function Loading({ error, onRetry, message }: { error?: string | null; onRetry?: () => unknown; message?: string }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    if (error || message) return;
    const t = setInterval(() => setN((x) => x + 1), 2200);
    return () => clearInterval(t);
  }, [error, message]);
  return (
    <View style={[s.screen, { alignItems: "center", justifyContent: "center", gap: 14, padding: 24 }]}>
      {error ? (
        <>
          <Splitty mood="worried" size={110} />
          <Text style={[s.name, { textAlign: "center" }]}>Couldn't load this.</Text>
          <Text style={[s.meta, { textAlign: "center" }]}>{error}</Text>
          {onRetry && <Btn small kind="ghost" label="Try again" onPress={onRetry} />}
        </>
      ) : (
        <View accessible accessibilityRole="progressbar" accessibilityLabel={message ?? "Loading"} style={{ alignItems: "center", gap: 14 }}>
          <Splitty mood="glowing" size={120} />
          <Dots />
          <Text style={{ color: C.sub, fontWeight: "700", fontSize: 15, textAlign: "center" }}>{message ?? LINES[n % LINES.length]}</Text>
        </View>
      )}
    </View>
  );
}
