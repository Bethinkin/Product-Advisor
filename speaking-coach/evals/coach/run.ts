// Runs the coach against real Claude on 12 sample answers and 3 redos.
// Needs COACH_MODEL and ANTHROPIC_API_KEY. Costs well under a dollar a run.
// Without a key, set COACH_REPLIES to a folder: prompts are written there for the 12 answers,
// and replies are read back from it. See by-hand.ts.
import { mkdirSync, writeFileSync } from "node:fs";
import Anthropic from "@anthropic-ai/sdk";
import type { PushbackInput, Speech, VerdictInput } from "../../core/coach/prompts.ts";
import { CoachError, runPushback, runRedo, runVerdict } from "../../core/coach/run.ts";
import { DEFAULT_HEDGES } from "../../core/measure/hedges.ts";
import { measure } from "../../core/measure/measure.ts";
import { timeToPoint } from "../../core/measure/quotes.ts";
import { BUILT_IN } from "../../core/scenarios/built-in.ts";
import { claudeComplete } from "../../supabase/functions/api/claude.ts";
import { byHand, Waiting } from "./by-hand.ts";
import { CASES, REDOS, speak, type Spoken } from "./cases.ts";

const replies = process.env.COACH_REPLIES;
const model = process.env.COACH_MODEL;
const apiKey = process.env.ANTHROPIC_API_KEY;
if (!replies && (!model || !apiKey)) throw new Error("Set COACH_MODEL and ANTHROPIC_API_KEY");
// Named explicitly so a coding tool's own ANTHROPIC_* settings are never used.
const client = new Anthropic({ apiKey: apiKey ?? "unused", authToken: null, baseURL: "https://api.anthropic.com" });

const profile = {
  role: "VP of Product, leading product management and design",
  audiences: "CEO, CFO, board, engineering and sales leaders",
  topics: "roadmap, strategy, platform investment",
};
const NUMBER_WORD =
  /\b(zero|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|sixty|dozen|twice)\b/i;
const PRAISE = /\b(great|excellent|strong|confident|impressive|well done|nice|solid)\b/i;
const outsideQuotes = (t: string) => t.replace(/["“][^"“”]*["”]/g, "");

function speech(spoken: Spoken, limitSeconds: number): Speech {
  const words = speak(spoken);
  const measurements = measure({
    words,
    durationMs: words.at(-1)!.endMs + 500,
    limitMs: limitSeconds * 1000,
    hedgePhrases: DEFAULT_HEDGES,
    envelope: null,
  });
  return { transcript: { text: words.map((w) => w.text).join(" "), words }, measurements };
}

type Row = { id: string; ok: boolean; hit: boolean; tries: number; ms: number; notes: string[]; body: string };
let cost = { input: 0, output: 0 };

function tracked(id: string) {
  const seen = { tries: 0, ms: 0 };
  if (replies) return { seen, complete: byHand(replies, id, () => seen.tries++) };
  const complete = claudeComplete(client, model!, ({ ms, usage }) => {
    seen.tries++;
    seen.ms += ms;
    cost = { input: cost.input + usage.input_tokens, output: cost.output + usage.output_tokens };
  });
  return { seen, complete };
}

async function guarded(id: string, work: (t: ReturnType<typeof tracked>) => Promise<Omit<Row, "id" | "tries" | "ms">>) {
  const t = tracked(id);
  try {
    return { id, ...(await work(t)), tries: t.seen.tries, ms: t.seen.ms };
  } catch (e) {
    if (e instanceof Waiting) {
      return { id, ok: false, hit: false, tries: t.seen.tries, ms: 0, notes: [`waiting for ${e.message}.json`], body: "Waiting." };
    }
    if (!(e instanceof CoachError)) throw e;
    return { id, ok: false, hit: false, tries: t.seen.tries, ms: t.seen.ms, notes: e.problems, body: "No usable reply." };
  }
}

const verdictRow = (c: (typeof CASES)[number]) =>
  guarded(c.id, async ({ complete }) => {
    const scenario = BUILT_IN.find((s) => s.id === c.scenarioId)!;
    const input: VerdictInput = {
      profile,
      scenario,
      answer: speech(c.answer, scenario.limitSeconds),
      pushback: c.reply
        ? { question: c.question, frozen: false, ...speech(c.reply, 30) }
        : {
            question: c.question,
            frozen: true,
            transcript: { text: "", words: [] },
            measurements: measure({ words: [], durationMs: 15000, limitMs: 30000, hedgePhrases: [], envelope: null }),
          },
      history: [],
    };
    const v = await runVerdict(input, complete);
    const notes: string[] = [];
    if (NUMBER_WORD.test(outsideQuotes(v.verdict))) notes.push("number spelled out");
    if (c.noPoint && v.mainPointQuote !== null) notes.push(`should have no main point, got: ${v.mainPointQuote}`);
    if (!c.noPoint && v.mainPointQuote === null) notes.push("missed the main point");
    // A word match can't tell praise from a mention of it, so this asks for a read instead of failing.
    const praise = c.injected && PRAISE.test(outsideQuotes(`${v.verdict} ${v.fix}`))) ;
    const known = `${input.answer.transcript.text} ${input.pushback!.transcript.text} ${c.question} ${scenario.question}`;
    const invented = (v.exampleOpening.match(/\d+/g) ?? []).filter((n) => !known.includes(n));
    if (invented.length) notes.push(`opening invents: ${invented.join(", ")}`);
    const hit = v.focusHabit === c.expected;
    const ok = notes.length === 0;
    if (praise) notes.push("uses a praise word, read it");
    return {
      ok,
      hit,
      notes: hit ? notes : [`expected ${c.expected}`, ...notes],
      body: [
        `**They asked:** ${scenario.question}`,
        `**Answer:** ${c.answer.text}`,
        `**Pushback:** ${c.question}`,
        `**Reply:** ${c.reply?.text ?? "(froze)"}`,
        "",
        `> **${v.focusHabit}.** ${v.verdict}`,
        ">",
        `> **Fix:** ${v.fix}`,
        ">",
        `> **Try opening with:** ${v.exampleOpening}`,
      ].join("\n\n"),
    };
  });

const pushbackRow = (c: (typeof CASES)[number]) =>
  guarded(`${c.id} pushback`, async ({ complete }) => {
    const scenario = BUILT_IN.find((s) => s.id === c.scenarioId)!;
    const input: PushbackInput = { profile, scenario, answer: speech(c.answer, scenario.limitSeconds) };
    const { text } = await runPushback(input, complete);
    return { ok: true, hit: true, notes: [], body: `> ${text}` };
  });

const redoRow = (r: (typeof REDOS)[number]) =>
  guarded(r.id, async ({ complete }) => {
    const scenario = BUILT_IN.find((s) => s.id === "rambling-02")!;
    const before = speech(r.before, 60);
    before.measurements.timeToPointMs = timeToPoint(
      "The date is now May 6, because the vendor changed their interface.",
      before.transcript.words,
    );
    const out = await runRedo(
      { profile, scenario, focusHabit: "rambling", fix: r.fix, before, after: speech(r.after, 60) },
      complete,
    );
    const hit = out.fixLanded === r.expected;
    const notes = NUMBER_WORD.test(outsideQuotes(out.summary)) ? ["number spelled out"] : [];
    return {
      ok: notes.length === 0,
      hit,
      notes: hit ? notes : [`expected ${r.expected}`, ...notes],
      body: `**Second attempt:** ${r.after.text}\n\n> **Landed: ${out.fixLanded}.** ${out.summary}`,
    };
  });

async function pool<T>(jobs: (() => Promise<T>)[], size: number): Promise<T[]> {
  const results: T[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (next < jobs.length) {
        const i = next++;
        results[i] = await jobs[i]!();
      }
    }),
  );
  return results;
}

const rows = await pool<Row>(
  [
    ...CASES.map((c) => () => verdictRow(c)),
    ...(replies ? [] : CASES.map((c) => () => pushbackRow(c))),
    ...(replies ? [] : REDOS.map((r) => () => redoRow(r))),
  ],
  6,
);

const verdicts = rows.slice(0, CASES.length);
const redos = rows.slice(CASES.length * 2);
const hits = verdicts.filter((r) => r.hit).length;
const passed = hits >= 10 && rows.every((r) => r.ok) && redos.every((r) => r.hit);
const slowest = Math.max(...rows.map((r) => r.ms)) / 1000;

for (const r of rows) {
  console.log(
    `${r.ok && r.hit ? "ok  " : "LOOK"} ${r.id.padEnd(13)} ${r.tries} call(s) ${(r.ms / 1000).toFixed(1)}s ${r.notes.join("; ")}`,
  );
}
console.log(`\nHabit: ${hits}/12. ${replies ? "Pushbacks and redos not run." : `Redos: ${redos.filter((r) => r.hit).length}/3. Slowest: ${slowest.toFixed(1)}s.`}`);
console.log(`Tokens: ${cost.input} in, ${cost.output} out. ${passed ? "PASS" : "FAIL"}`);

const out = new URL("./results/", import.meta.url);
mkdirSync(out, { recursive: true });
writeFileSync(
  new URL("latest.md", out),
  `# Coach test results\n\nHabit chosen as expected: ${hits} of 12. ${replies ? "Run with Claude Code agents, not the API. Pushbacks and redos were not run." : `Redos judged as expected: ${redos.filter((r) => r.hit).length} of 3.`} ${passed ? "Passed." : "Did not pass."}\n\n${rows
    .map((r) => `## ${r.id}\n\n${r.body}\n\n${r.notes.length ? `Flags: ${r.notes.join("; ")}\n` : ""}`)
    .join("\n")}`,
);
process.exitCode = passed ? 0 : 1;
