import { createClient, type SupabaseClient } from "@supabase/supabase-js";

declare const Deno: { env: { get(name: string): string | undefined } };

export const optionalEnv = (name: string) => Deno.env.get(name) || undefined;

export function env(name: string): string {
  const value = optionalEnv(name);
  if (!value) throw new Error(`Missing setting ${name}`);
  return value;
}

/** Supabase provides new-style keys as JSON. Projects without them still have the older variable. */
function key(newName: string, oldName: string): string {
  const json = Deno.env.get(newName);
  return (json && JSON.parse(json).default) || env(oldName);
}

const options = { auth: { persistSession: false, autoRefreshToken: false } };

/** Acts as the signed-in user, so row-level security applies. */
export function userDb(req: Request): SupabaseClient {
  return createClient(env("SUPABASE_URL"), key("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"), {
    ...options,
    global: { headers: { Authorization: req.headers.get("authorization") ?? "" } },
  });
}

/** Bypasses row-level security. Only for built-in scenarios, the purge job and Delete everything. */
export function adminDb(): SupabaseClient {
  return createClient(env("SUPABASE_URL"), key("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY"), options);
}

/** Unwraps a database or storage reply. Keeps the error's code and drops its message, which can quote a row. */
export function must<R extends { data: unknown; error: { code?: string; name?: string } | null }>(
  reply: R,
): Extract<R, { error: null }>["data"] {
  if (reply.error) {
    const error = new Error("Database request failed");
    error.name = `DatabaseError ${reply.error.code ?? reply.error.name ?? ""}`.trim();
    throw error;
  }
  return reply.data;
}
