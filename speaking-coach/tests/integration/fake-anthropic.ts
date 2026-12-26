import { createServer } from "node:http";

export const PUSHBACK = "You think you should cut scope. Did you decide, or are you asking me to?";
export const VERDICT = {
  mainPointQuote: "I need a decision, um, today.",
  pushbackAnswered: null,
  focusHabit: "rambling",
  switchReason: null,
  verdict: 'The ask came at {{timeToPoint}}, after "the road map slipped". {{fillerCount}} fillers got there first.',
  evidenceQuotes: ["the road map slipped"],
  fix: "Open with the decision you need.",
  exampleOpening: "I need a decision today.",
};
const REDO = {
  mainPointQuote: "I need a decision, um, today.",
  fixLanded: "no",
  summary: "The ask still came at {{after.timeToPoint}}.",
  evidenceQuote: "the road map slipped",
};

/** Stands in for Claude at ANTHROPIC_BASE_URL. Automated tests never call the real one. */
export function fakeAnthropic() {
  const state = {
    mode: "good" as "good" | "misquotes" | "down",
    delayMs: 0,
    verdict: VERDICT as Record<string, unknown>,
    prompts: [] as string[],
  };
  const server = createServer((req, res) => {
    let raw = "";
    req.on("data", (chunk) => (raw += chunk)).on("end", () => {
      const { system, messages, model } = JSON.parse(raw);
      state.prompts.push(messages[0].content);
      const reply = system.includes("hostile follow-up")
        ? { text: PUSHBACK }
        : system.includes("answered again")
          ? REDO
          : { ...state.verdict, ...(state.mode === "misquotes" && { evidenceQuotes: ["never said this"] }) };
      setTimeout(() => {
        res.statusCode = state.mode === "down" ? 400 : 200;
        res.setHeader("content-type", "application/json");
        res.end(JSON.stringify(state.mode === "down"
          ? { type: "error", error: { type: "invalid_request_error", message: "no" } }
          : {
              id: "msg_1", type: "message", role: "assistant", model, stop_reason: "end_turn", stop_sequence: null,
              content: [{ type: "text", text: JSON.stringify(reply) }], usage: { input_tokens: 1, output_tokens: 1 },
            }));
      }, state.delayMs);
    });
  });
  return {
    state,
    start: () => new Promise<void>((resolve) => server.listen(54398, "0.0.0.0", resolve)),
    stop: () => new Promise((resolve) => server.close(resolve)),
  };
}
