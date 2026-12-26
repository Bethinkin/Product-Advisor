import type { ComponentRef, Ref } from "react";
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps, type TextProps, View } from "react-native";
import { color, font } from "../theme";

export function Title(props: TextProps) {
  return <Text accessibilityRole="header" {...props} style={[s.title, props.style]} />;
}

export function Heading(props: TextProps) {
  return <Text accessibilityRole="header" {...props} style={[s.heading, props.style]} />;
}

export function Body(props: TextProps) {
  return <Text {...props} style={[s.body, props.style]} />;
}

/** Read aloud when it appears. Empty text shows nothing. */
export function Alert({ children }: { children: string }) {
  return children ? <Text accessibilityRole="alert" style={s.alert}>{children}</Text> : null;
}

type ButtonProps = { label: string; onPress(): void; disabled?: boolean; outline?: boolean; light?: boolean };

export function Button({ label, onPress, disabled, outline, light }: ButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.button, outline && s.outline, light && (outline ? { borderColor: color.white } : { backgroundColor: color.white }), (pressed || disabled) && s.dim]}
    >
      <Text style={[s.buttonText, !!outline !== !!light && { color: color.ink }]}>{label}</Text>
    </Pressable>
  );
}

export function QuietButton({ label, onPress, light }: { label: string; onPress(): void; light?: boolean }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [s.quiet, pressed && s.dim]}>
      <Text style={[s.quietText, light && { color: color.paleRose }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({ label, ...input }: { label: string; ref?: Ref<ComponentRef<typeof TextInput>> } & TextInputProps) {
  return (
    <View>
      <Text accessible={false} style={s.label}>{label}</Text>
      <TextInput accessibilityLabel={label} selectionColor={color.blue} {...input} style={s.input} />
    </View>
  );
}

const s = StyleSheet.create({
  title: { fontFamily: font.narrow, fontSize: 72, lineHeight: 78, letterSpacing: -1, color: color.ink },
  heading: { fontFamily: font.narrow, fontSize: 44, lineHeight: 47, letterSpacing: -0.6, color: color.ink },
  body: { fontFamily: font.regular, fontSize: 18, lineHeight: 27, color: color.ink },
  alert: { fontFamily: font.semiBold, fontSize: 17, lineHeight: 24, color: color.red },
  button: {
    minHeight: 56, borderRadius: 28, paddingHorizontal: 24, paddingVertical: 14,
    alignItems: "center", justifyContent: "center", backgroundColor: color.ink,
  },
  outline: { backgroundColor: "transparent", borderWidth: 1.5, borderColor: color.ink },
  quiet: { minHeight: 48, alignItems: "center", justifyContent: "center" },
  quietText: { fontFamily: font.regular, fontSize: 17, color: color.grey },
  dim: { opacity: 0.6 },
  buttonText: { fontFamily: font.semiBold, fontSize: 17, color: color.white, textAlign: "center" },
  label: { fontFamily: font.semiBold, fontSize: 16, color: color.ink },
  input: {
    minHeight: 48, fontFamily: font.regular, fontSize: 18, color: color.ink,
    borderBottomWidth: 1, borderColor: color.ink,
  },
});
