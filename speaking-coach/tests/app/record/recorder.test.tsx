import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { AppState } from "react-native";
import { Recorder } from "../../../src/components/recorder";
import type { Recording } from "../../../src/record/use-recorder";

const mockMic = {
  granted: true, startedAt: null as number | null, stoppedAt: 0, interrupted: false, metering: -30 as number | undefined,
  prepared: false, log: [] as string[],
};
jest.mock("expo-audio", () => {
  const recorder = {
    uri: "file:///take.m4a",
    prepareToRecordAsync: async () => { mockMic.prepared = true; mockMic.startedAt = null; },
    record: () => {
      if (!mockMic.prepared) throw new Error("not prepared");
      mockMic.startedAt = Date.now();
      mockMic.log.push("record");
    },
    stop: async () => { mockMic.prepared = false; mockMic.startedAt = null; mockMic.log.push("stop"); },
    getStatus: () => ({
      isRecording: mockMic.startedAt !== null && !mockMic.interrupted,
      durationMillis: mockMic.startedAt === null ? 0 : Date.now() - mockMic.startedAt,
      metering: mockMic.metering,
    }),
  };
  return {
    RecordingPresets: { HIGH_QUALITY: { extension: ".m4a" } },
    useAudioRecorder: () => recorder,
    requestRecordingPermissionsAsync: async () => ({ granted: mockMic.granted }),
    setAudioModeAsync: async (mode: { allowsRecording: boolean }) => void mockMic.log.push(mode.allowsRecording ? "mic mode" : "speaker mode"),
  };
});
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(async () => void mockMic.log.push("awake")),
  deactivateKeepAwake: jest.fn(async () => void mockMic.log.push("may sleep")),
}));
jest.mock("expo-file-system", () => jest.requireActual("./fake-files"));

let appState: (state: string) => void;
let taken: Recording[];

beforeEach(() => {
  jest.useFakeTimers();
  taken = [];
  Object.assign(mockMic, { granted: true, startedAt: null, interrupted: false, metering: -30, prepared: false, log: [] });
  jest.spyOn(AppState, "addEventListener").mockImplementation((_, listener) => {
    appState = listener as typeof appState;
    return { remove: jest.fn() };
  });
});
afterEach(() => jest.useRealTimers());

const show = (autoStart = false) =>
  render(<Recorder limitSeconds={30} autoStart={autoStart} onRecording={(r) => taken.push(r)} />);
const pass = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const press = (name: string | RegExp) => fireEvent.press(screen.getByRole("button", { name }));

async function begin() {
  await show();
  await press("Record your answer");
  await pass(0);
}

test("shows elapsed time against the limit, and Stop saves the take", async () => {
  await begin();
  await pass(12_000);
  expect(screen.getByText("0:12")).toBeOnTheScreen();
  expect(screen.getByText("of 0:30")).toBeOnTheScreen();
  await press("Stop recording");
  await pass(0);
  expect(taken).toEqual([{ uri: "file:///take.m4a", durationMs: 12_000, envelope: expect.any(Array), endedBy: "user" }]);
});

test("keeps the screen on while recording, and plays back through the speaker afterwards", async () => {
  await begin();
  await pass(1000);
  await press("Stop recording");
  await pass(0);
  expect(mockMic.log).toEqual(["mic mode", "awake", "record", "stop", "speaker mode", "may sleep"]);
});

test('stops at limit + 30 s with endedBy "limit"', async () => {
  await begin();
  await pass(45_000);
  expect(screen.getByText("0:15 over")).toBeOnTheScreen();
  expect(taken).toEqual([]);
  await pass(15_200);
  expect(taken).toHaveLength(1);
  expect(taken[0]).toMatchObject({ endedBy: "limit", durationMs: 60_000 });
});

test("app moving to background at 20 s offers the captured take", async () => {
  await begin();
  await pass(20_000);
  await act(async () => appState("background"));
  await pass(0);
  expect(taken).toEqual([]);
  expect(screen.getByText(/We kept the first 20 seconds/)).toBeOnTheScreen();
  await press("Use what I have");
  expect(taken).toEqual([expect.objectContaining({ endedBy: "interruption", durationMs: 20_000, uri: "file:///take.m4a" })]);
});

test("a call that stops the recorder is an interruption, and the take can be recorded again", async () => {
  await begin();
  await pass(8000);
  mockMic.interrupted = true;
  await pass(200);
  mockMic.interrupted = false;
  await press("Record again");
  await pass(5000);
  await press("Stop recording");
  await pass(0);
  expect(taken).toEqual([expect.objectContaining({ endedBy: "user", durationMs: 5000 })]);
});

test('a brief "inactive" state, such as opening Control Center, does not end the recording', async () => {
  await begin();
  await pass(5000);
  await act(async () => appState("inactive"));
  await act(async () => appState("active"));
  await pass(5000);
  expect(screen.getByText("0:10")).toBeOnTheScreen();
});

test("microphone off explains the fix and can try again", async () => {
  mockMic.granted = false;
  await begin();
  expect(screen.getByText("Your microphone is off for this app.")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Open iPhone Settings" })).toBeOnTheScreen();
  mockMic.granted = true;
  await press("Try again");
  await pass(1000);
  expect(screen.getByRole("button", { name: "Stop recording" })).toBeOnTheScreen();
});

test("envelope has one value per 100 ms", async () => {
  await begin();
  await pass(3000);
  await press("Stop recording");
  await pass(0);
  expect(taken[0]!.envelope).toEqual(Array(30).fill(-30));
});

test("envelope is null when no levels are reported", async () => {
  mockMic.metering = undefined;
  await begin();
  await pass(3000);
  await press("Stop recording");
  await pass(0);
  expect(taken[0]!.envelope).toBeNull();
});

test("autoStart records without a tap", async () => {
  await show(true);
  await pass(2000);
  expect(screen.getByText("0:02")).toBeOnTheScreen();
});

test("tapping Stop twice saves one take", async () => {
  await begin();
  await pass(6000);
  const stop = screen.getByRole("button", { name: "Stop recording" });
  await fireEvent.press(stop);
  await fireEvent.press(stop);
  await pass(500);
  expect(taken).toHaveLength(1);
});
