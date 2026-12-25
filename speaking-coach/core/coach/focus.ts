import type { Habit } from "../types.ts";

export const REPS_PER_FOCUS = 3;

export type ActiveFocus = { habit: Habit; repsLeft: number };

/** Needs the full history, newest first. A cut-off list gives the wrong count. */
export function currentFocus(history: { focusHabit: Habit }[]): ActiveFocus | null {
  const latest = history[0];
  if (!latest) return null;
  const change = history.findIndex((h) => h.focusHabit !== latest.focusHabit);
  const run = change === -1 ? history.length : change;
  const done = run % REPS_PER_FOCUS;
  return done === 0 ? null : { habit: latest.focusHabit, repsLeft: REPS_PER_FOCUS - done };
}
