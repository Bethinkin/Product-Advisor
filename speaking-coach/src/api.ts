import { functionsUrl, supabase } from "./supabase";

/** `code` comes from the technical spec's error table, or is "offline" when no reply arrived. */
export class ApiFailure extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export const offline = () => new ApiFailure("offline", "Can’t reach the server. Check your connection and try again.");

export async function api<T>(method: string, path: string, body?: object): Promise<T> {
  const { data } = await supabase.auth.getSession();
  let status: number;
  let reply;
  try {
    const response = await fetch(functionsUrl + path, {
      method,
      headers: { Authorization: `Bearer ${data.session?.access_token ?? ""}`, "Content-Type": "application/json" },
      body: body && JSON.stringify(body),
    });
    status = response.status;
    reply = await response.json();
  } catch {
    throw offline();
  }
  if (status >= 400) {
    throw new ApiFailure(reply?.error?.code ?? "internal", reply?.error?.message ?? "Something went wrong. Try again.");
  }
  return reply;
}
