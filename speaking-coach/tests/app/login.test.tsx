import { act, fireEvent, screen, waitFor } from "@testing-library/react-native";
import { renderRouter } from "expo-router/testing-library";
import { supabase } from "../../src/supabase";

type Listener = (event: string, session: object | null) => void;
let mockListener: Listener;
let mockStored: object | null = null;

jest.mock("../../src/supabase", () => ({
  supabase: {
    auth: {
      getSession: jest.fn(async () => ({ data: { session: mockStored } })),
      onAuthStateChange: jest.fn((fn: Listener) => {
        mockListener = fn;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      }),
      signInWithPassword: jest.fn(),
      signOut: jest.fn(async () => ({ error: null })),
    },
  },
}));
jest.mock("expo-file-system", () => jest.requireActual("./record/fake-files"));
jest.mock("expo-font", () => ({ ...jest.requireActual("expo-font"), useFonts: () => [true, null] }));

const signIn = supabase.auth.signInWithPassword as jest.Mock;
const open = () => renderRouter("./src/app");

async function submit(email = " me@example.test ", password = "a long password") {
  await fireEvent.changeText(await screen.findByLabelText("Email"), email);
  await fireEvent.changeText(screen.getByLabelText("Password"), password);
  await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
}

beforeEach(() => {
  mockStored = null;
  signIn.mockReset();
});

test("signed out, the app opens on sign-in, and signing in opens the app", async () => {
  signIn.mockImplementation(async () => {
    mockListener("SIGNED_IN", { user: {} });
    return { error: null };
  });
  await open();
  expect(await screen.findByText("Say it like you mean it.")).toBeOnTheScreen();
  await submit();
  expect(signIn).toHaveBeenCalledWith({ email: "me@example.test", password: "a long password" });
  expect(await screen.findByRole("button", { name: "Record your answer" })).toBeOnTheScreen();
  expect(screen.queryByLabelText("Password")).toBeNull();
});

test("a saved session skips sign-in, and signing out returns to it", async () => {
  mockStored = { user: {} };
  await open();
  await fireEvent.press(await screen.findByRole("button", { name: "Sign out" }));
  expect(supabase.auth.signOut).toHaveBeenCalled();
  await act(async () => mockListener("SIGNED_OUT", null));
  expect(await screen.findByLabelText("Password")).toBeOnTheScreen();
});

test.each([
  [{ code: "invalid_credentials", status: 400 }, "That email and password don’t match."],
  [{ status: 429 }, "Too many tries. Wait a few minutes, then try again."],
  [{ name: "AuthRetryableFetchError", status: 0 }, "Can’t reach the server. Check your connection and try again."],
])("explains a failed sign-in and keeps what you typed (%#)", async (error, message) => {
  signIn.mockResolvedValue({ error });
  await open();
  await submit();
  expect(await screen.findByRole("alert")).toHaveTextContent(message);
  expect(screen.getByLabelText("Password").props.value).toBe("a long password");
});

test("a double tap signs in once", async () => {
  signIn.mockReturnValue(new Promise(() => {}));
  await open();
  await submit();
  await fireEvent.press(screen.getByRole("button", { name: /sign/i }));
  await waitFor(() => expect(signIn).toHaveBeenCalledTimes(1));
});

test("empty fields can’t be submitted", async () => {
  await open();
  await submit("", "");
  expect(signIn).not.toHaveBeenCalled();
});
