import { readFileSync } from "node:fs";
import { createServer } from "node:http";

const fixture = readFileSync(new URL("../fixtures/deepgram-response.json", import.meta.url), "utf8");
const silence = JSON.stringify({ results: { channels: [{ alternatives: [{ transcript: "", words: [] }] }] } });

/** Stands in for Deepgram at DEEPGRAM_URL. Automated tests never call the real one. */
export function fakeDeepgram() {
  const state = { mode: "speech" as "speech" | "silence" | "down", calls: 0, audio: Buffer.alloc(0) };
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(chunk)).on("end", () => {
      state.audio = Buffer.concat(chunks);
      state.calls++;
      res.statusCode = state.mode === "down" ? 400 : 200;
      res.setHeader("content-type", "application/json");
      res.end(state.mode === "speech" ? fixture : state.mode === "silence" ? silence : "{}");
    });
  });
  return {
    state,
    start: () => new Promise<void>((resolve) => server.listen(54399, "0.0.0.0", resolve)),
    stop: () => new Promise((resolve) => server.close(resolve)),
  };
}
