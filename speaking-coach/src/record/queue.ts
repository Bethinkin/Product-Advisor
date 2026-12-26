import { Directory, File, Paths } from "expo-file-system";
import type { TurnKind } from "../../core/types.ts";
import type { Recording } from "./use-recorder";

/** `turnId` is set once the server has a place for the audio. */
export type Queued = { repId: string; kind: TurnKind; durationMs: number; envelope: number[] | null; turnId?: string };

/**
 * Recordings waiting to be processed: one audio file and one JSON file each. Paths are rebuilt every time,
 * because iPhone can move the app's folder between launches.
 */
const folder = () => new Directory(Paths.document, "recordings");
const file = (repId: string, kind: TurnKind, type: "m4a" | "json") => new File(folder(), `${repId}.${kind}.${type}`);
const discard = (f: File) => {
  if (f.exists) f.delete();
};

export const queue = {
  put(repId: string, kind: TurnKind, recording: Recording): Queued {
    folder().create({ intermediates: true, idempotent: true });
    const item: Queued = { repId, kind, durationMs: recording.durationMs, envelope: recording.envelope };
    queue.remove(repId, kind);
    new File(recording.uri).moveSync(file(repId, kind, "m4a"));
    file(repId, kind, "json").writeSync(JSON.stringify(item));
    return item;
  },

  list(): Queued[] {
    folder().create({ intermediates: true, idempotent: true });
    return folder().list().flatMap((entry) => {
      if (!(entry instanceof File) || !entry.name.endsWith(".json")) return [];
      try {
        return [JSON.parse(entry.textSync()) as Queued];
      } catch {
        return [];
      }
    });
  },

  audio: ({ repId, kind }: Queued): Promise<ArrayBuffer> => file(repId, kind, "m4a").arrayBuffer(),

  setTurn(repId: string, kind: TurnKind, turnId: string) {
    const entry = file(repId, kind, "json");
    entry.writeSync(JSON.stringify({ ...JSON.parse(entry.textSync()), turnId }));
  },

  remove(repId: string, kind: TurnKind) {
    discard(file(repId, kind, "m4a"));
    discard(file(repId, kind, "json"));
  },

  clear() {
    folder().create({ intermediates: true, idempotent: true });
    for (const entry of folder().list()) entry.delete();
  },
};
