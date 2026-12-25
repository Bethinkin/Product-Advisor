import { expect, test } from "vitest";
import { placeholderValues, render } from "../../../core/coach/render.ts";
import { DEFAULT_HEDGES } from "../../../core/measure/hedges.ts";
import { measure } from "../../../core/measure/measure.ts";
import { words } from "../helpers.ts";

const m = (over = {}) => ({
  ...measure({ words: words("we ship"), durationMs: 5000, limitMs: 60000, hedgePhrases: DEFAULT_HEDGES, envelope: null }),
  ...over,
});

test("fills in placeholders", () => {
  expect(render("Your point came at {{timeToPoint}}.", { timeToPoint: "0:41" })).toBe("Your point came at 0:41.");
});

test("refuses to render an unknown or empty placeholder", () => {
  expect(() => render("{{nope}}", {})).toThrow("nope");
  expect(() => render("{{overLimit}}", { overLimit: null })).toThrow("overLimit");
});

test("formats values as the spec shows them", () => {
  const values = placeholderValues(
    m({ timeToPointMs: 41400, overLimitMs: 22000, hedgeCount: 5, fillerCount: 0, longPauseCount: 2, wordsPerMinute: 181.6 }),
    m({ timeToFirstWordMs: 4210 }),
  );
  expect(values).toEqual({
    timeToPoint: "0:41",
    overLimit: "22 seconds",
    hedgeCount: "5",
    fillerCount: "0",
    longPauseCount: "2",
    wordsPerMinute: "182",
    pushbackDelay: "4.2 seconds",
  });
});

test("one second is singular, and minutes roll over", () => {
  const values = placeholderValues(m({ timeToPointMs: 59900, overLimitMs: 1200 }));
  expect(values.overLimit).toBe("1 second");
  expect(values.timeToPoint).toBe("1:00");
});

test("has no value for what was not measured or did not happen", () => {
  expect(placeholderValues(m())).toMatchObject({
    timeToPoint: null,
    overLimit: null,
    wordsPerMinute: null,
    pushbackDelay: null,
  });
});
