import * as SecureStore from "expo-secure-store";
import { secureSession } from "../../src/secure-session";

const mockItems = new Map<string, string>();
jest.mock("expo-secure-store", () => ({
  WHEN_UNLOCKED_THIS_DEVICE_ONLY: 6,
  getItemAsync: jest.fn(async (k: string) => mockItems.get(k) ?? null),
  setItemAsync: jest.fn(async (k: string, v: string) => void mockItems.set(k, v)),
  deleteItemAsync: jest.fn(async (k: string) => void mockItems.delete(k)),
}));

beforeEach(() => mockItems.clear());

test("session is written to expo-secure-store, in pieces iPhone accepts", async () => {
  const session = "x".repeat(5000) + "end";
  await secureSession.setItem("sb-auth", session);
  for (const value of mockItems.values()) expect(value.length).toBeLessThanOrEqual(2048);
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith(
    expect.any(String), expect.any(String), { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY },
  );
  expect(await secureSession.getItem("sb-auth")).toBe(session);
});

test("a shorter session leaves nothing behind from a longer one", async () => {
  await secureSession.setItem("sb-auth", "x".repeat(5000));
  await secureSession.setItem("sb-auth", "short");
  expect(await secureSession.getItem("sb-auth")).toBe("short");
  expect([...mockItems.values()].join("")).not.toContain("x");
});

test("signing out removes every piece", async () => {
  await secureSession.setItem("sb-auth", "x".repeat(5000));
  await secureSession.removeItem("sb-auth");
  expect(mockItems.size).toBe(0);
  expect(await secureSession.getItem("sb-auth")).toBeNull();
});

test("a missing piece reads as signed out", async () => {
  await secureSession.setItem("sb-auth", "x".repeat(5000));
  mockItems.delete("sb-auth.1");
  expect(await secureSession.getItem("sb-auth")).toBeNull();
});
