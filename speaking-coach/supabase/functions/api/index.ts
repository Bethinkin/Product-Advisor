import { requireUser } from "./auth.ts";
import { ApiError, withErrors } from "./errors.ts";

export default {
  fetch: withErrors(async (req) => {
    await requireUser(req);
    throw new ApiError("not_found", "Not found.");
  }),
};
