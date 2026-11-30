import { Tabs } from "expo-router";
import { Platform, Text, useWindowDimensions, View, type ViewStyle } from "react-native";
import { C, DISPLAY_FONT, Splitty, Tappable } from "../../design/src";
import { AddButton } from "../../components/LogBits";
import { Landing } from "../../components/Landing";
import { useAuth } from "../../lib/auth";

export default function TabsLayout() {
  const { signedIn } = useAuth();
  if (!signedIn) return <Landing />;
  // the + button floats over every tab (the log pop-up and the "Saved" bubble live in the root layout)
  return (
    <View style={{ flex: 1 }}>
      <SignedInTabs />
      <AddButton />
    </View>
  );
}

const ITEMS: Record<string, { icon: string; label: string }> = {
  index: { icon: "🏠", label: "Home" },
  history: { icon: "🗓️", label: "History" },
  progress: { icon: "📈", label: "Progress" },
  insights: { icon: "📊", label: "Insights" },
  me: { icon: "🙂", label: "Me" },
};

/** Same navigation as Ube Track and Ube Split: a bottom bar on phones, a rail on tablets, a labelled sidebar on big screens. */
function Nav({ state, go, side, full }: { state: { index: number; routes: { key: string; name: string }[] }; go: (routeKey: string) => void; side: boolean; full: boolean }) {
  const items = state.routes.filter((r) => ITEMS[r.name]).map((r) => {
    const on = state.routes[state.index]?.key === r.key;
    const it = ITEMS[r.name];
    return (
      <Tappable key={r.key} role="link" label={it.label} selected={on} onPress={() => go(r.key)}
        style={{ ...(side ? {} : { flex: 1 }), flexDirection: full ? "row" : "column", alignItems: "center", justifyContent: full ? "flex-start" : "center", gap: full ? 12 : 2, paddingVertical: side ? 10 : 4, paddingHorizontal: full ? 14 : 4, margin: side ? 0 : 4, borderRadius: 14, backgroundColor: on ? C.soft : "transparent" }}>
        <Text style={{ fontSize: side ? 26 : 22, opacity: on ? 1 : 0.5 }}>{it.icon}</Text>
        <Text style={{ fontSize: full ? 16 : 12, fontWeight: on ? "900" : "700", color: on ? C.link : C.faint }}>{it.label}</Text>
      </Tappable>
    );
  });
  const inset = Platform.OS === "web" ? ({ paddingBottom: "max(env(safe-area-inset-bottom), 8px)" } as ViewStyle) : null;
  if (!side) return <View style={[{ backgroundColor: C.card, borderTopWidth: 2, borderTopColor: C.line }, inset]}><View accessibilityRole="tablist" style={{ flexDirection: "row", height: 64 }}>{items}</View></View>;
  return (
    <View accessibilityRole="tablist" style={{ width: full ? 200 : 88, gap: 6, padding: full ? 12 : 6, backgroundColor: C.card, borderRightWidth: 2, borderRightColor: C.line }}>
      <View style={{ paddingVertical: 6, paddingLeft: full ? 4 : 0, marginBottom: 10, flexDirection: "row", alignItems: "center", justifyContent: full ? "flex-start" : "center", gap: 6 }}>
        <Splitty scene="logo" size={full ? 38 : 44} animate={false} />
        {full && <Text style={{ fontWeight: "900", fontSize: 20, color: C.ink }}>Ube Fit</Text>}
      </View>
      {items}
    </View>
  );
}

function SignedInTabs() {
  const width = useWindowDimensions().width;
  const side = width >= 768;
  const full = width >= 1200;
  return (
    <Tabs
      tabBar={(props) => <Nav state={props.state} go={props.navigateToTab} side={side} full={full} />}
      screenOptions={{
        animation: "fade",
        headerStyle: { backgroundColor: C.bg },
        headerShadowVisible: false,
        headerTitleAlign: "left",
        headerTitleStyle: { fontFamily: DISPLAY_FONT, fontWeight: "normal", color: C.ink, fontSize: 24 },
        tabBarPosition: side ? "left" : "bottom",
        sceneStyle: { backgroundColor: C.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Home", headerRight: side ? undefined : () => <View style={{ paddingRight: 12 }}><Splitty scene="logo" size={34} animate={false} /></View> }} />
      <Tabs.Screen name="history" options={{ title: "History" }} />
      <Tabs.Screen name="progress" options={{ title: "Progress" }} />
      <Tabs.Screen name="insights" options={{ title: "Insights" }} />
      <Tabs.Screen name="me" options={{ title: "Me" }} />
    </Tabs>
  );
}
