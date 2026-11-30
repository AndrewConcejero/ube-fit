import { router } from "expo-router";
import { Text, View } from "react-native";
import { Btn, C, Splitty, Tappable, s } from "../design/src";

// Nobody gets stuck: every screen outside the tabs has a way out, and when there's nowhere to go back to, it goes Home.
// (A screen opened straight from a link or a typed address has no history behind it.)

/** Back if there's somewhere to go back to in the app, else Home. */
export function goBackOrHome() {
  if (router.canGoBack()) router.back();
  else router.replace("/");
}

/** The header's back arrow, on every screen outside the tabs. Always shown, even with no history behind it. */
export function BackButton() {
  return (
    <Tappable label="Go back" hitSlop={10} onPress={goBackOrHome} style={{ paddingHorizontal: 12, paddingVertical: 6, marginLeft: 4, borderRadius: 12 }}>
      <Text style={{ color: C.link, fontSize: 26, fontWeight: "900", marginTop: -4 }}>‹</Text>
    </Tappable>
  );
}

/** A full screen that has nothing to show (wrong address, gone, not allowed), with Splitty and the way Home. */
export function NowhereScreen({ title, body }: { title: string; body: string }) {
  return (
    <View style={[s.screen, { alignItems: "center", justifyContent: "center", gap: 14, padding: 24 }]}>
      <Splitty mood="raised" size={130} />
      <Text style={[s.display, { fontSize: 24, color: C.ink, textAlign: "center" }]}>{title}</Text>
      <Text style={[s.meta, { textAlign: "center", maxWidth: 340 }]}>{body}</Text>
      <Btn label="🏠 Go home" onPress={() => router.replace("/")} />
    </View>
  );
}
