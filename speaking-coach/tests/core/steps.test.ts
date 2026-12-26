import { expect, test } from "vitest";
import { nextStep, type RepDetail, type Turn } from "../../core/reps/steps.ts";
import type { TurnKind } from "../../core/types.ts";

const turn = (kind: TurnKind, more: Partial<Turn> = {}): Turn => ({
  id: kind, kind, status: "ready", froze: false, durationMs: 6000, transcript: { text: "", words: [] }, measurements: null, ...more,
});
const verdict = {} as NonNullable<RepDetail["assessments"]["verdict"]>;
const redo = {} as NonNullable<RepDetail["assessments"]["redo"]>;

function rep(more: Partial<RepDetail> = {}): RepDetail {
  return {
    id: "r", scenario: { id: "s", habit: "hedging", listener: "CEO", question: "Yes or no?", limitSeconds: 30 },
    pushbackText: null, pushbackSkipped: false, abandoned: false, turns: {}, assessments: {}, ...more,
  };
}

test.each<[string, RepDetail, string]>([
  ["nothing recorded", rep(), "answer"],
  ["answer not processed", rep({ turns: { answer: turn("answer", { status: "pending_upload" }) } }), "answer"],
  ["answer too short", rep({ turns: { answer: turn("answer", { status: "no_speech" }) } }), "answer"],
  ["answer ready", rep({ turns: { answer: turn("answer") } }), "pushback"],
  ["silent pushback", rep({ turns: { answer: turn("answer"), pushback: turn("pushback", { status: "no_speech" }) } }), "pushback"],
  ["skipped pushback", rep({ pushbackSkipped: true, turns: { answer: turn("answer") } }), "verdict"],
  ["frozen pushback", rep({ turns: { answer: turn("answer"), pushback: turn("pushback", { froze: true }) } }), "verdict"],
  ["both ready", rep({ turns: { answer: turn("answer"), pushback: turn("pushback") } }), "verdict"],
  ["verdict given", rep({ pushbackSkipped: true, turns: { answer: turn("answer") }, assessments: { verdict } }), "redo"],
  ["redo ready", rep({ pushbackSkipped: true, turns: { answer: turn("answer"), redo: turn("redo") }, assessments: { verdict } }), "compare"],
  ["redo assessed", rep({ pushbackSkipped: true, turns: { answer: turn("answer"), redo: turn("redo") }, assessments: { verdict, redo } }), "done"],
])("nextStep: %s", (_, detail, step) => {
  expect(nextStep(detail)).toBe(step);
});
