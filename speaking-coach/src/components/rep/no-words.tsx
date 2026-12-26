import { View } from "react-native";
import type { Queued } from "../../record/queue";
import { usePlayback } from "../../record/use-playback";
import { Alert, Body, Button } from "../ui";
import { type Action, Message } from "./message";

/** Below this, in decibels, even the loudest moment is not a voice near the phone. A first guess: check it against real recordings. */
const SILENT_DB = -50;

type Props = { item: Queued; turnId: string; action: Action; leave: Action };

/** Tells a silent microphone apart from sound that had no words in it. */
export function NoWords({ item, turnId, action, leave }: Props) {
  const { playing, error, toggle } = usePlayback();
  const loudest = item.envelope?.length ? Math.round(item.envelope.reduce((a, b) => Math.max(a, b))) : null;
  const silent = loudest !== null && loudest < SILENT_DB;
  return (
    <Message
      title={silent ? "Your phone recorded almost no sound." : loudest === null ? "We didn’t hear any words." : "We heard sound, but no words."}
      body={silent
        ? "Disconnect AirPods or any headset, close other apps that use the microphone, then try again."
        : "Play it back to check that you can hear yourself."}
      action={action} leave={leave}
    >
      <Body>
        {`${loudest === null ? "Your phone gave no sound level." : `The loudest moment was ${loudest} dB.`} This one doesn’t count as a rep.`}
      </Body>
      <View style={{ alignItems: "flex-start" }}>
        <Button outline label={playing ? "Stop" : "Play the recording"} onPress={() => void toggle(turnId)} />
      </View>
      <Alert>{error}</Alert>
    </Message>
  );
}
