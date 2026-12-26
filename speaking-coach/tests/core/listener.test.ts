import { expect, test } from "vitest";
import { asker, NAMES } from "../../core/scenarios/asker.ts";
import { BUILT_IN } from "../../core/scenarios/built-in.ts";

test.each([
  ["CEO", "The CEO"],
  ["Peer", "A peer"],
  ["Executive team", "The executive team"],
  ["Direct report", "A direct report"],
  ["my old boss", "My old boss"],
])("%s reads as %s", (listener, name) => expect(asker(listener)).toBe(name));

test("every built-in listener has a name", () => {
  for (const { listener } of BUILT_IN) expect(NAMES).toHaveProperty([listener]);
});
