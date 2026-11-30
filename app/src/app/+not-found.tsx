import { Stack } from "expo-router";
import { NowhereScreen } from "../components/Escape";

/** Any address that isn't a screen: a typo, an old link, a page that moved. */
export default function NotFound() {
  return (
    <>
      <Stack.Screen options={{ title: "Not found" }} />
      <NowhereScreen title="Nothing here" body="That page doesn't exist. Maybe a typo, or an old link. Your workouts are safe." />
    </>
  );
}
