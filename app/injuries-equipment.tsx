import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { MultiSelect } from "react-native-element-dropdown";
import { BackButton, Field, FormMessage, FormScreen, Heading, LinkButton, pickerStyles, PrimaryButton } from "@/components/form";
import { useAuth } from "@/lib/auth";
import { generateAndSavePlan } from "@/lib/generatePlan";
import { supabase } from "@/lib/supabase";
import { normalizeEquipment } from "@/lib/validation";

const EQUIPMENT_OPTIONS = [
  { label: "Gym Access", value: "gym_access" },
  { label: "Dumbbells/Medicine Ball", value: "dumbbells_medicine_ball" },
  { label: "Resistance Bands", value: "resistance_bands" },
  { label: "Cardio Machines", value: "cardio_machines" },
  { label: "Jump Rope", value: "jump_rope" },
  { label: "Agility Ladder", value: "agility_ladder" },
  { label: "None", value: "none" },
  { label: "Other", value: "other" },
];

const STEPS = [
  { at: 0, pct: 10, msg: "Saving your profile..." },
  { at: 2500, pct: 35, msg: "Analyzing your goals..." },
  { at: 5500, pct: 60, msg: "Building your pickleball workouts..." },
  { at: 9000, pct: 85, msg: "Finalizing your 7-day plan..." },
  { at: 25000, pct: 95, msg: "Still working. This can take up to a minute..." },
];

export default function InjuriesEquipmentScreen() {
  const { session, markOnboarded, requestAiConsent } = useAuth();
  const [injuries, setInjuries] = useState("");
  const [equipment, setEquipment] = useState<string[]>([]);
  const [otherEquipment, setOtherEquipment] = useState("");
  const [error, setError] = useState("");
  const [profileSaved, setProfileSaved] = useState(false);
  const [generating, setGenerating] = useState(false);
  const [progress, setProgress] = useState(STEPS[0]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };
  useEffect(() => clearTimers, []);

  const openApp = (href: "/plan" | "/home") => {
    markOnboarded();
    if (router.canDismiss()) router.dismissAll();
    router.replace(href);
  };

  const generate = async () => {
    if (equipment.length === 0) {
      setError('Please select your equipment, or choose "None".');
      return;
    }
    if (equipment.includes("other") && !otherEquipment.trim()) {
      setError("Please specify your other equipment.");
      return;
    }

    setError("");
    setGenerating(true);
    setProgress(STEPS[0]);

    const { error: saveError } = await supabase
      .from("profiles")
      .update({
        injuries: injuries.trim() || "None",
        equipment,
        other_equipment: equipment.includes("other") ? otherEquipment.trim() : "",
        profile_completed: true,
      })
      .eq("id", session!.user.id);
    if (saveError) {
      setGenerating(false);
      setError("We couldn't save that. Check your connection and try again.");
      return;
    }
    setProfileSaved(true);

    if (!(await requestAiConsent())) {
      setGenerating(false);
      setError("Your profile is saved. PickleFit needs your OK to use the AI coach before it can create a plan.");
      return;
    }

    clearTimers();
    timers.current = STEPS.map((step) => setTimeout(() => setProgress(step), step.at));
    try {
      await generateAndSavePlan();
      openApp("/plan");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Please try again.");
      setGenerating(false);
    } finally {
      clearTimers();
    }
  };

  if (generating) {
    return (
      <FormScreen centered>
        <Heading title="Creating your plan" subtitle="Your coach is putting together seven days just for you." />
        <Text accessibilityLiveRegion="polite" style={{ color: "#fff", fontSize: 16, fontWeight: "600", textAlign: "center", marginBottom: 12 }}>
          {progress.msg}
        </Text>
        <View style={{ height: 12, backgroundColor: "#1a1a1a", borderRadius: 20, overflow: "hidden" }}>
          <View style={{ height: "100%", width: `${progress.pct}%`, backgroundColor: "#22c55e", borderRadius: 20 }} />
        </View>
        <ActivityIndicator size="small" color="#22c55e" style={{ marginTop: 20 }} />
      </FormScreen>
    );
  }

  return (
    <FormScreen>
      <BackButton />
      <Heading title="Injuries & Equipment" subtitle="We'll plan around both." />

      <Field
        label="Current or past injuries (optional)"
        placeholder="e.g. sore left knee"
        value={injuries}
        onChangeText={setInjuries}
        maxLength={500}
        multiline
      />

      <Text style={{ color: "#aaa", fontSize: 14, marginBottom: 8, marginLeft: 4 }}>Available equipment</Text>
      <MultiSelect
        data={EQUIPMENT_OPTIONS}
        labelField="label"
        valueField="value"
        placeholder={equipment.length ? `${equipment.length} selected` : "Select"}
        value={equipment}
        onChange={(items) => setEquipment(normalizeEquipment(equipment, items))}
        flatListProps={{ showsVerticalScrollIndicator: true, indicatorStyle: "white", persistentScrollbar: true }}
        {...pickerStyles}
      />
      <Text style={{ color: "#888", fontSize: 12, marginTop: 6, marginLeft: 4, marginBottom: 16 }}>Scroll to see all options</Text>

      {equipment.includes("other") && (
        <Field label="Other equipment" value={otherEquipment} onChangeText={setOtherEquipment} maxLength={200} />
      )}

      <Text style={{ color: "#888", fontSize: 13, lineHeight: 19, textAlign: "center", marginBottom: 14 }}>
        Plans are general fitness guidance, not medical advice. Check with a doctor before starting if you have an injury or health condition.
      </Text>

      <FormMessage error={error} />
      <PrimaryButton title={profileSaved ? "Try Again" : "Generate Plan"} onPress={generate} />
      {profileSaved ? <LinkButton title="Skip for now" onPress={() => openApp("/home")} /> : null}
    </FormScreen>
  );
}
