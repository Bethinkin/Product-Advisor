import Anthropic from "@anthropic-ai/sdk";
import { expect, test } from "vitest";
import { PushbackSchema } from "../../core/coach/contract.ts";
import { claudeComplete } from "../../supabase/functions/api/claude.ts";

function clientReplying(text: string, stop_reason = "end_turn", status = 200) {
  const requests: any[] = [];
  const client = new Anthropic({
    apiKey: "test",
    maxRetries: 0,
    fetch: async (_url, init) => {
      requests.push(JSON.parse(String(init!.body)));
      const body =
        status === 200
          ? {
              id: "msg_1",
              type: "message",
              role: "assistant",
              model: "test-model",
              content: text ? [{ type: "text", text }] : [],
              stop_reason,
              stop_sequence: null,
              usage: { input_tokens: 1, output_tokens: 1 },
            }
          : { type: "error", error: { type: "authentication_error", message: "bad key" } };
      return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
    },
  });
  return { client, requests };
}

const prompt = { system: "rules", user: "material" };

test("sends the prompt and returns the parsed reply", async () => {
  const { client, requests } = clientReplying('{"text":"Why?"}');
  expect(await claudeComplete(client, "test-model")(prompt, PushbackSchema)).toEqual({ text: "Why?" });
  expect(requests[0]).toMatchObject({
    model: "test-model",
    system: "rules",
    messages: [{ role: "user", content: "material" }],
    output_config: { format: { type: "json_schema" } },
  });
});

test.each([
  ["a cut-off reply", '{"text":"Wh', "max_tokens"],
  ["a schema failure", "", "schema_enforcement_failed"],
  ["a refusal", "", "refusal"],
])("returns null for %s, so the caller can retry", async (_, text, stop) => {
  const { client } = clientReplying(text, stop);
  expect(await claudeComplete(client, "test-model")(prompt, PushbackSchema)).toBeNull();
});

test("lets API errors through", async () => {
  const { client } = clientReplying("", "end_turn", 401);
  await expect(claudeComplete(client, "test-model")(prompt, PushbackSchema)).rejects.toBeInstanceOf(
    Anthropic.AuthenticationError,
  );
});

test("a stop signal ends the call", async () => {
  const { client } = clientReplying('{"text":"Why?"}');
  await expect(
    claudeComplete(client, "test-model", undefined, AbortSignal.abort())(prompt, PushbackSchema),
  ).rejects.toBeInstanceOf(Anthropic.APIUserAbortError);
});
