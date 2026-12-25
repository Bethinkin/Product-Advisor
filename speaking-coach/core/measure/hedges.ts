import type { Word } from "../types.ts";
import { indexed, tokens } from "./normalize.ts";

export const DEFAULT_HEDGES = [
  "I think",
  "I feel like",
  "I guess",
  "maybe",
  "probably",
  "sort of",
  "kind of",
  "just",
  "a little bit",
  "hopefully",
  "if that makes sense",
  "does that make sense",
  "I could be wrong",
  "I'm not sure but",
  "I was wondering",
];

export type Hedge = { phrase: string; start: number; end: number };

/** Longest phrase first, whole words, no overlaps. Positions are inclusive. */
export function findHedges(words: Word[], phrases: string[]): Hedge[] {
  const list = phrases
    .map(tokens)
    .filter((p) => p.length > 0)
    .sort((a, b) => b.length - a.length);
  const spoken = indexed(words);
  const found: Hedge[] = [];
  for (let i = 0; i < spoken.length; ) {
    const hit = list.find((p) => p.every((t, j) => spoken[i + j]?.token === t));
    if (!hit) {
      i++;
      continue;
    }
    found.push({ phrase: hit.join(" "), start: spoken[i]!.index, end: spoken[i + hit.length - 1]!.index });
    i += hit.length;
  }
  return found;
}
