import type { ReactNode } from "react";
import { Image, KeyboardAvoidingView, ScrollView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MARGIN } from "../theme";

/** A white enamel screen. Scrolls when large text or the keyboard needs the room. */
export function Screen({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={s.fill}>
      <Image
        source={require("../../assets/dial/white.jpg")} resizeMode="cover" accessible={false}
        style={[StyleSheet.absoluteFill, { width: "100%", height: "100%" }]}
      />
      <KeyboardAvoidingView behavior="padding" style={s.fill}>
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={[s.content, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 16 }]}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const s = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1, paddingHorizontal: MARGIN },
});
