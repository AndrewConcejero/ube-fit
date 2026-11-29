import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Image, Platform } from "react-native";
import Svg, { Circle, G } from "react-native-svg";
import type { Mood, PokeStyle } from "./moods";
import { reducedMotion } from "./ui";

export type Scene = "logo" | "receipt" | "together" | "qr" | "traveler" | "dessert" | "planner" | "deadpan" | "savings" | "invest";

/**
 * Splitty the ube, hugging a golden crescent. Shiny and bouncy when you're square, then visibly decays the longer you owe:
 * a raised eyebrow, nerves, sweat, tears, bruises, and a bandage, turning to dust, and finally a ghost.
 * With a `look`, Splitty dresses up for a poke style instead; a `scene` is Splitty doing something, for the logo, tour, and empty screens.
 */
const MOOD_ART: Record<Mood, number> = {
  glowing: require("../assets/splitty/glowing.webp"),
  chill: require("../assets/splitty/chill.webp"),
  hopeful: require("../assets/splitty/hopeful.webp"),
  raised: require("../assets/splitty/raised.webp"),
  worried: require("../assets/splitty/worried.webp"),
  sweating: require("../assets/splitty/sweating.webp"),
  sad: require("../assets/splitty/sad.webp"),
  crying: require("../assets/splitty/crying.webp"),
  wrecked: require("../assets/splitty/wrecked.webp"),
  dusting: require("../assets/splitty/dusting.webp"),
  ghost: require("../assets/splitty/ghost.webp"),
};
const LOOK_ART: Record<PokeStyle, number> = {
  gentle: require("../assets/splitty/look-gentle.webp"),
  regular: require("../assets/splitty/look-regular.webp"),
  bored: require("../assets/splitty/look-bored.webp"),
  business: require("../assets/splitty/look-business.webp"),
  sad: require("../assets/splitty/look-sad.webp"),
  gangster: require("../assets/splitty/look-gangster.webp"),
};
const SCENE_ART: Record<Scene, number> = {
  logo: require("../assets/splitty/logo.webp"),
  receipt: require("../assets/splitty/scene-receipt.webp"),
  together: require("../assets/splitty/scene-together.webp"),
  qr: require("../assets/splitty/scene-qr.webp"),
  traveler: require("../assets/splitty/scene-traveler.webp"),
  dessert: require("../assets/splitty/scene-dessert.webp"),
  planner: require("../assets/splitty/scene-planner.webp"),
  savings: require("../assets/splitty/scene-savings.webp"),
  invest: require("../assets/splitty/scene-invest.webp"),
  deadpan: require("../assets/splitty/scene-deadpan.webp"),
};

const native = Platform.OS !== "web";

function useMoodMotion(mood: Mood, animate: boolean) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!animate) return;
    const speed: Record<Mood, number> = { glowing: 450, chill: 1400, hopeful: 1100, raised: 1500, worried: 140, sweating: 90, sad: 2200, crying: 700, wrecked: 90, dusting: 2000, ghost: 2400 };
    const d = speed[mood];
    const ease = Easing.inOut(Easing.quad);
    const shaky = mood === "worried" || mood === "sweating";
    const loop =
      mood === "wrecked"
        ? Animated.loop(
            Animated.sequence([
              Animated.timing(v, { toValue: 1, duration: d, useNativeDriver: native }),
              Animated.timing(v, { toValue: -1, duration: d, useNativeDriver: native }),
              Animated.timing(v, { toValue: 0, duration: d, useNativeDriver: native }),
              Animated.delay(1800),
            ]),
          )
        : Animated.loop(
            Animated.sequence([
              Animated.timing(v, { toValue: 1, duration: d, easing: ease, useNativeDriver: native }),
              Animated.timing(v, { toValue: shaky ? -1 : 0, duration: d, easing: ease, useNativeDriver: native }),
              ...(shaky
                ? [Animated.timing(v, { toValue: 0, duration: d, useNativeDriver: native }), Animated.delay(900)]
                : []),
            ]),
          );
    loop.start();
    return () => loop.stop();
  }, [mood, animate, v]);

  const transform =
    mood === "glowing"
      ? [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -14] }) }, { scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }]
      : mood === "worried" || mood === "sweating" || mood === "wrecked"
        ? [{ rotate: v.interpolate({ inputRange: [-1, 1], outputRange: [mood === "wrecked" ? "-3deg" : "-6deg", mood === "wrecked" ? "3deg" : "6deg"] }) }]
        : mood === "sad" || mood === "crying"
          ? [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, 6] }) }]
          : [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, mood === "ghost" ? -12 : -5] }) }];
  const opacity = mood === "ghost" ? v.interpolate({ inputRange: [0, 1], outputRange: [0.85, 0.55] }) : 1;
  return { transform, opacity };
}

/** A one-off hop and stretch each time `bump` changes: Splitty noticing that something just happened. */
function useBump(bump: number | undefined, size: number) {
  const [v] = useState(() => new Animated.Value(0));
  const seen = useRef(bump);
  useEffect(() => {
    if (bump === seen.current) return;
    seen.current = bump;
    if (reducedMotion()) return;
    v.setValue(0);
    Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 130, easing: Easing.out(Easing.quad), useNativeDriver: native }),
      Animated.spring(v, { toValue: 0, friction: 3, tension: 150, useNativeDriver: native }),
    ]).start();
  }, [bump, v]);
  return [
    { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.14] }) },
    { scaleX: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.92] }) },
    { scaleY: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.12] }) },
  ];
}

/** Which mood's movement each poke style borrows. */
const LOOK_MOTION: Record<PokeStyle, Mood> = {
  gentle: "glowing",
  regular: "hopeful",
  bored: "chill",
  business: "chill",
  sad: "crying",
  gangster: "chill",
};

/** The Splitty ladder, for the info panel on Home. Same day ranges as MOODS in server/src/mascot.ts. */
export const SPLITTY_STAGES: { mood: Mood; label: string; days: string }[] = [
  { mood: "glowing", label: "All square", days: "owe nobody" },
  { mood: "chill", label: "Chill", days: "0–2 days" },
  { mood: "hopeful", label: "Hopeful", days: "3–6 days" },
  { mood: "raised", label: "Eyebrow up", days: "7–9 days" },
  { mood: "worried", label: "Worried", days: "10–13 days" },
  { mood: "sweating", label: "Sweating", days: "14–20 days" },
  { mood: "sad", label: "Sad", days: "21–27 days" },
  { mood: "crying", label: "Crying", days: "28–36 days" },
  { mood: "wrecked", label: "Bruised", days: "37–46 days" },
  { mood: "dusting", label: "Turning to dust", days: "47–59 days" },
  { mood: "ghost", label: "Ghost", days: "60+ days" },
];

// x, y, radius of the flecks blowing off a Splitty that's turning to dust
const DUST: number[][] = [[156, 52, 3], [166, 78, 4], [176, 60, 3], [172, 104, 3], [184, 88, 3], [162, 128, 3], [180, 122, 2.5], [170, 150, 3]];

/** Flecks drifting off to the right, on a loop. */
function DustDrift({ size }: { size: number }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 2600, easing: Easing.linear, useNativeDriver: native }));
    loop.start();
    return () => loop.stop();
  }, [v]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        width: size,
        height: size,
        opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.9, 0] }),
        transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [0, size * 0.24] }) }, { translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.12] }) }],
      }}
    >
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <G fill="#8F868C">
          {DUST.map(([x, y, r], i) => (
            <Circle key={i} cx={x} cy={y} r={r} />
          ))}
        </G>
      </Svg>
    </Animated.View>
  );
}

/** A fully animated clip, with the still picture showing until it has loaded. */
function Clip({ uri, zoom, size, still }: { uri: string; zoom: number; size: number; still: number }) {
  const [ready, setReady] = useState(false);
  const big = size * zoom;
  const offset = (size - big) / 2;
  return (
    <>
      {!ready && <Image source={still} style={{ width: size, height: size }} resizeMode="contain" />}
      <Image source={{ uri }} onLoad={() => setReady(true)} style={{ position: "absolute", left: offset, top: offset, width: big, height: big, opacity: ready ? 1 : 0 }} resizeMode="contain" />
    </>
  );
}

/** Real animation for the moods that have it. Web only for now, and only where Splitty is shown big. */
const MOOD_CLIPS: Partial<Record<Mood, { uri: string; zoom: number }>> = {
  crying: { uri: "/clips/crying.webp", zoom: 1.12 },
  dusting: { uri: "/clips/dusting.webp", zoom: 1.12 },
};

export function Splitty({ mood = "chill", look, scene, celebrate, size = 180, animate = true, bump }: { mood?: Mood; look?: PokeStyle; scene?: Scene; celebrate?: boolean; size?: number; animate?: boolean; /** change this number to make Splitty hop once */ bump?: number }) {
  const canPlay = Platform.OS === "web" && animate && !reducedMotion();
  const clip = canPlay && !scene && !look && !celebrate && size >= 100 ? MOOD_CLIPS[mood] : undefined;
  // plays once, so each celebration needs its own address or the browser shows the finished one
  const [paidUri] = useState(() => `/clips/paid.webp?play=${Date.now()}`);
  const moving = scene ? "chill" : look ? LOOK_MOTION[look] : mood;
  const motion = useMoodMotion(moving, animate && !clip && !celebrate);
  const still = scene ? SCENE_ART[scene] : look ? LOOK_ART[look] : MOOD_ART[celebrate ? "glowing" : mood];
  const hop = useBump(bump, size);
  return (
    <Animated.View style={{ width: size, height: size, transform: hop }}>
    <Animated.View style={{ width: size, height: size, ...motion }}>
      {celebrate && canPlay ? (
        <Clip uri={paidUri} zoom={1} size={size} still={MOOD_ART.sad} />
      ) : clip ? (
        <Clip uri={clip.uri} zoom={clip.zoom} size={size} still={still} />
      ) : (
        <Image source={still} style={{ width: size, height: size }} resizeMode="contain" />
      )}
      {!scene && !look && !clip && mood === "dusting" && animate && <DustDrift size={size} />}
    </Animated.View>
    </Animated.View>
  );
}
