import { Stack } from "expo-router";
import { useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { Platform } from "react-native";
import { AuthProvider, useAuth } from "../lib/auth";
import { C, DISPLAY_FONT, FadeIn, Loading, installWebStyles, isDark, useDisplayFont } from "../design/src";
import { listenForInstall } from "../lib/install";
import { LogProvider } from "../lib/log";
import { LogSheet } from "../components/LogSheet";
import { SavedToast } from "../components/LogBits";

installWebStyles();
listenForInstall();

function Root() {
  const { ready, signedIn } = useAuth();
  useEffect(() => {
    if (Platform.OS === "web") document.title = "Ube Fit";
  });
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
      }}
    >
      <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "Ube Fit" }} />
      <Stack.Screen name="exercise/[id]" options={{ title: "Progress" }} />
      <Stack.Screen name="welcome" options={{ headerShown: false, title: "Welcome" }} />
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
