import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { DEFAULT_HEDGES } from "../../../core/measure/hedges.ts";
import { measure } from "../../../core/measure/measure.ts";

// Phone test recording of the made-up script, transcribed by Deepgram nova-3.
const response = JSON.parse(
  readFileSync(new URL("../../fixtures/deepgram-response.json", import.meta.url), "utf8"),
);
type DeepgramWord = { punctuated_word: string; start: number; end: number; confidence: number };
const words = response.results.channels[0].alternatives[0].words.map((w: DeepgramWord) => ({
  text: w.punctuated_word,
  startMs: Math.round(w.start * 1000),
  endMs: Math.round(w.end * 1000),
  confidence: w.confidence,
}));

test("counts all 10 spoken fillers in a real transcript", () => {
  const m = measure({
    words,
    durationMs: Math.round(response.metadata.duration * 1000),
    limitMs: 30_000,
    hedgePhrases: DEFAULT_HEDGES,
    envelope: null,
  });
  expect(m.fillerCount).toBe(10);
  expect(m.hedgeCount).toBe(1); // "I think"
  expect(m.overLimitMs).toBe(0);
});
