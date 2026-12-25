import { expect, test } from "vitest";
import { currentFocus } from "../../../core/coach/focus.ts";
import type { Habit } from "../../../core/types.ts";

const focus = (...habits: Habit[]) => currentFocus(habits.map((focusHabit) => ({ focusHabit })));

test("no focus without history", () => {
  expect(focus()).toBeNull();
});

test("stays on a habit for three reps", () => {
  expect(focus("hedging")).toEqual({ habit: "hedging", repsLeft: 2 });
  expect(focus("hedging", "hedging")).toEqual({ habit: "hedging", repsLeft: 1 });
  expect(focus("hedging", "hedging", "hedging")).toBeNull();
});

test("choosing the same habit again starts a new set of three", () => {
  expect(focus("hedging", "hedging", "hedging", "hedging")).toEqual({ habit: "hedging", repsLeft: 2 });
});

test("a switch starts the new habit's own count", () => {
  expect(focus("rambling", "hedging", "hedging")).toEqual({ habit: "rambling", repsLeft: 2 });
});
