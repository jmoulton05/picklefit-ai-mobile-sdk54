import { router } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { BackButton, Field, FormMessage, FormScreen, Heading, PrimaryButton } from "@/components/form";
import { friendlyAuthError } from "@/lib/auth-errors";
import { supabase } from "@/lib/supabase";
import { isValidEmail, MIN_PASSWORD_LENGTH } from "@/lib/validation";

export default function CreateAccountScreen() {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  const createAccount = async () => {
    setInfo("");
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password || !confirmPassword) {
      setError("Please fill out all fields.");
      return;
    }
    if (!isValidEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Your password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setError("");
    setLoading(true);
    // On success the root layout notices the new session and starts onboarding.
    const { data, error: authError } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: { data: { first_name: firstName.trim(), last_name: lastName.trim() } },
    });
    setLoading(false);
    if (authError) {
      setError(friendlyAuthError(authError));
    } else if (!data.session) {
      // Only happens if email confirmation is turned on in Supabase.
      setInfo("Almost done! Tap the link we emailed you, then come back and log in.");
    }
  };

  const link = { color: "#22c55e" };

  return (
    <FormScreen>
      <BackButton />
      <Heading title="Create Account" />

      <Field label="First name" value={firstName} onChangeText={setFirstName} autoComplete="given-name" textContentType="givenName" maxLength={50} />
      <Field label="Last name" value={lastName} onChangeText={setLastName} autoComplete="family-name" textContentType="familyName" maxLength={50} />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="username"
        keyboardType="email-address"
      />
      <Field
        label="Password"
        hint={`At least ${MIN_PASSWORD_LENGTH} characters`}
        secure
        value={password}
        onChangeText={setPassword}
        autoComplete="new-password"
        textContentType="newPassword"
      />
      <Field
        label="Confirm password"
        secure
        value={confirmPassword}
        onChangeText={setConfirmPassword}
        autoComplete="new-password"
        textContentType="newPassword"
      />

      <Text style={{ color: "#aaa", fontSize: 13, lineHeight: 20, textAlign: "center", marginBottom: 12 }}>
        By creating an account you agree to our{" "}
        <Text accessibilityRole="link" style={link} onPress={() => router.push("/terms")}>Terms of Service</Text> and{" "}
        <Text accessibilityRole="link" style={link} onPress={() => router.push("/privacy")}>Privacy Policy</Text>.
      </Text>

      <FormMessage error={error} info={info} />
      <PrimaryButton title="Create Account" onPress={createAccount} loading={loading} />
    </FormScreen>
  );
}
