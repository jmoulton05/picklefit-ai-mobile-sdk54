import { router } from "expo-router";
import { useState } from "react";
import { BackButton, Field, FormMessage, FormScreen, Heading, LinkButton, PrimaryButton } from "@/components/form";
import { friendlyAuthError } from "@/lib/auth-errors";
import { supabase } from "@/lib/supabase";
import { isValidEmail, MIN_PASSWORD_LENGTH } from "@/lib/validation";

// Resets a password with a code sent by email. Supabase's "Reset password"
// email template must include {{ .Token }} for the code to appear.
export default function ForgotPasswordScreen() {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [verified, setVerified] = useState(false);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [loading, setLoading] = useState(false);

  const cleanEmail = email.trim().toLowerCase();

  const sendCode = async () => {
    setInfo("");
    if (!isValidEmail(email)) {
      setError("Please enter a valid email address.");
      return;
    }
    setError("");
    setLoading(true);
    const { error: authError } = await supabase.auth.resetPasswordForEmail(cleanEmail);
    setLoading(false);
    if (authError) {
      setError(friendlyAuthError(authError));
      return;
    }
    setStep("code");
    setVerified(false);
    setInfo(`If ${cleanEmail} has an account, a code is on its way. Check your spam folder too.`);
  };

  const savePassword = async () => {
    if (!code.trim()) {
      setError("Please enter the code from your email.");
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      setError(`Your password needs at least ${MIN_PASSWORD_LENGTH} characters.`);
      return;
    }
    setError("");
    setInfo("");
    setLoading(true);
    // A code works once, so don't send it again if only the password was rejected.
    if (!verified) {
      const { error: codeError } = await supabase.auth.verifyOtp({ email: cleanEmail, token: code.trim(), type: "recovery" });
      if (codeError) {
        setLoading(false);
        setError(friendlyAuthError(codeError));
        return;
      }
      setVerified(true);
    }
    const { error: passwordError } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (passwordError) {
      setError(friendlyAuthError(passwordError));
      return;
    }
    router.replace("/");
  };

  return (
    <FormScreen>
      <BackButton />
      <Heading
        title="Reset Password"
        subtitle={step === "email" ? "We'll email you a code to set a new password." : "Enter the code and choose a new password."}
      />

      {step === "email" ? (
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          onSubmitEditing={sendCode}
        />
      ) : (
        <>
          <Field label="Code" value={code} onChangeText={setCode} autoComplete="one-time-code" textContentType="oneTimeCode" keyboardType="number-pad" editable={!verified} />
          <Field
            label="New password"
            hint={`At least ${MIN_PASSWORD_LENGTH} characters`}
            secure
            value={password}
            onChangeText={setPassword}
            autoComplete="new-password"
            textContentType="newPassword"
          />
        </>
      )}

      <FormMessage error={error} info={info} />
      {step === "email" ? (
        <PrimaryButton title="Send Code" onPress={sendCode} loading={loading} />
      ) : (
        <>
          <PrimaryButton title="Save New Password" onPress={savePassword} loading={loading} />
          {!verified && !loading ? <LinkButton title="Send a new code" onPress={sendCode} /> : null}
        </>
      )}
    </FormScreen>
  );
}
