import { router } from "expo-router";
import { useState, type ReactNode } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
} from "react-native";
import { KeyboardAwareScrollView } from "react-native-keyboard-aware-scroll-view";

export function FormScreen({ children, centered }: { children: ReactNode; centered?: boolean }) {
  return (
    <KeyboardAwareScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, centered && styles.centered]}
      keyboardShouldPersistTaps="handled"
      enableOnAndroid
      extraScrollHeight={20}
      showsVerticalScrollIndicator={false}
    >
      {children}
    </KeyboardAwareScrollView>
  );
}

export function BackButton({ onPress }: { onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      hitSlop={12}
      onPress={onPress ?? (() => (router.canGoBack() ? router.back() : router.replace("/")))}
      style={styles.back}
    >
      <Text style={styles.link}>← Back</Text>
    </Pressable>
  );
}

export function Heading({ title, subtitle }: { title: string; subtitle?: string }) {
  return (
    <View style={{ marginBottom: 24 }}>
      <Text accessibilityRole="header" style={styles.title}>{title}</Text>
      {subtitle ? <Text style={styles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}

export function Field({ label, hint, secure, style, ...props }: TextInputProps & {
  label: string;
  hint?: string;
  secure?: boolean;
}) {
  const [hidden, setHidden] = useState(true);
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputRow}>
        <TextInput
          accessibilityLabel={label}
          placeholderTextColor="#777"
          secureTextEntry={secure && hidden}
          {...(secure ? { autoCapitalize: "none", autoCorrect: false } : {})}
          {...props}
          style={[styles.input, style]}
        />
        {secure ? (
          <Pressable accessibilityRole="button" hitSlop={10} onPress={() => setHidden(!hidden)}>
            <Text style={styles.link}>{hidden ? "Show" : "Hide"}</Text>
          </Pressable>
        ) : null}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

export function FormMessage({ error, info }: { error?: string; info?: string }) {
  if (!error && !info) return null;
  return (
    <Text accessibilityLiveRegion="polite" style={[styles.message, { color: error ? "#ff6b6b" : "#4ade80" }]}>
      {error || info}
    </Text>
  );
}

export function PrimaryButton({ title, onPress, loading, disabled, destructive }: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  destructive?: boolean;
}) {
  const off = loading || disabled;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={[styles.button, destructive && { backgroundColor: "#dc2626" }, off && { opacity: 0.6 }]}
    >
      {loading ? (
        <ActivityIndicator color={destructive ? "#fff" : "#000"} />
      ) : (
        <Text style={[styles.buttonText, destructive && { color: "#fff" }]}>{title}</Text>
      )}
    </Pressable>
  );
}

export function LinkButton({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" hitSlop={8} onPress={onPress} style={styles.linkButton}>
      <Text style={styles.link}>{title}</Text>
    </Pressable>
  );
}

// Shared look for the Dropdown and MultiSelect pickers in onboarding.
export const pickerStyles = {
  style: { backgroundColor: "#1a1a1a", borderRadius: 16, padding: 16 },
  containerStyle: { backgroundColor: "#1a1a1a", borderRadius: 16, borderWidth: 0, overflow: "hidden" as const },
  itemContainerStyle: { backgroundColor: "#1a1a1a" },
  itemTextStyle: { color: "#bbb", fontSize: 16 },
  activeColor: "#14532d",
  placeholderStyle: { color: "#777", fontSize: 16 },
  selectedTextStyle: { color: "#ffffff", fontSize: 16 },
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: "#0f0f0f" },
  content: { padding: 24, paddingTop: 70, paddingBottom: 60 },
  centered: { flexGrow: 1, justifyContent: "center" },
  back: { marginBottom: 20, alignSelf: "flex-start" },
  title: { color: "#fff", fontSize: 34, fontWeight: "bold" },
  subtitle: { color: "#aaa", fontSize: 16, marginTop: 10, lineHeight: 22 },
  field: { marginBottom: 16 },
  label: { color: "#aaa", fontSize: 14, marginBottom: 8, marginLeft: 4 },
  inputRow: {
    backgroundColor: "#1a1a1a",
    borderRadius: 16,
    flexDirection: "row",
    alignItems: "center",
    paddingRight: 16,
  },
  input: { color: "#fff", fontSize: 16, padding: 16, flex: 1 },
  hint: { color: "#888", fontSize: 12, marginTop: 6, marginLeft: 4 },
  message: { fontSize: 15, textAlign: "center", marginTop: 4, marginBottom: 12, lineHeight: 21 },
  button: {
    backgroundColor: "#22c55e",
    padding: 17,
    borderRadius: 50,
    marginTop: 8,
    minHeight: 56,
    justifyContent: "center",
  },
  buttonText: { color: "#000", textAlign: "center", fontSize: 17, fontWeight: "700" },
  link: { color: "#22c55e", fontSize: 16, fontWeight: "600" },
  linkButton: { alignSelf: "center", marginTop: 18 },
});
