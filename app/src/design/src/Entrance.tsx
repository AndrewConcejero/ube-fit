import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, Text, View } from "react-native";
import type { Mood } from "./moods";
import { Splitty } from "./Splitty";
import { C, haptic, reducedMotion } from "./ui";

const native = Platform.OS !== "web";
const SPARKS = ["⭐", "✨", "🌟", "💜", "✨", "⭐", "🌟", "✨", "💛", "⭐", "✨", "🌟", "💜", "✨"];

/** The big sparkle when Splitty lands: a ring that flashes outward, and stars thrown in every direction. */
function Sparkle({ radius }: { radius: number }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    Animated.timing(v, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: native }).start();
  }, [v]);
  const ring = radius * 1.5;
  return (
    <View pointerEvents="none" style={{ position: "absolute", left: "50%", top: "50%" }}>
      <Animated.View
        style={{
          position: "absolute", left: -ring / 2, top: -ring / 2, width: ring, height: ring, borderRadius: ring / 2, borderWidth: 6, borderColor: C.gold,
          opacity: v.interpolate({ inputRange: [0, 0.1, 0.7, 1], outputRange: [0, 0.9, 0.25, 0] }),
          transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1.25] }) }],
        }}
      />
      {SPARKS.map((star, i) => {
        const angle = (i / SPARKS.length) * 2 * Math.PI;
        const reach = radius * (i % 2 ? 0.8 : 1.15);
        return (
          <Animated.Text
            key={i}
            style={{
              position: "absolute", left: -16, top: -16, width: 32, textAlign: "center", fontSize: i % 2 ? 20 : 28,
              opacity: v.interpolate({ inputRange: [0, 0.1, 0.75, 1], outputRange: [0, 1, 1, 0] }),
              transform: [
                { translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.cos(angle) * reach] }) },
                { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, Math.sin(angle) * reach] }) },
                { scale: v.interpolate({ inputRange: [0, 0.35, 1], outputRange: [0.2, 1.4, 0.8] }) },
                { rotate: v.interpolate({ inputRange: [0, 1], outputRange: ["0deg", i % 2 ? "160deg" : "-160deg"] }) },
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

/**
 * Splitty's entrance, laid over a whole screen: he peeks over the bottom edge here and there, shuffles along it,
 * jumps and falls short twice, then finally leaps to centre stage in a burst of stars and says hello.
 * Tap anywhere to skip. Calls `onDone` when it's over; people who ask for reduced motion never see it.
 */
export function SplittyEntrance({ line, onDone }: { line: string; onDone: () => void }) {
  const [box, setBox] = useState<{ w: number; h: number } | null>(null);
  const [mood, setMood] = useState<Mood>("hopeful");
  const [landed, setLanded] = useState(false);
  const [x] = useState(() => new Animated.Value(0));
  const [y] = useState(() => new Animated.Value(0));
  const [tilt] = useState(() => new Animated.Value(0));
  const [spin] = useState(() => new Animated.Value(0));
  const [squash] = useState(() => new Animated.Value(0));
  const [hello] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(1));
  const done = useRef(onDone);
  useEffect(() => {
    done.current = onDone;
  });
  const still = reducedMotion();

  const w = box?.w ?? 0;
  const h = box?.h ?? 0;
  const size = Math.round(Math.max(120, Math.min(200, w * 0.46)));

  useEffect(() => {
    if (still) return done.current();
    if (!w || !h) return;
    let alive = true;
    const hidden = h / 2 + size * 0.6; // wholly under the bottom edge
    const peek = hidden - size * 0.52; // eyes over the edge
    const side = Math.min(w * 0.27, 260);
    const go = (v: Animated.Value, toValue: number, duration: number, easing: (n: number) => number = Easing.out(Easing.quad)) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: native });
    const play = (a: Animated.CompositeAnimation) => new Promise<void>((res, rej) => a.start(() => (alive ? res() : rej(new Error("left")))));
    const wait = (ms: number) => new Promise<void>((res, rej) => setTimeout(() => (alive ? res() : rej(new Error("left"))), ms));
    const pop = Easing.out(Easing.back(1.8));

    (async () => {
      // 1. a head pops up on the left, has a look around, and ducks
      x.setValue(-side);
      y.setValue(hidden);
      await wait(250);
      await play(go(y, peek, 300, pop));
      await play(Animated.sequence([go(tilt, -1, 140), go(tilt, 1, 220), go(tilt, 0, 140)]));
      await play(go(y, hidden, 180, Easing.in(Easing.quad)));
      // 2. ...and again on the right, shyer this time
      x.setValue(side);
      await wait(200);
      await play(go(y, peek + size * 0.14, 260, pop));
      await wait(300);
      await play(go(y, hidden, 160, Easing.in(Easing.quad)));
      // 3. shuffles along the bottom, looking for a way up
      setMood("worried");
      x.setValue(side * 1.1);
      const steps = 6;
      await play(go(y, peek, 200, pop));
      await play(
        Animated.parallel([
          go(x, -side * 0.45, steps * 170, Easing.linear),
          Animated.sequence(Array.from({ length: steps }, (_, i) => Animated.parallel([go(y, i % 2 ? peek : peek + size * 0.09, 170, Easing.inOut(Easing.quad)), go(tilt, i % 2 ? 0.7 : -0.7, 170, Easing.inOut(Easing.quad))]))),
        ]),
      );
      // 4. two jumps that don't make it
      setMood("sweating");
      await play(go(tilt, 0, 80));
      await play(Animated.sequence([go(y, peek - size * 0.35, 210), go(y, peek, 190, Easing.in(Easing.quad))]));
      await play(Animated.sequence([go(y, peek - size * 0.62, 250), go(y, peek + size * 0.1, 230, Easing.in(Easing.quad))]));
      // 5. a deep crouch, and the big one
      await play(Animated.parallel([go(y, peek + size * 0.2, 220), go(squash, 1, 220)]));
      await wait(140);
      setMood("glowing");
      await play(
        Animated.parallel([
          go(squash, 0, 160),
          go(x, 0, 560, Easing.out(Easing.cubic)),
          go(y, 0, 560, Easing.out(Easing.back(1.4))),
          go(spin, 1, 560, Easing.out(Easing.cubic)),
        ]),
      );
      // 6. centre stage
      setLanded(true);
      haptic([14, 50, 24]);
      await play(Animated.sequence([go(squash, 0.7, 90), Animated.spring(squash, { toValue: 0, friction: 3, tension: 160, useNativeDriver: native })]));
      await play(Animated.spring(hello, { toValue: 1, friction: 5, tension: 120, useNativeDriver: native }));
      await wait(1100);
      await play(go(fade, 0, 260));
      done.current();
    })().catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [w, h, size, still, x, y, tilt, spin, squash, hello, fade]);

  if (still) return null;
  return (
    <Animated.View
      onLayout={(e) => setBox({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: C.bg, overflow: "hidden", opacity: fade, zIndex: 30 }}
    >
      <Pressable accessibilityRole="button" accessibilityLabel="Skip Splitty's entrance" onPress={() => done.current()} style={{ flex: 1 }}>
        {box && (
          <>
            <Animated.View
              style={{
                position: "absolute", left: w / 2 - size / 2, top: h / 2 - size / 2 - 30, width: size, height: size,
                transform: [
                  { translateX: x },
                  { translateY: y },
                  { rotate: tilt.interpolate({ inputRange: [-1, 1], outputRange: ["-10deg", "10deg"] }) },
                  { rotate: spin.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "360deg"] }) },
                  { scaleX: squash.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] }) },
                  { scaleY: squash.interpolate({ inputRange: [0, 1], outputRange: [1, 0.84] }) },
                ],
              }}
            >
              <Splitty mood={mood} size={size} animate={landed} />
              {landed && <Sparkle radius={size * 1.05} />}
            </Animated.View>
            <Animated.Text
              style={{
                position: "absolute", left: 16, right: 16, top: h / 2 + size / 2 - 10, textAlign: "center", fontSize: 28, fontWeight: "900", color: C.ink,
                opacity: hello,
                transform: [{ scale: hello.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) }],
              }}
            >
              {line}
            </Animated.Text>
            <Text style={{ position: "absolute", left: 0, right: 0, top: 28, textAlign: "center", color: C.faint, fontWeight: "700", fontSize: 13, opacity: landed ? 0 : 1 }}>Tap to skip</Text>
          </>
        )}
      </Pressable>
    </Animated.View>
  );
}
