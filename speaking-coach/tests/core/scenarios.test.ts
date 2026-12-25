import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { BUILT_IN, toMarkdown } from "../../core/scenarios/built-in.ts";
import { pickScenario } from "../../core/scenarios/pick.ts";
import { HABITS, type Scenario } from "../../core/types.ts";

const unique = (values: string[]) => new Set(values).size;

test("40 scenarios, 10 per habit", () => {
  expect(BUILT_IN).toHaveLength(40);
  for (const habit of HABITS) expect(BUILT_IN.filter((s) => s.habit === habit)).toHaveLength(10);
});

test("ids and questions are unique", () => {
  expect(unique(BUILT_IN.map((s) => s.id))).toBe(40);
  expect(unique(BUILT_IN.map((s) => s.question))).toBe(40);
});

test.each(BUILT_IN)("$id is usable", (s) => {
  expect(s.listener.trim()).not.toBe("");
  expect([30, 60, 90, 120]).toContain(s.limitSeconds);
  expect(s.question.length).toBeGreaterThanOrEqual(10);
  expect(s.question.length).toBeLessThanOrEqual(300);
});

test("the review document matches the code", () => {
  const doc = readFileSync(new URL("../../../docs/speaking-coach/scenarios.md", import.meta.url), "utf8");
  expect(doc).toBe(toMarkdown(BUILT_IN));
});

const make = (id: string, habit: Scenario["habit"] = "hedging"): Scenario => ({
  id,
  habit,
  listener: "CEO",
  question: "Why this, and why now?",
  limitSeconds: 60,
});
const hedging = Array.from({ length: 12 }, (_, i) => make(`h${i}`));

test("picks from the focus habit", () => {
  expect(pickScenario([make("r", "rambling"), make("h")], "hedging", []).id).toBe("h");
});

test("considers every habit without a focus", () => {
  expect(pickScenario([make("r", "rambling"), make("h")], null, ["r"]).id).toBe("h");
});

test("skips the last 10 used, and no more", () => {
  const recent = hedging.slice(0, 11).map((s) => s.id); // h0 newest, h10 eleventh
  expect(pickScenario(hedging, "hedging", recent, "h11").id).toBe("h10");
});

test("falls back to the least recently used", () => {
  const three = hedging.slice(0, 3);
  expect(pickScenario(three, "hedging", ["h1", "h2", "h0", "h1"]).id).toBe("h0");
});

test("never returns the scenario being swapped out", () => {
  const two = hedging.slice(0, 2);
  expect(pickScenario(two, "hedging", ["h0", "h1"], "h1").id).toBe("h0");
});

test("leaves the habit rather than repeat the only match", () => {
  expect(pickScenario([make("h"), make("r", "rambling")], "hedging", [], "h").id).toBe("r");
});

test("repeated swaps move through every option", () => {
  const four = hedging.slice(0, 4);
  const seen = ["h0"];
  for (let i = 0; i < 3; i++) seen.push(pickScenario(four, "hedging", [], seen.at(-1)).id);
  expect(seen).toEqual(["h0", "h1", "h2", "h3"]);
});
