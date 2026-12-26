import type { ReactNode } from "react";
import { View } from "react-native";
import { Screen } from "../screen";
import { Body, Button, Heading, QuietButton } from "../ui";

export type Action = { label: string; onPress(): void };
type Props = { title: string; body?: string; children?: ReactNode; action: Action; leave: Action };

/** A headline, what happened, and the way forward. */
export function Message({ title, body, children, action, leave }: Props) {
  return (
    <Screen>
      <View accessibilityLiveRegion="polite" style={{ flex: 1, justifyContent: "center", gap: 22, paddingVertical: 24 }}>
        <Heading>{title}</Heading>
        {body && <Body>{body}</Body>}
        {children}
      </View>
      <View style={{ gap: 12 }}>
        <Button {...action} />
        <QuietButton {...leave} />
      </View>
    </Screen>
  );
}
