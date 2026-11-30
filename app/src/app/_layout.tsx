import { Stack, router, usePathname } from "expo-router";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { Platform, Text, View } from "react-native";
import type { ErrorBoundaryProps } from "expo-router";
import { AuthProvider, useAuth } from "../lib/auth";
import { Btn, C, DISPLAY_FONT, FadeIn, Loading, Splitty, installWebStyles, isDark, s, useDisplayFont } from "../design/src";
import { forgetSavedScreens } from "../lib/offline";
import { listenForInstall } from "../lib/install";
import { LogProvider } from "../lib/log";
import { LogSheet } from "../components/LogSheet";
import { SavedToast } from "../components/LogBits";
import { BackButton } from "../components/Escape";

/** Screens anyone can open signed out. Everything else sends a signed-out visitor to the homepage, where they sign in. */
const PUBLIC = new Set(["/"]);

installWebStyles();
listenForInstall();

function Root() {
  const { ready, signedIn } = useAuth();
  const path = usePathname();
  useEffect(() => {
    if (Platform.OS === "web") document.title = "Ube Fit";
  });
  // signed out on a screen that needs an account (a shared link, a typed address, a session that ran out): homepage
  useEffect(() => {
    if (ready && !signedIn && !PUBLIC.has(path)) router.replace("/");
  }, [ready, signedIn, path]);
  if (!ready) return <Loading />;
  return (
    <LogProvider>
    <Stack
      screenLayout={Platform.OS === "web" ? ({ children, navigation }) => <FadeIn navigation={navigation} style={{ flex: 1 }}>{children}</FadeIn> : undefined}
      screenOptions={{
        headerStyle: { backgroundColor: C.bg },
        headerShadowVisible: false,
        headerTitleStyle: { fontFamily: DISPLAY_FONT, fontWeight: "normal", fontSize: 19, color: C.ink },
        headerTintColor: C.link,
        contentStyle: { backgroundColor: C.bg },
        // always a way out, even on a screen opened straight from a link (nothing behind it: it goes Home)
        headerLeft: () => <BackButton />,
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "Ube Fit" }} />
      <Stack.Screen name="exercise/[id]" options={{ title: "Progress" }} />
      <Stack.Screen name="welcome" options={{ headerShown: false, title: "Welcome" }} />
      <Stack.Screen name="+not-found" options={{ title: "Not found" }} />
    </Stack>
    {signedIn && <SavedToast />}
    {signedIn && <LogSheet />}
    </LogProvider>
  );
}

export default function Layout() {
  if (!useDisplayFont()) return null;
  return (
    <AuthProvider>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Root />
    </AuthProvider>
  );
}

/**
 * If any screen crashes, this shows instead of a blank page: Splitty, what happened, and a way out.
 * Reload throws away the screens saved on this device (a stale copy is the usual cause) and starts the app again.
 */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const reload = () => {
    forgetSavedScreens();
    if (Platform.OS === "web" && typeof location !== "undefined") location.reload();
    else retry();
  };
  return (
    <View style={[s.screen, { alignItems: "center", justifyContent: "center", gap: 14, padding: 24 }]}>
      <Splitty mood="worried" size={130} />
      <Text style={[s.display, { fontSize: 24, color: C.ink, textAlign: "center" }]}>Oops, I pulled a muscle.</Text>
      <Text style={[s.meta, { textAlign: "center", maxWidth: 340 }]}>Something went wrong on this screen. Your workouts are safe. Reloading usually fixes it.</Text>
      <Btn label="Reload" onPress={reload} />
      <Btn kind="ghost" label="🏠 Go home" onPress={() => {
        forgetSavedScreens();
        if (Platform.OS === "web" && typeof location !== "undefined") location.href = "/fit/";
        else retry();
      }} />
      <Text style={[s.meta, { textAlign: "center", fontSize: 11, maxWidth: 340, color: C.faint }]}>{error.message}</Text>
    </View>
  );
}
