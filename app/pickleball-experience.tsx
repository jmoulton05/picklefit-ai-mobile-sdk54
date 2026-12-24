import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Dropdown } from "react-native-element-dropdown";
import { BackButton, Field, FormMessage, FormScreen, Heading, pickerStyles, PrimaryButton } from "@/components/form";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { parseDaysPerWeek, parseDupr, parseWorkoutFrequency } from "@/lib/validation";

export default function PickleballExperienceScreen() {
  const { session } = useAuth();
  const [dupr, setDupr] = useState("");
  const [frequency, setFrequency] = useState("");
  const [days, setDays] = useState("");
  const [sessionLength, setSessionLength] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const next = async () => {
    if (!dupr || !frequency || !days || !sessionLength) {
      setError("Please fill out all fields.");
      return;
    }
    const r = parseDupr(dupr);
    const f = parseWorkoutFrequency(frequency);
    const d = parseDaysPerWeek(days);
    const problem = r.error ?? f.error ?? d.error;
    if (problem) {
      setError(problem);
      return;
    }

    setError("");
    setSaving(true);
    const { error: saveError } = await supabase
      .from("profiles")
      .update({ dupr_rating: r.value, workout_frequency: f.value, days_per_week: d.value, session_length: sessionLength })
      .eq("id", session!.user.id);
    setSaving(false);
    if (saveError) {
      setError("We couldn't save that. Check your connection and try again.");
      return;
    }
    router.push("/goals");
  };

  return (
    <FormScreen>
      <BackButton />
      <Heading title="Pickleball Experience" subtitle="Tell us where your game is today." />

      <Field label="DUPR rating" hint="From 2.0 to 8.0. Enter 2.0 if you don't know yours." keyboardType="decimal-pad" maxLength={5} value={dupr} onChangeText={setDupr} />
      <Field label="Days per week you work out now" hint="0 to 7" keyboardType="number-pad" maxLength={1} value={frequency} onChangeText={setFrequency} />
      <Field label="Days per week you can train" hint="1 to 7" keyboardType="number-pad" maxLength={1} value={days} onChangeText={setDays} />

      <Text style={{ color: "#aaa", fontSize: 14, marginBottom: 8, marginLeft: 4 }}>Session length</Text>
      <Dropdown
        data={[
          { label: "30 minutes", value: "30" },
          { label: "45 minutes", value: "45" },
          { label: "60 minutes", value: "60" },
          { label: "90 minutes", value: "90" },
          { label: "120+ minutes", value: "120+" },
        ]}
        labelField="label"
        valueField="value"
        placeholder="Select"
        value={sessionLength}
        onChange={(item) => setSessionLength(item.value)}
        {...pickerStyles}
      />

      <View style={{ height: 20 }} />
      <FormMessage error={error} />
      <PrimaryButton title="Next" onPress={next} loading={saving} />
    </FormScreen>
  );
}
