import { locateQuote, timeToPoint } from "../measure/quotes.ts";
import type { Word } from "../types.ts";
import type { Pushback, RedoAssessment, Verdict } from "./contract.ts";
import { activeFocus, type RedoInput, type VerdictInput } from "./prompts.ts";
import { PLACEHOLDER, placeholderValues, redoValues, type Values } from "./render.ts";

// Each check returns the rules a reply broke, worded so Claude can act on them.

const QUOTED = /["“]([^"“”]*)["”]/g;

export function checkPushback({ text }: Pushback): string[] {
  const problems: string[] = [];
  const count = text.split(/\s+/).filter(Boolean).length;
  if (count > 25) problems.push(`The pushback has ${count} words. The limit is 25.`);
  if ((text.match(/\?/g) ?? []).length !== 1 || !/\?["”]?\s*$/.test(text)) {
    problems.push("The pushback must ask exactly one question and end with it.");
  }
  return problems;
}

export function checkVerdict(v: Verdict, input: VerdictInput): string[] {
  const answer = input.answer.transcript.words;
  const pushback = input.pushback?.transcript.words ?? [];
  const problems = [
    ...checkMainPoint(v.mainPointQuote, answer, "the answer"),
    ...unsaid(v.evidenceQuotes, [answer, pushback]),
    ...checkProse(v.verdict, "verdict", 3, assumePoint(v, "timeToPoint", verdictValues(v, input)), [answer, pushback], v.evidenceQuotes),
  ];

  if (v.evidenceQuotes.length < 1 || v.evidenceQuotes.length > 3) problems.push("Give 1 to 3 evidence quotes.");
  if (placeholders(v.verdict).length === 0) problems.push("The verdict needs at least one placeholder.");
  if (quoted(v.verdict).length === 0) problems.push("The verdict needs at least one exact quote in double quotes.");
  if (!v.fix.trim()) problems.push("The fix is blank.");
  if (!v.exampleOpening.trim()) problems.push("The example opening is blank.");
  if ([v.fix, v.exampleOpening, v.switchReason ?? ""].some((t) => t.includes("{{"))) {
    problems.push("Placeholders belong only in the verdict.");
  }

  const focus = activeFocus(input);
  if (focus && v.focusHabit !== focus.habit && !v.switchReason?.trim()) {
    problems.push(`The active focus is ${focus.habit}. Keep it, or give a switchReason.`);
  }

  if (!input.pushback) {
    if (v.pushbackAnswered !== null) problems.push("The pushback was skipped, so pushbackAnswered must be null.");
    if (v.focusHabit === "freezing") problems.push("The pushback was skipped, so freezing cannot be judged.");
  } else if (input.pushback.frozen) {
    if (v.pushbackAnswered !== false) problems.push("The user froze, so pushbackAnswered must be false.");
  } else if (v.pushbackAnswered === null) {
    problems.push("Say whether the pushback was answered.");
  }
  return problems;
}

export function checkRedo(r: RedoAssessment, input: RedoInput): string[] {
  const before = input.before.transcript.words;
  const after = input.after.transcript.words;
  return [
    ...checkMainPoint(r.mainPointQuote, after, "the second attempt"),
    ...unsaid([r.evidenceQuote], [after]),
    ...checkProse(r.summary, "summary", 2, assumePoint(r, "after.timeToPoint", redoAssessmentValues(r, input)), [before, after], []),
  ];
}

export function verdictValues(v: Pick<Verdict, "mainPointQuote">, { answer, pushback }: VerdictInput): Values {
  const timeToPointMs = timeToPoint(v.mainPointQuote, answer.transcript.words);
  return placeholderValues({ ...answer.measurements, timeToPointMs }, pushback?.measurements);
}

export function redoAssessmentValues(r: Pick<RedoAssessment, "mainPointQuote">, { before, after }: RedoInput): Values {
  const timeToPointMs = timeToPoint(r.mainPointQuote, after.transcript.words);
  return redoValues(before.measurements, { ...after.measurements, timeToPointMs });
}

/** A misquoted main point is reported once, not again as a missing value. */
function assumePoint(reply: { mainPointQuote: string | null }, name: string, values: Values): Values {
  return reply.mainPointQuote === null ? values : { ...values, [name]: values[name] ?? "unknown" };
}

function checkMainPoint(quote: string | null, words: Word[], where: string): string[] {
  if (quote === null || locateQuote(quote, words)) return [];
  return [`mainPointQuote must be copied exactly from ${where}, or be null.`];
}

function unsaid(quotes: string[], sources: Word[][]): string[] {
  return quotes
    .filter((q) => !sources.some((words) => locateQuote(q, words)))
    .map((q) => `"${q}" was not said. Copy quotes exactly.`);
}

function checkProse(
  text: string,
  label: string,
  maxSentences: number,
  values: Values,
  sources: Word[][],
  alreadyChecked: string[],
): string[] {
  const problems = unsaid(quoted(text).filter((q) => !alreadyChecked.includes(q)), sources);
  for (const name of new Set(placeholders(text))) {
    if (!(name in values)) problems.push(`{{${name}}} is not a placeholder you were given.`);
    else if (values[name] === null) problems.push(`{{${name}}} has no value for this rep.`);
  }
  if (/\d/.test(text.replace(QUOTED, "").replace(PLACEHOLDER, ""))) {
    problems.push(`The ${label} contains a number outside a quote. Use a placeholder.`);
  }
  if (countSentences(text) > maxSentences) problems.push(`The ${label} is over ${maxSentences} sentences.`);
  return problems;
}

function placeholders(text: string): string[] {
  return [...text.matchAll(PLACEHOLDER)].map((m) => m[1]!);
}

function quoted(text: string): string[] {
  return [...text.matchAll(QUOTED)].map((m) => m[1]!);
}

/** Punctuation inside a quote ends a sentence only when a new one starts after it. */
function countSentences(text: string): number {
  const plain = text
    .replace(PLACEHOLDER, "x")
    .replace(QUOTED, (_, inner: string, at: number, all: string) => {
      const after = all.slice(at + inner.length + 2);
      return /[.?!]$/.test(inner) && /^\s*($|["“A-Z])/.test(after) ? "x." : "x";
    });
  return plain.split(/[.?!]+(?=\s|$)/).filter((s) => s.trim()).length;
}
