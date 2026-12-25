import type { Word } from "../types.ts";
import { normalize } from "./normalize.ts";

const FILLERS = new Set(["um", "umm", "uh", "uhm", "er", "erm", "hmm", "mhmm"]);

export function isFiller(word: Word): boolean {
  return FILLERS.has(normalize(word.text));
}

/** Positions of filler words. */
export function findFillers(words: Word[]): number[] {
  return words.flatMap((w, i) => (isFiller(w) ? [i] : []));
}
