import { router } from "expo-router";
import { useState } from "react";
import { Text } from "react-native";
import { Field, FormMessage, FormScreen, Heading, LinkButton, PrimaryButton } from "@/components/form";
import { friendlyAuthError } from "@/lib/auth-errors";
import { supabase } from "@/lib/supabase";

export default function LoginScreen() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const logIn = async () => {
    if (!email.trim() || !password) {
      setError("Please enter your email and password.");
      return;
    }
    setError("");
    setLoading(true);
    // On success the root layout notices the new session and leaves this screen.
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    setLoading(false);
    if (authError) setError(friendlyAuthError(authError));
  };

  return (
    <FormScreen centered>
      <Text style={{ color: "#22c55e", fontSize: 22, fontWeight: "700", marginBottom: 10 }}>PickleFit AI</Text>
      <Heading title="Welcome!" subtitle="Log in to continue your training plan." />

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
        secure
        value={password}
        onChangeText={setPassword}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={logIn}
      />

      <FormMessage error={error} />
      <PrimaryButton title="Log In" onPress={logIn} loading={loading} />
      <LinkButton title="Forgot password?" onPress={() => router.push("/forgot-password")} />
      <LinkButton title="New here? Create an account" onPress={() => router.push("/create-account")} />
    </FormScreen>
  );
}
