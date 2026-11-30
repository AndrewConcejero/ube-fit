import { useEffect, useRef, useState, type ReactNode } from "react";
// Same moving bits as Ube Split (components/Flair.tsx there). Candidates for ube-design once both apps settle.
import { Animated, Easing, Platform, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { C, reducedMotion } from "../design/src";

const native = Platform.OS !== "web";

/** A red "do me" mark on a checklist line that pulses until it turns into a green tick. */
export function TodoMark({ done }: { done: boolean }) {
  const [v] = useState(() => new Animated.Value(0));
  const wasDone = useRef(done);
  useEffect(() => {
    if (reducedMotion()) return;
    if (done) {
      // the moment it gets ticked: a big pop back into place
      if (!wasDone.current) {
        v.setValue(3);
        Animated.spring(v, { toValue: 0, friction: 3, useNativeDriver: native }).start();
      }
      wasDone.current = true;
      return;
    }
    wasDone.current = false;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(v, { toValue: 0, duration: 420, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.delay(900),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [done, v]);
  return (
    <Animated.View
      style={{
        width: 26,
        height: 26,
        borderRadius: 13,
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: done ? C.owedFill : C.oweFill,
        transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] }) }],
      }}
    >
      <Text style={{ color: "#fff", fontWeight: "900", fontSize: 15 }}>{done ? "✓" : "!"}</Text>
    </Animated.View>
  );
}

/** The streak: a flame that won't sit still, and a number that counts up to where you are. */
export function StreakChip({ count, unit = "on-time" }: { count: number; unit?: string }) {
  const lit = count > 0;
  const color = lit ? "#E8590C" : C.faint;
  const [flame] = useState(() => new Animated.Value(0));
  const [pop] = useState(() => new Animated.Value(1));
  const [ticked, setTicked] = useState(0);

  useEffect(() => {
    if (reducedMotion()) return;
    const d = lit ? 260 : 900;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(flame, { toValue: 1, duration: d, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
        Animated.timing(flame, { toValue: -1, duration: d, easing: Easing.inOut(Easing.quad), useNativeDriver: native }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [lit, flame]);

  useEffect(() => {
    if (count === 0 || reducedMotion()) return;
    let n = 0;
    const step = Math.max(1, Math.ceil(count / 12));
    const t = setInterval(() => {
      n = Math.min(count, n + step);
      setTicked(n);
      if (n === count) {
        clearInterval(t);
        pop.setValue(1.35);
        Animated.spring(pop, { toValue: 1, friction: 4, useNativeDriver: native }).start();
      }
    }, 55);
    return () => clearInterval(t);
  }, [count, pop]);

  const shown = reducedMotion() ? count : Math.min(ticked, count);
  const swing = lit ? 8 : 4;
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 3, backgroundColor: color + "1A", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
      <Animated.View
        style={{
          transform: [
            { rotate: flame.interpolate({ inputRange: [-1, 1], outputRange: [`-${swing}deg`, `${swing}deg`] }) },
            { scale: flame.interpolate({ inputRange: [-1, 0, 1], outputRange: [1, lit ? 1.2 : 1.06, 1] }) },
          ],
        }}
      >
        <Text style={{ fontSize: 12 }}>🔥</Text>
      </Animated.View>
      <Animated.Text style={{ color, fontWeight: "700", fontSize: 12, transform: [{ scale: pop }] }}>{lit ? `${shown} ${unit}` : "Start a streak"}</Animated.Text>
    </View>
  );
}

/** An emoji that arcs from one spot on screen to another, then is gone: the thing you just logged, on its way to Splitty. */
export function FlyTo({ emoji, from, to, onLand }: { emoji: string; from: { x: number; y: number }; to: { x: number; y: number }; onLand: () => void }) {
  const [v] = useState(() => new Animated.Value(0));
  const land = useRef(onLand);
  land.current = onLand;
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 560, easing: Easing.inOut(Easing.quad), useNativeDriver: native }).start(() => land.current());
  }, [v]);
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  return (
    <Animated.Text
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{
        position: "absolute", left: from.x - 20, top: from.y - 20, width: 40, height: 40, lineHeight: 40, textAlign: "center", fontSize: 28, zIndex: 20,
        opacity: v.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
        transform: [
          { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, dx] }) },
          // up and over, not a straight line
          { translateY: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, dy / 2 - 70, dy] }) },
          { scale: v.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.6, 1.5, 0.6] }) },
          { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", dx < 0 ? "-200deg" : "200deg"] }) },
        ],
      }}
    >
      {emoji}
    </Animated.Text>
  );
}

/** A soft tint that fades away behind something brand new, so the eye finds it. */
export function FreshGlow() {
  const [v] = useState(() => new Animated.Value(reducedMotion() ? 0 : 1));
  useEffect(() => {
    Animated.timing(v, { toValue: 0, duration: 1600, delay: 500, easing: Easing.out(Easing.quad), useNativeDriver: native }).start();
  }, [v]);
  return <Animated.View pointerEvents="none" style={{ position: "absolute", left: -8, right: -8, top: 2, bottom: 2, borderRadius: 14, backgroundColor: C.soft, opacity: v }} />;
}

/** Springs into place when it appears. Give it a new `key` to play again. */
export function PopIn({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const [v] = useState(() => new Animated.Value(reducedMotion() ? 1 : 0));
  useEffect(() => {
    Animated.spring(v, { toValue: 1, friction: 6, tension: 90, useNativeDriver: native }).start();
  }, [v]);
  return <Animated.View style={[style, { opacity: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: [0, 1, 1] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.75, 1] }) }] }]}>{children}</Animated.View>;
}

const TAIL: Record<"left" | "right" | "top", ViewStyle> = {
  left: { left: -11, top: "50%", marginTop: -10, borderLeftWidth: 2, borderBottomWidth: 2 },
  right: { right: -11, top: "50%", marginTop: -10, borderRightWidth: 2, borderTopWidth: 2 },
  top: { top: -11, left: "50%", marginLeft: -10, borderLeftWidth: 2, borderTopWidth: 2 },
};

/** A speech bubble, for Splitty saying something out loud. */
export function Bubble({ tail, children, style }: { tail: "left" | "right" | "top"; children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[{ backgroundColor: C.card, borderRadius: 24, borderWidth: 2, borderColor: C.line }, style]}>
      <View style={[{ position: "absolute", width: 20, height: 20, backgroundColor: C.card, borderColor: C.line, transform: [{ rotate: "45deg" }] }, TAIL[tail]]} />
      {children}
    </View>
  );
}

const STARS = ["⭐", "✨", "🌟", "✨", "⭐", "🌟", "✨", "⭐", "🌟", "✨"];

/** One quick burst of stars from the middle of whatever it's laid over. */
export function StarBurst({ radius }: { radius: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 1000, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [v]);
  if (reducedMotion()) return null;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: "50%", top: "50%" }}>
      {STARS.map((star, i) => {
        const angle = (i / STARS.length) * 2 * Math.PI;
        const reach = radius * (i % 2 ? 0.75 : 1);
        return (
          <Animated.Text
            key={i}
            style={{
              position: "absolute",
              left: -12,
              top: -12,
              fontSize: i % 2 ? 18 : 24,
              opacity: v.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * reach] }) },
                { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * reach] }) },
                { scale: v.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.2, 1.3, 0.7] }) },
                { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", i % 2 ? "120deg" : "-120deg"] }) },
              ],
            }}
          >
            {star}
          </Animated.Text>
        );
      })}
    </View>
  );
}

const CONFETTI = ["🎉", "💜", "✨", "🍦", "🎊", "⭐", "💸", "🎉", "💜", "✨", "🎊", "🍦"];

/** Confetti that rains down once over whatever it's laid on. */
export function ConfettiRain({ height }: { height: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 2600, easing: Easing.in(Easing.quad), useNativeDriver: native }).start();
  }, [v]);
  if (reducedMotion()) return null;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, height, overflow: "hidden" }}>
      {CONFETTI.map((c, i) => {
        const left = `${(i * 83) % 100}%` as const;
        const start = -40 - ((i * 37) % 120);
        return (
          <Animated.Text
            key={i}
            style={{
              position: "absolute",
              left,
              top: 0,
              fontSize: 18 + ((i * 7) % 12),
              opacity: v.interpolate({ inputRange: [0, 0.85, 1], outputRange: [1, 1, 0] }),
              transform: [
                { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [start, height + 40] }) },
                { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${i % 2 ? 360 : -300}deg`] }) },
              ],
            }}
          >
            {c}
          </Animated.Text>
        );
      })}
    </View>
  );
}

const DAY_LETTER = ["S", "M", "T", "W", "T", "F", "S"];
/** The last seven days as dots: a flame for a logged day, a snowflake for one Splitty covered, a ring for today. */
export function WeekStrip({ week }: { week: { date: string; state: "logged" | "covered" | "missed" | "open" }[] }) {
  return (
    <View accessibilityRole="image" accessibilityLabel={`This week: ${week.filter((d) => d.state === "logged").length} of 7 days logged${week.some((d) => d.state === "covered") ? ", one covered by Splitty" : ""}`} style={{ flexDirection: "row", gap: 6 }}>
      {week.map((d) => {
        const lit = d.state === "logged";
        const ice = d.state === "covered";
        return (
          <View key={d.date} style={{ flex: 1, alignItems: "center", gap: 3 }}>
            <Text style={{ fontSize: 11, fontWeight: "800", color: C.faint }}>{DAY_LETTER[new Date(`${d.date}T12:00:00`).getDay()]}</Text>
            <View style={{ width: 30, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center", backgroundColor: lit ? C.goldSoft : ice ? C.tint : "transparent", borderWidth: 2, borderColor: lit ? C.gold : ice ? C.softLine : d.state === "open" ? C.link : C.line, borderStyle: d.state === "open" ? "dashed" : "solid" }}>
              <Text style={{ fontSize: 14 }}>{lit ? "🔥" : ice ? "❄️" : ""}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
