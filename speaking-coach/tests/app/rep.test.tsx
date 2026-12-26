import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { StyleSheet } from "react-native";
import { queue } from "../../src/record/queue";
import { disk, phone } from "./record/fake-files";
import { mic, resetMic } from "./record/fake-mic";

jest.mock("expo-audio", () => jest.requireActual("./record/fake-mic").audio);
jest.mock("expo-keep-awake", () => jest.requireActual("./record/fake-mic").keepAwake);
jest.mock("expo-file-system", () => jest.requireActual("./record/fake-files"));
jest.mock("expo-font", () => ({ ...jest.requireActual("expo-font"), useFonts: () => [true, null] }));

const mockServer = { storageUp: true };
jest.mock("../../src/supabase", () => ({
  functionsUrl: "https://x.test/api",
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { access_token: "t" } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    },
    storage: { from: () => ({ uploadToSignedUrl: async () => ({ error: mockServer.storageUp ? null : new Error("offline") }) }) },
  },
}));

const measurements = { durationMs: 26_000, hedgeCount: 13, fillerCount: 1, longPauseCount: 2 };
const verdict = {
  focusHabit: "hedging", verdict: 'The CEO asked for a yes or no and got "I think yes, probably".',
  fix: "Open with yes and the ship date.", exampleOpening: "Yes, we ship by March 28.", evidenceQuotes: [],
};
const scenario = { id: "hedging-01", habit: "hedging", listener: "CEO", question: "Yes or no: will this ship by the end of the quarter?", limitSeconds: 30 };

/** Holds one rep the way the server does. The integration tests prove the real rules. */
let rep: any;
let privacyAcceptedAt: string | null;
let processAs: "ready" | "no_speech" | "transcription_failed";
let coachUp: boolean;
let online: boolean;
let calls: string[];

const reply = (status: number, body: object) => ({ status, json: async () => body });
const fail = (status: number, code: string, more = {}) => reply(status, { ...more, error: { code, message: code } });

beforeEach(() => {
  disk.clear();
  disk.set("file:///take.m4a", "audio");
  phone.root = "file:///container-1/Documents";
  resetMic();
  rep = { id: "r1", scenario, pushbackText: null, pushbackSkipped: false, abandoned: false, turns: {}, assessments: {} };
  privacyAcceptedAt = "2026-01-01";
  processAs = "ready";
  coachUp = online = mockServer.storageUp = true;
  calls = [];
  globalThis.fetch = jest.fn(async (url: string, init: { method: string; body?: string }) => {
    if (!online) throw new TypeError("Network request failed");
    const call = `${init.method} ${url.replace("https://x.test/api", "")}`;
    const body = init.body ? JSON.parse(init.body) : {};
    calls.push(call);
    if (call === "POST /reps") return reply(200, { repId: "r1" });
    if (call === "GET /reps/r1") return reply(200, structuredClone(rep));
    if (call.endsWith("/profile")) {
      if (body.privacyAccepted) privacyAcceptedAt = "2026-01-02";
      return reply(200, { profile: { privacyAcceptedAt } });
    }
    if (call === "POST /reps/r1/turns") return reply(200, { turnId: "t1", path: "p", uploadToken: "u" });
    if (call === "POST /turns/t1/process") {
      if (!mockServer.storageUp) return fail(409, "wrong_step");
      if (processAs === "transcription_failed") return fail(502, processAs);
      if (processAs === "no_speech") return fail(422, processAs);
      rep.turns.answer = { id: "t1", kind: "answer", status: "ready", measurements };
      return reply(200, { status: "ready", transcript: null, measurements });
    }
    if (call === "PATCH /reps/r1") {
      rep.pushbackSkipped = true;
      return reply(200, { step: "verdict" });
    }
    if (call === "POST /reps/r1/verdict") {
      if (!coachUp) return fail(502, "coach_failed", { measurements });
      rep.assessments.verdict = verdict;
      return reply(200, { verdict, measurements });
    }
    throw new Error(`Unexpected call: ${call}`);
  }) as unknown as typeof fetch;
});

const pass = (ms: number) => act(async () => { await jest.advanceTimersByTimeAsync(ms); });
const press = async (name: string) => {
  await fireEvent.press(screen.getByRole("button", { name }));
  await pass(50);
};
async function open(url: string) {
  await renderRouter("./src/app", { initialUrl: url });
  await pass(50);
}
async function answer(seconds = 26) {
  await pass(seconds * 1000);
  await press("Stop recording");
}

/** Every control on screen is big enough to hit and has a name. */
function checkButtons() {
  for (const button of screen.getAllByRole("button")) {
    const style = StyleSheet.flatten(button.props.style);
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
    expect(button).toHaveAccessibleName();
  }
}

test("from Today: record, skip the pushback, see a verdict with one fix", async () => {
  await open("/");
  checkButtons();
  await press("Record your answer");
  expect(screen.getByRole("header", { name: scenario.question })).toBeOnTheScreen();
  expect(screen.getByText(/Leave out names/)).toBeOnTheScreen();
  checkButtons();
  await answer();

  expect(screen.getByText("The CEO has a follow-up.")).toBeOnTheScreen();
  checkButtons();
  await press("Skip to the verdict");

  expect(screen.getByRole("header", { name: /got “I think yes, probably”\./ })).toBeOnTheScreen();
  expect(screen.getByText("Hedging")).toBeOnTheScreen();
  expect(screen.getByText(verdict.fix)).toBeOnTheScreen();
  expect(screen.getByText(verdict.exampleOpening)).toBeOnTheScreen();
  expect(screen.queryByText("hedges")).toBeNull();
  await press("See measurements");
  expect(screen.getByLabelText("13 hedges")).toBeOnTheScreen();
  expect(screen.getByLabelText("1 filler")).toBeOnTheScreen();
  checkButtons();
  await press("Back to Today");
  expect(screen.getByRole("button", { name: "Record your answer" })).toBeOnTheScreen();
  expect(queue.list()).toEqual([]);
});

test("the privacy notice names Deepgram and Anthropic, blocks recording until accepted, and appears once", async () => {
  privacyAcceptedAt = null;
  await open("/rep/r1?record=1");
  expect(screen.getByText(/Deepgram/)).toBeOnTheScreen();
  expect(screen.getByText(/Anthropic/)).toBeOnTheScreen();
  await pass(3000);
  expect(mic.log).toEqual([]);
  checkButtons();
  await press("Agree and start");
  expect(calls).toContain("PUT /profile");
  await press("Record your answer");
  await answer(2);
  processAs = "no_speech";
  expect(screen.queryByText(/Deepgram/)).toBeNull();
});

test("Not now leaves without recording or accepting", async () => {
  privacyAcceptedAt = null;
  await open("/rep/r1?record=1");
  await press("Not now");
  expect(screen.getByRole("button", { name: "Swap question" })).toBeOnTheScreen();
  expect(calls).not.toContain("PUT /profile");
  expect(mic.log).toEqual([]);
});

test("an upload failure shows Retry, and Retry works after a restart", async () => {
  mockServer.storageUp = false;
  await open("/rep/r1?record=1");
  await answer();
  expect(screen.getByText(/safe on this phone/)).toBeOnTheScreen();
  checkButtons();
  await screen.unmount();

  mockServer.storageUp = true;
  await open("/");
  await press("Finish your last rep");
  await press("Retry upload");
  expect(screen.getByText("The CEO has a follow-up.")).toBeOnTheScreen();
  expect(queue.list()).toEqual([]);
});

test("a waiting recording can be opened with no connection", async () => {
  disk.set("file:///other.m4a", "audio");
  queue.put("r1", "answer", { uri: "file:///other.m4a", durationMs: 9000, envelope: null, endedBy: "user" });
  online = false;
  await open("/rep/r1");
  expect(screen.getByText(/safe on this phone/)).toBeOnTheScreen();
  await press("Retry upload");
  expect(screen.getByText(/safe on this phone/)).toBeOnTheScreen();
  expect(queue.list()).toHaveLength(1);
});

test("a transcription failure keeps the recording and offers a retry", async () => {
  processAs = "transcription_failed";
  await open("/rep/r1?record=1");
  await answer();
  expect(screen.getByText(/couldn’t transcribe/)).toBeOnTheScreen();
  processAs = "ready";
  await press("Retry");
  expect(screen.getByText("The CEO has a follow-up.")).toBeOnTheScreen();
});

test("a recording whose rep has moved on can be deleted, not retried forever", async () => {
  queue.put("gone", "answer", { uri: "file:///take.m4a", durationMs: 9000, envelope: null, endedBy: "user" });
  globalThis.fetch = jest.fn(async () => fail(404, "not_found")) as unknown as typeof fetch;
  await open("/rep/gone");
  await press("Retry upload");
  await press("Delete this recording");
  expect(queue.list()).toEqual([]);
  expect(screen.getByRole("button", { name: "Record your answer" })).toBeOnTheScreen();
});

test("a 3-second answer says so and records again", async () => {
  processAs = "no_speech";
  await open("/rep/r1?record=1");
  await answer(3);
  expect(screen.getByText("That was 3 seconds. There’s nothing to coach yet.")).toBeOnTheScreen();
  checkButtons();
  disk.set("file:///take.m4a", "audio");
  await press("Record again");
  await pass(1000);
  expect(screen.getByRole("button", { name: "Stop recording" })).toBeOnTheScreen();
});

test("a silent answer says no words were heard", async () => {
  processAs = "no_speech";
  await open("/rep/r1?record=1");
  await answer(12);
  expect(screen.getByText("We didn’t hear any words.")).toBeOnTheScreen();
});

test("a coach failure shows measurements and Retry", async () => {
  coachUp = false;
  rep.turns.answer = { id: "t1", kind: "answer", status: "ready", measurements };
  rep.pushbackSkipped = true;
  await open("/rep/r1");
  expect(screen.getByText(/couldn’t get a verdict/)).toBeOnTheScreen();
  expect(screen.getByLabelText("13 hedges")).toBeOnTheScreen();
  checkButtons();
  coachUp = true;
  await press("Retry the verdict");
  expect(screen.getByText(verdict.fix)).toBeOnTheScreen();
});

test("a rep that can’t load offers to try again", async () => {
  online = false;
  await open("/rep/r1");
  expect(screen.getByText(/Can’t reach the server/)).toBeOnTheScreen();
  online = true;
  await press("Try again");
  expect(screen.getByRole("header", { name: scenario.question })).toBeOnTheScreen();
});

test("microphone off replaces the question, so there is one headline", async () => {
  mic.granted = false;
  await open("/rep/r1?record=1");
  expect(screen.getAllByRole("header")).toHaveLength(1);
});

test("a rep that can’t start says why on Today", async () => {
  await open("/");
  online = false;
  await press("Record your answer");
  expect(screen.getByRole("alert")).toHaveTextContent(/Can’t reach the server/);
});

test("Swap question shows a different one", async () => {
  await open("/");
  const before = screen.getByRole("header").props.children;
  await press("Swap question");
  expect(screen.getByRole("header").props.children).not.toBe(before);
});
