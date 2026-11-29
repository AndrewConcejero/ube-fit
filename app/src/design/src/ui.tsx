import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator, Animated, Appearance, Easing, Modal as RNModal, Platform, Pressable, ScrollView, StyleSheet, Text, View,
  type AccessibilityRole, type Insets, type ModalProps, type PressableProps, type StyleProp, type TextStyle, type ViewStyle, useWindowDimensions } from "react-native";
import type { Mood } from "./moods";
import { useBackToClose } from "./back";
import { DISPLAY_FONT } from "./fonts";

// ---- theme ----
// Light or dark is decided once, when the app starts: the person's choice on this device if they made one, else the
// device's own setting. Every style reads `C` as plain values, so changing the theme reloads the page (setThemePref).
export type ThemePref = "system" | "light" | "dark";
const THEME_KEY = "ube.theme";
function readPref(): ThemePref {
  try {
    const v = typeof localStorage !== "undefined" ? localStorage.getItem(THEME_KEY) : null;
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}
const systemDark = () => {
  try {
    return Platform.OS === "web" ? typeof matchMedia === "function" && matchMedia("(prefers-color-scheme: dark)").matches : Appearance.getColorScheme() === "dark";
  } catch {
    return false;
  }
};
export const themePref: ThemePref = readPref();
export const isDark = themePref === "dark" || (themePref === "system" && systemDark());

/** Saves the choice on this device and restarts the app in it (web). */
export function setThemePref(pref: ThemePref) {
  try {
    if (pref === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, pref);
  } catch {}
  if (Platform.OS === "web" && typeof location !== "undefined") location.reload();
}

// Text colors meet WCAG AA contrast (4.5:1) on cards; `faint` is only for hints and placeholders.
// `primary`, `oweFill`, `owedFill` and `toast` are fills that carry white text. `link`, `owe`, `owed` and `goldText`
// are for text and thin lines on a card, so in the dark they are lighter than their fills.
const LIGHT = {
  bg: "#F6F3FF",
  card: "#FFFFFF",
  ink: "#1E1B2E",
  sub: "#5F5A7A",
  faint: "#736D90",
  line: "#E7E2F7",
  primary: "#6D3BD6",
  primaryDark: "#4E24A8",
  link: "#6D3BD6",
  soft: "#EEEAFB", // quiet buttons, pills, the selected tab
  softLine: "#D8D1F3",
  tint: "#F2EEFF", // speech bubbles and highlighted panels
  mute: "#EEECF4", // switched-off things
  owe: "#C93338",
  oweDark: "#962226",
  oweFill: "#C93338",
  owed: "#0B7F56",
  owedDark: "#075C3E",
  owedFill: "#0B7F56",
  gold: "#F4B400",
  goldDark: "#C48A00",
  goldText: "#8A5A00",
  goldSoft: "#FFF4D6",
  goldSoftLine: "#F0D999",
  toast: "#1E1B2E",
  outline: "#2B1B4F", // the dark edge round a drawn line
  ghost: "#BDB6D6", // last month, running alongside
  invest: "#1E7FD6",
  veil: "rgba(20, 15, 40, 0.35)",
};
const DARK: typeof LIGHT = {
  bg: "#13101D",
  card: "#1D192C",
  ink: "#F2EFFA",
  sub: "#B5AFCF",
  faint: "#948DB2",
  line: "#342D4F",
  primary: "#7C4DEB",
  primaryDark: "#5630B5",
  link: "#BBA5FF",
  soft: "#2C2549",
  softLine: "#3D3465",
  tint: "#262040",
  mute: "#262336",
  owe: "#FF8A8E",
  oweDark: "#962226",
  oweFill: "#C93338",
  owed: "#4FD8A6",
  owedDark: "#075C3E",
  owedFill: "#0B7F56",
  gold: "#F4B400",
  goldDark: "#C48A00",
  goldText: "#F2C766",
  goldSoft: "#3A2F14",
  goldSoftLine: "#574720",
  toast: "#3A3260",
  outline: "#0B0912",
  ghost: "#5C557E",
  invest: "#6DB6F7",
  veil: "rgba(0, 0, 0, 0.6)",
};
export const C = isDark ? DARK : LIGHT;

/** Same mood -> color tag everywhere, so a glance at a row tells you how late it is. */
export const MOOD_COLOR: Record<Mood, string> = isDark
  ? { glowing: "#4FD8A6", chill: "#4FD8A6", hopeful: "#A99CFF", raised: "#BBA5FF", worried: "#F2B45A", sweating: "#F59A52", sad: "#FF8A8E", crying: "#FF85A0", wrecked: "#E89478", dusting: "#C9B49C", ghost: "#A9B2D0" }
  : { glowing: "#0B7F56", chill: "#0B7F56", hopeful: "#5B4BD6", raised: "#7A4FC9", worried: "#9A5B00", sweating: "#B0560A", sad: "#C93338", crying: "#B42B4A", wrecked: "#8E3B22", dusting: "#75604A", ghost: "#5E6785" };

/**
 * Anything tappable that isn't a Btn: cards, chips, tabs, radio rows.
 * Gives it a role for screen readers, and on web a pointer cursor, hover tint, and keyboard focus ring
 * (see webStyles.ts). Pressed state dims slightly on every platform.
 */
export function Tappable({
  style,
  role = "button",
  label,
  selected,
  disabled,
  children,
  ...rest
}: Omit<PressableProps, "style" | "children"> & {
  style?: StyleProp<ViewStyle> | ((s: { pressed: boolean }) => StyleProp<ViewStyle>);
  role?: AccessibilityRole;
  label?: string;
  selected?: boolean;
  children?: ReactNode;
}) {
  // react-native-web ignores hitSlop, so on the web the tap area is drawn: an invisible layer reaching past the edges
  const h = rest.hitSlop;
  const slop: Insets | null = typeof h === "number" ? { top: h, bottom: h, left: h, right: h } : h ?? null;
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled: !!disabled, checked: role === "radio" || role === "checkbox" ? !!selected : undefined }}
      disabled={disabled}
      {...rest}
      style={(st) => [typeof style === "function" ? style(st) : style, st.pressed && { opacity: 0.75 }, disabled && { opacity: 0.5 }]}
    >
      {Platform.OS === "web" && slop && (
        <View style={{ position: "absolute", top: -(slop.top ?? 0), bottom: -(slop.bottom ?? 0), left: -(slop.left ?? 0), right: -(slop.right ?? 0) }} />
      )}
      {children}
    </Pressable>
  );
}


type BtnKind = "primary" | "pay" | "poke" | "ghost" | "gold";
const KIND: Record<BtnKind, { bg: string; shadow: string; fg: string }> = {
  primary: { bg: C.primary, shadow: C.primaryDark, fg: "#fff" },
  pay: { bg: C.owedFill, shadow: C.owedDark, fg: "#fff" },
  poke: { bg: C.goldSoft, shadow: C.goldSoftLine, fg: C.goldText },
  ghost: { bg: C.soft, shadow: C.softLine, fg: C.link },
  gold: { bg: C.gold, shadow: C.goldDark, fg: "#3B2A06" },
};

/** Chunky, pressable "3D" button. The press-down is half the fun. */
export function Btn({
  label,
  onPress,
  kind = "primary",
  small,
  disabled,
  style,
}: {
  label: string;
  onPress: () => unknown;
  kind?: BtnKind;
  small?: boolean;
  disabled?: boolean;
  style?: ViewStyle;
}) {
  const k = KIND[kind];
  const [busy, setBusy] = useState(false);
  const depth = small ? 3 : 5;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled, busy }}
      disabled={disabled || busy}
      onPress={async () => {
        haptic();
        setBusy(true);
        try {
          await onPress();
        } finally {
          setBusy(false);
        }
      }}
      style={({ pressed }) => [
        {
          backgroundColor: k.bg,
          borderRadius: small ? 12 : 16,
          paddingVertical: small ? 8 : 15,
          paddingHorizontal: small ? 14 : 20,
          minHeight: small ? 40 : 52, // comfortable touch targets (Apple/Google guidance is 44pt / 48dp)
          alignItems: "center",
          justifyContent: "center",
          borderBottomWidth: pressed ? 0 : depth,
          borderBottomColor: k.shadow,
          marginTop: pressed ? depth : 0,
          opacity: disabled ? 0.5 : 1,
        },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={k.fg} />
      ) : (
        <Text style={{ color: k.fg, fontWeight: "800", fontSize: small ? 14 : 17, letterSpacing: 0.3 }}>{label}</Text>
      )}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function Chip({ label, color, style }: { label: string; color: string; style?: ViewStyle }) {
  return (
    <View style={[{ backgroundColor: color + "1A", borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4, alignSelf: "flex-start" }, style]}>
      <Text style={{ color, fontWeight: "700", fontSize: 12 }}>{label}</Text>
    </View>
  );
}

export function H({ children, style }: { children: ReactNode; style?: TextStyle }) {
  return <Text style={[s.h, style]}>{children}</Text>;
}

export function Empty({ text }: { text: string }) {
  return <Text style={{ color: C.faint, textAlign: "center", padding: 24 }}>{text}</Text>;
}

export const reducedMotion = () => Platform.OS === "web" && typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** A tiny buzz under the thumb, where the device can do one (Android browsers today; a no-op elsewhere). */
export function haptic(ms: number | number[] = 8) {
  if (Platform.OS !== "web" || typeof navigator === "undefined" || typeof navigator.vibrate !== "function" || reducedMotion()) return;
  try {
    navigator.vibrate(ms);
  } catch {}
}

/**
 * A number that rolls to its new value instead of jumping, like a score counter.
 * `from` is where it starts the first time it appears (leave it out to start at the value, with no roll).
 * `step` keeps the in-between numbers round: 100 for centavo amounts, so no stray centavos flicker past.
 */
export function CountUp({ value, format, from, step = 1, duration = 700, style }: { value: number; format: (n: number) => string; from?: number; step?: number; duration?: number; style?: StyleProp<TextStyle> }) {
  const [shown, setShown] = useState(() => (reducedMotion() ? value : (from ?? value)));
  const at = useRef(shown);
  useEffect(() => {
    const start = at.current;
    if (start === value || reducedMotion()) return;
    const t0 = Date.now();
    let frame = 0;
    const tick = () => {
      const k = Math.min(1, (Date.now() - t0) / duration);
      const eased = 1 - Math.pow(1 - k, 3);
      const n = k === 1 ? value : Math.round((start + (value - start) * eased) / step) * step;
      at.current = n;
      setShown(n);
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, step, duration]);
  return <Text style={[style, { fontVariant: ["tabular-nums"] }]} accessibilityLabel={format(value)}>{format(reducedMotion() ? value : shown)}</Text>;
}

/** Fades and rises into place when it appears. Given a screen's `navigation`, plays again each time that screen comes back. */
export function FadeIn({
  children,
  style,
  navigation,
}: {
  children: ReactNode;
  style?: ViewStyle;
  navigation?: { addListener: (event: "focus", fn: () => void) => () => void };
}) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const play = () => {
      v.setValue(reducedMotion() ? 1 : 0);
      Animated.timing(v, { toValue: 1, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== "web" }).start();
    };
    play();
    return navigation?.addListener("focus", play);
  }, [v, navigation]);
  return <Animated.View style={[style, { opacity: v, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }]}>{children}</Animated.View>;
}

/** A form's outer layout: its own scrolling screen, or plain content when it's shown inside another page. */
export function FormShell({ embedded, children }: { embedded?: boolean; children: ReactNode }) {
  if (embedded) return <View style={{ gap: 14 }}>{children}</View>;
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      {children}
    </ScrollView>
  );
}

/** React Native's Modal, plus: Android's back button closes it (back.ts). Use this one everywhere. */
export function Modal(props: ModalProps) {
  const close = props.onRequestClose;
  useBackToClose(props.visible === false || !close ? undefined : () => (close as () => void)());
  return <RNModal {...props} />;
}

/** Slides up from the bottom on a phone. Only the X closes it, so a stray tap can't lose what you've typed. */
export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  // a phone gets a sheet from the bottom; anything wider gets a centred dialog, never edge to edge
  const dialog = useWindowDimensions().width >= 700;
  return (
    <Modal transparent visible animationType={dialog ? "fade" : "slide"} onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: dialog ? "center" : "flex-end", alignItems: "center", padding: dialog ? 24 : 0, backgroundColor: C.veil }}>
        <View style={{ width: "100%", maxWidth: dialog ? 520 : 640, maxHeight: dialog ? "86%" : "92%", backgroundColor: C.bg, borderRadius: 24, ...(dialog ? {} : { borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }) }}>
          <View style={[s.row, { padding: 16, paddingBottom: 8, justifyContent: "space-between" }]}>
            <Text style={{ fontSize: 20, fontWeight: "900", color: C.ink }}>{title}</Text>
            <Tappable label="Close" hitSlop={10} onPress={onClose} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ color: C.link, fontWeight: "900", fontSize: 16 }}>✕</Text>
            </Tappable>
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingTop: 8, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

/** Wide enough for two columns (a laptop, not a phone). */
export const useWide = () => useWindowDimensions().width >= 900;

export const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  content: { padding: 16, paddingBottom: 48, gap: 14, width: "100%", maxWidth: 560, alignSelf: "center" },
  contentWide: { maxWidth: 1120 },
  contentMid: { maxWidth: 720 }, // one column of detail: easier to read than stretched edge to edge
  contentFab: { paddingBottom: 100 }, // so the floating button never covers the last row
  card: {
    backgroundColor: C.card,
    borderRadius: 20,
    padding: 16,
    borderWidth: 2,
    borderColor: C.line,
  },
  // Section headings are written in sentence case and carry hierarchy by size and weight, not by tracked-out capitals.
  h: { fontFamily: DISPLAY_FONT, fontSize: 18, lineHeight: 24, fontWeight: "normal", color: C.ink, marginTop: 10 },
  row: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { fontSize: 16, fontWeight: "700", color: C.ink },
  meta: { fontSize: 13, color: C.sub, marginTop: 2 },
  // Money: every digit the same width, so amounts in a list line up and a changing total doesn't jiggle.
  money: { fontVariant: ["tabular-nums"] },
  // Splitty's rounded face, for screen titles and big amounts. Put it last in a style array: the font file is
  // already extra bold, so it resets fontWeight (a heavier weight would make the browser fake a thicker one).
  display: { fontFamily: DISPLAY_FONT, fontWeight: "normal" },
  input: {
    backgroundColor: C.card,
    borderWidth: 2,
    borderColor: C.line,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 17,
    color: C.ink,
  },
});
