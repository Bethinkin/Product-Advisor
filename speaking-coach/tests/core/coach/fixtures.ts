import type { RedoAssessment, Verdict } from "../../../core/coach/contract.ts";
import type { RedoInput, VerdictInput } from "../../../core/coach/prompts.ts";
import { DEFAULT_HEDGES } from "../../../core/measure/hedges.ts";
import { measure } from "../../../core/measure/measure.ts";
import type { Transcript } from "../../../core/types.ts";
import { words } from "../helpers.ts";

export const ANSWER =
  "So, um, there were a lot of things going on with the team. I think testing found a problem late. " +
  "And maybe we should have caught it sooner. We will ship on March 14. I think legal is fine with that too.";
export const PUSHBACK = "Well, I guess you can trust it because we fixed the testing gap.";
export const REDO = "We will ship on March 14. Testing found one problem late, and it is fixed.";

const speech = (text: string, startMs = 1000) => {
  const transcript: Transcript = { text, words: words(text, startMs) };
  const measurements = measure({
    words: transcript.words,
    durationMs: 60000,
    limitMs: 10000,
    hedgePhrases: DEFAULT_HEDGES,
    envelope: null,
  });
  return { transcript, measurements };
};

export const profile = { role: "VP of Product", audiences: "CFO", topics: "platform migration" };
export const scenario = {
  id: "s1",
  habit: null,
  listener: "CFO",
  question: "Why did your roadmap slip?",
  limitSeconds: 10,
};

export const verdictInput = (over: Partial<VerdictInput> = {}): VerdictInput => ({
  profile,
  scenario,
  answer: speech(ANSWER),
  pushback: { question: "Why trust the new date?", frozen: false, ...speech(PUSHBACK, 4200) },
  history: [],
  ...over,
});

export const frozenPushback = { question: "Why trust the new date?", frozen: true, ...speech("") };

export const goodVerdict = (over: Partial<Verdict> = {}): Verdict => ({
  mainPointQuote: "We will ship on March 14.",
  pushbackAnswered: true,
  focusHabit: "rambling",
  switchReason: null,
  verdict: 'The date arrived at {{timeToPoint}}. The answer opened with "a lot of things going on" instead.',
  evidenceQuotes: ["a lot of things going on"],
  fix: "Open with the new date. Then one reason. Stop.",
  exampleOpening: "We ship on March 14.",
  ...over,
});

export const redoInput = (): RedoInput => {
  const before = speech(ANSWER);
  return {
    profile,
    scenario,
    focusHabit: "rambling",
    fix: "Open with the new date.",
    before: { ...before, measurements: { ...before.measurements, timeToPointMs: 11200 } },
    after: speech(REDO),
  };
};

export const goodRedo = (over: Partial<RedoAssessment> = {}): RedoAssessment => ({
  mainPointQuote: "We will ship on March 14.",
  fixLanded: "yes",
  summary: "The date moved from {{before.timeToPoint}} to {{after.timeToPoint}}.",
  evidenceQuote: "We will ship on March 14.",
  ...over,
});
