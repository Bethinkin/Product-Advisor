import { expect, test } from "vitest";
import { volumeDrop } from "../../../core/measure/volume.ts";
import { words } from "../helpers.ts";

// Six words at 300 ms each. The last two span 1200 to 1700 ms.
const six = words("We will ship on March fourteenth.");
const envelope = (first: number, last: number) => [...Array(12).fill(first), ...Array(6).fill(last)];

test("reports how far the last two words fall", () => {
  expect(volumeDrop(envelope(-20, -30), six)).toBeCloseTo(10);
});

test("is negative when the ending gets louder", () => {
  expect(volumeDrop(envelope(-30, -20), six)).toBeCloseTo(-10);
});

test("skips sentences under six words", () => {
  expect(volumeDrop(envelope(-20, -30), words("We ship on March fourteenth."))).toBeNull();
});

test("is null without levels, or when levels do not cover the speech", () => {
  expect(volumeDrop(null, six)).toBeNull();
  expect(volumeDrop([], six)).toBeNull();
  expect(volumeDrop([-20, -20], six)).toBeNull();
});
