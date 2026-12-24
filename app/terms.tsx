import { LegalScreen } from "@/components/legal-screen";
import { MIN_AGE, SUPPORT_EMAIL } from "@/lib/config";

const SECTIONS = [
  { title: "1. Using PickleFit", content: `You must be at least ${MIN_AGE} years old to use PickleFit. If you are under 18, you need a parent's or guardian's permission. Keep your password private; you're responsible for activity on your account.` },
  { title: "2. Not medical advice", content: "PickleFit provides general fitness and pickleball information. It isn't medical advice and doesn't replace a doctor, physical therapist or in-person coach. Talk to a doctor before starting a new exercise program, especially if you're pregnant, injured or have a health condition. Stop right away and get help if you feel pain, dizziness, chest discomfort or shortness of breath." },
  { title: "3. AI-generated plans", content: "Your training plans are written by artificial intelligence and may contain mistakes or suggestions that don't suit you. Use your own judgment, choose weights you can control, and skip anything that doesn't feel safe." },
  { title: "4. Exercise risk", content: "Exercise and pickleball carry a risk of injury. By using PickleFit, you choose to take part and accept that risk, to the extent the law allows." },
  { title: "5. Fair use", content: "Don't misuse the app. That includes trying to access other people's accounts, disrupting the service, copying our content in bulk, or using it to break the law. We may suspend accounts that do." },
  { title: "6. Other companies' content", content: "Exercise demos, drill videos and gear links come from other companies. We don't control them and aren't responsible for them. Brand names belong to their owners, and listing one doesn't mean it sponsors or endorses PickleFit." },
  { title: "7. The service", content: "We provide PickleFit as is. We may change or stop features, and we can't promise it will always be available or free of errors. To the extent the law allows, we aren't liable for indirect losses that come from using the app." },
  { title: "8. Ending your account", content: "You can stop using PickleFit anytime and delete your account in More → Settings → Delete Account." },
  { title: "9. Changes", content: "If we change these terms, we'll update the date at the top. Continuing to use PickleFit after a change means you accept the new terms." },
  { title: "10. Contact", content: `Questions? Email ${SUPPORT_EMAIL}.` },
];

export default function TermsScreen() {
  return (
    <LegalScreen
      title="Terms of Service"
      lastUpdated="December 24, 2026"
      intro="These are the rules for using PickleFit AI. By creating an account, you agree to them."
      sections={SECTIONS}
    />
  );
}
