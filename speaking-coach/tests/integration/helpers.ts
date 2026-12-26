import { execFileSync } from "node:child_process";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

type Status = { API_URL: string; PUBLISHABLE_KEY: string; SECRET_KEY: string; FUNCTIONS_URL: string };

export const local: Status = JSON.parse(
  execFileSync("npx", ["supabase", "status", "-o", "json"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }),
);

// These tests create and delete users, so they must never reach a hosted project.
if (!["127.0.0.1", "localhost"].includes(new URL(local.API_URL).hostname)) {
  throw new Error("Integration tests only run against a local Supabase.");
}

const noStore = { auth: { persistSession: false, autoRefreshToken: false } };
export const PASSWORD = "local-test-password-1";
/** Must match ALLOWED_EMAIL in supabase/functions/.env */
export const OWNER = "owner@example.test";
export const STRANGER = "stranger@example.test";

export const admin = createClient(local.API_URL, local.SECRET_KEY, noStore);
export const anonymous = () => createClient(local.API_URL, local.PUBLISHABLE_KEY, noStore);

export async function freshUser(email: string): Promise<{ id: string; client: SupabaseClient; token: string }> {
  const { data: list, error: listError } = await admin.auth.admin.listUsers();
  if (listError) throw listError;
  const old = list.users.find((u) => u.email === email);
  if (old) await admin.auth.admin.deleteUser(old.id);
  const { data, error } = await admin.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true });
  if (error) throw error;
  const client = anonymous();
  const signIn = await client.auth.signInWithPassword({ email, password: PASSWORD });
  if (signIn.error) throw signIn.error;
  return { id: data.user.id, client, token: signIn.data.session.access_token };
}

export function api(method: string, path: string, token?: string, body?: unknown) {
  return fetch(`${local.FUNCTIONS_URL}/api${path}`, {
    method,
    headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
