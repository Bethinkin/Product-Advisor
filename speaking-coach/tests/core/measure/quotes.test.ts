import { expect, test } from "vitest";
import { locateQuote, timeToPoint } from "../../../core/measure/quotes.ts";
import { words } from "../helpers.ts";

test("matches ignoring case and punctuation", () => {
  expect(locateQuote("we ship March 14", words("So, we ship March 14."))).toEqual({ start: 1, end: 4 });
});

test("treats curly and straight apostrophes alike", () => {
  expect(locateQuote("we don't ship", words("Today we don’t ship."))).toEqual({ start: 1, end: 3 });
});

test("ignores standalone punctuation on either side", () => {
  expect(locateQuote("we ship - today", words("we ship today"))).toEqual({ start: 0, end: 2 });
  expect(locateQuote("we ship today", words("we ship - today"))).toEqual({ start: 0, end: 3 });
});

test("rejects a near miss", () => {
  expect(locateQuote("we shipped", words("we ship"))).toBeNull();
});

test("rejects skipped words", () => {
  expect(locateQuote("we today", words("we ship today"))).toBeNull();
});

test("rejects an empty or punctuation-only quote", () => {
  expect(locateQuote("", words("we ship"))).toBeNull();
  expect(locateQuote("...", words("we ship"))).toBeNull();
});

test("time to point uses the first of two matches", () => {
  const spoken = [...words("We cut scope.", 5000), ...words("We cut scope.", 20000)];
  expect(timeToPoint("We cut scope.", spoken)).toBe(5000);
});

test("time to point is null when no point was made", () => {
  expect(timeToPoint(null, words("we ship"))).toBeNull();
});
