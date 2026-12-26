import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { RedoAssessment, Verdict } from "../../../core/coach/contract.ts";
import type { PastRep, Profile, Speech } from "../../../core/coach/prompts.ts";
import { CoachError, type Complete, runPushback, runRedo, runVerdict } from "../../../core/coach/run.ts";
import { measure } from "../../../core/measure/measure.ts";
import { nextStep, type RepDetail, type Step, type Turn } from "../../../core/reps/steps.ts";
import type { Measurements, TurnKind } from "../../../core/types.ts";
import { claudeComplete } from "./claude.ts";
import { env, must, optionalEnv } from "./db.ts";
import { ApiError } from "./errors.ts";
import { getProfile } from "./profile.ts";
import { getRep } from "./reps.ts";

/** Covers both tries. Must stay under the 90 seconds after which claim_coach_call lets another request take over. */
const GIVE_UP_MS = 80_000;
const WAIT_MS = 500;

export function pushback(db: SupabaseClient, repId: string): Promise<{ text: string }> {
  return once(db, repId, "pushback", {
    stored: (rep) => (rep.pushbackText ? { text: rep.pushbackText } : null),
    async run(rep, complete) {
      const { text } = await runPushback(
        { profile: await coachProfile(db), scenario: rep.scenario, answer: speech(rep, "answer") }, complete,
      );
      must(await db.from("rep").update({ pushback_text: text }).eq("id", repId));
    },
  });
}

export function verdict(db: SupabaseClient, repId: string): Promise<{ verdict: Verdict; measurements: Measurements }> {
  return once(db, repId, "verdict", {
    stored: (rep) =>
      rep.assessments.verdict
        ? { verdict: rep.assessments.verdict, measurements: speech(rep, "answer").measurements }
        : null,
    async run(rep, complete) {
      const [profile, history] = await Promise.all([coachProfile(db), pastReps(db)]);
      const { answerMeasurements, ...body } = await runVerdict({
        profile,
        scenario: rep.scenario,
        answer: speech(rep, "answer"),
        pushback: rep.pushbackSkipped
          ? null
          : { ...speech(rep, "pushback"), question: rep.pushbackText!, frozen: rep.turns.pushback!.froze },
        history,
      }, complete);
      await saveMeasurements(db, rep.turns.answer!, answerMeasurements);
      must(await db.from("assessment").insert({ rep_id: repId, kind: "verdict", body, focus_habit: body.focusHabit }));
    },
  });
}

export function redoAssessment(
  db: SupabaseClient,
  repId: string,
): Promise<{ assessment: RedoAssessment; before: Measurements; after: Measurements }> {
  return once(db, repId, "redo", {
    stored: (rep) =>
      rep.assessments.redo
        ? {
            assessment: rep.assessments.redo,
            before: speech(rep, "answer").measurements,
            after: speech(rep, "redo").measurements,
          }
        : null,
    async run(rep, complete) {
      const { focusHabit, fix } = rep.assessments.verdict!;
      const { afterMeasurements, ...body } = await runRedo({
        profile: await coachProfile(db),
        scenario: rep.scenario,
        focusHabit,
        fix,
        before: speech(rep, "answer"),
        after: speech(rep, "redo"),
      }, complete);
      await saveMeasurements(db, rep.turns.redo!, afterMeasurements);
      must(await db.from("assessment").insert({ rep_id: repId, kind: "redo", body }));
    },
  });
}

const STEP: Record<"pushback" | "verdict" | "redo", Step> = { pushback: "pushback", verdict: "verdict", redo: "compare" };

/** Returns the stored result, or makes the paid call. Of several requests at once, one calls and the rest wait. */
async function once<T>(
  db: SupabaseClient,
  repId: string,
  kind: keyof typeof STEP,
  call: { stored(rep: RepDetail): T | null; run(rep: RepDetail, complete: Complete): Promise<void> },
): Promise<T> {
  const deadline = Date.now() + GIVE_UP_MS;
  while (true) {
    const rep = await getRep(db, repId);
    const stored = call.stored(rep);
    if (stored) return stored;
    if (rep.abandoned || nextStep(rep) !== STEP[kind]) throw new ApiError("wrong_step", "This rep isn’t ready for that.");

    if (must(await db.rpc("claim_coach_call", { rep: repId, call_kind: kind }))) {
      try {
        // Another request may have finished between the read above and this claim.
        const current = await getRep(db, repId);
        if (!call.stored(current)) await call.run(current, claude());
        return call.stored(await getRep(db, repId))!;
      } catch (e) {
        throw coachFailed(e, rep);
      } finally {
        await db.from("coach_call").delete().eq("rep_id", repId).eq("kind", kind);
      }
    }
    if (Date.now() > deadline) throw coachFailed(new CoachError([]), rep);
    await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
  }
}

function claude(): Complete {
  // ANTHROPIC_BASE_URL is only set for local tests.
  const client = new Anthropic({
    apiKey: env("ANTHROPIC_API_KEY"), baseURL: optionalEnv("ANTHROPIC_BASE_URL") ?? "https://api.anthropic.com", maxRetries: 1,
  });
  return claudeComplete(client, env("COACH_MODEL"), undefined, AbortSignal.timeout(GIVE_UP_MS));
}

function coachFailed(e: unknown, rep: RepDetail): unknown {
  if (!(e instanceof CoachError || e instanceof Anthropic.APIError)) return e;
  // Type and status only: the message can hold the user's words.
  console.error("Coach failed:", e.name, e instanceof Anthropic.APIError ? e.status ?? "no reply" : "broke the rules");
  return new ApiError("coach_failed", "The coach didn’t answer properly. Try again.", {
    measurements: (rep.turns.redo ?? rep.turns.answer)?.measurements ?? null,
  });
}

/** A frozen pushback has no words, so its measurements were never taken. */
function speech(rep: RepDetail, kind: TurnKind): Speech {
  const turn = rep.turns[kind]!;
  const transcript = turn.transcript ?? { text: "", words: [] };
  return {
    transcript,
    measurements: turn.measurements ?? measure({
      words: [], durationMs: turn.durationMs ?? 0, limitMs: rep.scenario.limitSeconds * 1000, hedgePhrases: [], envelope: null,
    }),
  };
}

async function saveMeasurements(db: SupabaseClient, turn: Turn, measurements: Measurements): Promise<void> {
  must(await db.from("turn").update({ measurements }).eq("id", turn.id));
}

async function coachProfile(db: SupabaseClient): Promise<Profile> {
  const { role, audiences, topics } = await getProfile(db);
  return { role: role || "Not given", audiences: audiences || "Not given", topics: topics || "Not given" };
}

/** Every rep with a verdict, newest first. */
async function pastReps(db: SupabaseClient): Promise<PastRep[]> {
  const rows = must(await db.from("assessment")
    .select("focus_habit, body, rep(turn(kind, measurements))").eq("kind", "verdict")
    .order("created_at", { ascending: false }));
  // deno-lint-ignore no-explicit-any
  return (rows as any[]).map((row) => {
    // deno-lint-ignore no-explicit-any
    const measured = (kind: TurnKind) => row.rep.turn.find((t: any) => t.kind === kind)?.measurements ?? null;
    return { focusHabit: row.focus_habit, fix: row.body.fix, answer: measured("answer"), pushback: measured("pushback") };
  });
}
