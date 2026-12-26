import { RecordingPresets, requestRecordingPermissionsAsync, setAudioModeAsync, useAudioRecorder } from "expo-audio";
import { activateKeepAwakeAsync, deactivateKeepAwake } from "expo-keep-awake";
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";

export type Recording = {
  uri: string;
  durationMs: number;
  /** One loudness level in decibels per 100 ms, or null when the phone reports none. */
  envelope: number[] | null;
  endedBy: "user" | "limit" | "interruption";
};

const TICK_MS = 100;
const GRACE_MS = 30_000;
const KEEP_AWAKE = "recording";

export function useRecorder({ limitMs, onEnd }: { limitMs: number; onEnd(r: Recording): void }) {
  const recorder = useAudioRecorder({ ...RecordingPresets.HIGH_QUALITY!, isMeteringEnabled: true, directory: "document" });
  const [status, setStatus] = useState<"idle" | "recording">("idle");
  const [elapsedMs, setElapsedMs] = useState(0);
  const take = useRef({ durationMs: 0, levels: [] as number[], open: false });

  /** Asks for the microphone and gets it ready. Rejects with "microphone_denied". */
  async function open() {
    const { granted } = await requestRecordingPermissionsAsync();
    if (!granted) throw new Error("microphone_denied");
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
  }

  function start() {
    take.current = { durationMs: 0, levels: [], open: true };
    setElapsedMs(0);
    activateKeepAwakeAsync(KEEP_AWAKE).catch(() => {});
    recorder.record();
    setStatus("recording");
  }

  async function finish(endedBy: Recording["endedBy"]) {
    if (!take.current.open) return;
    take.current.open = false;
    const { durationMs, levels } = take.current;
    try {
      await recorder.stop();
      // Without this, iPhone plays back through the quiet earpiece.
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    } finally {
      deactivateKeepAwake(KEEP_AWAKE).catch(() => {});
      setStatus("idle");
    }
    if (recorder.uri) onEnd({ uri: recorder.uri, durationMs, envelope: levels.length ? levels : null, endedBy });
  }

  // The timer below outlives renders, so it always calls the newest finish.
  const latestFinish = useRef(finish);
  latestFinish.current = finish;

  useEffect(() => {
    if (status !== "recording") return;
    const timer = setInterval(() => {
      const now = recorder.getStatus();
      if (!now.isRecording) {
        // A call or Siri stopped it.
        void latestFinish.current("interruption");
        return;
      }
      take.current.durationMs = Math.round(now.durationMillis);
      setElapsedMs(take.current.durationMs);
      if (typeof now.metering === "number") {
        // Timers can run late, so fill to the clock to keep one level per 100 ms.
        while (take.current.levels.length < Math.floor(now.durationMillis / TICK_MS)) take.current.levels.push(now.metering);
      }
      if (now.durationMillis >= limitMs + GRACE_MS) void latestFinish.current("limit");
    }, TICK_MS);
    // "inactive" is brief, as when Control Center opens. "background" is a lock or another app.
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "background") void latestFinish.current("interruption");
    });
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, [status, limitMs, recorder]);

  // Leaving the screen lets the phone sleep again.
  useEffect(() => () => void deactivateKeepAwake(KEEP_AWAKE).catch(() => {}), []);

  return { status, elapsedMs, open, start, stop: () => finish("user") };
}
