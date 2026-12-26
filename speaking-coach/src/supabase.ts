import { createClient } from "@supabase/supabase-js";
import { AppState } from "react-native";
import { secureSession } from "./secure-session";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const key = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) throw new Error("Copy .env.example to .env and fill in both Supabase values, then restart Expo.");

export const functionsUrl = `${url}/functions/v1/api`;

export const supabase = createClient(url, key, {
  auth: { storage: secureSession, persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
});

// Refresh the session only while the app is open.
AppState.addEventListener("change", (state) => {
  if (state === "active") supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
