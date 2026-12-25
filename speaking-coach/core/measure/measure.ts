import type { Measurements, Word } from "../types.ts";
import { findFillers, isFiller } from "./fillers.ts";
import { findHedges } from "./hedges.ts";
import { normalize } from "./normalize.ts";
import { volumeDrop } from "./volume.ts";

const LONG_PAUSE_MS = 1500;
const MIN_SPEECH_FOR_RATES_MS = 10_000;
const UNCLEAR_BELOW = 0.6;

export function measure(input: {
  words: Word[];
  durationMs: number;
  limitMs: number;
  hedgePhrases: string[];
  envelope: number[] | null;
}): Measurements {
  const { words, durationMs, limitMs, hedgePhrases, envelope } = input;
  const first = words[0];
  const last = words.at(-1);
  const speechMs = first && last ? last.endMs - first.startMs : 0;
  const perMinute = (count: number) =>
    speechMs < MIN_SPEECH_FOR_RATES_MS ? null : count / (speechMs / 60_000);

  const fillerCount = findFillers(words).length;
  const hedgeCount = findHedges(words, hedgePhrases).length;

  return {
    durationMs,
    speechMs,
    timeToFirstWordMs: first?.startMs ?? null,
    timeToPointMs: null,
    overLimitMs: last ? Math.max(0, last.endMs - limitMs) : 0,
    wordsPerMinute: perMinute(words.length - fillerCount),
    fillerCount,
    fillersPerMinute: perMinute(fillerCount),
    hedgeCount,
    hedgesPerMinute: perMinute(hedgeCount),
    longPauseCount: words.filter((w, i) => i > 0 && w.startMs - words[i - 1]!.endMs > LONG_PAUSE_MS).length,
    volumeDropDb: volumeDrop(envelope, words),
    unclearWords: [
      ...new Set(
        words.filter((w) => w.confidence < UNCLEAR_BELOW && !isFiller(w)).map((w) => normalize(w.text)),
      ),
    ].filter(Boolean),
  };
}
