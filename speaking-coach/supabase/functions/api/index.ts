import type { SupabaseClient } from "@supabase/supabase-js";
import { requireUser } from "./auth.ts";
import { userDb } from "./db.ts";
import { ApiError, withErrors } from "./errors.ts";
import { changeRep, createRep } from "./reps.ts";
import { audioLink, createTurn, processTurn, setFroze } from "./turns.ts";

type Call = { db: SupabaseClient; userId: string; id: string; body: unknown };

/** ":id" matches only a UUID, so a bad id is not_found and never reaches the database. */
const ROUTES: [method: string, path: string, run: (call: Call) => Promise<object>][] = [
  ["POST", "/reps", ({ db, body }) => createRep(db, body)],
  ["PATCH", "/reps/:id", ({ db, id, body }) => changeRep(db, id, body)],
  ["POST", "/reps/:id/turns", ({ db, userId, id, body }) => createTurn(db, userId, id, body)],
  ["POST", "/turns/:id/process", ({ db, id, body }) => processTurn(db, id, body)],
  ["POST", "/turns/:id/froze", ({ db, id, body }) => setFroze(db, id, body)],
  ["GET", "/turns/:id/audio", ({ db, id }) => audioLink(db, id)],
];
const UUID = "([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})";

export default {
  fetch: withErrors(async (req) => {
    const user = await requireUser(req);
    const { pathname } = new URL(req.url);
    for (const [method, path, run] of ROUTES) {
      const match = pathname.match(new RegExp(`/api${path.replace(":id", UUID)}$`));
      if (req.method !== method || !match) continue;
      const body = method === "GET" ? undefined : await req.json().catch(() => undefined);
      return Response.json(await run({ db: userDb(req), userId: user.id, id: match[1] ?? "", body }));
    }
    throw new ApiError("not_found", "Not found.");
  }),
};
