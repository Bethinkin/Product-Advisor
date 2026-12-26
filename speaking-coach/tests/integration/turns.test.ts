import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { fakeDeepgram } from "./fake-deepgram.ts";
import { admin, api, freshUser, OWNER, STRANGER } from "./helpers.ts";

const deepgram = fakeDeepgram();
let owner: { id: string; client: SupabaseClient; token: string };
/** Every byte value, so any text conversion on the way would change it. */
const AUDIO = Uint8Array.from({ length: 1024 }, (_, i) => i % 256);
const NOWHERE = "00000000-0000-4000-8000-000000000000";

beforeAll(async () => {
  await deepgram.start();
  owner = await freshUser(OWNER);
});
afterAll(() => deepgram.stop());
beforeEach(() => Object.assign(deepgram.state, { mode: "speech", calls: 0 }));

async function call(method: string, path: string, body?: unknown) {
  const response = await api(method, path, owner.token, body);
  return { status: response.status, body: await response.json() };
}
const code = (r: { body: { error?: { code: string } } }) => r.body.error?.code;

async function newRep(): Promise<string> {
  const r = await call("POST", "/reps", { scenarioId: "hedging-01" });
  expect(r.status).toBe(200);
  return r.body.repId;
}

async function upload(repId: string, kind: string): Promise<{ turnId: string; path: string }> {
  const r = await call("POST", `/reps/${repId}/turns`, { kind, mimeType: "audio/mp4" });
  expect(r.status, JSON.stringify(r.body)).toBe(200);
  const { error } = await owner.client.storage
    .from("recordings").uploadToSignedUrl(r.body.path, r.body.uploadToken, AUDIO, { contentType: "audio/mp4" });
  expect(error).toBeNull();
  return r.body;
}

const process = (turnId: string, durationMs = 22_686) =>
  call("POST", `/turns/${turnId}/process`, { durationMs, envelope: null });

/** A rep with a processed answer and a pushback question waiting. */
async function facingPushback(): Promise<string> {
  const repId = await newRep();
  await process((await upload(repId, "answer")).turnId);
  await owner.client.from("rep").update({ pushback_text: "Is that a yes or a maybe?" }).eq("id", repId);
  return repId;
}

test("a built-in scenario starts a rep, and an unknown one is not_found", async () => {
  await newRep();
  expect(code(await call("POST", "/reps", { scenarioId: "nope" }))).toBe("not_found");
});

test("a custom question starts a rep", async () => {
  const r = await call("POST", "/reps", { question: "Why keep funding this?", listener: "CFO", limitSeconds: 60 });
  expect(r.status).toBe(200);
  const { data } = await owner.client.from("rep").select("scenario(*)").eq("id", r.body.repId).single();
  expect(data!.scenario).toMatchObject({ user_id: owner.id, habit: null, question: "Why keep funding this?", limit_seconds: 60 });
});

test.each([
  ["9 characters", { question: "x".repeat(9), listener: "CFO", limitSeconds: 60 }],
  ["301 characters", { question: "x".repeat(301), listener: "CFO", limitSeconds: 60 }],
  ["only spaces", { question: " ".repeat(20), listener: "CFO", limitSeconds: 60 }],
  ["a 45-second limit", { question: "Why keep funding this?", listener: "CFO", limitSeconds: 45 }],
  ["nothing", {}],
])("rejects a custom question with %s", async (_, body) => {
  const r = await call("POST", "/reps", body);
  expect([r.status, code(r)]).toEqual([422, "invalid"]);
});

test("Deepgram receives exactly the bytes the app uploaded", async () => {
  await process((await upload(await newRep(), "answer")).turnId);
  expect(deepgram.state.audio.equals(AUDIO)).toBe(true);
});

test("a processed answer has a transcript and measurements, and moves the rep on", async () => {
  const repId = await newRep();
  const { turnId } = await upload(repId, "answer");
  const r = await process(turnId);
  expect(r.status).toBe(200);
  expect(r.body).toMatchObject({ status: "ready", measurements: { fillerCount: 10, hedgeCount: 1, durationMs: 22_686 } });
  expect(r.body.transcript.words[0].text).toBe("Um,");
  expect(code(await call("POST", `/reps/${repId}/turns`, { kind: "answer", mimeType: "audio/mp4" }))).toBe("wrong_step");
});

test("the user's own hedge list is used", async () => {
  await owner.client.from("profile").upsert({ user_id: owner.id, hedge_phrases: ["cut scope", "I think"] });
  const { turnId } = await upload(await newRep(), "answer");
  expect((await process(turnId)).body.measurements.hedgeCount).toBe(2);
  await owner.client.from("profile").delete().eq("user_id", owner.id);
});

test.each(["answer", "redo"])("%s of 4999 ms returns no_speech without paying for a transcript", async (kind) => {
  const repId = kind === "answer" ? await newRep() : await facingPushback();
  if (kind === "redo") {
    await call("PATCH", `/reps/${repId}`, { pushbackSkipped: true });
    await owner.client.from("assessment").insert({ user_id: owner.id, rep_id: repId, kind: "verdict", body: {}, focus_habit: "hedging" });
  }
  const { turnId } = await upload(repId, kind);
  const before = deepgram.state.calls;
  const r = await process(turnId, 4999);
  expect([r.status, code(r)]).toEqual([422, "no_speech"]);
  expect(deepgram.state.calls).toBe(before);
});

test("answer with no words returns no_speech, and can be recorded again", async () => {
  deepgram.state.mode = "silence";
  const repId = await newRep();
  const first = await upload(repId, "answer");
  expect(code(await process(first.turnId))).toBe("no_speech");
  expect(code(await process(first.turnId))).toBe("no_speech");
  deepgram.state.mode = "speech";
  const second = await upload(repId, "answer");
  expect((await process(second.turnId)).body.status).toBe("ready");
  const files = await owner.client.storage.from("recordings").list(owner.id);
  expect(files.data!.map((f) => f.name)).not.toContain(first.turnId);
});

test("pushback of 2000 ms with words is ready, and cannot be replaced", async () => {
  const repId = await facingPushback();
  expect((await process((await upload(repId, "pushback")).turnId, 2000)).body.status).toBe("ready");
  const again = await call("POST", `/reps/${repId}/turns`, { kind: "pushback", mimeType: "audio/mp4" });
  expect([again.status, code(again)]).toEqual([409, "wrong_step"]);
});

test("a pushback cannot be recorded before its question exists", async () => {
  const repId = await newRep();
  await process((await upload(repId, "answer")).turnId);
  expect(code(await call("POST", `/reps/${repId}/turns`, { kind: "pushback", mimeType: "audio/mp4" }))).toBe("wrong_step");
});

test("silent pushback: froze true counts it as unanswered", async () => {
  const repId = await facingPushback();
  const { turnId } = await upload(repId, "pushback");
  deepgram.state.mode = "silence";
  const silent = await process(turnId);
  expect([silent.status, silent.body.status]).toEqual([200, "no_speech"]);
  expect((await call("POST", `/turns/${turnId}/froze`, { froze: true })).body).toEqual({ status: "ready" });
  const { data } = await owner.client.from("turn").select("status, froze").eq("id", turnId).single();
  expect(data).toEqual({ status: "ready", froze: true });
});

test("silent pushback: froze false lets it be recorded again", async () => {
  const repId = await facingPushback();
  const { turnId } = await upload(repId, "pushback");
  deepgram.state.mode = "silence";
  await process(turnId);
  expect((await call("POST", `/turns/${turnId}/froze`, { froze: false })).body).toEqual({ status: "pending_upload" });
  deepgram.state.mode = "speech";
  expect((await process((await upload(repId, "pushback")).turnId)).body.status).toBe("ready");
});

test("froze is refused for a pushback that has words", async () => {
  const { turnId } = await upload(await facingPushback(), "pushback");
  await process(turnId);
  expect(code(await call("POST", `/turns/${turnId}/froze`, { froze: true }))).toBe("wrong_step");
});

test("processing twice transcribes once", async () => {
  const { turnId } = await upload(await newRep(), "answer");
  const first = await process(turnId);
  const second = await process(turnId);
  expect(second.body).toEqual(first.body);
  expect(deepgram.state.calls).toBe(1);
});

test("processing before the upload finished returns wrong_step", async () => {
  const r = await call("POST", `/reps/${await newRep()}/turns`, { kind: "answer", mimeType: "audio/mp4" });
  expect(code(await process(r.body.turnId))).toBe("wrong_step");
});

test("transcription failure marks the turn failed, keeps the audio, and a retry succeeds", async () => {
  deepgram.state.mode = "down";
  const { turnId, path } = await upload(await newRep(), "answer");
  const failed = await process(turnId);
  expect([failed.status, code(failed)]).toEqual([502, "transcription_failed"]);
  const { data } = await owner.client.from("turn").select("status").eq("id", turnId).single();
  expect(data).toEqual({ status: "failed" });
  expect((await owner.client.storage.from("recordings").download(path)).error).toBeNull();
  deepgram.state.mode = "speech";
  expect((await process(turnId)).body.status).toBe("ready");
});

test("audio link expires in 600 seconds", async () => {
  const { turnId } = await upload(await newRep(), "answer");
  const { url } = (await call("GET", `/turns/${turnId}/audio`)).body;
  const { iat, exp } = JSON.parse(atob(new URL(url).searchParams.get("token")!.split(".")[1]!));
  expect(exp - iat).toBe(600);
});

test("another user's rep and turn return not_found", async () => {
  const stranger = await freshUser(STRANGER);
  const { data: scenario } = await stranger.client.from("scenario")
    .insert({ user_id: stranger.id, listener: "CEO", question: "Someone else's question?", limit_seconds: 30 }).select().single();
  const { data: rep } = await admin.from("rep").insert({ user_id: stranger.id, scenario_id: scenario.id }).select().single();
  const { data: turn } = await admin.from("turn")
    .insert({ user_id: stranger.id, rep_id: rep.id, kind: "answer", mime_type: "audio/mp4" }).select().single();
  for (const [method, path, body] of [
    ["POST", `/turns/${turn.id}/process`, { durationMs: 6000, envelope: null }],
    ["GET", `/turns/${turn.id}/audio`, undefined],
    ["POST", `/turns/${turn.id}/froze`, { froze: true }],
    ["POST", `/reps/${rep.id}/turns`, { kind: "answer", mimeType: "audio/mp4" }],
    ["PATCH", `/reps/${rep.id}`, { abandoned: true }],
    ["GET", `/turns/${NOWHERE}/audio`, undefined],
    ["GET", "/turns/not-an-id/audio", undefined],
  ] as const) {
    const r = await call(method, path, body);
    expect([path, r.status, code(r)]).toEqual([path, 404, "not_found"]);
  }
});

test("skipping the pushback moves to the verdict, and an abandoned rep takes no more turns", async () => {
  const repId = await newRep();
  expect(code(await call("PATCH", `/reps/${repId}`, { pushbackSkipped: true }))).toBe("wrong_step");
  await process((await upload(repId, "answer")).turnId);
  expect((await call("PATCH", `/reps/${repId}`, { pushbackSkipped: true })).body).toEqual({ step: "verdict" });
  expect((await call("PATCH", `/reps/${repId}`, { pushbackSkipped: true })).body).toEqual({ step: "verdict" });

  const other = await newRep();
  await call("PATCH", `/reps/${other}`, { abandoned: true });
  expect(code(await call("POST", `/reps/${other}/turns`, { kind: "answer", mimeType: "audio/mp4" }))).toBe("wrong_step");
});

test.each([
  ["a missing duration", { envelope: null }],
  ["a negative duration", { durationMs: -1, envelope: null }],
  ["levels that are not numbers", { durationMs: 6000, envelope: ["loud"] }],
])("process rejects %s", async (_, body) => {
  const { turnId } = await upload(await newRep(), "answer");
  expect(code(await call("POST", `/turns/${turnId}/process`, body))).toBe("invalid");
});

test("a body that is not JSON is invalid", async () => {
  const response = await fetch((await api("GET", "/x")).url.replace("/x", "/reps"), {
    method: "POST", headers: { authorization: `Bearer ${owner.token}` }, body: "{",
  });
  expect(response.status).toBe(422);
});
