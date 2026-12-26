import { View } from "react-native";
import { Screen } from "../components/screen";
import { Body, Button, Title } from "../components/ui";
import { supabase } from "../supabase";

// Placeholder until Today is built (Task 11B).
export default function Index() {
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: "center", gap: 16 }}>
        <Title>You’re signed in.</Title>
        <Body>Practice reps come next.</Body>
      </View>
      <Button label="Sign out" onPress={() => supabase.auth.signOut({ scope: "local" })} />
    </Screen>
  );
}
