import { expect, test } from "vitest";
import { type Complete, CoachError, runPushback, runRedo, runVerdict } from "../../../core/coach/run.ts";
import { goodRedo, goodVerdict, redoInput, verdictInput } from "./fixtures.ts";

/** Returns each reply in turn and records the prompts it was sent. */
function fakeClaude(...replies: unknown[]) {
  const prompts: { system: string; user: string }[] = [];
  const complete: Complete = async (prompt) => {
    prompts.push(prompt);
    if (!replies.length) throw new Error("called too many times");
    return replies.shift();
  };
  return { complete, prompts };
}

test("fills numbers into a verdict from the measurements", async () => {
  const { complete, prompts } = fakeClaude(goodVerdict());
  const result = await runVerdict(verdictInput(), complete);
  // "We" is word 28 of the answer: 1000 + 28 * 300 = 9400 ms.
  expect(result.verdict).toBe('The date arrived at 0:09. The answer opened with "a lot of things going on" instead.');
  expect(result.answerMeasurements.timeToPointMs).toBe(9400);
  expect(prompts).toHaveLength(1);
});

test("retries once and names the broken rule", async () => {
  const { complete, prompts } = fakeClaude(goodVerdict({ evidenceQuotes: ["we were careless"] }), goodVerdict());
  await runVerdict(verdictInput(), complete);
  expect(prompts).toHaveLength(2);
  expect(prompts[1]!.user).toContain('"we were careless" was not said');
});

test("retries a reply with the wrong shape", async () => {
  const { complete, prompts } = fakeClaude({ verdict: 3 }, goodVerdict());
  await runVerdict(verdictInput(), complete);
  expect(prompts).toHaveLength(2);
});

test("gives up after a second bad reply and lists the broken rules", async () => {
  const bad = goodVerdict({ evidenceQuotes: ["we were careless"] });
  const { complete } = fakeClaude(bad, bad);
  const error = await runVerdict(verdictInput(), complete).catch((e) => e);
  expect(error).toBeInstanceOf(CoachError);
  expect(error.problems).toHaveLength(1);
});

test("the error message leaks nothing the user said", async () => {
  const bad = goodVerdict({ evidenceQuotes: ["we were careless"] });
  const { complete } = fakeClaude(bad, bad);
  const error = await runVerdict(verdictInput(), complete).catch((e) => e);
  expect(error.message).not.toContain("careless");
});

test("says so when no main point was stated", async () => {
  const { complete } = fakeClaude(
    goodVerdict({ mainPointQuote: null, verdict: 'The point never arrived. {{hedgeCount}} hedges hid it, like "I think testing".' , evidenceQuotes: ["I think testing"] }),
  );
  const result = await runVerdict(verdictInput(), complete);
  expect(result.mainPointQuote).toBeNull();
  expect(result.answerMeasurements.timeToPointMs).toBeNull();
});

test("runs a pushback", async () => {
  const { complete } = fakeClaude({ text: "Why should I trust that date?" });
  expect(await runPushback(verdictInput(), complete)).toEqual({ text: "Why should I trust that date?" });
});

test("runs a redo and measures its main point", async () => {
  const { complete } = fakeClaude(goodRedo());
  const result = await runRedo(redoInput(), complete);
  expect(result.summary).toBe("The date moved from 0:11 to 0:01.");
  expect(result.afterMeasurements.timeToPointMs).toBe(1000);
});
