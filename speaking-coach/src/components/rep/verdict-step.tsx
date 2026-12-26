import { StyleSheet, Text, View } from "react-native";
import type { Verdict } from "../../../core/coach/contract.ts";
import type { Measurements as Values } from "../../../core/types.ts";
import { curly } from "../../text";
import { color, font } from "../../theme";
import { Disclosure } from "../disclosure";
import { Quoted } from "../quoted";
import { Screen } from "../screen";
import { Body, Button, Heading, QuietButton } from "../ui";
import { Measurements } from "./measurements";

type Props = { verdict: Verdict; measurements: Values | null; onRedo(): void; onDone(): void };

export function VerdictStep({ verdict, measurements, onRedo, onDone }: Props) {
  const habit = verdict.focusHabit;
  return (
    <Screen>
      <Text style={s.habit}>{habit[0]!.toUpperCase() + habit.slice(1)}</Text>
      <Heading style={s.verdict}>
        <Quoted>{verdict.verdict}</Quoted>
      </Heading>
      <Text accessibilityRole="header" style={[s.label, { marginTop: 28 }]}>Fix this</Text>
      <Body>{curly(verdict.fix)}</Body>
      <Text accessibilityRole="header" style={[s.label, { marginTop: 22 }]}>Try opening with</Text>
      <Text style={s.opening}>{curly(verdict.exampleOpening)}</Text>
      <View style={{ height: 24 }} />
      <Button label="Answer it again" onPress={onRedo} />
      {measurements && <Disclosure name="measurements"><Measurements values={measurements} /></Disclosure>}
      <View style={{ flex: 1, minHeight: 28 }} />
      <QuietButton label="Back to Today" onPress={onDone} />
    </Screen>
  );
}

const s = StyleSheet.create({
  habit: { fontFamily: font.regular, fontSize: 17, lineHeight: 24, color: color.grey },
  verdict: { fontSize: 35, lineHeight: 38, letterSpacing: -0.5, marginTop: 12 },
  label: { fontFamily: font.semiBold, fontSize: 17, lineHeight: 26, color: color.ink },
  opening: { fontFamily: font.narrow, fontSize: 25, lineHeight: 31, color: color.ink, marginTop: 2 },
});
