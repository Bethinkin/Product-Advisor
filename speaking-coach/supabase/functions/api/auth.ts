import { env, userDb } from "./db.ts";
import { ApiError } from "./errors.ts";

export async function requireUser(req: Request): Promise<{ id: string; email: string }> {
  const allowed = env("ALLOWED_EMAIL").trim().toLowerCase();
  const token = req.headers.get("authorization")?.match(/^Bearer (.+)$/i)?.[1];
  const user = token ? (await userDb(req).auth.getUser(token)).data.user : null;
  if (user?.email?.toLowerCase() !== allowed) throw new ApiError("unauthorized", "Sign in again.");
  return { id: user.id, email: allowed };
}
