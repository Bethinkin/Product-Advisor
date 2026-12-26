import { type ReactNode, useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import type { Recording } from "../record/use-recorder";
import { useTake } from "../record/use-take";
import { color, font } from "../theme";
import { Crown } from "./crown";
import { Dial } from "./dial";
import { CutOff, MicrophoneProblem } from "./take-problem";
import { QuietButton } from "./ui";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

type Props = {
  limitSeconds: number;
  autoStart?: boolean;
  /** Hidden while a problem message takes its place. */
  question?: ReactNode;
  onRecording(r: Recording): void;
  /** Offered only while nothing is being recorded. */
  onLeave?(): void;
};

export function Recorder({ limitSeconds, autoStart, question, onRecording, onLeave }: Props) {
  const { problem, interrupted, recording, elapsedMs, open, start, stop } = useTake(limitSeconds, onRecording);
  const begin = async () => {
    if (await open()) start();
  };

  useEffect(() => {
    if (autoStart) void begin();
    // Only when the recorder first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (problem) return <MicrophoneProblem problem={problem} onRetry={() => void begin()} onLeave={onLeave} />;
  if (interrupted) {
    return (
      <CutOff recording={interrupted} limitSeconds={limitSeconds} onUse={() => onRecording(interrupted)} onAgain={() => void begin()} />
    );
  }

  const seconds = Math.floor(elapsedMs / 1000);
  const over = seconds - limitSeconds;
  return (
    <View style={s.fill}>
      {question}
      <View style={s.middle}><Dial limitSeconds={limitSeconds} elapsedMs={recording ? elapsedMs : 0} /></View>
      <View style={s.row}>
        <View style={{ flexShrink: 1 }}>
          <Text style={s.clock}>{clock(recording ? seconds : 0)}</Text>
          <Text style={[s.limit, over > 0 && { color: color.red, fontFamily: font.semiBold }]}>
            {recording && over > 0 ? `${clock(over)} over` : `of ${clock(limitSeconds)}`}
          </Text>
        </View>
        <Crown
          label={recording ? "Stop recording" : "Record your answer"}
          caption={recording ? "Stop" : "Record"}
          mark={recording ? "stop" : "record"}
          onPress={() => void (recording ? stop() : begin())}
        />
      </View>
      <Text style={s.reminder}>Leave out names, figures and anything confidential.</Text>
      {onLeave && !recording && <QuietButton label="Back to Today" onPress={onLeave} />}
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  middle: { flex: 1, justifyContent: "center", paddingVertical: 16 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  clock: { fontFamily: font.narrow, fontSize: 68, lineHeight: 72, letterSpacing: -1, color: color.ink, fontVariant: ["tabular-nums"] },
  limit: { fontFamily: font.regular, fontSize: 17, color: color.grey },
  reminder: { marginTop: 16, fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: color.grey },
});
