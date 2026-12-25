import type { Habit, Scenario } from "../types.ts";

const AVOID_LAST = 10;

/**
 * Prefers the focus habit and anything not used in the last 10 reps.
 * `recentIds` is newest first. `excludeId` is the scenario being swapped out;
 * the search continues after it so repeated swaps don't bounce between two.
 */
export function pickScenario(
  all: Scenario[],
  focus: Habit | null,
  recentIds: string[],
  excludeId?: string,
): Scenario {
  const at = all.findIndex((s) => s.id === excludeId);
  const others = [...all.slice(at + 1), ...all.slice(0, Math.max(at, 0))];
  const matching = focus ? others.filter((s) => s.habit === focus) : others;
  const pool = matching.length ? matching : others;
  if (pool.length === 0) throw new Error("No scenario to pick from");

  const recent = recentIds.slice(0, AVOID_LAST);
  const age = (s: Scenario) => {
    const i = recent.indexOf(s.id);
    return i === -1 ? Infinity : i;
  };
  return pool.reduce((best, s) => (age(s) > age(best) ? s : best));
}
