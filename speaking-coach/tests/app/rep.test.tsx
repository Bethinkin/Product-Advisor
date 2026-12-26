import { act, fireEvent, screen } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { StyleSheet } from "react-native";
import { queue } from "../../src/record/queue";
import { disk, phone } from "./record/fake-files";
import { mic, resetMic, speaker } from "./record/fake-mic";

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

const measurements = { durationMs: 26_000, hedgeCount: 13, fillerCount: 1, longPauseCount: 2, timeToPointMs: 20_000 };
const QUESTION = "Is that a yes or a maybe?";
const said = (text: string) => ({ text, words: text.split(" ").map((t, i) => ({ text: t, startMs: i * 300, endMs: i * 300 + 200, confidence: 1 })) });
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
let recording: "answer" | "pushback" | "redo";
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
    // r2 is the rep "Go again" starts. Only one rep is live at a time.
    const call = `${init.method} ${url.replace("https://x.test/api", "").replace("/reps/r2", "/reps/r1")}`;
    const body = init.body ? JSON.parse(init.body) : {};
    calls.push(call);
    if (call === "POST /reps") {
      if (!rep.assessments.verdict) return reply(200, { repId: "r1" });
      rep = { ...rep, id: "r2", pushbackText: null, pushbackSkipped: false, turns: {}, assessments: {} };
      return reply(200, { repId: "r2" });
    }
    if (call === "GET /reps/r1") return reply(200, structuredClone(rep));
    if (call.endsWith("/profile")) {
      if (body.privacyAccepted) privacyAcceptedAt = "2026-01-02";
      return reply(200, { profile: { privacyAcceptedAt } });
    }
    if (call === "POST /reps/r1/pushback") {
      if (!coachUp) return fail(502, "coach_failed");
      rep.pushbackText = QUESTION;
      return reply(200, { text: QUESTION });
    }
    if (call === "POST /turns/t-pushback/froze") {
      if (body.froze) Object.assign(rep.turns.pushback, { status: "ready", froze: true });
      else rep.turns.pushback.status = "pending_upload";
      return reply(200, { status: rep.turns.pushback.status });
    }
    if (call === "POST /reps/r1/redo-assessment") {
      if (!coachUp) return fail(502, "coach_failed");
      rep.assessments.redo = { fixLanded: "yes", summary: 'You opened with "Yes, we ship by March 28." One hedge was left.', evidenceQuote: "Yes, we ship by March 28.", mainPointQuote: null };
      return reply(200, {});
    }
    if (call.endsWith("/audio")) return reply(200, { url: `https://audio/${call.split("/")[2]}` });
    if (call === "POST /reps/r1/turns") recording = body.kind;
    if (call === "POST /reps/r1/turns") return reply(200, { turnId: `t-${recording}`, path: "p", uploadToken: "u" });
    if (call === `POST /turns/t-${recording}/process`) {
      if (!mockServer.storageUp) return fail(409, "wrong_step");
      if (processAs === "transcription_failed") return fail(502, processAs);
      const turn = { id: `t-${recording}`, kind: recording, froze: false, status: processAs, transcript: said("Yes, I think we ship by March 28."), measurements };
      if (recording === "pushback" && processAs === "no_speech") {
        rep.turns.pushback = turn;
        return reply(200, { status: "no_speech", transcript: null, measurements: null });
      }
      if (processAs === "no_speech") return fail(422, processAs);
      rep.turns[recording] = recording === "redo" ? { ...turn, measurements: { ...measurements, hedgeCount: 1 } } : turn;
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

test("no words and no sound level from the phone", async () => {
  mic.metering = undefined;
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

/** A rep whose answer is processed, waiting at the pushback. */
function answered() {
  rep.turns.answer = { id: "t-answer", kind: "answer", status: "ready", transcript: said("Um, maybe we ship"), measurements };
}
/** A rep with a verdict, waiting for the second attempt. */
function judged() {
  answered();
  rep.pushbackSkipped = true;
  rep.assessments.verdict = verdict;
}

test("the question stays hidden until tapped, then recording starts after 3 seconds", async () => {
  answered();
  await open("/rep/r1");
  expect(screen.queryByText(QUESTION)).toBeNull();
  checkButtons();
  await press("Show me the question");
  expect(screen.getByRole("header", { name: QUESTION })).toBeOnTheScreen();
  expect(screen.getByText("3")).toBeOnTheScreen();
  await pass(2800);
  expect(screen.getByText("1")).toBeOnTheScreen();
  expect(mic.log).not.toContain("record");
  await pass(300);
  expect(mic.log).toContain("record");
  await pass(5000);
  expect(screen.getByText("0:05")).toBeOnTheScreen();
  expect(screen.getByText("Recording. One take.")).toBeOnTheScreen();
  checkButtons();
  disk.set("file:///take.m4a", "audio");
  await press("Stop recording");
  expect(calls).toContain("POST /reps/r1/verdict");
  expect(screen.getByText(verdict.fix)).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: /question|again$/i })).toHaveTextContent("Answer it again");
});

test("a denied microphone never shows the question", async () => {
  answered();
  mic.granted = false;
  await open("/rep/r1");
  await press("Show me the question");
  expect(screen.getByText("Your microphone is off for this app.")).toBeOnTheScreen();
  expect(screen.queryByText(QUESTION)).toBeNull();
  checkButtons();
  mic.granted = true;
  await press("Try again");
  expect(screen.getByText(QUESTION)).toBeOnTheScreen();
});

test("an interrupted pushback keeps what was said", async () => {
  answered();
  await open("/rep/r1");
  await press("Show me the question");
  await pass(3100);
  await pass(5000);
  mic.interrupted = true;
  await pass(200);
  expect(screen.getByText(/We kept the first \d seconds/)).toBeOnTheScreen();
  checkButtons();
  await press("Use what I have");
  expect(screen.getByText(verdict.fix)).toBeOnTheScreen();
});

test("a failed follow-up can be retried or skipped", async () => {
  answered();
  coachUp = false;
  await open("/rep/r1");
  expect(screen.getByText("The follow-up didn’t come through.")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Skip to the verdict" })).toBeOnTheScreen();
  coachUp = true;
  await press("Try again");
  expect(screen.getByRole("button", { name: "Show me the question" })).toBeOnTheScreen();
});

async function saySilence() {
  answered();
  processAs = "no_speech";
  await open("/rep/r1");
  await press("Show me the question");
  await pass(8000);
  await press("Stop recording");
}

test("a silent pushback asks if you froze, and freezing goes to the verdict", async () => {
  await saySilence();
  expect(screen.getByText(/Did you freeze\?/)).toBeOnTheScreen();
  checkButtons();
  await press("I froze");
  expect(rep.turns.pushback).toMatchObject({ status: "ready", froze: true });
  expect(screen.getByText(verdict.fix)).toBeOnTheScreen();
});

test("a silent pushback whose recording failed can be answered again", async () => {
  await saySilence();
  await press("The recording failed, let me redo it");
  expect(rep.turns.pushback.froze).toBe(false);
  expect(screen.getByRole("button", { name: "Show me the question" })).toBeOnTheScreen();
});

test("reopening a silent pushback asks again", async () => {
  answered();
  rep.pushbackText = QUESTION;
  rep.turns.pushback = { id: "t-pushback", kind: "pushback", status: "no_speech", froze: false };
  await open("/rep/r1");
  expect(screen.getByText(/Did you freeze\?/)).toBeOnTheScreen();
});

test("the second attempt shows both attempts, two players, and whether the fix landed", async () => {
  judged();
  await open("/rep/r1");
  await press("Answer it again");
  expect(screen.getByRole("header", { name: scenario.question })).toBeOnTheScreen();
  expect(screen.getByText(verdict.fix)).toBeOnTheScreen();
  expect(mic.log).toEqual([]);
  await press("Record your answer");
  await answer(17);

  expect(screen.getByRole("header", { name: "The fix landed." })).toBeOnTheScreen();
  expect(screen.getByText(/You opened with/)).toHaveTextContent("You opened with “Yes, we ship by March 28.” One hedge was left.");
  expect(screen.getByText("First, 13 hedges")).toBeOnTheScreen();
  expect(screen.getByText("Second, 1 hedge")).toBeOnTheScreen();
  expect(screen.getByLabelText("Hedges: first 13, second 1. Better")).toBeOnTheScreen();
  checkButtons();
  await press("See transcripts");
  expect(screen.getByText("Um, maybe we ship")).toBeOnTheScreen();
  expect(screen.getByText("Yes, I think we ship by March 28.")).toBeOnTheScreen();

  await press("Play first attempt");
  await press("Play second attempt");
  expect(speaker.log).toEqual(["load https://audio/t-answer", "play", "pause", "load https://audio/t-redo", "play"]);
  await press("Done");
  expect(screen.getByRole("button", { name: "Record your answer" })).toBeOnTheScreen();
});

test("audio that can’t load says so", async () => {
  judged();
  rep.turns.redo = { ...rep.turns.answer, id: "t-redo", kind: "redo" };
  await open("/rep/r1");
  online = false;
  await press("Play first attempt");
  expect(screen.getByRole("alert")).toHaveTextContent(/Can’t reach the server/);
});

test("a failed comparison can be retried", async () => {
  judged();
  rep.turns.redo = { ...rep.turns.answer, id: "t-redo", kind: "redo" };
  coachUp = false;
  await open("/rep/r1");
  expect(screen.getByText(/couldn’t compare/)).toBeOnTheScreen();
  coachUp = true;
  await press("Retry");
  expect(screen.getByText("The fix landed.")).toBeOnTheScreen();
});

test("a second attempt that is too short can be recorded again", async () => {
  judged();
  processAs = "no_speech";
  await open("/rep/r1");
  await press("Answer it again");
  await press("Record your answer");
  await answer(3);
  await press("Record again");
  await pass(1000);
  expect(screen.getByRole("button", { name: "Stop recording" })).toBeOnTheScreen();
});

test("Go again starts a new rep with the same question", async () => {
  judged();
  rep.turns.redo = { ...rep.turns.answer, id: "t-redo", kind: "redo" };
  await open("/rep/r1");
  calls = [];
  await press("Go again");
  expect(calls).toContain("POST /reps");
  expect(screen.getByText("The CEO asks you")).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Record your answer" })).toBeOnTheScreen();
});

async function noWords(level: number) {
  processAs = "no_speech";
  mic.metering = level;
  await open("/rep/r1?record=1");
  await answer(8);
}

test("no words after real sound: shows the level and plays the recording back", async () => {
  await noWords(-31);
  expect(screen.getByText("We heard sound, but no words.")).toBeOnTheScreen();
  expect(screen.getByText(/loudest moment was -31 dB/)).toBeOnTheScreen();
  checkButtons();
  await press("Play the recording");
  expect(speaker.log).toEqual(["load https://audio/t-answer", "play"]);
});

test("no words because the microphone was silent says so", async () => {
  await noWords(-90);
  expect(screen.getByText("Your phone recorded almost no sound.")).toBeOnTheScreen();
  expect(screen.getByText(/AirPods/)).toBeOnTheScreen();
  expect(screen.getByText(/loudest moment was -90 dB/)).toBeOnTheScreen();
});
