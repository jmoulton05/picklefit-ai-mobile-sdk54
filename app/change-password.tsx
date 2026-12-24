import { useState } from "react";
import { BackButton, Field, FormMessage, FormScreen, Heading, PrimaryButton } from "@/components/form";
import { useAuth } from "@/lib/auth";
import { friendlyAuthError } from "@/lib/auth-errors";
import { supabase } from "@/lib/supabase";
import { MIN_PASSWORD_LENGTH } from "@/lib/validation";

export default function ChangePasswordScreen() {
  const { session } = useAuth();
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  const save = async () => {
    setInfo("");
    if (!current || !next || !confirm) {
      setError("Please fill out all fields.");
      return;
    }
    if (next.length < MIN_PASSWORD_LENGTH) {
      setError(`Your new password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (next !== confirm) {
      setError("New passwords do not match.");
      return;
    }
    const email = session?.user.email;
    if (!email) return;

    setError("");
    setLoading(true);
    // Check the current password first, so a borrowed phone can't change it.
    const { error: checkError } = await supabase.auth.signInWithPassword({ email, password: current });
    if (checkError) {
      setLoading(false);
      setError(checkError.code === "invalid_credentials" ? "Your current password is incorrect." : friendlyAuthError(checkError));
      return;
    }
    const { error: updateError } = await supabase.auth.updateUser({ password: next });
    setLoading(false);
    if (updateError) {
      setError(friendlyAuthError(updateError));
      return;
    }
    setCurrent("");
    setNext("");
    setConfirm("");
    setInfo("Your password has been changed.");
  };

  return (
    <FormScreen>
      <BackButton />
      <Heading title="Change Password" />
      <Field label="Current password" secure value={current} onChangeText={setCurrent} autoComplete="current-password" textContentType="password" />
      <Field label="New password" hint={`At least ${MIN_PASSWORD_LENGTH} characters`} secure value={next} onChangeText={setNext} autoComplete="new-password" textContentType="newPassword" />
      <Field label="Confirm new password" secure value={confirm} onChangeText={setConfirm} autoComplete="new-password" textContentType="newPassword" />
      <FormMessage error={error} info={info} />
      <PrimaryButton title="Save Password" onPress={save} loading={loading} />
    </FormScreen>
  );
}
