import type { AuthError } from "@supabase/supabase-js";
import { type ComponentRef, useRef, useState } from "react";
import { type TextInput, View } from "react-native";
import { Screen } from "../components/screen";
import { Body, Button, Field, Title } from "../components/ui";
import { supabase } from "../supabase";
import { color } from "../theme";

function explain(error: AuthError): string {
  if (error.code === "invalid_credentials") return "That email and password don’t match.";
  if (error.status === 429) return "Too many tries. Wait a few minutes, then try again.";
  return "Can’t reach the server. Check your connection and try again.";
}

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const passwordField = useRef<ComponentRef<typeof TextInput>>(null);
  const filled = !!email.trim() && !!password;

  async function signIn() {
    if (busy || !filled) return;
    setBusy(true);
    setProblem(null);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    // On success the layout swaps this screen out.
    if (error) setProblem(explain(error));
    setBusy(false);
  }

  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: "center", gap: 12, paddingVertical: 32 }}>
        <Title>{"Say it like\nyou mean it."}</Title>
        <Body>Practice the hard questions. Get told exactly what weakened your answer.</Body>
      </View>
      <View style={{ gap: 20 }}>
        <Field
          label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" autoCorrect={false}
          keyboardType="email-address" textContentType="username" autoComplete="email"
          returnKeyType="next" submitBehavior="submit" onSubmitEditing={() => passwordField.current?.focus()}
        />
        <Field
          ref={passwordField} label="Password" value={password} onChangeText={setPassword} secureTextEntry
          textContentType="password" autoComplete="current-password" returnKeyType="go" onSubmitEditing={() => void signIn()}
        />
        {problem && <Body accessibilityRole="alert" style={{ color: color.red }}>{problem}</Body>}
        <Button label={busy ? "Signing in" : "Sign in"} onPress={() => void signIn()} disabled={busy || !filled} />
      </View>
    </Screen>
  );
}
