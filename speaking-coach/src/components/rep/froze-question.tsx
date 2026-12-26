import { Text, View } from "react-native";
import { color, font } from "../../theme";
import { Screen } from "../screen";
import { Button } from "../ui";

export function FrozeQuestion({ onFroze, onFailed }: { onFroze(): void; onFailed(): void }) {
  return (
    <Screen red>
      <View style={{ flex: 1, justifyContent: "center", gap: 24, paddingVertical: 24 }}>
        <Text accessibilityRole="header" style={{ fontFamily: font.narrow, fontSize: 76, lineHeight: 78, letterSpacing: -1.4, color: color.white }}>
          {"We heard nothing.\nDid you freeze?"}
        </Text>
        <Text style={{ fontFamily: font.regular, fontSize: 21, lineHeight: 29, color: color.paleRose }}>
          Freezing counts. The verdict will use it, and it’s the thing to work on.
        </Text>
      </View>
      <View style={{ gap: 12 }}>
        <Button light label="I froze" onPress={onFroze} />
        <Button light outline label="The recording failed, let me redo it" onPress={onFailed} />
      </View>
    </Screen>
  );
}
