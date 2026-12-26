import { queue } from "../../../src/record/queue";
import { sendQueued, uploadTurn } from "../../../src/record/upload";
import { disk, phone } from "./fake-files";

jest.mock("expo-file-system", () => jest.requireActual("./fake-files"));

/** A small stand-in for the server and storage, with the rules the integration tests prove. */
const mockServer = {
  signedIn: true, storageUp: true, loseReply: false, next: 1, calls: [] as string[],
  turns: new Map<string, { uploaded: boolean; ready: boolean }>(),
  processError: null as null | { status: number; code: string },
};
jest.mock("../../../src/supabase", () => ({
  functionsUrl: "https://x.test/api",
  supabase: {
    auth: { getSession: async () => ({ data: { session: { access_token: "t" } } }) },
    storage: {
      from: () => ({
        uploadToSignedUrl: async (path: string) => {
          if (!mockServer.storageUp) return { error: new Error("offline") };
          mockServer.turns.get(path)!.uploaded = true;
          return { error: null };
        },
      }),
    },
  },
}));

const json = (status: number, body: object) => ({ ok: status < 400, status, json: async () => body });
const fail = (status: number, code: string) => json(status, { error: { code, message: code } });

beforeEach(() => {
  disk.clear();
  mockServer.turns.clear();
  Object.assign(mockServer, { signedIn: true, storageUp: true, loseReply: false, next: 1, calls: [], processError: null });
  globalThis.fetch = jest.fn(async (url: string) => {
    const path = url.replace("https://x.test/api", "");
    mockServer.calls.push(path);
    if (!mockServer.signedIn) return fail(401, "unauthorized");
    if (path.startsWith("/reps/")) {
      if ([...mockServer.turns.values()].some((t) => t.ready)) return fail(409, "wrong_step");
      const id = `turn-${mockServer.next++}`;
      mockServer.turns.set(id, { uploaded: false, ready: false });
      return json(200, { turnId: id, path: id, uploadToken: "u" });
    }
    const turn = mockServer.turns.get(path.split("/")[2]!);
    if (!turn) return fail(404, "not_found");
    if (!turn.uploaded) return fail(409, "wrong_step");
    if (mockServer.processError) return fail(mockServer.processError.status, mockServer.processError.code);
    turn.ready = true;
    if (mockServer.loseReply) throw new TypeError("Network request failed");
    return json(200, { status: "ready", transcript: null, measurements: null });
  }) as unknown as typeof fetch;
});

function recording() {
  const uri = `${phone.root}/ExpoAudio/a.m4a`;
  disk.set(uri, "audio");
  return { uri, durationMs: 20_000, envelope: null, endedBy: "user" as const };
}

test("a processed turn leaves nothing on the phone", async () => {
  const turn = await uploadTurn("rep-1", "answer", recording());
  expect(turn).toMatchObject({ turnId: "turn-1", status: "ready" });
  expect(disk.size).toBe(0);
});

test("an upload that gets 401 stays in the queue and succeeds after sign-in", async () => {
  mockServer.signedIn = false;
  await expect(uploadTurn("rep-1", "answer", recording())).rejects.toMatchObject({ code: "unauthorized" });
  expect(queue.list()).toHaveLength(1);
  mockServer.signedIn = true;
  expect(await sendQueued(queue.list()[0]!)).toMatchObject({ status: "ready" });
  expect(queue.list()).toEqual([]);
});

test("a failed upload can be retried", async () => {
  mockServer.storageUp = false;
  await expect(uploadTurn("rep-1", "answer", recording())).rejects.toMatchObject({ code: "offline" });
  expect(queue.list()).toHaveLength(1);
  mockServer.storageUp = true;
  expect(await sendQueued(queue.list()[0]!)).toMatchObject({ status: "ready" });
});

test("when the server finished but its reply was lost, a retry gets the result", async () => {
  mockServer.loseReply = true;
  await expect(uploadTurn("rep-1", "answer", recording())).rejects.toMatchObject({ code: "offline" });
  mockServer.loseReply = false;
  expect(await sendQueued(queue.list()[0]!)).toMatchObject({ turnId: "turn-1", status: "ready" });
  expect(queue.list()).toEqual([]);
});

test("a failed transcription keeps the recording, and a retry does not upload it again", async () => {
  mockServer.processError = { status: 502, code: "transcription_failed" };
  await expect(uploadTurn("rep-1", "answer", recording())).rejects.toMatchObject({ code: "transcription_failed" });
  expect(queue.list()).toHaveLength(1);
  mockServer.processError = null;
  expect(await sendQueued(queue.list()[0]!)).toMatchObject({ turnId: "turn-1", status: "ready" });
});

test("no_speech is a result, not a failure to retry", async () => {
  mockServer.processError = { status: 422, code: "no_speech" };
  expect(await uploadTurn("rep-1", "answer", recording())).toMatchObject({ status: "no_speech" });
  expect(queue.list()).toEqual([]);
});

test("tapping Retry twice sends once", async () => {
  mockServer.storageUp = false;
  await uploadTurn("rep-1", "answer", recording()).catch(() => {});
  mockServer.storageUp = true;
  mockServer.calls = [];
  const item = queue.list()[0]!;
  await Promise.all([sendQueued(item), sendQueued(item)]);
  expect(mockServer.calls.filter((c) => c.endsWith("/turns"))).toHaveLength(1);
});
