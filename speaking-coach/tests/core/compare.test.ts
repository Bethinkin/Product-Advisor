import { expect, test } from "vitest";
import { attemptSummary, compareRows, marks } from "../../core/reps/compare.ts";
import type { Measurements } from "../../core/types.ts";
import { words } from "./helpers.ts";

const m = (over: Partial<Measurements> = {}): Measurements => ({
  durationMs: 26_000, speechMs: 25_000, timeToFirstWordMs: 500, timeToPointMs: 20_000, overLimitMs: 0, wordsPerMinute: 150,
  fillerCount: 1, fillersPerMinute: 2, hedgeCount: 13, hedgesPerMinute: 30, longPauseCount: 2, volumeDropDb: null, unclearWords: [], ...over,
});
const row = (label: string, before: Measurements, after: Measurements) => compareRows(before, after).find((r) => r.label === label);

test("each measurement says better, worse or same in words", () => {
  const rows = compareRows(m(), m({ hedgeCount: 1, fillerCount: 2, durationMs: 17_000, timeToPointMs: 0 }));
  expect(rows).toEqual([
    { label: "Main point", before: "0:20", after: "0:00", change: "Better" },
    { label: "Hedges", before: "13", after: "1", change: "Better" },
    { label: "Fillers", before: "1", after: "2", change: "Worse" },
    { label: "Long pauses", before: "2", after: "2", change: "Same" },
    { label: "Length", before: "0:26", after: "0:17", change: "Shorter" },
  ]);
});

test("a point that never came is worse than a late one", () => {
  expect(row("Main point", m({ timeToPointMs: null }), m())).toMatchObject({ before: "Never", change: "Better" });
  expect(row("Main point", m(), m({ timeToPointMs: null }))).toMatchObject({ after: "Never", change: "Worse" });
  expect(row("Main point", m({ timeToPointMs: null }), m({ timeToPointMs: null }))).toMatchObject({ change: "Same" });
});

test("times that show the same are the same", () => {
  expect(row("Length", m({ durationMs: 26_100 }), m({ durationMs: 26_400 }))).toMatchObject({ change: "Same" });
});

test("marks follow the habit being worked on", () => {
  const spoken = words("Um I think we ship um in March");
  expect(marks("hedging", spoken, m(), ["I think"])).toEqual([300]);
  expect(marks("delivery", spoken, m(), ["I think"])).toEqual([0, 1500]);
  expect(marks("rambling", spoken, m({ timeToPointMs: 900 }), [])).toEqual([900]);
  expect(marks("rambling", spoken, m({ timeToPointMs: null }), [])).toEqual([]);
});

test.each([
  ["hedging", {}, "13 hedges"],
  ["hedging", { hedgeCount: 1 }, "1 hedge"],
  ["freezing", {}, "13 hedges"],
  ["delivery", { fillerCount: 0 }, "0 fillers"],
  ["rambling", {}, "point at 0:20"],
  ["rambling", { timeToPointMs: null }, "no clear point"],
] as const)("%s %j reads as %s", (habit, over, text) => expect(attemptSummary(habit, m(over))).toBe(text));
