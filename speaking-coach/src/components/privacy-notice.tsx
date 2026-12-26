import { useState } from "react";
import { Text, View } from "react-native";
import { color, font } from "../theme";
import { Screen } from "./screen";
import { Alert, Body, Button, Heading, QuietButton } from "./ui";

const PARTS = [
  ["Deepgram turns speech into text", "It gets your audio. We tell it on every request not to train on your voice."],
  ["Anthropic writes the coaching", "It gets the transcript and never the audio."],
  ["You keep the rest", "Audio and transcripts sit in your own private storage."],
  ["Your part", "Leave out names, figures and anything confidential from work."],
];

export function PrivacyNotice({ onAccept, onLeave }: { onAccept(): Promise<void>; onLeave(): void }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function accept() {
    setSaving(true);
    setError("");
    try {
      await onAccept();
    } catch (e) {
      setError((e as Error).message);
      setSaving(false);
    }
  }

  return (
    <Screen>
      <Heading style={{ fontSize: 54, lineHeight: 56 }}>Where your recordings go</Heading>
      <View style={{ flex: 1, gap: 24, paddingVertical: 36 }}>
        {PARTS.map(([title, body]) => (
          <View key={title} style={{ gap: 4 }}>
            <Text accessibilityRole="header" style={{ fontFamily: font.semiBold, fontSize: 19, color: color.ink }}>{title}</Text>
            <Body>{body}</Body>
          </View>
        ))}
      </View>
      <View style={{ gap: 12 }}>
        <Alert>{error}</Alert>
        <Button label="Agree and start" disabled={saving} onPress={() => void accept()} />
        <QuietButton label="Not now" onPress={onLeave} />
      </View>
    </Screen>
  );
}
