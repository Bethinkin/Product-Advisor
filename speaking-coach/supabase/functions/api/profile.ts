import type { SupabaseClient } from "@supabase/supabase-js";
import { z } from "zod";
import type { SavedProfile } from "../../../core/types.ts";
import { must } from "./db.ts";
import { parse } from "./errors.ts";

const text = z.string().trim().max(500).optional();
const ProfileChange = z.object({
  role: text,
  audiences: text,
  topics: text,
  /** Null goes back to the default list. */
  hedgePhrases: z.array(z.string().trim().min(1).max(60)).max(100).nullable().optional(),
  privacyAccepted: z.literal(true).optional(),
}).strict().refine((change) => Object.keys(change).length > 0);

export async function getProfile(db: SupabaseClient): Promise<SavedProfile> {
  const row = must(await db.from("profile").select().maybeSingle());
  return {
    role: row?.role ?? null,
    audiences: row?.audiences ?? null,
    topics: row?.topics ?? null,
    hedgePhrases: row?.hedge_phrases ?? null,
    privacyAcceptedAt: row?.privacy_accepted_at ?? null,
  };
}

/** Changes only the fields it is given. The first acceptance date is kept. */
export async function changeProfile(db: SupabaseClient, userId: string, body: unknown): Promise<SavedProfile> {
  const { hedgePhrases, privacyAccepted, ...texts } = parse(ProfileChange, body);
  const accept = privacyAccepted && !(await getProfile(db)).privacyAcceptedAt;
  must(await db.from("profile").upsert({
    user_id: userId,
    ...texts,
    ...(hedgePhrases !== undefined && { hedge_phrases: hedgePhrases }),
    ...(accept && { privacy_accepted_at: new Date().toISOString() }),
  }));
  return getProfile(db);
}
