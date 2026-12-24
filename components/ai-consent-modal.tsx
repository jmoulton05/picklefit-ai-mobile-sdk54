import { useEffect, useState } from "react";
import { BackHandler, ScrollView, StyleSheet, Text, View } from "react-native";
import { FormMessage, LinkButton, PrimaryButton } from "@/components/form";

// Asked once before any personal data goes to the AI provider. App stores
// require clear disclosure and permission for this. It is a plain overlay, not a
// native Modal, because iOS can't open one while another is still closing.
export function AiConsentModal({ visible, onAgree, onDecline }: {
  visible: boolean;
  onAgree: () => Promise<boolean>;
  onDecline: () => void;
}) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      onDecline();
      return true;
    });
    return () => sub.remove();
  }, [visible, onDecline]);

  const agree = async () => {
    setSaving(true);
    setError("");
    const saved = await onAgree();
    setSaving(false);
    if (!saved) setError("We couldn't save your choice. Check your connection and try again.");
  };

  if (!visible) return null;

  return (
      <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, styles.overlay]}>
        <View style={styles.card}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <Text accessibilityRole="header" style={styles.title}>Your AI coach</Text>
            <Text style={styles.body}>
              PickleFit uses Google Gemini, an outside AI service, to write and adjust your training plan.
            </Text>
            <Text style={styles.body}>
              To do that, we send Google your age, gender, height, weight, DUPR rating, goals, injuries,
              equipment, workout feedback, personal records and match trends. We don&apos;t send your name or email.
            </Text>
            <Text style={styles.body}>
              Plans are general fitness guidance, not medical advice. You can turn this off anytime in Settings.
            </Text>
            <FormMessage error={error} />
            <PrimaryButton title="Agree and continue" onPress={agree} loading={saving} />
            <LinkButton title="Not now" onPress={onDecline} />
          </ScrollView>
        </View>
      </View>
  );
}

const styles = StyleSheet.create({
  overlay: { zIndex: 100, backgroundColor: "rgba(0,0,0,0.85)", justifyContent: "center", padding: 24 },
  card: { backgroundColor: "#1a1a1a", borderRadius: 20, padding: 24, maxHeight: "85%" },
  title: { color: "#fff", fontSize: 24, fontWeight: "700", marginBottom: 14 },
  body: { color: "#d1d5db", fontSize: 15, lineHeight: 22, marginBottom: 14 },
});
