import type { Word } from "../types.ts";

/** Lowercase, straight apostrophes, no other punctuation. May return "". */
export function normalize(token: string): string {
  return token
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .replace(/[^\p{L}\p{N}']/gu, "")
    .replace(/^'+|'+$/g, "");
}

export function tokens(text: string): string[] {
  return text.split(/\s+/).map(normalize).filter(Boolean);
}

/** Normalized words with their original positions, minus standalone punctuation. */
export function indexed(words: Word[]): { token: string; index: number }[] {
  return words.map((w, index) => ({ token: normalize(w.text), index })).filter((t) => t.token);
}
