import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import { DEFAULT_HEDGES } from "../../../core/measure/hedges.ts";
import { measure } from "../../../core/measure/measure.ts";
import { nextStep, type Turn } from "../../../core/reps/steps.ts";
import { must } from "./db.ts";
import { transcribe } from "./deepgram.ts";
import { ApiError, parse } from "./errors.ts";
import { getRep, toTurn } from "./reps.ts";

const MIN_ANSWER_MS = 5000;
const AUDIO_LINK_SECONDS = 600;

const NewTurn = z.object({ kind: z.enum(["answer", "pushback", "redo"]), mimeType: z.literal("audio/mp4") });
const Processing = z.object({
  // The longest limit is 2 minutes and recording stops 30 seconds past it.
  durationMs: z.number().int().min(0).max(160_000),
  envelope: z.array(z.number()).max(1600).nullable(),
});
const Froze = z.object({ froze: z.boolean() });

const recordings = (db: SupabaseClient) => db.storage.from("recordings");

// deno-lint-ignore no-explicit-any
async function getTurn(db: SupabaseClient, turnId: string): Promise<any> {
  const row = must(await db.from("turn").select("*, rep(scenario(limit_seconds))").eq("id", turnId).maybeSingle());
  if (!row) throw new ApiError("not_found", "That recording doesn’t exist.");
  return row;
}

/** Replaces any unfinished recording of the same turn. Only the current step can be recorded. */
export async function createTurn(db: SupabaseClient, userId: string, repId: string, body: unknown) {
  const { kind, mimeType } = parse(NewTurn, body);
  const rep = await getRep(db, repId);
  if (rep.abandoned || nextStep(rep) !== kind || (kind === "pushback" && !rep.pushbackText)) {
    throw new ApiError("wrong_step", "This rep has moved on.");
  }
  const old = must(await db.from("turn").delete().eq("rep_id", repId).eq("kind", kind).select("audio_path"));
  const id = crypto.randomUUID();
  const path = `${userId}/${id}`;
  must(await db.from("turn").insert({ id, rep_id: repId, kind, mime_type: mimeType, audio_path: path }));
  if (old?.length) must(await recordings(db).remove(old.map((t) => t.audio_path)));
  const upload = must(await recordings(db).createSignedUploadUrl(path));
  return { turnId: id, path, uploadToken: upload.token };
}

type Processed = Pick<Turn, "status" | "transcript" | "measurements">;

export async function processTurn(db: SupabaseClient, turnId: string, body: unknown): Promise<Processed> {
  const { durationMs, envelope } = parse(Processing, body);
  const row = await getTurn(db, turnId);
  const turn = row.status === "ready" || row.status === "no_speech"
    ? toTurn(row)
    : await transcribeTurn(db, row, durationMs, envelope);
  // A silent pushback is not an error: the app asks whether the user froze.
  if (turn.status === "no_speech" && turn.kind !== "pushback") {
    throw new ApiError("no_speech", "There’s nothing to coach yet. Give it at least 5 seconds.");
  }
  return { status: turn.status, transcript: turn.transcript, measurements: turn.measurements };
}

async function transcribeTurn(
  db: SupabaseClient,
  // deno-lint-ignore no-explicit-any
  row: any,
  durationMs: number,
  envelope: number[] | null,
): Promise<Turn> {
  const save = async (change: Record<string, unknown>) =>
    toTurn(must(await db.from("turn").update(change).eq("id", row.id).select().single()));

  const audio = await recordings(db).download(row.audio_path);
  if (audio.error) throw new ApiError("wrong_step", "The recording hasn’t finished uploading.");
  const heard = { duration_ms: durationMs, envelope };
  if (row.kind !== "pushback" && durationMs < MIN_ANSWER_MS) return save({ ...heard, status: "no_speech" });

  await save({ ...heard, status: "uploaded" });
  let transcript;
  try {
    transcript = await transcribe(await audio.data.arrayBuffer(), row.mime_type);
  } catch (e) {
    await save({ status: "failed" });
    throw e;
  }
  if (transcript.words.length === 0) return save({ transcript, status: "no_speech" });

  const profile = must(await db.from("profile").select("hedge_phrases").maybeSingle());
  const measurements = measure({
    words: transcript.words,
    durationMs,
    limitMs: row.rep.scenario.limit_seconds * 1000,
    hedgePhrases: profile?.hedge_phrases ?? DEFAULT_HEDGES,
    envelope,
  });
  return save({ transcript, measurements, status: "ready" });
}

export async function setFroze(db: SupabaseClient, turnId: string, body: unknown): Promise<{ status: Turn["status"] }> {
  const { froze } = parse(Froze, body);
  const row = await getTurn(db, turnId);
  if (row.kind !== "pushback" || row.status !== "no_speech") {
    throw new ApiError("wrong_step", "Only a silent pushback can be marked.");
  }
  const status = froze ? "ready" : "pending_upload";
  must(await db.from("turn").update({ froze, status }).eq("id", turnId));
  return { status };
}

export async function audioLink(db: SupabaseClient, turnId: string): Promise<{ url: string }> {
  const row = await getTurn(db, turnId);
  const link = row.audio_deleted_at ? null : (await recordings(db).createSignedUrl(row.audio_path, AUDIO_LINK_SECONDS)).data;
  if (!link) throw new ApiError("not_found", "That recording is gone.");
  return { url: link.signedUrl };
}
