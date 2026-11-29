import { useState } from "react";
import { Text, View } from "react-native";
import Svg, { Circle, Line, Path, Text as SvgText } from "react-native-svg";
import { C } from "../design/src";
import { shortDate } from "../lib/format";

const padY = (lo: number, hi: number) => (hi === lo ? [lo - 1, hi + 1] : [lo - (hi - lo) * 0.15, hi + (hi - lo) * 0.15]);

/**
 * A tiny trend line for a list card. `invert`: lower is better (pace), so better still points up.
 */
export function Spark({ values, invert, width = 96, height = 36, color = C.primary }: { values: number[]; invert?: boolean; width?: number; height?: number; color?: string }) {
  if (values.length < 2) return <View style={{ width, height }} />;
  const [lo, hi] = padY(Math.min(...values), Math.max(...values));
  const x = (i: number) => 4 + (i / (values.length - 1)) * (width - 8);
  const y = (v: number) => { const k = (v - lo) / (hi - lo); return 4 + (invert ? k : 1 - k) * (height - 8); };
  const d = values.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  return (
    <Svg width={width} height={height}>
      <Path d={d} stroke={color} strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <Circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={4} fill={color} />
    </Svg>
  );
}

/**
 * The big progress line: one dot per session, gold for a personal best. Tap a dot to read it.
 * For pace (lower is better) the axis is flipped so up always means better.
 */
export function ProgressChart({ points, invert, format }: { points: { date: string; value: number; label: string; pr: boolean }[]; invert?: boolean; format: (v: number) => string }) {
  const [w, setW] = useState(0);
  const [sel, setSel] = useState<number | null>(null);
  const h = 200;
  const pts = points.filter((p) => p.value > 0);
  const left = 44;
  const bottom = 22;
  const chart = () => {
    const vals = pts.map((p) => p.value);
    const [lo, hi] = padY(Math.min(...vals), Math.max(...vals));
    const x = (i: number) => left + (pts.length === 1 ? (w - left) / 2 : 10 + (i / (pts.length - 1)) * (w - left - 20));
    const y = (v: number) => { const k = (v - lo) / (hi - lo); return 8 + (invert ? k : 1 - k) * (h - bottom - 16); };
    const d = pts.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.value).toFixed(1)}`).join(" ");
    const area = `${d} L${x(pts.length - 1).toFixed(1)},${h - bottom} L${x(0).toFixed(1)},${h - bottom} Z`;
    const ticks = [lo + (hi - lo) * 0.15, (lo + hi) / 2, hi - (hi - lo) * 0.15];
    const shown = sel ?? pts.length - 1;
    return (
      <Svg width={w} height={h}>
        {ticks.map((t, i) => (
          <Line key={i} x1={left} x2={w} y1={y(t)} y2={y(t)} stroke={C.line} strokeWidth={1} strokeDasharray="4 5" />
        ))}
        {ticks.map((t, i) => (
          <SvgText key={`t${i}`} x={left - 6} y={y(t) + 4} fontSize={11} fontWeight="700" fill={C.faint} textAnchor="end">{format(t)}</SvgText>
        ))}
        {pts.length > 1 && <Path d={area} fill={C.primary} opacity={0.1} />}
        {pts.length > 1 && <Path d={d} stroke={C.primary} strokeWidth={3.5} fill="none" strokeLinecap="round" strokeLinejoin="round" />}
        {pts.map((p, i) => (
          <Circle key={p.date} cx={x(i)} cy={y(p.value)} r={i === shown ? 8 : p.pr ? 6 : 4.5} fill={p.pr ? C.gold : C.primary} stroke={C.card} strokeWidth={2} onPress={() => setSel(i)} />
        ))}
        <SvgText x={x(0)} y={h - 4} fontSize={11} fontWeight="700" fill={C.faint} textAnchor={pts.length === 1 ? "middle" : "start"}>{shortDate(pts[0].date)}</SvgText>
        {pts.length > 1 && <SvgText x={x(pts.length - 1)} y={h - 4} fontSize={11} fontWeight="700" fill={C.faint} textAnchor="end">{shortDate(pts[pts.length - 1].date)}</SvgText>}
      </Svg>
    );
  };
  const shown = pts[sel ?? pts.length - 1];
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ gap: 6 }}>
      {shown && (
        <Text style={{ color: C.sub, fontWeight: "800", textAlign: "center" }}>
          {shortDate(shown.date)}: <Text style={{ color: shown.pr ? C.goldText : C.link }}>{shown.label}{shown.pr ? " 🏆" : ""}</Text>
        </Text>
      )}
      {w > 0 && pts.length > 0 && chart()}
    </View>
  );
}
