import type { Verdict } from "../core/coach/contract.ts";
import type { RepDetail } from "../core/reps/steps.ts";
import type { Measurements, SavedProfile } from "../core/types.ts";
import { api } from "./api";

export const startRep = (scenarioId: string) => api<{ repId: string }>("POST", "/reps", { scenarioId });
export const loadRep = (repId: string) => api<RepDetail>("GET", `/reps/${repId}`);
export const skipPushback = (repId: string) => api("PATCH", `/reps/${repId}`, { pushbackSkipped: true });
export const getVerdict = (repId: string) =>
  api<{ verdict: Verdict; measurements: Measurements }>("POST", `/reps/${repId}/verdict`);

export const loadProfile = async () => (await api<{ profile: SavedProfile }>("GET", "/profile")).profile;
export const acceptPrivacy = () => api("PUT", "/profile", { privacyAccepted: true });
