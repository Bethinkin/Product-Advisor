import { StyleSheet, Text, View } from "react-native";
import { clock } from "../../../core/coach/render.ts";
import type { Measurements as Values } from "../../../core/types.ts";
import { color, font } from "../../theme";

export function Measurements({ values }: { values: Values }) {
  const count = (n: number, one: string, many: string) => [String(n), n === 1 ? one : many] as const;
  return (
    <View style={s.row}>
      {[
        count(values.hedgeCount, "hedge", "hedges"),
        [clock(values.durationMs), "length"] as const,
        count(values.longPauseCount, "long pause", "long pauses"),
        count(values.fillerCount, "filler", "fillers"),
      ].map(([value, label]) => (
        <View key={label} accessible accessibilityLabel={`${value} ${label}`}>
          <Text style={s.value}>{value}</Text>
          <Text style={s.label}>{label}</Text>
        </View>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", gap: 12 },
  value: { fontFamily: font.narrow, fontSize: 36, lineHeight: 40, color: color.ink, fontVariant: ["tabular-nums"] },
  label: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: color.grey },
});
