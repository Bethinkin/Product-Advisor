import { expect, test } from "vitest";
import { measure } from "../../../core/measure/measure.ts";
import { w } from "../helpers.ts";

const base = { durationMs: 22000, limitMs: 15000, hedgePhrases: ["maybe"], envelope: null };

// 40 words from 1000 to 21000 ms, 2 fillers, 1 hedge.
const forty = Array.from({ length: 40 }, (_, i) =>
  w(i === 0 ? "Um," : i === 5 ? "uh" : i === 9 ? "Maybe" : "word", 1000 + i * 500, 1000 + i * 500 + 500),
);

test("measures a normal answer", () => {
  const m = measure({ ...base, words: forty });
  expect(m.durationMs).toBe(22000);
  expect(m.timeToFirstWordMs).toBe(1000);
  expect(m.speechMs).toBe(20000);
  expect(m.overLimitMs).toBe(6000);
  expect(m.fillerCount).toBe(2);
  expect(m.fillersPerMinute).toBeCloseTo(6);
  expect(m.hedgeCount).toBe(1);
  expect(m.hedgesPerMinute).toBeCloseTo(3);
  expect(m.wordsPerMinute).toBeCloseTo(114);
  expect(m.timeToPointMs).toBeNull();
  expect(m.volumeDropDb).toBeNull();
});

test("over limit is zero when under the limit", () => {
  expect(measure({ ...base, limitMs: 60000, words: forty }).overLimitMs).toBe(0);
});

test("counts a pause only when it is longer than 1500 ms", () => {
  const spoken = [w("a", 0, 100), w("b", 1600, 1700), w("c", 3201, 3300)];
  expect(measure({ ...base, words: spoken }).longPauseCount).toBe(1);
});

test("hides rates under ten seconds of speech, keeps counts", () => {
  const m = measure({ ...base, words: [w("um", 0, 100), w("maybe", 9899, 9999)] });
  expect(m.fillerCount).toBe(1);
  expect(m.hedgeCount).toBe(1);
  expect([m.fillersPerMinute, m.hedgesPerMinute, m.wordsPerMinute]).toEqual([null, null, null]);
});

test("shows rates at exactly ten seconds", () => {
  const m = measure({ ...base, words: [w("um", 0, 100), w("maybe", 9900, 10000)] });
  expect(m.fillersPerMinute).toBeCloseTo(6);
});

test("handles a recording with no words", () => {
  const m = measure({ ...base, words: [] });
  expect(m).toMatchObject({
    speechMs: 0,
    timeToFirstWordMs: null,
    overLimitMs: 0,
    fillerCount: 0,
    hedgeCount: 0,
    longPauseCount: 0,
    wordsPerMinute: null,
    unclearWords: [],
  });
});

test("lists unclear words once, in order, without fillers", () => {
  const spoken = [
    w("Quarterly,", 0, 100, 0.59),
    w("um", 200, 300, 0.2),
    w("plan", 400, 500, 0.6),
    w("quarterly", 600, 700, 0.3),
    w("churn", 800, 900, 0.1),
  ];
  expect(measure({ ...base, words: spoken }).unclearWords).toEqual(["quarterly", "churn"]);
});
