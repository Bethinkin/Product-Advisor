import { File } from "expo-file-system";
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { type Recording, useRecorder } from "../record/use-recorder";
import { color, font } from "../theme";
import { Dial } from "./dial";
import { Body, Button, Heading, QuietButton } from "./ui";

const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

type Props = { limitSeconds: number; autoStart?: boolean; onRecording(r: Recording): void };
type Problem = "microphone_denied" | "failed" | null;

export function Recorder({ limitSeconds, autoStart, onRecording }: Props) {
  const [problem, setProblem] = useState<Problem>(null);
  const [interrupted, setInterrupted] = useState<Recording | null>(null);
  const starting = useRef(false);
  const { status, elapsedMs, open, start, stop } = useRecorder({
    limitMs: limitSeconds * 1000,
    onEnd(recording) {
      AccessibilityInfo.announceForAccessibility("Recording stopped");
      if (recording.endedBy !== "interruption") onRecording(recording);
      else if (recording.durationMs > 0) setInterrupted(recording);
      else setProblem("failed");
    },
  });

  async function begin() {
    if (starting.current) return;
    starting.current = true;
    setProblem(null);
    setInterrupted(null);
    try {
      await open();
      start();
      AccessibilityInfo.announceForAccessibility("Recording started");
    } catch (e) {
      setProblem(e instanceof Error && e.message === "microphone_denied" ? "microphone_denied" : "failed");
    } finally {
      starting.current = false;
    }
  }

  useEffect(() => {
    if (autoStart) void begin();
    // Only when the recorder first appears.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (problem) {
    const off = problem === "microphone_denied";
    return (
      <View style={s.fill}>
        <View style={s.message}>
          <Heading>{off ? "Your microphone is off for this app." : "Recording didn’t start."}</Heading>
          <Body>
            {off
              ? "Open iPhone Settings, find this app, and turn on Microphone. Then come back here."
              : "Something else may be using the microphone. End any call, then try again."}
          </Body>
        </View>
        {off && <Button label="Open iPhone Settings" onPress={() => void Linking.openSettings()} />}
        {off ? <QuietButton label="Try again" onPress={() => void begin()} /> : <Button label="Try again" onPress={() => void begin()} />}
      </View>
    );
  }

  if (interrupted) {
    const seconds = Math.floor(interrupted.durationMs / 1000);
    return (
      <View style={s.fill}>
        <Heading>{`You were cut off. We kept the first ${seconds} ${seconds === 1 ? "second" : "seconds"}.`}</Heading>
        <View style={s.middle}><Dial limitSeconds={limitSeconds} elapsedMs={interrupted.durationMs} /></View>
        <View style={{ gap: 12 }}>
          <Button label="Use what I have" onPress={() => onRecording(interrupted)} />
          <Button
            outline label="Record again"
            onPress={() => {
              const old = new File(interrupted.uri);
              if (old.exists) old.delete();
              void begin();
            }}
          />
        </View>
      </View>
    );
  }

  const recording = status === "recording";
  const seconds = Math.floor(elapsedMs / 1000);
  const over = seconds - limitSeconds;
  return (
    <View style={s.fill}>
      <View style={s.middle}><Dial limitSeconds={limitSeconds} elapsedMs={recording ? elapsedMs : 0} /></View>
      <View style={s.row}>
        <View style={{ flexShrink: 1 }}>
          <Text style={s.clock}>{clock(recording ? seconds : 0)}</Text>
          <Text style={[s.limit, over > 0 && { color: color.red, fontFamily: font.semiBold }]}>
            {recording && over > 0 ? `${clock(over)} over` : `of ${clock(limitSeconds)}`}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={recording ? "Stop recording" : "Record your answer"}
          onPress={() => void (recording ? stop() : begin())}
          style={({ pressed }) => [s.crown, pressed && { transform: [{ scale: 0.97 }] }]}
        >
          <Image source={require("../../assets/dial/crown.png")} style={s.crownImage} />
          <View style={recording ? s.square : s.dot} />
          <Text style={s.crownLabel}>{recording ? "Stop" : "Record"}</Text>
        </Pressable>
      </View>
      <Text style={s.reminder}>Leave out names, figures and anything confidential.</Text>
    </View>
  );
}

const CROWN = 116;
const s = StyleSheet.create({
  fill: { flex: 1 },
  message: { flex: 1, justifyContent: "center", gap: 16 },
  middle: { flex: 1, justifyContent: "center", paddingVertical: 16 },
  row: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  clock: { fontFamily: font.narrow, fontSize: 68, lineHeight: 72, letterSpacing: -1, color: color.ink, fontVariant: ["tabular-nums"] },
  limit: { fontFamily: font.regular, fontSize: 17, color: color.grey },
  crown: { alignItems: "center", gap: 6 },
  crownImage: { width: CROWN, height: CROWN },
  dot: { position: "absolute", top: CROWN / 2 - 11, width: 22, height: 22, borderRadius: 11, backgroundColor: color.red },
  square: { position: "absolute", top: CROWN / 2 - 12, width: 24, height: 24, borderRadius: 4, backgroundColor: color.ink },
  crownLabel: { fontFamily: font.semiBold, fontSize: 17, color: color.ink },
  reminder: { marginTop: 16, fontFamily: font.regular, fontSize: 15, lineHeight: 21, color: color.grey },
});
