import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Verdict } from "../../../core/coach/contract.ts";
import type { Measurements as Values } from "../../../core/types.ts";
import { curly } from "../../text";
import { color, font } from "../../theme";
import { Screen } from "../screen";
import { Body, Button, Heading } from "../ui";
import { Measurements } from "./measurements";

type Props = { verdict: Verdict; measurements: Values | null; onDone(): void };

export function VerdictStep({ verdict, measurements, onDone }: Props) {
  const [open, setOpen] = useState(false);
  const habit = verdict.focusHabit;
  return (
    <Screen>
      <Text style={s.habit}>{habit[0]!.toUpperCase() + habit.slice(1)}</Text>
      <Heading style={s.verdict}>
        {/* The speaker's own words are blue. */}
        {curly(verdict.verdict).split(/(“[^”]*”)/).filter(Boolean).map((part, i) =>
          part.startsWith("“") ? <Text key={i} style={{ color: color.blue }}>{part}</Text> : part,
        )}
      </Heading>
      <Text accessibilityRole="header" style={[s.label, { marginTop: 28 }]}>Fix this</Text>
      <Body>{curly(verdict.fix)}</Body>
      <Text accessibilityRole="header" style={[s.label, { marginTop: 22 }]}>Try opening with</Text>
      <Text style={s.opening}>{curly(verdict.exampleOpening)}</Text>
      {measurements && (
        <>
          <Pressable
            accessibilityRole="button" accessibilityState={{ expanded: open }}
            onPress={() => setOpen(!open)} style={s.toggle}
          >
            <Text style={s.toggleText}>{open ? "Hide measurements" : "See measurements"}</Text>
          </Pressable>
          {open && <Measurements values={measurements} />}
        </>
      )}
      <View style={{ flex: 1, minHeight: 28 }} />
      <Button label="Back to Today" onPress={onDone} />
    </Screen>
  );
}

const s = StyleSheet.create({
  habit: { fontFamily: font.regular, fontSize: 17, lineHeight: 24, color: color.grey },
  verdict: { fontSize: 35, lineHeight: 38, letterSpacing: -0.5, marginTop: 12 },
  label: { fontFamily: font.semiBold, fontSize: 17, lineHeight: 26, color: color.ink },
  opening: { fontFamily: font.narrow, fontSize: 25, lineHeight: 31, color: color.ink, marginTop: 2 },
  toggle: { minHeight: 44, marginTop: 12, justifyContent: "center", alignSelf: "flex-start" },
  toggleText: { fontFamily: font.regular, fontSize: 17, color: color.grey },
});
