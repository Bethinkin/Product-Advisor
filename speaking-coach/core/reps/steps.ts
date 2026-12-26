import type { RedoAssessment, Verdict } from "../coach/contract.ts";
import type { Measurements, Scenario, Transcript, TurnKind } from "../types.ts";

export type Step = "answer" | "pushback" | "verdict" | "redo" | "compare" | "done";

export type TurnStatus = "pending_upload" | "uploaded" | "ready" | "no_speech" | "failed";

export type Turn = {
  id: string;
  kind: TurnKind;
  status: TurnStatus;
  froze: boolean;
  durationMs: number | null;
  transcript: Transcript | null;
  measurements: Measurements | null;
};

export type RepDetail = {
  id: string;
  scenario: Scenario;
  pushbackText: string | null;
  pushbackSkipped: boolean;
  abandoned: boolean;
  turns: Partial<Record<TurnKind, Turn>>;
  assessments: { verdict?: Verdict; redo?: RedoAssessment };
};

/** A frozen pushback is stored as ready, so it counts as done here. */
export function nextStep(rep: RepDetail): Step {
  const ready = (kind: TurnKind) => rep.turns[kind]?.status === "ready";
  if (!ready("answer")) return "answer";
  if (!rep.pushbackSkipped && !ready("pushback")) return "pushback";
  if (!rep.assessments.verdict) return "verdict";
  if (!ready("redo")) return "redo";
  if (!rep.assessments.redo) return "compare";
  return "done";
}
