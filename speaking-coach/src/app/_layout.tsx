import type { Session } from "@supabase/supabase-js";
import { useFonts } from "expo-font";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { supabase } from "../supabase";
import { fontFiles } from "../theme";

SplashScreen.preventAutoHideAsync();

export default function Layout() {
  const [fontsLoaded, fontError] = useFonts(fontFiles);
  // Undefined until the saved session has been read.
  const [session, setSession] = useState<Session | null | undefined>();
  const ready = session !== undefined && (fontsLoaded || !!fontError);

  useEffect(() => {
    supabase.auth.getSession().then(
      ({ data }) => setSession((current) => (current === undefined ? data.session : current)),
      () => setSession(null),
    );
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      if (event !== "INITIAL_SESSION") setSession(next);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;
  return (
    <>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, animation: "fade" }}>
        <Stack.Protected guard={!!session}>
          <Stack.Screen name="index" />
          {/* A back swipe would throw away a recording. */}
          <Stack.Screen name="rep/[id]" options={{ gestureEnabled: false }} />
        </Stack.Protected>
        <Stack.Protected guard={!session}>
          <Stack.Screen name="login" />
        </Stack.Protected>
      </Stack>
    </>
  );
}
