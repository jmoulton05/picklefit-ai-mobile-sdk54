import { FunctionsHttpError } from "@supabase/supabase-js";
import { splitPlanIntoDays } from "@/lib/plan";
import { supabase } from "@/lib/supabase";

const DEFAULT_ERROR = "We couldn't create your plan. Please try again in a moment.";

// Creates a new 7-day plan from the signed-in user's saved profile, stores it,
// and returns the text. Errors carry a message that is safe to show. Callers
// must have the user's AI consent first (see requestAiConsent in lib/auth).
export async function generateAndSavePlan(): Promise<string> {
  const { data: userData } = await supabase.auth.getUser();
  if (!userData.user) throw new Error("Please check your connection and log in again.");
  const userId = userData.user.id;

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", userId)
    .maybeSingle();
  if (profileError || !profile) throw new Error("We couldn't load your profile. Please try again.");

  const { data, error } = await supabase.functions.invoke("generate-plan", { body: { profile } });

  if (error) {
    let message = DEFAULT_ERROR;
    if (error instanceof FunctionsHttpError) {
      // The function sends a friendly `message` when the AI is overloaded.
      const body = await error.context.json().catch(() => null);
      if (typeof body?.message === "string") message = body.message;
    }
    throw new Error(message);
  }

  // Never replace a working plan with an incomplete one.
  if (typeof data?.plan !== "string" || splitPlanIntoDays(data.plan).length < 7) {
    throw new Error(DEFAULT_ERROR);
  }

  const { error: saveError } = await supabase
    .from("profiles")
    .update({ current_plan: data.plan, plan_created_at: new Date().toISOString() })
    .eq("id", userId);
  if (saveError) throw new Error("Your plan was created but couldn't be saved. Please try again.");

  return data.plan;
}

// Asks the AI coach to review upcoming days. Runs in the background: the Home
// screen shows any changes. Does nothing if AI coaching is turned off.
export async function adjustPlanInBackground(): Promise<void> {
  try {
    const { data } = await supabase.auth.getSession();
    if (!data.session?.user.user_metadata?.ai_consent_at) return;
    await supabase.functions.invoke("adjust-plan", { body: {} });
  } catch {
    // Optional extra; the current plan still works.
  }
}
