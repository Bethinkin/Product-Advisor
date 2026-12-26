import type { SupabaseClient } from "@supabase/supabase-js";
import { beforeAll, expect, test } from "vitest";
import { admin, anonymous, freshUser, OWNER, STRANGER } from "./helpers.ts";

const TABLES = ["profile", "scenario", "rep", "turn", "assessment"] as const;
const CODE = { rls: "42501", foreignKey: "23503", check: "23514" };

let a: { id: string; client: SupabaseClient };
let b: { id: string; client: SupabaseClient };
let repId: string;
let turnId: string;
let audioPath: string;

async function insert(client: SupabaseClient, table: string, row: object): Promise<string> {
  const { data, error } = await client.from(table).insert(row).select().single();
  if (error) throw new Error(`${table}: ${error.message}`);
  return data.id;
}

beforeAll(async () => {
  a = await freshUser(OWNER);
  b = await freshUser(STRANGER);
  await insert(a.client, "profile", { user_id: a.id, role: "Product leader" });
  const scenarioId = await insert(a.client, "scenario", {
    user_id: a.id, listener: "CFO", question: "Why should this get another quarter?", limit_seconds: 60,
  });
  repId = await insert(a.client, "rep", { user_id: a.id, scenario_id: scenarioId });
  turnId = await insert(a.client, "turn", { user_id: a.id, rep_id: repId, kind: "answer", mime_type: "audio/mp4" });
  await insert(a.client, "assessment", {
    user_id: a.id, rep_id: repId, kind: "verdict", body: {}, focus_habit: "hedging",
  });
  audioPath = `${a.id}/${turnId}`;
  const upload = await a.client.storage
    .from("recordings").upload(audioPath, new Uint8Array([1, 2, 3]), { contentType: "audio/mp4" });
  if (upload.error) throw upload.error;
});

test.each(TABLES)("the owner reads their own %s row", async (table) => {
  const { data, error } = await a.client.from(table).select().eq("user_id", a.id);
  expect(error).toBeNull();
  expect(data).toHaveLength(1);
});

test.each(TABLES)("user B reads zero of user A's %s rows", async (table) => {
  const { data, error } = await b.client.from(table).select().eq("user_id", a.id);
  expect(error).toBeNull();
  expect(data).toEqual([]);
});

test.each(TABLES)("nobody signed out reads %s", async (table) => {
  const { data, error } = await anonymous().from(table).select();
  expect(error?.code).toBe(CODE.rls);
  expect(data).toBeNull();
});

test("user B cannot change or delete user A's rep", async () => {
  await b.client.from("rep").update({ pushback_skipped: true }).eq("id", repId);
  await b.client.from("rep").delete().eq("id", repId);
  const { data } = await admin.from("rep").select("pushback_skipped").eq("id", repId).single();
  expect(data).toEqual({ pushback_skipped: false });
});

test("user B cannot write a row in user A's name, or attach a turn to user A's rep", async () => {
  const forged = await b.client.from("profile").insert({ user_id: a.id });
  expect(forged.error?.code).toBe(CODE.rls);
  const attached = await b.client.from("turn").insert({ user_id: b.id, rep_id: repId, kind: "redo", mime_type: "audio/mp4" });
  expect(attached.error?.code).toBe(CODE.foreignKey);
});

test("a user cannot add a built-in scenario", async () => {
  const { error } = await a.client.from("scenario").insert({
    user_id: null, habit: "hedging", listener: "CEO", question: "Is this a built-in question?", limit_seconds: 30,
  });
  expect(error?.code).toBe(CODE.rls);
});

test("the database refuses an unknown turn kind", async () => {
  const { error } = await a.client.from("turn").insert({ user_id: a.id, rep_id: repId, kind: "other", mime_type: "audio/mp4" });
  expect(error?.code).toBe(CODE.check);
});

test("only the owner can read, list or overwrite the recording", async () => {
  const bucket = (c: SupabaseClient) => c.storage.from("recordings");
  expect((await bucket(a.client).download(audioPath)).error).toBeNull();
  expect((await bucket(b.client).download(audioPath)).error).not.toBeNull();
  expect((await bucket(b.client).createSignedUrl(audioPath, 60)).error).not.toBeNull();
  expect((await bucket(b.client).list(a.id)).data).toEqual([]);
  expect((await bucket(b.client).upload(`${a.id}/x`, new Uint8Array([9]), { contentType: "audio/mp4" })).error).not.toBeNull();
  const publicUrl = bucket(a.client).getPublicUrl(audioPath).data.publicUrl;
  expect((await fetch(publicUrl)).ok).toBe(false);
});
