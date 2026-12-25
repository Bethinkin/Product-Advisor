import { z } from "zod";
import { HABITS } from "../types.ts";

export const PushbackSchema = z.object({
  text: z.string().describe("One hostile follow-up. 25 words or fewer, ending in its only question."),
});

export const VerdictSchema = z.object({
  mainPointQuote: z
    .string()
    .nullable()
    .describe("The exact sentence from the answer that states its main point. Null if it never states one."),
  pushbackAnswered: z
    .boolean()
    .nullable()
    .describe("Whether the reply answered the pushback question. False if the user froze. Null if skipped."),
  focusHabit: z.enum(HABITS).describe("The one habit the fix works on."),
  switchReason: z.string().nullable().describe("Why another habit is clearly worse. Only when leaving an active focus."),
  verdict: z.string().describe("Up to 3 sentences, with at least one exact quote in double quotes, and a placeholder only where the number proves the point."),
  evidenceQuotes: z.array(z.string()).describe("1 to 3 exact quotes from the answer or the pushback reply."),
  fix: z.string().describe("One instruction for the next attempt."),
  exampleOpening: z.string().describe("An opening line they could say, in their own vocabulary."),
});

export const RedoAssessmentSchema = z.object({
  mainPointQuote: z
    .string()
    .nullable()
    .describe("The exact sentence from the second attempt that states its main point. Null if it never states one."),
  fixLanded: z.enum(["yes", "partly", "no"]),
  summary: z.string().describe("Up to 2 sentences comparing the attempts."),
  evidenceQuote: z.string().describe("An exact quote from the second attempt."),
});

export type Pushback = z.infer<typeof PushbackSchema>;
export type Verdict = z.infer<typeof VerdictSchema>;
export type RedoAssessment = z.infer<typeof RedoAssessmentSchema>;
