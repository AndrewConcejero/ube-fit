import AsyncStorage from "@react-native-async-storage/async-storage";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { api, setOnUnauthorized, setToken } from "./api";
import { forgetEverything } from "./offline";

type Auth = {
  ready: boolean;
  signedIn: boolean;
  signInWithGoogle: (credential: string) => Promise<void>;
  /** only offered when the server is started with DEV_LOGIN=1 (local development) */
  devLogin: (email: string) => Promise<void>;
  signOut: () => Promise<void>;
};
const Ctx = createContext<Auth>(null as unknown as Auth);
const KEY = "ubefit.token";

export function AuthProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [signedIn, setSignedIn] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((t) => {
        if (t) {
          setToken(t);
          setSignedIn(true);
        }
      })
      .catch(() => {})
      .finally(() => setReady(true));
    // a session that expired or was revoked: back to the sign-in screen
    setOnUnauthorized(() => {
      AsyncStorage.removeItem(KEY).catch(() => {});
      forgetEverything();
      setToken(null);
      setSignedIn(false);
    });
  }, []);

  const saveToken = async (token: string) => {
    await AsyncStorage.setItem(KEY, token);
    setToken(token);
    setSignedIn(true);
  };
  const signInWithGoogle = async (credential: string) => saveToken((await api<{ token: string }>("/auth/google", { body: { credential } })).token);
  const devLogin = async (email: string) => saveToken((await api<{ token: string }>("/auth/dev-login", { body: { email } })).token);
  const signOut = async () => {
    try {
      await api("/auth/logout", { method: "POST", body: {} });
    } catch {}
    await AsyncStorage.removeItem(KEY);
    forgetEverything();
    setToken(null);
    setSignedIn(false);
  };

  return <Ctx.Provider value={{ ready, signedIn, signInWithGoogle, devLogin, signOut }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);
