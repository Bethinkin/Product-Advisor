import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { useEffect, useRef, useState } from "react";
import { getAudio } from "../reps";

/** Plays one saved recording at a time, always from the start. */
export function usePlayback() {
  const player = useAudioPlayer(null);
  const { playing } = useAudioPlayerStatus(player);
  const [current, setCurrent] = useState<string | null>(null);
  const [error, setError] = useState("");
  // Only the newest tap may play. Leaving the screen counts as a newer tap.
  const newest = useRef(0);
  useEffect(() => () => void newest.current++, []);

  async function toggle(turnId: string) {
    const tap = ++newest.current;
    setError("");
    const stop = playing && current === turnId;
    if (playing) player.pause();
    if (stop) return;
    try {
      const { url } = await getAudio(turnId);
      // Without this, a phone on silent plays nothing.
      await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
      if (tap !== newest.current) return;
      player.replace({ uri: url });
      player.play();
      setCurrent(turnId);
    } catch (e) {
      if (tap === newest.current) setError((e as Error).message);
    }
  }

  return { playing: playing ? current : null, error, toggle };
}
