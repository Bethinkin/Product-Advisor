import { type ReactNode, useState } from "react";
import { Pressable, Text } from "react-native";
import { color, font } from "../theme";

/** Hidden until asked for, such as "See measurements". */
export function Disclosure({ name, children }: { name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(!open)}
        style={{ minHeight: 44, marginTop: 12, justifyContent: "center", alignSelf: "flex-start" }}
      >
        <Text style={{ fontFamily: font.regular, fontSize: 17, color: color.grey }}>{`${open ? "Hide" : "See"} ${name}`}</Text>
      </Pressable>
      {open && children}
    </>
  );
}
