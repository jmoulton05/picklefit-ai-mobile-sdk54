import type { Session } from "@supabase/supabase-js";
import { createContext, use, useEffect, useRef, useState, type ReactNode } from "react";
import { AiConsentModal } from "@/components/ai-consent-modal";
import { supabase } from "@/lib/supabase";

interface AuthContextValue {
  session: Session | null;
  // True until we know who is logged in and whether they finished onboarding.
  loading: boolean;
  onboarded: boolean;
  markOnboarded: () => void;
  hasAiConsent: boolean;
  // Resolves to true once the user has agreed to share data with the AI.
  requestAiConsent: () => Promise<boolean>;
  setAiConsent: (agreed: boolean) => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function useAuth() {
  const value = use(AuthContext);
  if (!value) throw new Error("useAuth must be used inside AuthProvider");
  return value;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionLoaded, setSessionLoaded] = useState(false);
  const [profileStatus, setProfileStatus] = useState<{ userId: string; onboarded: boolean } | null>(null);
  const [consentVisible, setConsentVisible] = useState(false);
  const resolveConsent = useRef<((agreed: boolean) => void) | null>(null);

  const userId = session?.user.id;

  useEffect(() => {
    // Fires once at startup with the saved session, then on every change.
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      setSession(next);
      setSessionLoaded(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    supabase
      .from("profiles")
      .select("profile_completed")
      .eq("id", userId)
      .maybeSingle()
      .then(({ data, error }) => {
        if (cancelled) return;
        // If this check fails (e.g. offline), open the app rather than
        // sending an existing user back through onboarding.
        setProfileStatus({ userId, onboarded: error ? true : !!data?.profile_completed });
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  const statusKnown = !userId || profileStatus?.userId === userId;
  const hasAiConsent = !!session?.user.user_metadata?.ai_consent_at;

  const setAiConsent = async (agreed: boolean) => {
    const { error } = await supabase.auth.updateUser({
      data: { ai_consent_at: agreed ? new Date().toISOString() : null },
    });
    return !error;
  };

  const requestAiConsent = async () => {
    if (hasAiConsent) return true;
    resolveConsent.current?.(false);
    setConsentVisible(true);
    return new Promise<boolean>((resolve) => {
      resolveConsent.current = resolve;
    });
  };

  const answerConsent = (agreed: boolean) => {
    setConsentVisible(false);
    resolveConsent.current?.(agreed);
    resolveConsent.current = null;
  };

  return (
    <AuthContext
      value={{
        session,
        loading: !sessionLoaded || !statusKnown,
        onboarded: !!userId && profileStatus?.userId === userId && profileStatus.onboarded,
        markOnboarded: () => userId && setProfileStatus({ userId, onboarded: true }),
        hasAiConsent,
        requestAiConsent,
        setAiConsent,
      }}
    >
      {children}
      <AiConsentModal
        visible={consentVisible}
        onAgree={async () => {
          const saved = await setAiConsent(true);
          if (saved) answerConsent(true);
          return saved;
        }}
        onDecline={() => answerConsent(false)}
      />
    </AuthContext>
  );
}
