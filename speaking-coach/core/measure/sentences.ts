import type { Word } from "../types.ts";

/** Splits on words that end with . ? or ! */
export function sentences(words: Word[]): Word[][] {
  const out: Word[][] = [];
  let current: Word[] = [];
  for (const w of words) {
    current.push(w);
    if (/[.?!]["'”’)]*$/.test(w.text)) {
      out.push(current);
      current = [];
    }
  }
  if (current.length > 0) out.push(current);
  return out;
}
