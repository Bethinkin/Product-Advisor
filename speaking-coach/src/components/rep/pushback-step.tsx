import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { asker } from "../../../core/scenarios/asker.ts";
import type { Recording } from "../../record/use-recorder";
import { useTake } from "../../record/use-take";
import { curly } from "../../text";
import { color, font } from "../../theme";
import { Crown } from "../crown";
import { Screen } from "../screen";
import { CutOff, MicrophoneProblem } from "../take-problem";
import { QuietButton } from "../ui";

const COUNTDOWN = 3;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

type Props = { listener: string; question: string; limitSeconds: number; onRecording(r: Recording): void; onSkip(): void };

/** The question stays hidden until the tap. The same tap opens the microphone, so its prompt never interrupts the countdown. */
export function PushbackStep({ listener, question, limitSeconds, onRecording, onSkip }: Props) {
  const { problem, interrupted, recording, elapsedMs, open, start, stop } = useTake(limitSeconds, onRecording);
  const [shown, setShown] = useState(false);
  /** Seconds left before recording starts. Null when not counting. */
  const [count, setCount] = useState<number | null>(null);

  async function face() {
    if (!(await open())) return;
    setShown(true);
    setCount(COUNTDOWN);
  }

  const counting = count !== null;
  useEffect(() => {
    if (!counting) return;
    let left = COUNTDOWN;
    const timer = setInterval(() => {
      left -= 1;
      setCount(left || null);
      if (left > 0) return;
      clearInterval(timer);
      start();
    }, 1000);
    return () => clearInterval(timer);
    // Only when a countdown begins or ends.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [counting]);

  if (problem) return <Screen><MicrophoneProblem problem={problem} onRetry={() => void face()} /></Screen>;
  if (interrupted) {
    return (
      <Screen>
        <CutOff recording={interrupted} limitSeconds={limitSeconds} onUse={() => onRecording(interrupted)} onAgain={() => void face()} />
      </Screen>
    );
  }

  if (!shown) {
    return (
      <Screen red>
        <View style={s.middle}>
          <Text accessibilityRole="header" style={s.title}>{`${asker(listener)} has a follow-up.`}</Text>
          <Text style={s.body}>You start recording three seconds after you see it. You get one take.</Text>
        </View>
        <Crown light size={156} label="Show me the question" caption="Show me the question" onPress={() => void face()} />
        <View style={{ height: 12 }} />
        <QuietButton light label="Skip to the verdict" onPress={onSkip} />
      </Screen>
    );
  }

  const seconds = Math.floor(elapsedMs / 1000);
  const over = seconds - limitSeconds;
  return (
    <Screen red>
      <Text style={s.status}>{`${asker(listener)} pushes back`}</Text>
      {/* 25 words at most. Longer questions get smaller type so the clock stays on screen. */}
      <Text accessibilityRole="header" style={[s.question, question.length > 45 && s.long, question.length > 90 && s.longer]}>
        {curly(question)}
      </Text>
      <View style={{ flex: 1, minHeight: 24 }} />
      <View style={s.row}>
        <View style={{ flexShrink: 1 }}>
          <Text accessibilityLiveRegion={recording ? "none" : "polite"} style={s.number}>
            {recording ? clock(seconds) : String(count ?? 1)}
          </Text>
          <Text style={s.status}>
            {!recording ? "Recording starts by itself" : over > 0 ? `${clock(over)} over` : "Recording. One take."}
          </Text>
        </View>
        {recording && <Crown light label="Stop recording" caption="Stop" mark="stop" onPress={() => void stop()} />}
      </View>
    </Screen>
  );
}

const s = StyleSheet.create({
  middle: { flex: 1, justifyContent: "center", gap: 24, paddingVertical: 24 },
  title: { fontFamily: font.narrow, fontSize: 80, lineHeight: 82, letterSpacing: -1.4, color: color.white },
  body: { fontFamily: font.regular, fontSize: 21, lineHeight: 29, color: color.paleRose },
  status: { fontFamily: font.regular, fontSize: 19, lineHeight: 26, color: color.paleRose },
  question: { marginTop: 14, fontFamily: font.narrow, fontSize: 84, lineHeight: 84, letterSpacing: -1.6, color: color.white },
  long: { fontSize: 60, lineHeight: 62, letterSpacing: -1 },
  longer: { fontSize: 46, lineHeight: 49, letterSpacing: -0.6 },
  row: { minHeight: 146, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
  number: { fontFamily: font.narrow, fontSize: 108, lineHeight: 112, letterSpacing: -2, color: color.white, fontVariant: ["tabular-nums"] },
});
