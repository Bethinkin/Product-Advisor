import { describe, expect, test } from "vitest";
import { checkPushback, checkRedo, checkVerdict } from "../../../core/coach/check.ts";
import { frozenPushback, goodRedo, goodVerdict, redoInput, verdictInput } from "./fixtures.ts";

const problems = (over = {}, input = verdictInput()) => checkVerdict(goodVerdict(over), input);
const history = [{ focusHabit: "hedging" as const, fix: "x", answer: verdictInput().answer.measurements, pushback: null }];

describe("verdict", () => {
  test("accepts a good one", () => {
    expect(problems()).toEqual([]);
  });

  test.each([
    ["a main point not in the answer", { mainPointQuote: "We will ship in April." }],
    ["a main point taken from the pushback", { mainPointQuote: "you can trust it" }],
    ["evidence never said", { evidenceQuotes: ["a lot of things going on", "we were careless"] }],
    ["an invented quote inside the verdict", { verdict: 'Late at {{timeToPoint}}. You said "a lot of things going on" and "we were careless".' }],
    ["no quote in the verdict", { verdict: "The date arrived at {{timeToPoint}}." }],
    ["no evidence quotes", { evidenceQuotes: [] }],
    ["four evidence quotes", { evidenceQuotes: ["a lot of things going on", "testing", "legal", "maybe"] }],
    ["a number Claude wrote itself", { verdict: 'It took 40 seconds, not {{timeToPoint}}. It opened with "a lot of things going on".' }],
    ["an unknown placeholder", { verdict: 'At {{authority}}, "a lot of things going on".' }],
    ["a placeholder with no value", { mainPointQuote: null }],
    ["four sentences", { verdict: 'At {{timeToPoint}}. "a lot of things going on". Too late. Too vague.' }],
    ["a blank fix", { fix: " " }],
    ["a blank example opening", { exampleOpening: "" }],
    ["a placeholder outside the verdict", { fix: "Beat {{timeToPoint}}." }],
    ["no judgment on a pushback that was answered", { pushbackAnswered: null }],
  ])("rejects %s", (_, over) => {
    expect(problems(over)).toHaveLength(1);
  });

  test("allows a verdict with no measurement", () => {
    expect(problems({ verdict: 'The answer opened with "a lot of things going on" instead.' })).toEqual([]);
  });

  test("allows digits inside a real quote", () => {
    expect(problems({ verdict: '"We will ship on March 14" came at {{timeToPoint}}.' , evidenceQuotes: ["We will ship on March 14"] })).toEqual([]);
  });

  test("allows curly quotation marks", () => {
    expect(problems({ verdict: "The date came at {{timeToPoint}}, after “a lot of things going on.”" })).toEqual([]);
  });

  test("counts a sentence that ends inside a quote", () => {
    expect(
      problems({ verdict: 'Late, at {{timeToPoint}}. You said "a lot of things going on with the team." Too vague. Too long.' }),
    ).toHaveLength(1);
  });

  test("needs a reason to leave an active focus", () => {
    expect(problems({}, verdictInput({ history }))).toHaveLength(1);
    expect(problems({ switchReason: " " }, verdictInput({ history }))).toHaveLength(1);
    expect(problems({ switchReason: "The point came far too late." }, verdictInput({ history }))).toEqual([]);
    expect(problems({ focusHabit: "hedging" }, verdictInput({ history }))).toEqual([]);
  });

  test("a frozen pushback counts as unanswered", () => {
    const input = verdictInput({ pushback: frozenPushback });
    expect(problems({ pushbackAnswered: true }, input)).toHaveLength(1);
    expect(problems({ pushbackAnswered: false }, input)).toEqual([]);
  });

  test("a skipped pushback cannot be judged", () => {
    const input = verdictInput({ pushback: null });
    expect(problems({ pushbackAnswered: null }, input)).toEqual([]);
    expect(problems({ pushbackAnswered: true }, input)).toHaveLength(1);
    expect(problems({ pushbackAnswered: null, focusHabit: "freezing" }, input)).toHaveLength(1);
  });

  test("skipping the pushback releases a freezing focus", () => {
    const freezing = [{ ...history[0]!, focusHabit: "freezing" as const }];
    expect(problems({ pushbackAnswered: null }, verdictInput({ pushback: null, history: freezing }))).toEqual([]);
  });
});

describe("pushback", () => {
  test("accepts a jab and one question", () => {
    expect(checkPushback({ text: "So you missed it. Why should I trust the new date?" })).toEqual([]);
  });

  test("rejects 26 words but allows 25", () => {
    const of = (n: number) => ({ text: `${Array(n).fill("why").join(" ")}?` });
    expect(checkPushback(of(25))).toEqual([]);
    expect(checkPushback(of(26))).toHaveLength(1);
  });

  test("rejects two questions, or none", () => {
    expect(checkPushback({ text: "Why now? Why you?" })).toHaveLength(1);
    expect(checkPushback({ text: "I don't believe you." })).toHaveLength(1);
  });
});

describe("redo", () => {
  test("accepts a good one", () => {
    expect(checkRedo(goodRedo(), redoInput())).toEqual([]);
  });

  test.each([
    ["evidence found only in the first answer", { evidenceQuote: "a lot of things going on" }],
    ["a main point found only in the first answer", { mainPointQuote: "I think legal is fine with that too.", summary: "Hedges went to {{after.hedgeCount}}." }],
    ["three sentences", { summary: "It went to {{after.timeToPoint}}. Good. Better." }],
    ["a number Claude wrote itself", { summary: "It was 10 seconds faster." }],
    ["a placeholder without before or after", { summary: "It came at {{timeToPoint}}." }],
    ["an invented quote", { summary: 'You said "no excuses" at {{after.timeToPoint}}.' }],
  ])("rejects %s", (_, over) => {
    expect(checkRedo(goodRedo(over), redoInput())).toHaveLength(1);
  });
});
