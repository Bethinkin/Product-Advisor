import type { Transcript } from "../../../core/types.ts";
import { env, optionalEnv } from "./db.ts";
import { ApiError } from "./errors.ts";

const TIMEOUT_MS = 30_000;

type DeepgramWord = { word: string; punctuated_word?: string; start: number; end: number; confidence: number };

/** Never puts Deepgram's reply in an error, because it can hold the user's words. */
export async function transcribe(
  audio: ArrayBuffer,
  mimeType: string,
  fetchFn: typeof fetch = fetch,
): Promise<Transcript> {
  const options = new URLSearchParams({
    model: env("DEEPGRAM_MODEL"),
    language: "en",
    filler_words: "true",
    mip_opt_out: "true",
    punctuate: "true",
    smart_format: "false",
  });
  // DEEPGRAM_URL is only set for local tests.
  const url = `${optionalEnv("DEEPGRAM_URL") ?? "https://api.deepgram.com"}/v1/listen?${options}`;
  const headers = { Authorization: `Token ${env("DEEPGRAM_API_KEY")}`, "Content-Type": mimeType };

  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const response = await fetchFn(url, {
        method: "POST", headers, body: audio, signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) return toTranscript(await response.json(), audio.byteLength);
      if (response.status < 500) break;
    } catch {
      // A lost connection, a timeout or an unreadable reply. Try once more.
    }
  }
  throw new ApiError("transcription_failed", "We couldn’t transcribe that. Your recording is safe. Try again.");
}

// deno-lint-ignore no-explicit-any
function toTranscript(body: any, bytes: number): Transcript {
  const { channels } = body.results;
  const best = channels[0]?.alternatives[0];
  if (!best?.words?.length) {
    // Sizes only, never words.
    console.error("No words found:", { bytes, seconds: body.metadata?.duration, channels: body.metadata?.channels });
  }
  // Deepgram accepts a file it can't read and reports no channels. Silence still has one.
  if (channels.length === 0) throw new Error("unreadable audio");
  return {
    text: best?.transcript ?? "",
    words: (best?.words ?? []).map((w: DeepgramWord) => ({
      text: w.punctuated_word ?? w.word,
      startMs: Math.round(w.start * 1000),
      endMs: Math.round(w.end * 1000),
      confidence: w.confidence,
    })),
  };
}
