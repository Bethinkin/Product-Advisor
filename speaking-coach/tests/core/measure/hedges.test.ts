import { expect, test } from "vitest";
import { DEFAULT_HEDGES, findHedges } from "../../../core/measure/hedges.ts";
import { words } from "../helpers.ts";

const phrases = (text: string, list = DEFAULT_HEDGES) => findHedges(words(text), list).map((h) => h.phrase);

test("finds phrases and reports where they are", () => {
  expect(findHedges(words("Well, I think so"), DEFAULT_HEDGES)).toEqual([{ phrase: "i think", start: 1, end: 2 }]);
});

test("finds several in order", () => {
  expect(phrases("I think it's sort of, just late")).toEqual(["i think", "sort of", "just"]);
});

test("longer phrase wins, without counting the shorter one too", () => {
  expect(phrases("it is just a little bit late", ["a little bit", "just a little bit", "just"])).toEqual([
    "just a little bit",
  ]);
});

test("matches whole words only", () => {
  expect(phrases("adjust the plan")).toEqual([]);
});

test("matches across punctuation and curly apostrophes", () => {
  expect(phrases("I’m not sure, but yes")).toEqual(["i'm not sure but"]);
});

test("ignores blank entries in the user's list", () => {
  expect(phrases("maybe we ship", ["", "  ", "maybe"])).toEqual(["maybe"]);
});
