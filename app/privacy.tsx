import { LegalScreen } from "@/components/legal-screen";
import { MIN_AGE, SUPPORT_EMAIL } from "@/lib/config";

const SECTIONS = [
  {
    title: "1. Information we collect",
    content:
      "Account details: your name and email address, and a password that is stored only in encrypted (hashed) form.\n\nProfile details: age, gender, height, weight, DUPR rating, training schedule, goals, injuries and equipment.\n\nActivity: workouts, exercises, sets, reps, weights, times, notes, match scores and notes, post-workout ratings, any pain you report, XP and badges.\n\nWe don't collect your location, contacts or photos, and the app contains no advertising or analytics trackers.",
  },
  {
    title: "2. How we use it",
    content:
      "We use your information to run your account, create and adjust your training plan, show your progress, and compare your XP and DUPR rating with other players as anonymous percentages. We don't sell your information or use it for advertising.",
  },
  {
    title: "3. AI coaching",
    content:
      "If you agree, we send Google Gemini the details needed to write or adjust your plan: age, gender, height, weight, DUPR rating, goals, injuries, equipment, workout feedback and notes, personal records and match trends. We don't send your name or email. Google handles this information under its own API terms. You can turn AI coaching off in Settings; you can still use the plan you already have.",
  },
  {
    title: "4. Other services we rely on",
    content:
      "Supabase stores your account and app data and runs our server code.\n\nExerciseDB, through RapidAPI, supplies exercise demos. Our server requests them, so those companies don't learn who you are.\n\nYouTube plays drill videos. When you open one, YouTube receives information from your device under Google's privacy policy.\n\nExpo delivers app updates and receives basic technical information, such as your app version and device type.\n\nLinks in the Gear section open other companies' websites, which have their own privacy policies.",
  },
  {
    title: "5. Security",
    content:
      "Your information is encrypted while it travels between the app and our servers, and database rules limit each account to its own records. No system is perfectly secure, so we can't promise absolute security.",
  },
  {
    title: "6. Keeping and deleting your information",
    content:
      "We keep your information while your account is open. You can delete your account anytime in More → Settings → Delete Account. This removes your account, profile, plan, workouts, feedback and matches from our database right away. Copies in our provider's backups are removed as those backups expire.",
  },
  {
    title: "7. Your choices",
    content:
      `You can view and change your profile in the app, turn AI coaching off, or delete your account. Depending on where you live, you may have other rights, such as asking for a copy of your information. Email ${SUPPORT_EMAIL} to make a request.`,
  },
  {
    title: "8. Children",
    content: `PickleFit is not for children under ${MIN_AGE}, and we don't knowingly collect their information. If you believe a child has created an account, contact us and we'll delete it.`,
  },
  {
    title: "9. Changes",
    content: "If we change this policy, we'll update the date at the top. We'll ask for your agreement again if we want to use your information in a new way that needs it.",
  },
  { title: "10. Contact", content: `Questions? Email ${SUPPORT_EMAIL}.` },
];

export default function PrivacyScreen() {
  return (
    <LegalScreen
      title="Privacy Policy"
      lastUpdated="December 24, 2026"
      intro="This policy explains what PickleFit AI collects, why, who we share it with, and the choices you have."
      sections={SECTIONS}
    />
  );
}
