import { File } from "expo-file-system";
import { Linking, View } from "react-native";
import type { Recording } from "../record/use-recorder";
import { Dial } from "./dial";
import { Body, Button, Heading, QuietButton } from "./ui";

type ProblemProps = { problem: "microphone_denied" | "failed"; onRetry(): void; onLeave?(): void };

export function MicrophoneProblem({ problem, onRetry, onLeave }: ProblemProps) {
  const off = problem === "microphone_denied";
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flex: 1, justifyContent: "center", gap: 16 }}>
        <Heading>{off ? "Your microphone is off for this app." : "Recording didn’t start."}</Heading>
        <Body>
          {off
            ? "Open iPhone Settings, find this app, and turn on Microphone. Then come back here."
            : "Something else may be using the microphone. End any call, then try again."}
        </Body>
      </View>
      {off && <Button label="Open iPhone Settings" onPress={() => void Linking.openSettings()} />}
      {off ? <QuietButton label="Try again" onPress={onRetry} /> : <Button label="Try again" onPress={onRetry} />}
      {onLeave && <QuietButton label="Back to Today" onPress={onLeave} />}
    </View>
  );
}

type CutOffProps = { recording: Recording; limitSeconds: number; onUse(): void; onAgain(): void };

export function CutOff({ recording, limitSeconds, onUse, onAgain }: CutOffProps) {
  const seconds = Math.floor(recording.durationMs / 1000);
  return (
    <View style={{ flex: 1 }}>
      <Heading>{`You were cut off. We kept the first ${seconds} ${seconds === 1 ? "second" : "seconds"}.`}</Heading>
      <View style={{ flex: 1, justifyContent: "center", paddingVertical: 16 }}>
        <Dial limitSeconds={limitSeconds} elapsedMs={recording.durationMs} />
      </View>
      <View style={{ gap: 12 }}>
        <Button label="Use what I have" onPress={onUse} />
        <Button
          outline label="Record again"
          onPress={() => {
            const old = new File(recording.uri);
            if (old.exists) old.delete();
            onAgain();
          }}
        />
      </View>
    </View>
  );
}
