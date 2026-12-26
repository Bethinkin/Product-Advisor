import type { Turn } from "../../core/reps/steps.ts";
import type { TurnKind } from "../../core/types.ts";
import { api, ApiFailure, offline } from "../api";
import { supabase } from "../supabase";
import { type Queued, queue } from "./queue";
import type { Recording } from "./use-recorder";

export type UploadedTurn = { turnId: string } & Pick<Turn, "status" | "transcript" | "measurements">;

const sending = new Map<string, Promise<UploadedTurn>>();

/** Saves the recording on the phone first, and removes it only after the server has processed it. */
export function uploadTurn(repId: string, kind: TurnKind, recording: Recording): Promise<UploadedTurn> {
  return sendQueued(queue.put(repId, kind, recording));
}

/** Sends one waiting recording. Calling it again while it is sending returns the same result. */
export function sendQueued(item: Queued, onUploaded?: () => void): Promise<UploadedTurn> {
  const key = `${item.repId}.${item.kind}`;
  const current = sending.get(key) ?? send(item, onUploaded).finally(() => sending.delete(key));
  sending.set(key, current);
  return current;
}

async function send(item: Queued, onUploaded?: () => void): Promise<UploadedTurn> {
  const result = (item.turnId && (await processTurn(item, item.turnId))) || (await uploadAndProcess(item, onUploaded));
  queue.remove(item.repId, item.kind);
  return result;
}

/** Null when the server never got this turn's audio, so it has to be uploaded again. */
async function processTurn(item: Queued, turnId: string): Promise<UploadedTurn | null> {
  try {
    const { durationMs, envelope } = item;
    return { turnId, ...(await api<Omit<UploadedTurn, "turnId">>("POST", `/turns/${turnId}/process`, { durationMs, envelope })) };
  } catch (e) {
    const code = e instanceof ApiFailure ? e.code : null;
    if (code === "no_speech") return { turnId, status: "no_speech", transcript: null, measurements: null };
    if (code === "wrong_step" || code === "not_found") return null;
    throw e;
  }
}

async function uploadAndProcess(item: Queued, onUploaded?: () => void): Promise<UploadedTurn> {
  const mimeType = "audio/mp4";
  const { turnId, path, uploadToken } = await api<{ turnId: string; path: string; uploadToken: string }>(
    "POST", `/reps/${item.repId}/turns`, { kind: item.kind, mimeType },
  );
  queue.setTurn(item.repId, item.kind, turnId);
  const { error } = await supabase.storage
    .from("recordings").uploadToSignedUrl(path, uploadToken, await queue.audio(item), { contentType: mimeType });
  if (error) throw offline();
  onUploaded?.();
  const result = await processTurn(item, turnId);
  if (!result) throw offline();
  return result;
}
