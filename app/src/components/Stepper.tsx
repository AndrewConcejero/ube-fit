import { useEffect, useState } from "react";
import { Text, TextInput, View } from "react-native";
import { C, Tappable, haptic, s } from "../design/src";

/**
 * − value + with big round buttons, for the gym floor: sweaty thumbs, no typing needed.
 * Tap the number to type an exact one. `format` / `parse` let a value show as "1:30" or "5.5".
 */
export function Stepper({ label, value, onChange, step, min = 0, max = 9999, unit, format = (n) => String(n), parse = Number, keyboard = "decimal-pad" }: {
  label: string; value: number; onChange: (n: number) => void; step: number; min?: number; max?: number; unit?: string;
  format?: (n: number) => string; parse?: (t: string) => number; keyboard?: "decimal-pad" | "number-pad" | "numbers-and-punctuation";
}) {
  const [text, setText] = useState(format(value));
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!editing) setText(format(value));
  }, [value, editing, format]);
  const set = (n: number) => onChange(Math.min(max, Math.max(min, Math.round(n * 100) / 100)));
  const btn = (sign: 1 | -1) => (
    <Tappable label={`${sign > 0 ? "More" : "Less"} ${label}`} hitSlop={6} onPress={() => (haptic(), set(value + sign * step))}
      style={{ zIndex: 2, width: 56, height: 56, borderRadius: 28, backgroundColor: sign > 0 ? C.primary : C.soft, borderBottomWidth: 4, borderBottomColor: sign > 0 ? C.primaryDark : C.softLine, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontSize: 28, fontWeight: "900", color: sign > 0 ? "#fff" : C.link, marginTop: -2 }}>{sign > 0 ? "+" : "−"}</Text>
    </Tappable>
  );
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: C.sub, fontWeight: "800", fontSize: 14, textAlign: "center" }}>{label}</Text>
      <View style={[s.row, { justifyContent: "space-between" }]}>
        {btn(-1)}
        {/* the number stays inside its own column: a browser text box is wide by default, and once covered the − button */}
        <View style={{ flex: 1, minWidth: 0, alignItems: "center", overflow: "hidden", marginHorizontal: 6 }}>
          <TextInput
            accessibilityLabel={label}
            value={text}
            keyboardType={keyboard}
            selectTextOnFocus
            onFocus={() => setEditing(true)}
            onChangeText={setText}
            onBlur={() => {
              setEditing(false);
              const n = parse(text.replace(",", "."));
              if (Number.isFinite(n)) set(n);
              else setText(format(value));
            }}
            style={[s.display, s.money, { fontSize: 40, color: C.ink, textAlign: "center", width: "100%", minWidth: 0, paddingVertical: 0, outlineStyle: "none" } as object]}
          />
          {unit ? <Text style={{ color: C.faint, fontWeight: "700", fontSize: 13, marginTop: -4 }}>{unit}</Text> : null}
        </View>
        {btn(1)}
      </View>
    </View>
  );
}
