import { useRef, useState } from "react";
import { AccessibilityInfo } from "react-native";
import { type Recording, useRecorder } from "./use-recorder";

/** One recording, with the ways it can go wrong. `open` gets the microphone ready and `start` records. */
export function useTake(limitSeconds: number, onRecording: (r: Recording) => void) {
  const [problem, setProblem] = useState<"microphone_denied" | "failed" | null>(null);
  const [interrupted, setInterrupted] = useState<Recording | null>(null);
  const opening = useRef(false);
  const recorder = useRecorder({
    limitMs: limitSeconds * 1000,
    onEnd(recording) {
      AccessibilityInfo.announceForAccessibility("Recording stopped");
      if (recording.endedBy !== "interruption") onRecording(recording);
      else if (recording.durationMs > 0) setInterrupted(recording);
      else setProblem("failed");
    },
  });

  /** False when the microphone can't be used, or is already being opened. */
  async function open(): Promise<boolean> {
    if (opening.current) return false;
    opening.current = true;
    setProblem(null);
    setInterrupted(null);
    try {
      await recorder.open();
      return true;
    } catch (e) {
      setProblem(e instanceof Error && e.message === "microphone_denied" ? "microphone_denied" : "failed");
      return false;
    } finally {
      opening.current = false;
    }
  }

  function start() {
    try {
      recorder.start();
      AccessibilityInfo.announceForAccessibility("Recording started");
    } catch {
      setProblem("failed");
    }
  }

  return { problem, interrupted, recording: recorder.status === "recording", elapsedMs: recorder.elapsedMs, open, start, stop: recorder.stop };
}
