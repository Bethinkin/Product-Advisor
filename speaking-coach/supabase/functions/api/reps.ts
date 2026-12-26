import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { nextStep, type RepDetail, type Step, type Turn } from "../../../core/reps/steps.ts";
import { BUILT_IN } from "../../../core/scenarios/built-in.ts";
import type { TurnKind } from "../../../core/types.ts";
import { adminDb, must } from "./db.ts";
import { ApiError, parse } from "./errors.ts";

const NewRep = z.union([
  z.object({ scenarioId: z.string() }),
  z.object({
    question: z.string().trim().min(10).max(300),
    listener: z.string().trim().min(1).max(60),
    limitSeconds: z.union([z.literal(30), z.literal(60), z.literal(90), z.literal(120)]),
  }),
]);
const RepChange = z.union([
  z.object({ pushbackSkipped: z.literal(true) }).strict(),
  z.object({ abandoned: z.literal(true) }).strict(),
]);

export async function createRep(db: SupabaseClient, body: unknown): Promise<{ repId: string }> {
  const input = parse(NewRep, body);
  let scenarioId: string;
  if ("scenarioId" in input) {
    const s = BUILT_IN.find((b) => b.id === input.scenarioId);
    if (!s) throw new ApiError("not_found", "That question doesn’t exist.");
    // core/ is the source of built-in scenarios. The row exists so a rep can point to it.
    must(await adminDb().from("scenario").upsert({
      id: s.id, user_id: null, habit: s.habit, listener: s.listener, question: s.question, limit_seconds: s.limitSeconds,
    }));
    scenarioId = s.id;
  } else {
    scenarioId = must(await db.from("scenario").insert({
      listener: input.listener, question: input.question, limit_seconds: input.limitSeconds,
    }).select("id").single()).id;
  }
  return { repId: must(await db.from("rep").insert({ scenario_id: scenarioId }).select("id").single()).id };
}

/** Row-level security limits this to the signed-in user's reps. */
export async function getRep(db: SupabaseClient, repId: string): Promise<RepDetail> {
  const row = must(await db.from("rep").select("*, scenario(*), turn(*), assessment(kind, body)").eq("id", repId).maybeSingle());
  if (!row) throw new ApiError("not_found", "That rep doesn’t exist.");
  // deno-lint-ignore no-explicit-any
  const body = (kind: string) => row.assessment.find((a: any) => a.kind === kind)?.body;
  return {
    id: row.id,
    scenario: {
      id: row.scenario.id, habit: row.scenario.habit, listener: row.scenario.listener,
      question: row.scenario.question, limitSeconds: row.scenario.limit_seconds,
    },
    pushbackText: row.pushback_text,
    pushbackSkipped: row.pushback_skipped,
    abandoned: row.abandoned_at !== null,
    // deno-lint-ignore no-explicit-any
    turns: Object.fromEntries(row.turn.map((t: any) => [t.kind, toTurn(t)])) as Partial<Record<TurnKind, Turn>>,
    assessments: { verdict: body("verdict"), redo: body("redo") },
  };
}

// deno-lint-ignore no-explicit-any
export function toTurn(row: any): Turn {
  return {
    id: row.id, kind: row.kind, status: row.status, froze: row.froze, durationMs: row.duration_ms,
    transcript: row.transcript, measurements: row.measurements,
  };
}

export async function changeRep(db: SupabaseClient, repId: string, body: unknown): Promise<{ step: Step }> {
  const change = parse(RepChange, body);
  const rep = await getRep(db, repId);
  if ("abandoned" in change) {
    must(await db.from("rep").update({ abandoned_at: new Date().toISOString() }).eq("id", repId));
  } else if (!rep.pushbackSkipped) {
    if (nextStep(rep) !== "pushback") throw new ApiError("wrong_step", "There’s no pushback to skip.");
    must(await db.from("rep").update({ pushback_skipped: true }).eq("id", repId));
    rep.pushbackSkipped = true;
  }
  return { step: nextStep(rep) };
}
