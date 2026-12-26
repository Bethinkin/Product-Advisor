import { clock } from "../coach/render.ts";
import { findFillers } from "../measure/fillers.ts";
import { findHedges } from "../measure/hedges.ts";
import type { Habit, Measurements, Word } from "../types.ts";

export type Row = { label: string; before: string; after: string; change: "Better" | "Worse" | "Same" | "Shorter" | "Longer" };

const point = (m: Measurements) => (m.timeToPointMs === null ? "Never" : clock(m.timeToPointMs));

/** Both attempts side by side. Values that show the same count as the same. */
export function compareRows(before: Measurements, after: Measurements): Row[] {
  const row = (
    label: string, value: (m: Measurements) => number, show: (m: Measurements) => string,
    [less, more]: [Row["change"], Row["change"]] = ["Better", "Worse"],
  ): Row => {
    const [a, b] = [show(before), show(after)];
    return { label, before: a, after: b, change: a === b ? "Same" : value(after) < value(before) ? less : more };
  };
  return [
    row("Main point", (m) => m.timeToPointMs ?? Infinity, point),
    row("Hedges", (m) => m.hedgeCount, (m) => String(m.hedgeCount)),
    row("Fillers", (m) => m.fillerCount, (m) => String(m.fillerCount)),
    row("Long pauses", (m) => m.longPauseCount, (m) => String(m.longPauseCount)),
    row("Length", (m) => m.durationMs, (m) => clock(m.durationMs), ["Shorter", "Longer"]),
  ];
}

/** Where the habit shows up, in milliseconds. Freezing leaves no words to mark, so it shows hedges. */
export function marks(habit: Habit, words: Word[], m: Measurements, hedgePhrases: string[]): number[] {
  if (habit === "rambling") return m.timeToPointMs === null ? [] : [m.timeToPointMs];
  if (habit === "delivery") return findFillers(words).map((i) => words[i]!.startMs);
  return findHedges(words, hedgePhrases).map((h) => words[h.start]!.startMs);
}

export function attemptSummary(habit: Habit, m: Measurements): string {
  if (habit === "rambling") return m.timeToPointMs === null ? "no clear point" : `point at ${clock(m.timeToPointMs)}`;
  const [n, noun] = habit === "delivery" ? [m.fillerCount, "filler"] : [m.hedgeCount, "hedge"];
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}
