// The "Add to home screen" button and the how-to sheet behind it. Same file in Ube Split; only APP and the imports differ.
import { useEffect, useState } from "react";
import { Animated, Easing, Image, Platform, Pressable, Text, View } from "react-native";
import { Btn, C, Modal, Sheet, Tappable, reducedMotion, s } from "../design/src";
import { useInstall, type InstallWay } from "../lib/install";

const APP = { name: "Ube Fit", icon: "/fit/apple-touch-icon.png" };

type Step = { icon: string; text: string };
const STEPS: Partial<Record<InstallWay, { title: string; steps: Step[]; note?: string }>> = {
  "ios-safari": {
    title: "Two taps in Safari",
    steps: [
      { icon: "⬆️", text: "Tap the Share button. On newer iPhones it's inside the ••• menu next to the address bar." },
      { icon: "➕", text: "Scroll down and tap “Add to Home Screen”." },
      { icon: "✅", text: "Tap Add. Splitty is on your home screen." },
    ],
    note: "Apple doesn't let websites do this with one button, so this is the shortest way on iPhone.",
  },
  "ios-other": {
    title: "From this browser's Share button",
    steps: [
      { icon: "⬆️", text: "Tap the Share button (in Chrome it's next to the address bar)." },
      { icon: "➕", text: "Tap “Add to Home Screen”. If it isn't there, open this page in Safari instead." },
      { icon: "✅", text: "Tap Add." },
    ],
  },
  "in-app": {
    title: "Open it in your browser first",
    steps: [
      { icon: "•••", text: "Tap the ••• or ⋮ menu in the corner of this screen." },
      { icon: "🧭", text: "Tap “Open in browser” (Safari on iPhone, Chrome on Android)." },
      { icon: "📲", text: "Then tap “Add to home screen” there." },
    ],
    note: "Messenger, Instagram and other apps open links in a mini browser that can't add apps to your home screen.",
  },
  "android-menu": {
    title: "From Chrome's menu",
    steps: [
      { icon: "⋮", text: "Tap the ⋮ menu at the top right." },
      { icon: "📲", text: "Tap “Add to Home screen” or “Install app”." },
      { icon: "✅", text: "Tap Install." },
    ],
  },
  "mac-safari": {
    title: "Put it in your Mac's Dock",
    steps: [
      { icon: "📁", text: "In the menu bar at the top, click File." },
      { icon: "➕", text: "Click “Add to Dock”, then Add." },
      { icon: "✅", text: "It opens in its own window, like a Mac app." },
    ],
    note: "Needs macOS Sonoma or later. In Chrome or Edge it's one click instead.",
  },
  "desktop-menu": {
    title: "Install it on this computer",
    steps: [
      { icon: "🖥️", text: "In Chrome or Edge, click the install icon at the right end of the address bar." },
      { icon: "📱", text: "Or open this page on your phone to put it on your home screen." },
    ],
    note: "Works on Mac and Windows: it opens in its own window, with its own icon in the Dock or taskbar.",
  },
};

/** A finger that keeps pointing at where the next tap goes. */
function Nudge({ children }: { children: string }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reducedMotion()) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 450, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
        Animated.timing(v, { toValue: 0, duration: 450, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.Text style={{ fontSize: 20, fontWeight: "900", color: C.link, minWidth: 30, textAlign: "center", transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, 4] }) }] }}>{children}</Animated.Text>;
}

/** iPhone: point straight at Safari's toolbar, below the page, instead of covering it with a sheet. */
function IosCoach({ onClose, other }: { onClose: () => void; other: boolean }) {
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reducedMotion()) return;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(v, { toValue: 1, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
      Animated.timing(v, { toValue: 0, duration: 500, easing: Easing.inOut(Easing.quad), useNativeDriver: Platform.OS !== "web" }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [v]);
  const step = (n: number, t: string) => (
    <View style={[s.row, { gap: 10 }]}>
      <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: C.primary, alignItems: "center", justifyContent: "center" }}><Text style={{ color: "#fff", fontWeight: "900" }}>{n}</Text></View>
      <Text style={{ flex: 1, fontSize: 16, color: C.ink, fontWeight: "700" }}>{t}</Text>
    </View>
  );
  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <Pressable accessibilityLabel="Close" onPress={onClose} style={{ flex: 1, backgroundColor: "rgba(20, 15, 40, 0.55)", justifyContent: "flex-end", padding: 12 }}>
        <View style={[s.card, { gap: 12 }]}>
          <View style={[s.row, { gap: 12 }]}>
            <Image source={{ uri: APP.icon }} accessibilityLabel={`${APP.name} icon`} style={{ width: 52, height: 52, borderRadius: 12 }} />
            <Text style={{ flex: 1, fontSize: 17, fontWeight: "900", color: C.ink }}>Put {APP.name} on your home screen</Text>
          </View>
          {other ? step(1, "Tap Share ⬆️ next to the address bar") : step(1, "Tap ••• in Safari's bar below (or Share ⬆️ on older iPhones)")}
          {step(2, "Tap Share ⬆️, then “Add to Home Screen” ➕")}
          {step(3, "Tap Add. Done!")}
          <Text style={s.meta}>Tip: on the share list, “Edit Actions” can pin Add to Home Screen to the top. Apple doesn't let websites install with one tap, so this is the shortest way.</Text>
        </View>
        <Animated.Text style={{ textAlign: other ? "center" : "right", paddingRight: other ? 0 : 18, fontSize: 40, marginTop: 6, transform: [{ translateY: v.interpolate({ inputRange: [0, 1], outputRange: [0, 10] }) }] }}>⬇️</Animated.Text>
      </Pressable>
    </Modal>
  );
}

function copyLink() {
  const url = window.location.origin;
  navigator.clipboard?.writeText(url).catch(() => undefined);
  return url;
}

/** "Add to home screen" on a phone, "Install the app" on a computer. */
export function installLabel() {
  const w = typeof navigator === "undefined" ? "" : navigator.userAgent;
  return /iPhone|iPad|iPod|Android/.test(w) ? "📲 Add to home screen" : "💻 Install the app";
}

/**
 * One button. Where the browser allows it (Android, desktop Chrome and Edge) it installs in one tap.
 * Elsewhere it opens the shortest how-to for that exact phone and browser. Hidden once installed and in the native app.
 */
export function InstallButton({ label = installLabel(), small, kind = "primary", onInstalled }: { label?: string; small?: boolean; kind?: "primary" | "ghost" | "gold"; onInstalled?: () => void }) {
  const { way, prompt } = useInstall();
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (way === "installed") onInstalled?.();
  }, [way]); // eslint-disable-line react-hooks/exhaustive-deps
  if (way === "native" || way === "installed") return null;
  const how = STEPS[way];

  return (
    <>
      <Btn
        small={small}
        kind={kind}
        label={label}
        onPress={async () => {
          if (way === "prompt") {
            if (await prompt()) onInstalled?.();
          } else setOpen(true);
        }}
      />
      {open && (way === "ios-safari" || way === "ios-other") && <IosCoach other={way === "ios-other"} onClose={() => setOpen(false)} />}
      {open && how && way !== "ios-safari" && way !== "ios-other" && (
        <Sheet title="Add to home screen" onClose={() => setOpen(false)}>
          <View style={{ gap: 14 }}>
            <View style={[s.row, { gap: 14 }]}>
              <Image source={{ uri: APP.icon }} accessibilityLabel={`${APP.name} icon`} style={{ width: 64, height: 64, borderRadius: 15 }} />
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 18, fontWeight: "900", color: C.ink }}>{how.title}</Text>
                <Text style={s.meta}>Opens full screen like an app, with this icon. No app store needed.</Text>
              </View>
            </View>
            {how.steps.map((st, i) => (
              <View key={i} style={[s.row, { backgroundColor: C.tint, borderRadius: 14, padding: 12 }]}>
                <Text style={{ fontWeight: "900", color: C.sub, width: 16 }}>{i + 1}</Text>
                {i === 0 ? <Nudge>{st.icon}</Nudge> : <Text style={{ fontSize: 20, fontWeight: "900", color: C.link, minWidth: 30, textAlign: "center" }}>{st.icon}</Text>}
                <Text style={{ flex: 1, fontSize: 15, color: C.ink }}>{st.text}</Text>
              </View>
            ))}
            {way === "in-app" && <Btn kind="ghost" label={copied ? "Link copied ✓ Paste it in your browser" : "Copy the link instead"} onPress={() => { copyLink(); setCopied(true); }} />}
            {how.note && <Text style={s.meta}>{how.note}</Text>}
            <Tappable label="Got it" onPress={() => setOpen(false)} style={{ alignSelf: "center", padding: 8 }}>
              <Text style={{ color: C.link, fontWeight: "800" }}>Got it</Text>
            </Tappable>
          </View>
        </Sheet>
      )}
    </>
  );
}
