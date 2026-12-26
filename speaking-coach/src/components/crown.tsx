import { Image, Pressable, StyleSheet, Text, View } from "react-native";
import { color, font } from "../theme";

type Props = { label: string; caption: string; mark: "record" | "stop"; size?: number; disabled?: boolean; onPress(): void };

/** The metal crown. It only starts or stops a recording, or reveals the pushback. */
export function Crown({ label, caption, mark, size = 116, disabled, onPress }: Props) {
  return (
    <Pressable
      accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled: !!disabled }}
      disabled={disabled} onPress={onPress}
      style={({ pressed }) => [s.crown, { minHeight: size }, pressed && { transform: [{ scale: 0.97 }] }]}
    >
      <View style={[s.face, { width: size, height: size }]}>
        <Image source={require("../../assets/dial/crown.png")} style={[StyleSheet.absoluteFill, { width: size, height: size }]} />
        <View style={mark === "record" ? s.dot : s.square} />
      </View>
      <Text style={s.caption}>{caption}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  crown: { alignItems: "center", gap: 6 },
  face: { alignItems: "center", justifyContent: "center" },
  dot: { width: 24, height: 24, borderRadius: 12, backgroundColor: color.red },
  square: { width: 24, height: 24, borderRadius: 4, backgroundColor: color.ink },
  caption: { fontFamily: font.semiBold, fontSize: 17, color: color.ink },
});
