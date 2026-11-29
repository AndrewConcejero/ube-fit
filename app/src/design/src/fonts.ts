import { useFonts } from "expo-font";
import { Platform } from "react-native";

// Splitty's display face: Baloo 2 ExtraBold, cut down to Latin, the peso sign and same-width digits (about 37 KB).
// It is only for headings, screen titles and big amounts; everything else stays on the device's own font.
// On the web the name carries a fallback, so text shows straight away in the system font and swaps when the file lands.
const NAME = "Baloo2";
export const DISPLAY_FONT = Platform.OS === "web" ? `${NAME}, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif` : NAME;

/** Call once at the app's root. Returns false on phones until the font is ready (the web never waits on it). */
export function useDisplayFont(): boolean {
  const [loaded, error] = useFonts({ [NAME]: require("../assets/fonts/Baloo2-ExtraBold.ttf") });
  return Platform.OS === "web" || loaded || !!error;
}
