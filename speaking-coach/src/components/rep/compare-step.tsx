import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { clock } from "../../../core/coach/render.ts";
import { attemptSummary, compareRows, marks } from "../../../core/reps/compare.ts";
import type { RepDetail, Turn } from "../../../core/reps/steps.ts";
import type { Habit } from "../../../core/types.ts";
import { usePlayback } from "../../record/use-playback";
import { curly } from "../../text";
import { color, font } from "../../theme";
import { Disclosure } from "../disclosure";
import { Quoted } from "../quoted";
import { Screen } from "../screen";
import { Alert, Body, Button, Heading } from "../ui";

const LANDED = { yes: "The fix landed.", partly: "The fix partly landed.", no: "The fix didn’t land." };
const LEGEND: Record<Habit, string> = {
  hedging: "Each blue mark is a hedge",
  freezing: "Each blue mark is a hedge",
  delivery: "Each blue mark is a filler",
  rambling: "The blue mark is your main point",
};

type Props = { rep: RepDetail; hedgePhrases: string[]; onDone(): void; onAgain(): Promise<void> };

export function CompareStep({ rep, hedgePhrases, onDone, onAgain }: Props) {
  const { playing, error, toggle } = usePlayback();
  const [starting, setStarting] = useState(false);
  const [againError, setAgainError] = useState("");
  const habit = rep.assessments.verdict!.focusHabit;
  const { fixLanded, summary } = rep.assessments.redo!;
  const first = rep.turns.answer!;
  const second = rep.turns.redo!;
  const attempts: [string, Turn][] = [["First", first], ["Second", second]];
  // One scale for both, so the lengths compare by eye.
  const scaleMs = Math.max(rep.scenario.limitSeconds * 1000, ...attempts.map(([, t]) => t.measurements!.durationMs));

  async function again() {
    setStarting(true);
    setAgainError("");
    try {
      await onAgain();
    } catch (e) {
      setAgainError((e as Error).message);
      setStarting(false);
    }
  }

  return (
    <Screen>
      <Text style={s.small}>Second attempt</Text>
      <Heading style={s.title}>{LANDED[fixLanded]}</Heading>
      <Body style={{ marginTop: 14 }}><Quoted>{summary}</Quoted></Body>

      {attempts.map(([name, turn], i) => {
        const on = playing === turn.id;
        return (
          <View key={name} style={{ marginTop: i === 0 ? 28 : 20 }}>
            <View style={s.attempt}>
              <Text accessibilityRole="header" style={s.label}>{`${name}, ${attemptSummary(habit, turn.measurements!)}`}</Text>
              <Pressable
                accessibilityRole="button" accessibilityLabel={`${on ? "Stop" : "Play"} ${name.toLowerCase()} attempt`}
                onPress={() => void toggle(turn.id)} style={s.play}
              >
                <Svg width={16} height={18} viewBox="0 0 16 18">
                  <Path d={on ? "M1 2H15V16H1Z" : "M1 1L15 9L1 17Z"} fill={color.ink} />
                </Svg>
              </Pressable>
            </View>
            <Strip
              scaleMs={scaleMs} durationMs={turn.measurements!.durationMs}
              at={marks(habit, turn.transcript?.words ?? [], turn.measurements!, hedgePhrases)}
            />
          </View>
        );
      })}
      <View style={s.legend}>
        <Text style={s.small}>0:00</Text>
        <Text style={s.small}>{LEGEND[habit]}</Text>
        <Text style={s.small}>{clock(scaleMs)}</Text>
      </View>
      <Alert>{error}</Alert>

      <View style={{ marginTop: 22 }}>
        <View style={s.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={[s.small, s.name]} />
          <Text style={[s.small, s.value]}>First</Text>
          <Text style={[s.small, s.value]}>Second</Text>
          <Text style={[s.small, s.change]} />
        </View>
        {compareRows(first.measurements!, second.measurements!).map((r) => (
          <View key={r.label} style={s.row} accessible accessibilityLabel={`${r.label}: first ${r.before}, second ${r.after}. ${r.change}`}>
            <Text style={[s.cell, s.name]}>{r.label}</Text>
            <Text style={[s.cell, s.value, { color: color.grey }]}>{r.before}</Text>
            <Text style={[s.cell, s.value, { fontFamily: font.semiBold }]}>{r.after}</Text>
            <Text
              style={[s.cell, s.change, {
                color: r.change === "Better" ? color.blue : r.change === "Worse" ? color.red : color.grey,
              }]}
            >
              {r.change}
            </Text>
          </View>
        ))}
      </View>

      <Disclosure name="transcripts">
        <View style={{ gap: 18 }}>
          {attempts.map(([name, turn]) => (
            <View key={name}>
              <Text accessibilityRole="header" style={s.label}>{`${name} attempt`}</Text>
              <Body>{curly(turn.transcript?.text ?? "")}</Body>
            </View>
          ))}
        </View>
      </Disclosure>

      <View style={{ flex: 1, minHeight: 24 }} />
      <Alert>{againError}</Alert>
      <View style={s.buttons}>
        <View style={{ flex: 1 }}><Button label="Done" onPress={onDone} /></View>
        <View style={{ flex: 1 }}><Button outline label="Go again" disabled={starting} onPress={() => void again()} /></View>
      </View>
    </Screen>
  );
}

/** One attempt on a time scale. The heading above says the same in words. */
function Strip({ scaleMs, durationMs, at }: { scaleMs: number; durationMs: number; at: number[] }) {
  const [width, setWidth] = useState(0);
  const x = (ms: number) => (Math.min(ms, scaleMs) / scaleMs) * width;
  const ticks = Array.from({ length: 61 }, (_, i) => `M${(i / 60) * width} 34V${i % 10 === 0 ? 14 : 22}`).join("");
  return (
    <View
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)} style={{ height: 38 }}
      accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
    >
      {width > 0 && (
        <Svg width={width} height={38}>
          <Path d={ticks} stroke={color.ink} strokeWidth={1} opacity={0.45} />
          <Path d={`M0 35H${x(durationMs)}`} stroke={color.ink} strokeWidth={2.5} />
          {at.map((ms, i) => <Path key={i} d={`M${Math.max(2.5, x(ms))} 0V34`} stroke={color.blue} strokeWidth={5} />)}
        </Svg>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  title: { marginTop: 8, fontSize: 56, lineHeight: 58, letterSpacing: -1 },
  small: { fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: color.grey },
  label: { flexShrink: 1, fontFamily: font.semiBold, fontSize: 18, lineHeight: 26, color: color.ink },
  attempt: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  play: { minHeight: 44, minWidth: 44, alignItems: "flex-end", justifyContent: "center" },
  legend: { marginTop: 6, flexDirection: "row", justifyContent: "space-between", gap: 8 },
  row: { flexDirection: "row", alignItems: "baseline", paddingVertical: 7 },
  cell: { fontFamily: font.regular, fontSize: 17, lineHeight: 24, color: color.ink, fontVariant: ["tabular-nums"] },
  name: { flex: 1.5 },
  value: { flex: 0.9, textAlign: "right" },
  change: { flex: 1.1, textAlign: "right" },
  buttons: { flexDirection: "row", gap: 12 },
});
