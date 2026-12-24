import { useState } from "react";
import { Text } from "react-native";
import { BackButton, Field, FormMessage, FormScreen, Heading, PrimaryButton } from "@/components/form";
import { SUPPORT_EMAIL } from "@/lib/config";
import { supabase } from "@/lib/supabase";

export default function DeleteAccountScreen() {
  const [confirmation, setConfirmation] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const deleteAccount = async () => {
    setError("");
    setLoading(true);
    const { data, error: deleteError } = await supabase.functions.invoke("delete-account", { method: "POST", body: {} });
    if (deleteError || !data?.deleted) {
      setLoading(false);
      setError(`We couldn't delete your account. Please try again, or email ${SUPPORT_EMAIL}.`);
      return;
    }
    // Clears the login saved on this phone; the root layout then shows Log In.
    await supabase.auth.signOut({ scope: "local" });
  };

  return (
    <FormScreen>
      <BackButton />
      <Heading title="Delete Account" />
      <Text style={{ color: "#d1d5db", fontSize: 16, lineHeight: 24, marginBottom: 24 }}>
        This permanently deletes your account, profile, training plan, workout history, matches, XP and badges.
        It can&apos;t be undone.
      </Text>
      <Field
        label="Type DELETE to confirm"
        value={confirmation}
        onChangeText={setConfirmation}
        autoCapitalize="characters"
        autoCorrect={false}
      />
      <FormMessage error={error} />
      <PrimaryButton
        title="Delete My Account"
        destructive
        disabled={confirmation.trim().toUpperCase() !== "DELETE"}
        loading={loading}
        onPress={deleteAccount}
      />
    </FormScreen>
  );
}
