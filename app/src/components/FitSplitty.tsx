import { useEffect, useRef } from "react";
import { Animated, Easing, Platform, View, type ViewStyle } from "react-native";
import Svg, { Circle, Ellipse, G, Line, Path, Rect } from "react-native-svg";
import { Splitty, reducedMotion, type Mood } from "../design/src";

// Splitty's shape follows the weekly streak (server/src/week.ts, formOf):
//   weeks in a row  1 fresh (headband)  2 toned (arms)  4 buff (bigger arms)  8 jacked (dumbbell, wristbands)  12 legend (crown)
//   weeks missed    1 sad  2 crying  3 frail  4 skeleton  5 dusting  6+ ghost
// The art is the shared Splitty; the gear is drawn on top in the art's own 512 x 512 coordinates, with room around it for the arms.
export type Form = "plain" | "fresh" | "toned" | "buff" | "jacked" | "legend" | "sad" | "crying" | "frail" | "skeleton" | "dusting" | "ghost";

// the drawing area: the art sits at 0..512, with 120 spare on each side for flexing arms and 40 on top for the crown
const VB = { x: -150, y: -40, w: 830, h: 592 };
const INK = "#1C0450";
const BODY = "#A85EF9";
const RED = "#E5484D";
const GOLD = "#F4B400";

const ART: Record<Form, Mood> = { plain: "chill", fresh: "glowing", toned: "glowing", buff: "glowing", jacked: "glowing", legend: "glowing", sad: "sad", crying: "crying", frail: "wrecked", skeleton: "sad", dusting: "dusting", ghost: "ghost" };
const ARMS: Partial<Record<Form, number>> = { toned: 0.75, buff: 1.0, jacked: 1.2, legend: 1.32 };
const WIDEN: Partial<Record<Form, number>> = { buff: 1.04, jacked: 1.08, legend: 1.1, frail: 0.86, skeleton: 0.9 };
const LOOK: Partial<Record<Form, string>> = { frail: "grayscale(0.55) brightness(1.05)", skeleton: "grayscale(1) brightness(1.35) contrast(1.05)" };
const BUFF = new Set<Form>(["fresh", "toned", "buff", "jacked", "legend"]);

/** One flexing arm, on the left; the right one is the same, mirrored. `k` is how big the muscles are. */
function Arm({ k, band, ex = -78 }: { k: number; band?: string; /** where the elbow sits: further out shows more bicep, closer in fits small spaces */ ex?: number }) {
  // shoulder hidden behind the body at (90, 300); elbow out at (-78, 300); fist up above the elbow
  const ey = 300;
  const fy = 190 - 30 * k;
  return (
    <G stroke={INK} strokeWidth={9} strokeLinejoin="round">
      {/* forearm, up from the elbow */}
      <Rect x={ex - 26 * k} y={fy} width={52 * k} height={ey - fy + 26 * k} rx={26 * k} fill={BODY} />
      {/* upper arm, out from the body */}
      <Rect x={ex - 22 * k} y={ey - 30 * k} width={190} height={60 * k} rx={30 * k} fill={BODY} />
      {/* the bicep, bulging up between elbow and shoulder */}
      <Path d={`M${ex + 10},${ey - 18 * k} C${ex + 10},${ey - 130 * k} ${ex + 150 * k},${ey - 130 * k} ${ex + 160 * k},${ey - 20 * k} Z`} fill={BODY} />
      <Ellipse cx={ex + 62 * k} cy={ey - 80 * k} rx={26 * k} ry={10 * k} fill="#fff" opacity={0.45} stroke="none" transform={`rotate(-14 ${ex + 62 * k} ${ey - 80 * k})`} />
      {band && <Rect x={ex - 29 * k} y={fy + 26 * k} width={58 * k} height={24} rx={6} fill={band} />}
      <Circle cx={ex} cy={fy} r={34 * k} fill={BODY} />
      <Path d={`M${ex - 17 * k},${fy - 6} q${8.5 * k},${-10} ${17 * k},0 q${8.5 * k},${-10} ${17 * k},0`} fill="none" strokeWidth={5} />
    </G>
  );
}

function Dumbbell({ dx = 0 }: { dx?: number }) {
  return (
    <G stroke={INK} strokeWidth={7} strokeLinejoin="round">
      <Rect x={524 + dx} y={144} width={134} height={16} rx={6} fill="#6B7280" />
      <Rect x={514 + dx} y={100} width={28} height={104} rx={8} fill="#374151" />
      <Rect x={640 + dx} y={100} width={28} height={104} rx={8} fill="#374151" />
    </G>
  );
}

function Headband({ color }: { color: string }) {
  return (
    <G stroke={INK} strokeWidth={8} strokeLinejoin="round">
      <Path d="M400,190 L456,168 L450,204 Z" fill={color} />
      <Path d="M400,198 L452,232 L428,248 Z" fill={color} />
      <Path d="M120,190 C175,128 330,110 402,180 L404,212 C330,142 175,160 118,222 Z" fill={color} />
      <Path d="M119,206 C175,144 330,126 403,196" fill="none" stroke="#fff" strokeWidth={6} opacity={0.9} />
    </G>
  );
}

function Crown() {
  return (
    <G stroke={INK} strokeWidth={8} strokeLinejoin="round">
      <Path d="M226,82 L236,16 L266,52 L290,0 L314,52 L344,16 L354,82 Z" fill={GOLD} />
      <Circle cx={290} cy={64} r={9} fill={RED} strokeWidth={5} />
      <Circle cx={252} cy={68} r={6} fill="#4FD8A6" strokeWidth={4} />
      <Circle cx={328} cy={68} r={6} fill="#6DB6F7" strokeWidth={4} />
    </G>
  );
}

/** Over the sad art, washed out to bone: hollow eyes, a row of teeth, ribs showing. */
function Skull() {
  return (
    <G stroke={INK} strokeLinejoin="round">
      <Ellipse cx={200} cy={240} rx={36} ry={40} fill="#1E1B2E" strokeWidth={0} />
      <Ellipse cx={318} cy={222} rx={36} ry={40} fill="#1E1B2E" strokeWidth={0} />
      <Path d="M255,256 L271,256 L263,270 Z" fill="#1E1B2E" strokeWidth={3} />
      <Rect x={224} y={272} width={78} height={26} rx={7} fill="#F5F2EA" strokeWidth={5} />
      {[243, 263, 283].map((x) => <Line key={x} x1={x} y1={273} x2={x} y2={297} strokeWidth={4} />)}
      {[322, 350, 378].map((y, i) => (
        <G key={y}>
          <Path d={`M${36 + i * 4},${y} Q78,${y - 16} ${118 - i * 4},${y + 4}`} fill="none" strokeWidth={14} />
          <Path d={`M${36 + i * 4},${y} Q78,${y - 16} ${118 - i * 4},${y + 4}`} fill="none" stroke="#F5F2EA" strokeWidth={7} />
        </G>
      ))}
    </G>
  );
}

/**
 * Splitty in his weekly-streak shape. `size` is the height; it's a little wider than tall, for the arms.
 * `sweat`: the week is tight, so even buff Splitty breaks a sweat. `bump` hops him once.
 */
export function FitSplitty({ form, size = 120, animate = true, sweat, bump, tight }: { form: Form; size?: number; animate?: boolean; sweat?: boolean; bump?: number; /** elbows in close: for app icons and small spots */ tight?: boolean }) {
  const ex = tight ? -34 : -78;
  const w = (size * VB.w) / VB.h;
  const art = (size * 512) / VB.h;
  const k = ARMS[form];
  const big = form === "jacked" || form === "legend";
  const v = useRef(new Animated.Value(0)).current;
  const hop = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animate || reducedMotion()) return;
    const d = BUFF.has(form) ? 520 : form === "skeleton" ? 120 : form === "ghost" || form === "dusting" ? 2200 : 1400;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: d, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(v, { toValue: 0, duration: d, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
        ...(form === "skeleton" ? [Animated.delay(1600)] : []),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [form, animate, v]);
  useEffect(() => {
    if (!bump || reducedMotion()) return;
    hop.setValue(0);
    Animated.sequence([
      Animated.timing(hop, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
      Animated.spring(hop, { toValue: 0, friction: 4, useNativeDriver: Platform.OS !== "web" }),
    ]).start();
  }, [bump, hop]);

  const amp = (BUFF.has(form) ? (big ? 7 : 5) : 3) * (size / 120);
  const move =
    form === "skeleton"
      ? [{ rotate: v.interpolate({ inputRange: [0, 0.5, 1], outputRange: ["0deg", "-3deg", "3deg"] }) }]
      : [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, -amp] }) }];
  const look = LOOK[form];
  const overlay = (children: React.ReactNode) => (
    <Svg width={w} height={size} viewBox={`${VB.x} ${VB.y} ${VB.w} ${VB.h}`} style={{ position: "absolute", left: 0, top: 0 }} pointerEvents="none">
      {children}
    </Svg>
  );

  return (
    <Animated.View accessibilityLabel={`Splitty, ${form}`} style={{ width: w, height: size, transform: [...move, { translateY: hop.interpolate({ inputRange: [0, 1], outputRange: [0, -size * 0.18] }) }] }}>
      {/* behind: arms and dumbbell, so they come out from behind the body */}
      {k !== undefined &&
        overlay(
          <>
            <Arm k={k} ex={ex} band={big ? (form === "legend" ? GOLD : RED) : undefined} />
            {big && <Dumbbell dx={-(ex + 78)} />}
            <G transform="translate(512,0) scale(-1,1)">
              <Arm k={k} ex={ex} band={big ? (form === "legend" ? GOLD : RED) : undefined} />
            </G>
          </>,
        )}
      <View
        style={[
          { position: "absolute", left: ((-VB.x) / VB.w) * w, top: ((-VB.y) / VB.h) * size, width: art, height: art, transform: [{ scaleX: WIDEN[form] ?? 1 }] },
          look ? ({ filter: look } as unknown as ViewStyle) : null,
          form === "ghost" ? { opacity: 0.9 } : null,
        ]}
      >
        <Splitty mood={ART[form]} size={art} animate={false} />
      </View>
      {/* in front: headband, crown, the skull's features */}
      {(BUFF.has(form) || form === "skeleton" || sweat) &&
        overlay(
          <>
            {BUFF.has(form) && <Headband color={form === "legend" ? GOLD : RED} />}
            {form === "legend" && <Crown />}
            {form === "skeleton" && <Skull />}
            {sweat && <Path d="M452,92 C452,92 432,122 432,136 a20,20 0 0,0 40,0 C472,122 452,92 452,92 Z" fill="#6DB6F7" stroke={INK} strokeWidth={6} />}
          </>,
        )}
    </Animated.View>
  );
}

export const FORM_LABEL: Record<Form, string> = {
  plain: "", fresh: "Warmed up", toned: "Toned", buff: "Buff", jacked: "Jacked", legend: "Legend",
  sad: "Missing you", crying: "Out of shape", frail: "Frail", skeleton: "Skin and bones", dusting: "Crumbling", ghost: "Ghost of gains past",
};
export const ALL_FORMS: Form[] = ["fresh", "toned", "buff", "jacked", "legend", "sad", "crying", "frail", "skeleton", "dusting", "ghost"];
