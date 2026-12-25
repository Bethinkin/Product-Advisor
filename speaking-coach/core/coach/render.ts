import type { Measurements } from "../types.ts";

/** Null means the placeholder may not be used for this rep. */
export type Values = Record<string, string | null>;

export const PLACEHOLDER = /\{\{([^{}]*)\}\}/g;

export function placeholderValues(answer: Measurements, pushback?: Measurements | null): Values {
  const over = Math.round(answer.overLimitMs / 1000);
  const delay = pushback?.timeToFirstWordMs ?? null;
  return {
    timeToPoint: answer.timeToPointMs === null ? null : clock(answer.timeToPointMs),
    overLimit: over === 0 ? null : `${over} second${over === 1 ? "" : "s"}`,
    hedgeCount: String(answer.hedgeCount),
    fillerCount: String(answer.fillerCount),
    longPauseCount: String(answer.longPauseCount),
    wordsPerMinute: answer.wordsPerMinute === null ? null : String(Math.round(answer.wordsPerMinute)),
    pushbackDelay: delay === null ? null : `${(delay / 1000).toFixed(1)} seconds`,
  };
}

/** Values for a comparison: before.hedgeCount, after.hedgeCount and so on. */
export function redoValues(before: Measurements, after: Measurements): Values {
  const prefixed = (prefix: string, m: Measurements) =>
    Object.entries(placeholderValues(m))
      .filter(([name]) => name !== "pushbackDelay")
      .map(([name, value]) => [`${prefix}.${name}`, value]);
  return Object.fromEntries([...prefixed("before", before), ...prefixed("after", after)]);
}

export function render(text: string, values: Values): string {
  return text.replace(PLACEHOLDER, (_, name: string) => {
    const value = values[name];
    if (value == null) throw new Error(`No value for placeholder ${name}`);
    return value;
  });
}

export function clock(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}
