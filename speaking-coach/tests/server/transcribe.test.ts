import { readFileSync } from "node:fs";
import { beforeEach, expect, test, vi } from "vitest";
import { transcribe } from "../../supabase/functions/api/deepgram.ts";

const fixture = readFileSync(new URL("../fixtures/deepgram-response.json", import.meta.url), "utf8");
const settings: Record<string, string> = { DEEPGRAM_API_KEY: "secret-key", DEEPGRAM_MODEL: "nova-3" };
const audio = new Uint8Array([1, 2, 3]).buffer;
const reply = (body: string, status = 200) => vi.fn(async () => new Response(body, { status }));

beforeEach(() => vi.stubGlobal("Deno", { env: { get: (name: string) => settings[name] } }));

test("sends required options", async () => {
  const fetchFn = vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response(fixture));
  await transcribe(audio, "audio/mp4", fetchFn);
  const [url, init] = fetchFn.mock.calls[0]!;
  const { origin, pathname, searchParams } = new URL(String(url));
  expect(origin + pathname).toBe("https://api.deepgram.com/v1/listen");
  expect(Object.fromEntries(searchParams)).toEqual({
    model: "nova-3", filler_words: "true", mip_opt_out: "true", punctuate: "true", smart_format: "false", language: "en",
  });
  expect(init!.headers).toEqual({ Authorization: "Token secret-key", "Content-Type": "audio/mp4" });
  expect(init!.body).toBe(audio);
  expect(init!.signal).toBeInstanceOf(AbortSignal);
});

test("maps response", async () => {
  const { text, words } = await transcribe(audio, "audio/mp4", reply(fixture));
  expect(words[0]).toEqual({ text: "Um,", startMs: 720, endMs: 1120, confidence: expect.closeTo(0.8, 3) });
  expect(words.every((w) => Number.isInteger(w.startMs) && Number.isInteger(w.endMs))).toBe(true);
  expect(text).toMatch(/^Um, the road map slipped/);
});

test("uses word when there is no punctuated_word", async () => {
  const body = { results: { channels: [{ alternatives: [{ transcript: "yes", words: [{ word: "yes", start: 0, end: 0.5, confidence: 1 }] }] }] } };
  expect((await transcribe(audio, "audio/mp4", reply(JSON.stringify(body)))).words[0]!.text).toBe("yes");
});

test.each([
  { results: { channels: [{ alternatives: [{ transcript: "", confidence: 0, words: [] }] }] } },
  { results: { channels: [{ alternatives: [] }] } },
])("returns empty words for silence", async (body) => {
  expect(await transcribe(audio, "audio/mp4", reply(JSON.stringify(body)))).toEqual({ text: "", words: [] });
});

test("retries once on 503, then throws transcription_failed", async () => {
  const fetchFn = reply("", 503);
  await expect(transcribe(audio, "audio/mp4", fetchFn)).rejects.toMatchObject({ code: "transcription_failed", status: 502 });
  expect(fetchFn).toHaveBeenCalledTimes(2);
});

test("a retry after a lost connection can succeed", async () => {
  const fetchFn = vi.fn(async () => new Response(fixture)).mockRejectedValueOnce(new TypeError("network"));
  expect((await transcribe(audio, "audio/mp4", fetchFn)).words.length).toBeGreaterThan(40);
});

test("does not retry on 400", async () => {
  const fetchFn = reply("", 400);
  await expect(transcribe(audio, "audio/mp4", fetchFn)).rejects.toMatchObject({ code: "transcription_failed" });
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("error message contains no transcript text or key", async () => {
  for (const fetchFn of [reply("private words secret-key", 400), reply("private words secret-key {", 200)]) {
    const error = await transcribe(audio, "audio/mp4", fetchFn).catch((e) => e);
    expect(error.code).toBe("transcription_failed");
    expect(`${error.message}${JSON.stringify(error)}`).not.toMatch(/private words|secret-key/);
  }
});

test("audio Deepgram can't read is a failure, not silence", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const fetchFn = vi.fn(async () => new Response('{"metadata":{"duration":0,"channels":0},"results":{"channels":[]}}'));
  await expect(transcribe(audio, "audio/mp4", fetchFn)).rejects.toMatchObject({ code: "transcription_failed" });
});

test("when no words are found, the log gets sizes only", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  log.mockClear();
  const silence = { metadata: { duration: 8, channels: 1 }, results: { channels: [{ alternatives: [{ transcript: "", words: [] }] }] } };
  await transcribe(audio, "audio/mp4", reply(JSON.stringify(silence)));
  expect(log.mock.calls).toEqual([["No words found:", { bytes: 3, seconds: 8, channels: 1 }]]);
  log.mockClear();
  await transcribe(audio, "audio/mp4", reply(fixture));
  expect(log).not.toHaveBeenCalled();
});
