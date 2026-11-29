import { useEffect, useRef, useState } from "react";
import { Platform, Text, View } from "react-native";
import { C } from "../design/src";

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize(o: { client_id: string; callback: (r: { credential: string }) => void; ux_mode?: "popup" }): void;
          renderButton(el: HTMLElement, o: Record<string, unknown>): void;
        };
      };
    };
  }
}

let script: Promise<void> | null = null;
let initialized = false;
let onSignIn: { current: (credential: string) => void } | null = null;
const loadGis = () =>
  (script ??= new Promise<void>((resolve, reject) => {
    const el = document.createElement("script");
    el.src = "https://accounts.google.com/gsi/client";
    el.async = true;
    el.onload = () => resolve();
    el.onerror = () => {
      script = null;
      reject(new Error("Couldn't load Google sign-in. Check your connection."));
    };
    document.head.appendChild(el);
  }));

/**
 * Google's own "Continue with Google" button (their script draws it, as Google requires).
 * Web only for now; the phone apps need a native Google sign-in module and a dev build.
 */
export function GoogleButton({ clientId, onCredential, compact }: { clientId: string; onCredential: (credential: string) => void; compact?: boolean }) {
  const box = useRef<any>(null); // on web this is the DOM element Google draws into
  const [error, setError] = useState<string | null>(null);
  const callback = useRef(onCredential);
  callback.current = onCredential;

  useEffect(() => {
    if (Platform.OS !== "web") return;
    let live = true;
    loadGis()
      .then(() => {
        const el = box.current as unknown as HTMLElement | null;
        if (!live || !el || !window.google) return;
        // one page can show several of these, and Google wants to be set up only once
        onSignIn = callback;
        if (!initialized) window.google.accounts.id.initialize({ client_id: clientId, callback: (r) => onSignIn?.current(r.credential), ux_mode: "popup" });
        initialized = true;
        window.google.accounts.id.renderButton(el, { theme: "outline", size: compact ? "medium" : "large", shape: "pill", text: "continue_with", width: compact ? 200 : 300 });
      })
      .catch((e) => live && setError(e.message));
    return () => {
      live = false;
    };
  }, [clientId, compact]);

  if (Platform.OS !== "web") return <Text style={{ color: C.sub, textAlign: "center" }}>Google sign-in is on the web version for now.</Text>;
  return (
    <View style={{ alignItems: "center", gap: 6 }}>
      <View ref={box} style={{ minHeight: compact ? 32 : 44 }} />
      {error && <Text style={{ color: C.owe, textAlign: "center" }}>{error}</Text>}
    </View>
  );
}
