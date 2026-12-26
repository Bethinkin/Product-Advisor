import { Text, View } from "react-native";
import { asker } from "../../../core/scenarios/asker.ts";
import { color, font } from "../../theme";
import { Screen } from "../screen";
import { Button } from "../ui";

// Answering the follow-up is Task 10. Until then, skipping it is the only way on.
export function PushbackOffer({ listener, onSkip }: { listener: string; onSkip(): void }) {
  return (
    <Screen red>
      <View style={{ flex: 1, justifyContent: "center", gap: 24, paddingVertical: 24 }}>
        <Text accessibilityRole="header" style={{ fontFamily: font.narrow, fontSize: 80, lineHeight: 82, letterSpacing: -1.4, color: color.white }}>
          {`${asker(listener)} has a follow-up.`}
        </Text>
        <Text style={{ fontFamily: font.regular, fontSize: 21, lineHeight: 29, color: color.paleRose }}>
          You can’t answer it in this version yet.
        </Text>
      </View>
      <Button light label="Skip to the verdict" onPress={onSkip} />
    </Screen>
  );
}
