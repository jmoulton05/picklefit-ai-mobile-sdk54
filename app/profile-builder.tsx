import { router } from "expo-router";
import { useState } from "react";
import { Text, View } from "react-native";
import { Dropdown } from "react-native-element-dropdown";
import { Field, FormMessage, FormScreen, Heading, LinkButton, pickerStyles, PrimaryButton } from "@/components/form";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";
import { parseAge, parseFeet, parseInches, parseWeight } from "@/lib/validation";

export default function ProfileBuilderScreen() {
  const { session } = useAuth();
  const [age, setAge] = useState("");
  const [gender, setGender] = useState<string | null>(null);
  const [feet, setFeet] = useState("");
  const [inches, setInches] = useState("");
  const [weight, setWeight] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const next = async () => {
    if (!age || !gender || !feet || !inches || !weight) {
      setError("Please fill out all fields.");
      return;
    }
    const a = parseAge(age);
    const f = parseFeet(feet);
    const i = parseInches(inches);
    const w = parseWeight(weight);
    const problem = a.error ?? f.error ?? i.error ?? w.error;
    if (problem) {
      setError(problem);
      return;
    }

    setError("");
    setSaving(true);
    const { error: saveError } = await supabase
      .from("profiles")
      .update({ age: a.value, gender, height: `${f.value}'${i.value}"`, weight: w.value })
      .eq("id", session!.user.id);
    setSaving(false);
    if (saveError) {
      setError("We couldn't save that. Check your connection and try again.");
      return;
    }
    router.push("/pickleball-experience");
  };

  return (
    <FormScreen>
      <Heading title="Build your profile" subtitle="Enter your information to get a personalized training plan." />

      <Field label="Age" keyboardType="number-pad" maxLength={3} value={age} onChangeText={setAge} />

      <Text style={{ color: "#aaa", fontSize: 14, marginBottom: 8, marginLeft: 4 }}>Gender</Text>
      <Dropdown
        data={[
          { label: "Male", value: "male" },
          { label: "Female", value: "female" },
          { label: "Other", value: "other" },
          { label: "Prefer not to say", value: "prefer_not_to_say" },
        ]}
        labelField="label"
        valueField="value"
        placeholder="Select"
        value={gender}
        onChange={(item) => setGender(item.value)}
        {...pickerStyles}
      />

      <View style={{ flexDirection: "row", gap: 12, marginTop: 16 }}>
        <View style={{ flex: 1 }}>
          <Field label="Height (feet)" keyboardType="number-pad" maxLength={1} value={feet} onChangeText={setFeet} />
        </View>
        <View style={{ flex: 1 }}>
          <Field label="Height (inches)" keyboardType="number-pad" maxLength={2} value={inches} onChangeText={setInches} />
        </View>
      </View>

      <Field label="Weight (lbs)" keyboardType="number-pad" maxLength={3} value={weight} onChangeText={setWeight} />

      <FormMessage error={error} />
      <PrimaryButton title="Next" onPress={next} loading={saving} />
      <LinkButton title="Log out" onPress={() => supabase.auth.signOut({ scope: "local" })} />
    </FormScreen>
  );
}
