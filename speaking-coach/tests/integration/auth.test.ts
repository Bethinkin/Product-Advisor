import { beforeAll, expect, test } from "vitest";
import { anonymous, api, freshUser, OWNER, PASSWORD, STRANGER } from "./helpers.ts";

let owner: { token: string };
let stranger: { token: string };

beforeAll(async () => {
  owner = await freshUser(OWNER);
  stranger = await freshUser(STRANGER);
});

test("nobody can create an account from the app", async () => {
  const { data, error } = await anonymous().auth.signUp({ email: "new@example.test", password: PASSWORD });
  expect(error?.code).toBe("signup_disabled");
  expect(data.user).toBeNull();
});

test("an unknown email and a wrong password get the same answer", async () => {
  const unknown = await anonymous().auth.signInWithPassword({ email: "nobody@example.test", password: PASSWORD });
  const wrong = await anonymous().auth.signInWithPassword({ email: OWNER, password: "not-the-password" });
  expect(unknown.error?.code).toBe("invalid_credentials");
  expect([wrong.error?.code, wrong.error?.message]).toEqual([unknown.error?.code, unknown.error?.message]);
});

test.each([
  ["no session", () => undefined],
  ["a made-up session", () => "not-a-token"],
  ["a real session for any email other than ALLOWED_EMAIL", () => stranger.token],
])("returns 401 unauthorized with %s", async (_, token) => {
  const response = await api("GET", "/anything", token());
  expect(response.status).toBe(401);
  expect(await response.json()).toEqual({ error: { code: "unauthorized", message: "Sign in again." } });
});

test("lets the allowed email through", async () => {
  const response = await api("GET", "/anything", owner.token);
  expect(response.status).toBe(404);
  expect((await response.json()).error.code).toBe("not_found");
});
