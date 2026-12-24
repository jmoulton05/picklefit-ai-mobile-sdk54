import { ScrollView, StyleSheet, Text, View } from "react-native";
import { BackButton } from "@/components/form";

export interface LegalSection {
  title: string;
  content: string;
}

export function LegalScreen({ title, lastUpdated, intro, sections }: {
  title: string;
  lastUpdated: string;
  intro: string;
  sections: LegalSection[];
}) {
  return (
    <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
      <BackButton />
      <Text accessibilityRole="header" style={styles.heading}>{title}</Text>
      <Text style={styles.updated}>Last updated: {lastUpdated}</Text>
      <Text style={styles.intro}>{intro}</Text>
      {sections.map((section) => (
        <View key={section.title} style={{ marginBottom: 24 }}>
          <Text accessibilityRole="header" style={styles.sectionTitle}>{section.title}</Text>
          <Text style={styles.body}>{section.content}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, backgroundColor: "#111" },
  content: { padding: 20, paddingTop: 70, paddingBottom: 80 },
  heading: { color: "#fff", fontSize: 34, fontWeight: "700", marginBottom: 6 },
  updated: { color: "#888", fontSize: 13, marginBottom: 16 },
  intro: {
    color: "#d1d5db",
    fontSize: 15,
    lineHeight: 24,
    marginBottom: 28,
    padding: 16,
    backgroundColor: "#1a1a1a",
    borderRadius: 14,
  },
  sectionTitle: { color: "#fff", fontSize: 16, fontWeight: "700", marginBottom: 8 },
  body: { color: "#a3a3a3", fontSize: 14, lineHeight: 23 },
});
