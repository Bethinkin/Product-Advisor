import { Text, View } from "react-native";
import { color, font } from "../../theme";
import { WaitingDial } from "../dial";
import { Screen } from "../screen";

/** Shows which step is running. Later steps are grey. */
export function Working({ steps, current }: { steps: string[]; current: string }) {
  const at = steps.indexOf(current);
  return (
    <Screen>
      <View style={{ flex: 1, justifyContent: "center", paddingVertical: 24 }}><WaitingDial /></View>
      <View accessible accessibilityLiveRegion="polite" accessibilityLabel={current} style={{ gap: 6, paddingBottom: 56 }}>
        {steps.map((step, i) => (
          <Text key={step} style={{ fontFamily: font.narrow, fontSize: 42, lineHeight: 47, color: i <= at ? color.ink : color.grey, opacity: i <= at ? 1 : 0.75 }}>
            {step}
          </Text>
        ))}
      </View>
    </Screen>
  );
}
