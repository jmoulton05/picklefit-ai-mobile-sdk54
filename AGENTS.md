# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing any code.

# PickleFit AI

Mobile app that generates and adapts 7-day pickleball training plans with AI.

## Tech stack

- Expo SDK 58, React Native 0.88, React 19, TypeScript 6 (strict); Hermes, New Architecture and React Compiler enabled
- Expo Router 58: file-based, typed routes. Import navigation APIs from `expo-router`, never `@react-navigation/*`
- Supabase: auth, Postgres, Edge Functions (Deno)
- Gemini 3.5 Flash-Lite (plans, called only from Edge Functions); ExerciseDB via RapidAPI (exercise data and GIFs)

## Folder layout

- `app/`: screens. `index.tsx` shows login or opens the app; `_layout.tsx` locks screens by login state, so log in/out never navigate by hand; `(tabs)/` holds Home, Plan, Progress, More
  - Onboarding: `create-account` → `profile-builder` → `pickleball-experience` → `goals` → `injuries-equipment`
  - `community`, `planScreen` and `verify-email` are unfinished and locked off in `_layout.tsx`
- `lib/`: `supabase.ts` (shared client; URL and anon key are hardcoded), `auth.tsx` (`useAuth`: session, onboarding, AI consent), `plan.ts` (parsing, streaks), `generatePlan.ts` (plan calls), `validation.ts`, `config.ts` (support email), `xp.ts` (XP, badges). Import as `@/lib/...`; keep non-screen files out of `app/`, or the web export fails
- `components/`: `form.tsx`, `legal-screen.tsx`, `ai-consent-modal.tsx`, `exercise-gif.tsx`, `LogMatchModal.tsx`, `GameLogModal.tsx` are ours; the rest, plus `hooks/` and `constants/`, are unused Expo template leftovers
- `supabase/functions/`: Edge Functions
- `metro.config.js`: stubs `@opentelemetry/*` and `react-native-web-webview` with `otel-stub.js`
- `dist/`: generated and gitignored; don't edit or search it

## Running the app

1. `npm install`
2. `npm start`, or `npm run android` / `npm run ios` / `npm run web`

Phone testing uses Expo Go, which must support SDK 58. The `sdk54` in the slug and folder is historical.
Lint with `npm run lint`. There is no test suite. Don't run `npm run reset-project`: it moves or deletes `app/`.
The app uses the hosted Supabase project, so local runs touch real data.

## Edge Functions

Called with `supabase.functions.invoke(name, { body })`, except `get-exercise-gif`, which is loaded as an image URL.

| Function | Called from | What it does |
| --- | --- | --- |
| `generate-plan` | Onboarding, Plan, Home, Profile | Reads the saved profile, returns `{ plan }` as text, or an error with a user-ready `message`. The **caller** saves it to `profiles.current_plan` and `plan_created_at`. |
| `adjust-plan` | After a workout survey (`WorkoutActiveScreen`) or logged match (`LogMatchModal`) | Not awaited. Rewrites up to 2 uncompleted days and **saves them itself**, plus `profiles.last_adjustment`, which Home shows. |
| `delete-account` | `app/delete-account.tsx` | Permanently deletes the caller; all their rows cascade. |
| `import-exercises` | Not called by the app, not deployed | One-time ExerciseDB import into `exercises`; uses about 130 API calls. |
| `get-exercise-gif` | `components/exercise-gif.tsx` (workout and library demos) | `GET ?exerciseId=`, returns the GIF. Needs a signed-in user and keeps the RapidAPI key on the server. |

- `_shared/` holds code used by several functions. `generate-plan` and `adjust-plan` refuse users without `ai_consent_at` in their metadata.
- Plans are plain text parsed by the app: keep the `Day N:` headers, section names and `---` separators in sync.
- Never put API keys in `EXPO_PUBLIC_*` variables: they ship inside the app.
- Function secrets: `GEMINI_API_KEY`, `RAPIDAPI_KEY`. Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- Functions with database access use the service role key, which bypasses RLS, so filter by user explicitly. `generate-plan`, `adjust-plan` and `delete-account` take the user ID from the caller's verified token, never the request body.
