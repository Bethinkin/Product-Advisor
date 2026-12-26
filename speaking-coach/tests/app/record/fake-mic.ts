/** Stands in for expo-audio and expo-keep-awake. Time comes from the fake clock. */
export const mic = {
  granted: true, startedAt: null as number | null, interrupted: false, metering: -30 as number | undefined,
  prepared: false, log: [] as string[],
};
/** What the player was told to do, such as "load u", "play" and "pause". */
export const speaker = { log: [] as string[], playing: false };
const player = {
  replace: ({ uri }: { uri: string }) => void speaker.log.push(`load ${uri}`),
  play: () => { speaker.playing = true; speaker.log.push("play"); },
  pause: () => { speaker.playing = false; speaker.log.push("pause"); },
};
export const resetMic = () => {
  Object.assign(speaker, { log: [], playing: false });
  Object.assign(mic, { granted: true, startedAt: null, interrupted: false, metering: -30, prepared: false, log: [] });
};

const recorder = {
  uri: "file:///take.m4a",
  prepareToRecordAsync: async () => { mic.prepared = true; mic.startedAt = null; },
  record: () => {
    if (!mic.prepared) throw new Error("not prepared");
    mic.startedAt = Date.now();
    mic.log.push("record");
  },
  stop: async () => { mic.prepared = false; mic.startedAt = null; mic.log.push("stop"); },
  getStatus: () => ({
    isRecording: mic.startedAt !== null && !mic.interrupted,
    durationMillis: mic.startedAt === null ? 0 : Date.now() - mic.startedAt,
    metering: mic.metering,
  }),
};

export const audio = {
  RecordingPresets: { HIGH_QUALITY: { extension: ".m4a" } },
  useAudioRecorder: () => recorder,
  useAudioPlayer: () => player,
  useAudioPlayerStatus: () => ({ playing: speaker.playing }),
  requestRecordingPermissionsAsync: async () => ({ granted: mic.granted }),
  setAudioModeAsync: async (mode: { allowsRecording: boolean }) => void mic.log.push(mode.allowsRecording ? "mic mode" : "speaker mode"),
};
export const keepAwake = {
  activateKeepAwakeAsync: async () => void mic.log.push("awake"),
  deactivateKeepAwake: async () => void mic.log.push("may sleep"),
};
