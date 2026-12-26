import type { ComponentRef, Ref } from "react";
import { Pressable, StyleSheet, Text, TextInput, type TextInputProps, type TextProps, View } from "react-native";
import { color, font } from "../theme";

export function Title(props: TextProps) {
  return <Text accessibilityRole="header" {...props} style={[s.title, props.style]} />;
}

export function Body(props: TextProps) {
  return <Text {...props} style={[s.body, props.style]} />;
}

export function Button({ label, onPress, disabled }: { label: string; onPress(): void; disabled?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [s.button, (pressed || disabled) && s.dim]}
    >
      <Text style={s.buttonText}>{label}</Text>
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
  body: { fontFamily: font.regular, fontSize: 18, lineHeight: 27, color: color.ink },
  button: {
    minHeight: 56, borderRadius: 28, paddingHorizontal: 24, paddingVertical: 14,
    alignItems: "center", justifyContent: "center", backgroundColor: color.ink,
  },
  dim: { opacity: 0.6 },
  buttonText: { fontFamily: font.semiBold, fontSize: 17, color: color.white, textAlign: "center" },
  label: { fontFamily: font.semiBold, fontSize: 16, color: color.ink },
  input: {
    minHeight: 48, fontFamily: font.regular, fontSize: 18, color: color.ink,
    borderBottomWidth: 1, borderColor: color.ink,
  },
});
