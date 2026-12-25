import type { ZodType } from "zod";
import type { Measurements } from "../types.ts";
import { timeToPoint } from "../measure/quotes.ts";
import { checkPushback, checkRedo, checkVerdict, redoAssessmentValues, verdictValues } from "./check.ts";
import {
  type Pushback,
  PushbackSchema,
  type RedoAssessment,
  RedoAssessmentSchema,
  type Verdict,
  VerdictSchema,
} from "./contract.ts";
import {
  type Prompt,
  type PushbackInput,
  pushbackPrompt,
  type RedoInput,
  redoPrompt,
  type VerdictInput,
  verdictPrompt,
} from "./prompts.ts";
import { render } from "./render.ts";

/** Sends one prompt to Claude and returns its structured reply. */
export type Complete = (prompt: Prompt, schema: ZodType) => Promise<unknown>;

/** Text is rendered. Measurements include the time to the main point. */
export type VerdictResult = Verdict & { answerMeasurements: Measurements };
export type RedoResult = RedoAssessment & { afterMeasurements: Measurements };

/** `problems` can contain the user's words, so never log it. The message is safe. */
export class CoachError extends Error {
  readonly problems: string[];
  constructor(problems: string[]) {
    super(`Coach reply broke ${problems.length} rule(s) twice`);
    this.name = "CoachError";
    this.problems = problems;
  }
}

export function runPushback(input: PushbackInput, complete: Complete): Promise<Pushback> {
  return ask(pushbackPrompt(input), PushbackSchema, checkPushback, complete);
}

export async function runVerdict(input: VerdictInput, complete: Complete): Promise<VerdictResult> {
  const reply = await ask(verdictPrompt(input), VerdictSchema, (v) => checkVerdict(v, input), complete);
  return {
    ...reply,
    verdict: render(reply.verdict, verdictValues(reply, input)),
    answerMeasurements: {
      ...input.answer.measurements,
      timeToPointMs: timeToPoint(reply.mainPointQuote, input.answer.transcript.words),
    },
  };
}

export async function runRedo(input: RedoInput, complete: Complete): Promise<RedoResult> {
  const reply = await ask(redoPrompt(input), RedoAssessmentSchema, (r) => checkRedo(r, input), complete);
  return {
    ...reply,
    summary: render(reply.summary, redoAssessmentValues(reply, input)),
    afterMeasurements: {
      ...input.after.measurements,
      timeToPointMs: timeToPoint(reply.mainPointQuote, input.after.transcript.words),
    },
  };
}

async function ask<T>(
  prompt: Prompt,
  schema: ZodType<T>,
  check: (reply: T) => string[],
  complete: Complete,
): Promise<T> {
  let problems: string[] = [];
  for (let attempt = 0; attempt < 2; attempt++) {
    const user = problems.length
      ? `${prompt.user}\n\nYour last reply broke these rules. Fix them and reply again:\n${problems.map((p) => `- ${p}`).join("\n")}`
      : prompt.user;
    const parsed = schema.safeParse(await complete({ system: prompt.system, user }, schema));
    problems = parsed.success ? check(parsed.data) : ["The reply did not match the required fields."];
    if (parsed.success && problems.length === 0) return parsed.data;
  }
  throw new CoachError(problems);
}
