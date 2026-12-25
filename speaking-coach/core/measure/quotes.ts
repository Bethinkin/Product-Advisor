import type { Word } from "../types.ts";
import { indexed, tokens } from "./normalize.ts";

/** First place the quote appears as consecutive words. Positions are inclusive. */
export function locateQuote(quote: string, words: Word[]): { start: number; end: number } | null {
  const wanted = tokens(quote);
  if (wanted.length === 0) return null;
  const spoken = indexed(words);
  for (let i = 0; i + wanted.length <= spoken.length; i++) {
    if (wanted.every((t, j) => spoken[i + j]!.token === t)) {
      return { start: spoken[i]!.index, end: spoken[i + wanted.length - 1]!.index };
    }
  }
  return null;
}

export function timeToPoint(quote: string | null, words: Word[]): number | null {
  const found = quote === null ? null : locateQuote(quote, words);
  return found ? words[found.start]!.startMs : null;
}
