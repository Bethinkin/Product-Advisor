import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import type { Complete } from "../../../core/coach/run.ts";

const TIMEOUT_MS = 30_000;

/**
 * Runs one coach prompt. Returns null for an unusable reply, which core treats as a broken rule and retries once.
 * Thinking is always on for current models, so effort sets its depth.
 */
export function claudeComplete(
  client: Anthropic,
  model: string,
  onReply?: (r: { ms: number; usage: Anthropic.Usage }) => void,
  signal?: AbortSignal,
): Complete {
  return async (prompt, schema) => {
    const started = Date.now();
    try {
      const response = await client.messages.parse(
        {
          model,
          max_tokens: 16_000,
          system: prompt.system,
          messages: [{ role: "user", content: prompt.user }],
          output_config: { effort: "medium", format: zodOutputFormat(schema) },
        },
        { timeout: TIMEOUT_MS, signal },
      );
      onReply?.({ ms: Date.now() - started, usage: response.usage });
      return response.stop_reason === "end_turn" ? response.parsed_output : null;
    } catch (e) {
      // The SDK throws a plain AnthropicError when it cannot parse a reply.
      if (e instanceof Anthropic.AnthropicError && !(e instanceof Anthropic.APIError)) return null;
      throw e;
    }
  };
}
