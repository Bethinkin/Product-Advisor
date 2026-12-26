import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { View } from "react-native";
import { asker } from "../../core/scenarios/asker.ts";
import { BUILT_IN } from "../../core/scenarios/built-in.ts";
import { pickScenario } from "../../core/scenarios/pick.ts";
import { Crown } from "../components/crown";
import { Screen } from "../components/screen";
import { Alert, Body, Button, Heading, QuietButton } from "../components/ui";
import { queue } from "../record/queue";
import { startRep } from "../reps";
import { supabase } from "../supabase";
import { curly } from "../text";

const anyScenario = () => BUILT_IN[Math.floor(Math.random() * BUILT_IN.length)]!;

// Task 11B adds the current focus, your own questions, unfinished reps and navigation.
export default function Today() {
  const router = useRouter();
  const [scenario, setScenario] = useState(anyScenario);
  const [unsentRepId, setUnsentRepId] = useState<string>();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState("");

  useFocusEffect(useCallback(() => {
    setUnsentRepId(queue.list()[0]?.repId);
  }, []));

  const swap = () => setScenario((s) => pickScenario(BUILT_IN, null, [], s.id));

  async function start() {
    setStarting(true);
    setError("");
    try {
      const { repId } = await startRep(scenario.id);
      router.push(`/rep/${repId}?record=1`);
      swap();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setStarting(false);
    }
  }

  return (
    <Screen>
      <Body>{`${asker(scenario.listener)} asks you`}</Body>
      <Heading style={{ fontSize: 54, lineHeight: 56, marginTop: 8 }}>{curly(scenario.question)}</Heading>
      <Body style={{ marginTop: 22 }}>{`You have ${scenario.limitSeconds} seconds.`}</Body>
      <View style={{ flex: 1, justifyContent: "flex-end", gap: 16, paddingTop: 28 }}>
        <Alert>{error}</Alert>
        {unsentRepId && <Button outline label="Finish your last rep" onPress={() => router.push(`/rep/${unsentRepId}`)} />}
        <View style={{ alignSelf: "center" }}>
          <Crown
            label="Record your answer" caption="Record your answer" mark="record" size={156}
            disabled={starting} onPress={() => void start()}
          />
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <QuietButton label="Swap question" onPress={swap} />
          <QuietButton label="Sign out" onPress={() => void supabase.auth.signOut({ scope: "local" })} />
        </View>
      </View>
    </Screen>
  );
}
