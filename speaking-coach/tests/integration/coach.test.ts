import type { SupabaseClient } from "@supabase/supabase-js";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { fakeAnthropic, PUSHBACK, VERDICT } from "./fake-anthropic.ts";
import { fakeDeepgram } from "./fake-deepgram.ts";
import { admin, api, freshUser, OWNER, STRANGER } from "./helpers.ts";

const deepgram = fakeDeepgram();
const claude = fakeAnthropic();
let owner: { id: string; client: SupabaseClient; token: string };

beforeAll(() => Promise.all([deepgram.start(), claude.start()]));
afterAll(() => Promise.all([deepgram.stop(), claude.stop()]));
beforeEach(async () => {
  Object.assign(deepgram.state, { mode: "speech" });
  Object.assign(claude.state, { mode: "good", delayMs: 0, verdict: VERDICT, prompts: [] });
  owner = await freshUser(OWNER);
});

async function call(method: string, path: string, body?: unknown) {
  const response = await api(method, path, owner.token, body);
  return { status: response.status, body: await response.json() };
}
const code = (r: { body: { error?: { code: string } } }) => r.body.error?.code;
const calls = () => claude.state.prompts.length;

async function record(repId: string, kind: string): Promise<string> {
  const { body } = await call("POST", `/reps/${repId}/turns`, { kind, mimeType: "audio/mp4" });
  await owner.client.storage.from("recordings")
    .uploadToSignedUrl(body.path, body.uploadToken, new Uint8Array([1]), { contentType: "audio/mp4" });
  await call("POST", `/turns/${body.turnId}/process`, { durationMs: 22_686, envelope: null });
  return body.turnId;
}

async function answered(): Promise<string> {
  const { body } = await call("POST", "/reps", { scenarioId: "hedging-01" });
  await record(body.repId, "answer");
  return body.repId;
}

/** Answered, with the pushback skipped. */
async function readyForVerdict(): Promise<string> {
  const repId = await answered();
  await call("PATCH", `/reps/${repId}`, { pushbackSkipped: true });
  return repId;
}

test("a full rep: pushback, verdict, redo, comparison", async () => {
  const repId = await answered();
  expect((await call("POST", `/reps/${repId}/pushback`)).body).toEqual({ text: PUSHBACK });
  await record(repId, "pushback");
  claude.state.verdict = { ...VERDICT, pushbackAnswered: false };

  const verdict = await call("POST", `/reps/${repId}/verdict`);
  expect(verdict.status, JSON.stringify(verdict.body)).toBe(200);
  expect(verdict.body.verdict.verdict).toMatch(/^The ask came at 0:\d\d, after "the road map slipped"\. 10 fillers/);
  expect(verdict.body.measurements.timeToPointMs).toBeGreaterThan(10_000);
  expect(claude.state.prompts.at(-1)).toContain(PUSHBACK);

  await record(repId, "redo");
  const redo = await call("POST", `/reps/${repId}/redo-assessment`);
  expect(redo.body).toMatchObject({ assessment: { fixLanded: "no" }, before: { fillerCount: 10 }, after: { fillerCount: 10 } });
  expect(redo.body.after.timeToPointMs).toBe(verdict.body.measurements.timeToPointMs);
  expect(claude.state.prompts.at(-1)).toContain(VERDICT.fix);

  const rep = (await call("GET", `/reps/${repId}`)).body;
  expect(rep.assessments.verdict.verdict).toBe(verdict.body.verdict.verdict);
  expect(rep.turns.answer.measurements.timeToPointMs).toBe(verdict.body.measurements.timeToPointMs);
  expect(rep.assessments.redo.fixLanded).toBe("no");
});

test("asking again returns the stored result without a second paid call", async () => {
  const repId = await answered();
  await call("POST", `/reps/${repId}/pushback`);
  expect((await call("POST", `/reps/${repId}/pushback`)).body).toEqual({ text: PUSHBACK });
  await call("PATCH", `/reps/${repId}`, { pushbackSkipped: true });
  const first = await call("POST", `/reps/${repId}/verdict`);
  expect((await call("POST", `/reps/${repId}/verdict`)).body).toEqual(first.body);
  expect(calls()).toBe(2);
});

test("two simultaneous verdict requests store one assessment and make one Claude call", async () => {
  claude.state.delayMs = 1200;
  const repId = await readyForVerdict();
  const [a, b] = await Promise.all([call("POST", `/reps/${repId}/verdict`), call("POST", `/reps/${repId}/verdict`)]);
  expect(a!.status).toBe(200);
  expect(b!.body).toEqual(a!.body);
  expect(calls()).toBe(1);
  const { data } = await owner.client.from("assessment").select("kind, focus_habit").eq("rep_id", repId);
  expect(data).toEqual([{ kind: "verdict", focus_habit: "rambling" }]);
});

test("a call that died is taken over once its claim is old", async () => {
  const repId = await readyForVerdict();
  await admin.from("coach_call").insert({
    rep_id: repId, user_id: owner.id, kind: "verdict", claimed_at: new Date(Date.now() - 91_000).toISOString(),
  });
  expect((await call("POST", `/reps/${repId}/verdict`)).status).toBe(200);
});

test("a reply that breaks the rules twice returns coach_failed with measurements, and a retry works", async () => {
  claude.state.mode = "misquotes";
  const repId = await readyForVerdict();
  const failed = await call("POST", `/reps/${repId}/verdict`);
  expect([failed.status, code(failed), failed.body.measurements.fillerCount]).toEqual([502, "coach_failed", 10]);
  expect(JSON.stringify(failed.body)).not.toContain("never said this");
  expect(calls()).toBe(2);
  claude.state.mode = "good";
  expect((await call("POST", `/reps/${repId}/verdict`)).status).toBe(200);
});

test("Claude being unavailable returns coach_failed with measurements", async () => {
  claude.state.mode = "down";
  const failed = await call("POST", `/reps/${await readyForVerdict()}/verdict`);
  expect([failed.status, code(failed), failed.body.measurements.fillerCount]).toEqual([502, "coach_failed", 10]);
});

test("a saved profile reaches the prompt", async () => {
  const saved = await call("PUT", "/profile", { role: "Head of Platform", audiences: "Board", topics: "Pricing" });
  expect(saved.body.profile).toMatchObject({ role: "Head of Platform", privacyAcceptedAt: null });
  await call("POST", `/reps/${await readyForVerdict()}/verdict`);
  expect(claude.state.prompts[0]).toContain("Role: Head of Platform\nUsually speaks to: Board\nTopics: Pricing");
});

test("the first rep with no profile says so instead of printing null", async () => {
  await call("POST", `/reps/${await readyForVerdict()}/verdict`);
  expect(claude.state.prompts[0]).toContain("Role: Not given\nUsually speaks to: Not given\nTopics: Not given");
});

test("the next verdict sees the last rep and its focus", async () => {
  await call("POST", `/reps/${await readyForVerdict()}/verdict`);
  await call("POST", `/reps/${await readyForVerdict()}/verdict`);
  expect(claude.state.prompts[0]).toContain("Active focus: none");
  expect(claude.state.prompts[1]).toContain("Active focus: rambling, 2 reps left");
  expect(claude.state.prompts[1]).toContain(`Fix given: ${VERDICT.fix}`);
});

test("a frozen pushback reaches the coach as silence", async () => {
  const repId = await answered();
  await call("POST", `/reps/${repId}/pushback`);
  deepgram.state.mode = "silence";
  const turnId = await record(repId, "pushback");
  await call("POST", `/turns/${turnId}/froze`, { froze: true });
  claude.state.verdict = { ...VERDICT, pushbackAnswered: false };
  expect((await call("POST", `/reps/${repId}/verdict`)).status).toBe(200);
  expect(claude.state.prompts.at(-1)).toContain("The user froze and said nothing.");
});

test("coach calls out of order are refused without paying", async () => {
  const { body } = await call("POST", "/reps", { scenarioId: "hedging-01" });
  for (const path of ["pushback", "verdict", "redo-assessment"]) {
    expect(code(await call("POST", `/reps/${body.repId}/${path}`))).toBe("wrong_step");
  }
  expect(calls()).toBe(0);
});

test("another user's rep is not_found, and their claims are out of reach", async () => {
  const stranger = await freshUser(STRANGER);
  const { data: scenario } = await stranger.client.from("scenario")
    .insert({ listener: "CEO", question: "Someone else's question?", limit_seconds: 30 }).select().single();
  const { data: rep } = await stranger.client.from("rep").insert({ scenario_id: scenario.id }).select().single();
  expect(code(await call("GET", `/reps/${rep.id}`))).toBe("not_found");
  for (const path of ["pushback", "verdict", "redo-assessment"]) {
    expect(code(await call("POST", `/reps/${rep.id}/${path}`))).toBe("not_found");
  }
  expect((await owner.client.rpc("claim_coach_call", { rep: rep.id, call_kind: "verdict" })).error).not.toBeNull();
});

test("accepting the privacy notice is remembered with its first date", async () => {
  expect((await call("GET", "/profile")).body.profile).toEqual({
    role: null, audiences: null, topics: null, hedgePhrases: null, privacyAcceptedAt: null,
  });
  const first = (await call("PUT", "/profile", { privacyAccepted: true })).body.profile.privacyAcceptedAt;
  expect(Date.parse(first)).toBeGreaterThan(Date.now() - 60_000);
  await call("PUT", "/profile", { role: "CPO" });
  expect((await call("PUT", "/profile", { privacyAccepted: true })).body.profile).toMatchObject({ role: "CPO", privacyAcceptedAt: first });
});

test.each([[{}], [{ role: "x".repeat(501) }], [{ privacyAccepted: false }], [{ user_id: "someone" }]])(
  "a profile change of %j is invalid", async (body) => {
    expect(code(await call("PUT", "/profile", body))).toBe("invalid");
  },
);
