import { router } from "expo-router";
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Dropdown, MultiSelect } from "react-native-element-dropdown";
import { BackButton, FormMessage, FormScreen, Heading, pickerStyles, PrimaryButton } from "@/components/form";
import { useAuth } from "@/lib/auth";
import { supabase } from "@/lib/supabase";

const PICKLE_OPTIONS = [
  { label: "Dinking", value: "dinking" },
  { label: "Serves/Returns", value: "serves_returns" },
  { label: "Third shot", value: "third_shot" },
  { label: "Volleys", value: "volleys" },
  { label: "Resets", value: "resets" },
  { label: "Lobs", value: "lobs" },
  { label: "Overheads/Putaways", value: "overheads_putaways" },
  { label: "Footwork/Positioning", value: "footwork_positioning" },
  { label: "Flicks", value: "flicks" },
  { label: "Speedups", value: "speedups" },
  { label: "Counters", value: "counters" },
];

const FITNESS_OPTIONS = [
  { label: "Speed", value: "speed" },
  { label: "Endurance", value: "endurance" },
  { label: "Strength", value: "strength" },
  { label: "Balance/Stability", value: "balance_stability" },
  { label: "Agility", value: "agility" },
  { label: "Flexibility/Mobility", value: "flexibility_mobility" },
  { label: "Reaction Time", value: "reaction_time" },
  { label: "Injury Prevention", value: "injury_prevention" },
  { label: "Weight Loss", value: "weight_loss" },
];

const flatListProps = {
  showsVerticalScrollIndicator: true,
  indicatorStyle: "white" as const,
  persistentScrollbar: true,
};

export default function GoalsScreen() {
  const [goal, setGoal] = useState<string | null>(null);
  const [pickleFocus, setPickleFocus] = useState<string[]>([]);
  const [fitnessFocus, setFitnessFocus] = useState<string[]>([]);
  const { session } = useAuth();
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const allPickleSelected = pickleFocus.length === PICKLE_OPTIONS.length;
  const allFitnessSelected = fitnessFocus.length === FITNESS_OPTIONS.length;

  const toggleAllPickle = () => {
    setPickleFocus(allPickleSelected ? [] : PICKLE_OPTIONS.map((o) => o.value));
  };

  const toggleAllFitness = () => {
    setFitnessFocus(allFitnessSelected ? [] : FITNESS_OPTIONS.map((o) => o.value));
  };

  const next = async () => {
    if (!goal || pickleFocus.length === 0 || fitnessFocus.length === 0) {
      setError("Please choose a goal and at least one focus area of each kind.");
      return;
    }
    setError("");
    setSaving(true);
    const { error: saveError } = await supabase
      .from("profiles")
      .update({ goal, pickle_focus_area: pickleFocus, fit_focus_area: fitnessFocus })
      .eq("id", session!.user.id);
    setSaving(false);
    if (saveError) {
      setError("We couldn't save that. Check your connection and try again.");
      return;
    }
    router.push("/injuries-equipment");
  };

  return (
    <FormScreen>
      <BackButton />
      <Heading title="Set Your Goals" subtitle="Your plan will be built around these." />

      <View style={{ gap: 18 }}>
        {/* Overall goal */}
        <Dropdown
          data={[
            { label: "Learn the fundamentals", value: "learn_fundamentals" },
            { label: "Improve fitness", value: "improve_fitness" },
            { label: "General improvement", value: "general_improvement" },
            { label: "Want to be 5.0+", value: "be_5.0" },
          ]}
          labelField="label"
          valueField="value"
          placeholder="Select an overall goal"
          value={goal}
          onChange={(item) => setGoal(item.value)}
          {...pickerStyles}
        />

        {/* Pickleball focus */}
        <View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <Text style={{ color: "#aaa", fontSize: 14 }}>Pickleball Focus Areas</Text>
            <Pressable onPress={toggleAllPickle}>
              <Text style={{ color: "#22c55e", fontSize: 14, fontWeight: "600" }}>
                {allPickleSelected ? "Deselect All" : "Select All"}
              </Text>
            </Pressable>
          </View>
          <MultiSelect
            data={PICKLE_OPTIONS}
            labelField="label"
            valueField="value"
            placeholder="Select pickleball focus area(s)"
            value={pickleFocus}
            onChange={(item) => setPickleFocus(item)}
            flatListProps={flatListProps}
            {...pickerStyles}
          />
          <Text style={{ color: "#888", fontSize: 12, marginTop: 6, marginLeft: 4 }}>
            Scroll to see all options
          </Text>
        </View>

        {/* Fitness focus */}
        <View>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <Text style={{ color: "#aaa", fontSize: 14 }}>Fitness Focus Areas</Text>
            <Pressable onPress={toggleAllFitness}>
              <Text style={{ color: "#22c55e", fontSize: 14, fontWeight: "600" }}>
                {allFitnessSelected ? "Deselect All" : "Select All"}
              </Text>
            </Pressable>
          </View>
          <MultiSelect
            data={FITNESS_OPTIONS}
            labelField="label"
            valueField="value"
            placeholder="Select fitness focus area(s)"
            value={fitnessFocus}
            onChange={(item) => setFitnessFocus(item)}
            flatListProps={flatListProps}
            {...pickerStyles}
          />
          <Text style={{ color: "#888", fontSize: 12, marginTop: 6, marginLeft: 4 }}>
            Scroll to see all options
          </Text>
        </View>

        <FormMessage error={error} />
        <PrimaryButton title="Next" onPress={next} loading={saving} />
      </View>
    </FormScreen>
  );
}
