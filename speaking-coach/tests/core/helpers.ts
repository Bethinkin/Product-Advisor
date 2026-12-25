import type { Word } from "../../core/types.ts";

export function w(text: string, startMs: number, endMs: number, confidence = 0.99): Word {
  return { text, startMs, endMs, confidence };
}

/** Evenly timed words: each lasts 200 ms with a 100 ms gap. */
export function words(text: string, startMs = 0): Word[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((t, i) => w(t, startMs + i * 300, startMs + i * 300 + 200));
}
