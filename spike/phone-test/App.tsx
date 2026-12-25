// Throwaway phone test. Not product code.
import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioRecorder,
} from "expo-audio";
import { useKeepAwake } from "expo-keep-awake";
import * as Sharing from "expo-sharing";
import { StatusBar } from "expo-status-bar";
import { useEffect, useRef, useState } from "react";
import { AppState, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

const SCRIPT =
  "Um, the roadmap slipped by, uh, three weeks. Um, we found a problem in testing and, um, I think we should cut scope. " +
  "Uh, the new date is March 14. Um, legal has signed off, and, uh, sales is, um, already telling customers. " +
  "So, uh, I need, um, a decision today.";

const TESTS = [
  "1. Record 60 seconds, then play it back. You should hear all of it.",
  "2. Force-quit Expo Go, reopen this app, record again and play it back.",
  "3. Record, lock the phone at about 20 seconds, then unlock. The take should be saved and play back up to the lock.",
  "4. Record yourself reading the script below, every um and uh included. Share that take to Files or yourself.",
];

type Take = { uri: string; seconds: number; endedBy: "you" | "interruption"; quietest: number; loudest: number };

export default function App() {
  useKeepAwake();
  const recorder = useAudioRecorder({
    ...RecordingPresets.HIGH_QUALITY,
    isMeteringEnabled: true,
    directory: "document",
  });
  const player = useAudioPlayer(null);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [level, setLevel] = useState<number | null>(null);
  const [takes, setTakes] = useState<Take[]>([]);
  const [error, setError] = useState<string | null>(null);
  const busy = useRef(false);
  const lastMs = useRef(0);
  const levels = useRef<number[]>([]);

  function attempt(work: () => Promise<void>) {
    if (busy.current) return;
    busy.current = true;
    setError(null);
    work()
      .catch((e) => setError(e instanceof Error ? e.message : String(e)))
      .finally(() => (busy.current = false));
  }

  const start = () =>
    attempt(async () => {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) throw new Error("Microphone is off. Turn it on in Settings > Apps > Expo Go.");
      player.pause();
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      lastMs.current = 0;
      levels.current = [];
      setElapsed(0);
      recorder.record();
      setRecording(true);
    });

  const finish = (endedBy: Take["endedBy"]) =>
    attempt(async () => {
      setRecording(false);
      await recorder.stop();
      // Without this, iPhone plays back through the quiet earpiece.
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      const uri = recorder.uri;
      if (!uri) throw new Error("Recording stopped but no file was saved.");
      const heard = levels.current.length ? levels.current : [NaN];
      const take: Take = {
        uri,
        seconds: lastMs.current / 1000,
        endedBy,
        quietest: Math.min(...heard),
        loudest: Math.max(...heard),
      };
      setTakes((t) => [take, ...t]);
    });

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => {
      const s = recorder.getStatus();
      if (s.isRecording) {
        lastMs.current = s.durationMillis;
        setElapsed(s.durationMillis);
        if (typeof s.metering === "number") {
          levels.current.push(s.metering);
          setLevel(s.metering);
        }
      } else if (lastMs.current > 0) {
        finish("interruption"); // a call or Siri paused the recorder
      }
    }, 100);
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") finish("interruption");
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [recording]);

  const play = (uri: string) =>
    attempt(async () => {
      player.replace({ uri });
      player.play();
    });

  const share = (uri: string) =>
    attempt(() => Sharing.shareAsync(uri, { mimeType: "audio/mp4", UTI: "public.mpeg-4-audio" }));

  return (
    <View style={s.screen}>
      <StatusBar style="dark" />
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>Phone test</Text>
        {TESTS.map((t) => (
          <Text key={t} style={s.body}>{t}</Text>
        ))}
        <Text style={s.script}>{SCRIPT}</Text>
        {error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
        {takes.map((t, i) => (
          <View key={t.uri} style={s.take}>
            <Text style={s.takeTitle}>
              Take {takes.length - i}: {t.seconds.toFixed(1)} s, ended by {t.endedBy}
            </Text>
            <Text style={s.body}>
              Loudness {t.quietest.toFixed(0)} to {t.loudest.toFixed(0)} dB
            </Text>
            <View style={s.row}>
              <Button label="Play" disabled={recording} onPress={() => play(t.uri)} />
              <Button label="Share" disabled={recording} onPress={() => share(t.uri)} />
            </View>
          </View>
        ))}
      </ScrollView>
      <View style={s.footer}>
        <Text style={s.timer}>
          {(elapsed / 1000).toFixed(1)} s{recording && level !== null ? `   ${level.toFixed(0)} dB` : ""}
        </Text>
        <Button big label={recording ? "Stop" : "Record"} onPress={() => (recording ? finish("you") : start())} />
      </View>
    </View>
  );
}

function Button(p: { label: string; onPress(): void; disabled?: boolean; big?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={p.disabled}
      onPress={p.onPress}
      style={[s.button, p.big && s.big, p.disabled && { opacity: 0.4 }]}
    >
      <Text style={s.buttonText}>{p.label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#fff" },
  content: { padding: 20, paddingTop: 72, gap: 12 },
  title: { fontSize: 28, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 22, color: "#222" },
  script: { fontSize: 18, lineHeight: 28, padding: 14, backgroundColor: "#f1f1ee", borderRadius: 8 },
  error: { fontSize: 16, color: "#a40000" },
  take: { borderTopWidth: 1, borderColor: "#ccc", paddingTop: 12, gap: 6 },
  takeTitle: { fontSize: 17, fontWeight: "600" },
  row: { flexDirection: "row", gap: 10 },
  footer: { padding: 20, paddingBottom: 40, borderTopWidth: 1, borderColor: "#ddd", gap: 10 },
  timer: { fontSize: 20, textAlign: "center", fontVariant: ["tabular-nums"] },
  button: { minHeight: 48, paddingHorizontal: 22, borderRadius: 8, backgroundColor: "#1a1a1a", justifyContent: "center", alignItems: "center" },
  big: { minHeight: 60 },
  buttonText: { color: "#fff", fontSize: 18, fontWeight: "600" },
});
