import type { Word } from "../types.ts";
import { sentences } from "./sentences.ts";

const STEP_MS = 100;
const MIN_WORDS = 6;

/**
 * Experimental. Average fall in decibels from the first two-thirds of a sentence
 * to its last two words. The envelope holds one level per 100 ms.
 */
export function volumeDrop(envelope: number[] | null, words: Word[]): number | null {
  if (!envelope) return null;
  const level = (part: Word[]) =>
    median(envelope.slice(Math.floor(part[0]!.startMs / STEP_MS), Math.ceil(part.at(-1)!.endMs / STEP_MS)));

  const drops: number[] = [];
  for (const s of sentences(words)) {
    if (s.length < MIN_WORDS) continue;
    const body = level(s.slice(0, Math.floor((s.length * 2) / 3)));
    const ending = level(s.slice(-2));
    if (body !== null && ending !== null) drops.push(body - ending);
  }
  return drops.length ? drops.reduce((a, b) => a + b, 0) / drops.length : null;
}

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}
