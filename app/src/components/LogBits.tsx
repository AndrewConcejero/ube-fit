import { useEffect, useRef } from "react";
import { Animated, Platform, Text, View, useWindowDimensions, type ViewStyle } from "react-native";
import { C, Splitty, Tappable, haptic, reducedMotion, s } from "../design/src";
import { useLog } from "../lib/log";

/** The round + that opens the log pop-up, over every tab. */
export function AddButton() {
  const log = useLog();
  const side = useWindowDimensions().width >= 768;
  const lift = Platform.OS === "web" ? ({ bottom: side ? 24 : "calc(84px + env(safe-area-inset-bottom))" } as unknown as ViewStyle) : { bottom: side ? 24 : 84 };
  return (
    <Tappable label="Log a workout" onPress={() => (haptic(), log.show())}
      style={[{ position: "absolute", right: 18, width: 66, height: 66, borderRadius: 33, backgroundColor: C.primary, borderBottomWidth: 5, borderBottomColor: C.primaryDark, alignItems: "center", justifyContent: "center", shadowColor: "#000", shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }, lift]}>
      <Text style={{ color: "#fff", fontSize: 36, fontWeight: "900", marginTop: -3 }}>+</Text>
    </Tappable>
  );
}

/** After a save: how it compares with last time, a PR, the weekly goal met. Fades after 7 seconds; Undo takes it back. */
export function SavedToast() {
  const { saved, setSaved, undo } = useLog();
  const v = useRef(new Animated.Value(0)).current;
  const side = useWindowDimensions().width >= 768;
  useEffect(() => {
    if (!saved) return;
    haptic(saved.pr || saved.week.justMet ? [10, 60, 10] : 12);
    v.setValue(reducedMotion() ? 1 : 0);
    Animated.spring(v, { toValue: 1, useNativeDriver: Platform.OS !== "web", friction: 6 }).start();
    const t = setTimeout(() => setSaved(null), saved.pr || saved.week.justMet ? 9000 : 7000);
    return () => clearTimeout(t);
  }, [saved]);
  if (!saved) return null;
  const big = saved.pr || saved.week.justMet;
  const lift = Platform.OS === "web" ? ({ bottom: side ? 100 : "calc(160px + env(safe-area-inset-bottom))" } as unknown as ViewStyle) : { bottom: side ? 100 : 160 };
  return (
    <Animated.View accessibilityLiveRegion="polite" style={[{ position: "absolute", left: 16, right: 16, alignItems: "center", opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [30, 0] }) }] }, lift]}>
      <View style={[s.row, { width: "100%", maxWidth: 520, backgroundColor: C.toast, borderRadius: 20, padding: 14, gap: 12 }]}>
        <Splitty mood="glowing" size={big ? 64 : 48} bump={saved.ids.length} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ color: "#fff", fontWeight: "900", fontSize: 16 }}>{saved.week.justMet ? "🎉 Weekly goal met!" : saved.line}</Text>
          <Text style={{ color: "#E4DEFA", fontWeight: "700" }}>{saved.exercise.emoji} {saved.exercise.name}: {saved.label}</Text>
          {saved.vs && <Text style={{ color: saved.up ? "#7BE8BE" : "#E4DEFA", fontWeight: "800" }}>{saved.up ? "▲ " : ""}{saved.vs}</Text>}
          {saved.week.justMet && saved.pr && <Text style={{ color: "#F2C766", fontWeight: "800" }}>And a new personal best 🏆</Text>}
          {saved.week.goal && !saved.week.justMet && <Text style={{ color: "#C9C0EE", fontSize: 13 }}>This week: {saved.week.done} of {saved.week.goal}</Text>}
        </View>
        <Tappable label="Undo" hitSlop={8} onPress={() => undo(saved)} style={{ paddingHorizontal: 10, paddingVertical: 8, borderRadius: 12, backgroundColor: "rgba(255,255,255,0.12)" }}>
          <Text style={{ color: "#fff", fontWeight: "900" }}>Undo</Text>
        </Tappable>
      </View>
    </Animated.View>
  );
}
