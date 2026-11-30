import { useState } from "react";
import { router } from "expo-router";
import { Image, ScrollView, Switch, Text, View } from "react-native";
import { Btn, C, Card, H, Loading, Tappable, s, setThemePref, themePref, useWide } from "../../design/src";
import { InstallButton } from "../../components/InstallApp";
import { api, type Me } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { hourLabel, today } from "../../lib/format";
import { useInstall } from "../../lib/install";
import { allowNotifications, reminderSupport, setTopics, turnOffNotifications } from "../../lib/reminders";
import { useLoad } from "../../lib/useLoad";

const HOURS = [6, 7, 12, 17, 18, 19, 20];

export default function MeScreen() {
  const { data: me, error, reload } = useLoad<Me>("/me");
  const { signOut } = useAuth();
  const install = useInstall();
  const wide = useWide();
  const [msg, setMsg] = useState<string | null>(null);
  if (!me) return <Loading error={error} onRetry={reload} />;
  const put = async (body: object) => {
    setMsg(null);
    try {
      await api("/me", { method: "PUT", body: { ...body, today: today() } });
      reload();
    } catch (e) {
      setMsg((e as Error).message);
    }
  };
  const n = me.notifications;
  const support = reminderSupport();
  const goal = me.weeklyGoal ?? 3;

  return (
    <ScrollView style={s.screen} contentContainerStyle={[s.content, s.contentFab, wide && s.contentMid]}>
      <View style={[s.row, { gap: 12 }]}>
        {me.picture ? <Image source={{ uri: me.picture }} style={{ width: 52, height: 52, borderRadius: 26 }} /> : <Text style={{ fontSize: 40 }}>🙂</Text>}
        <View>
          <Text style={[s.display, { fontSize: 22, color: C.ink }]}>{me.name}</Text>
          <Text style={s.meta}>{me.email}</Text>
        </View>
      </View>

      <H>Weekly goal</H>
      <Card style={{ gap: 10 }}>
        <Text style={s.meta}>Workouts a week. Any workout counts. Changing it only affects this week on, never past weeks.</Text>
        <View style={{ flexDirection: "row", gap: 6 }}>
          {[1, 2, 3, 4, 5, 6, 7].map((g) => (
            <Tappable key={g} role="radio" selected={goal === g} label={`${g} a week`} onPress={() => put({ weeklyGoal: g })}
              style={{ flex: 1, height: 48, borderRadius: 14, alignItems: "center", justifyContent: "center", backgroundColor: goal === g ? C.primary : C.soft }}>
              <Text style={[s.display, { fontSize: 20, color: goal === g ? "#fff" : C.link }]}>{g}</Text>
            </Tappable>
          ))}
        </View>
      </Card>

      <H>Reminders</H>
      <Card style={{ gap: 14 }}>
        {!n.devices ? (
          <>
            <Text style={s.meta}>
              Splitty gives you a heads-up when the week gets tight: “Only 2 days left and 2 workouts to go. Still on for {goal}?” Never on a day you already worked out. The app icon shows how many workouts are left this week.
            </Text>
            {support === "ok" ? (
              <Btn label="🔔 Turn on reminders" onPress={() => allowNotifications(["headsup"]).then(reload).catch((e) => setMsg(e.message))} />
            ) : support === "install-first" ? (
              <>
                <Text style={{ color: C.goldText, fontWeight: "700" }}>On iPhone, add Ube Fit to your home screen first, then open it from there to turn on reminders.</Text>
                <InstallButton />
              </>
            ) : (
              <Text style={{ color: C.sub }}>This browser can't show notifications. Try Chrome, or add Ube Fit to your home screen.</Text>
            )}
          </>
        ) : (
          <>
            <Row title="Heads-up when it's tight" sub="Only when the week's goal is at risk" value={n.headsup} onChange={(v) => void setTopics({ headsup: v }).then(reload)} />
            <Row title="Every-day nudge" sub="Any day you haven't worked out yet and the week isn't done" value={n.daily} onChange={(v) => void setTopics({ daily: v }).then(reload)} />
            <View style={{ gap: 8 }}>
              <Text style={s.name}>What time?</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                {HOURS.map((h) => (
                  <Tappable key={h} role="radio" selected={me.remindHour === h} label={hourLabel(h)} onPress={() => put({ remindHour: h })}
                    style={{ paddingHorizontal: 14, paddingVertical: 8, borderRadius: 999, backgroundColor: me.remindHour === h ? C.primary : C.soft }}>
                    <Text style={{ fontWeight: "800", color: me.remindHour === h ? "#fff" : C.link }}>{hourLabel(h)}</Text>
                  </Tappable>
                ))}
              </View>
              <Text style={s.meta}>Philippine time.</Text>
            </View>
            <Btn small kind="ghost" label="Turn off on all devices" onPress={() => turnOffNotifications().then(reload)} />
          </>
        )}
        {msg && <Text style={{ color: C.owe, fontWeight: "700" }}>{msg}</Text>}
      </Card>

      {install.way !== "installed" && install.way !== "native" && (
        <>
          <H>On your phone</H>
          <Card style={{ gap: 10 }}>
            <Text style={s.meta}>Put Ube Fit on your home screen so it opens like an app, right there between sets.</Text>
            <InstallButton kind="ghost" />
          </Card>
        </>
      )}

      <H>Look</H>
      <View style={{ flexDirection: "row", gap: 8 }}>
        {(["system", "light", "dark"] as const).map((t) => (
          <Tappable key={t} role="radio" selected={themePref === t} label={t} onPress={() => setThemePref(t)}
            style={{ flex: 1, paddingVertical: 12, borderRadius: 14, alignItems: "center", backgroundColor: themePref === t ? C.primary : C.soft }}>
            <Text style={{ fontWeight: "800", color: themePref === t ? "#fff" : C.link }}>{t === "system" ? "Auto" : t === "light" ? "☀️ Light" : "🌙 Dark"}</Text>
          </Tappable>
        ))}
      </View>

      <Btn kind="ghost" label="👋 Take the tour again" onPress={() => router.push("/welcome")} style={{ marginTop: 20 }} />
      <Btn kind="ghost" label="Sign out" onPress={signOut} />
      <Text style={[s.meta, { textAlign: "center" }]}>Ube Fit, part of the Ube family with Ube Track and Ube Split.</Text>
    </ScrollView>
  );
}

function Row({ title, sub, value, onChange }: { title: string; sub: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={[s.row, { justifyContent: "space-between" }]}>
      <View style={{ flex: 1 }}>
        <Text style={s.name}>{title}</Text>
        <Text style={s.meta}>{sub}</Text>
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: C.primary, false: C.mute }} thumbColor="#fff" />
    </View>
  );
}
