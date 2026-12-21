# Expo HAS CHANGED

Read the exact versioned docs at https://docs.expo.dev/versions/v58.0.0/ before writing any code.

# PickleFit AI

Mobile app that generates and adapts 7-day pickleball training plans with AI.

## Tech stack

- Expo SDK 58, React Native 0.88, React 19, TypeScript 6 (strict); Hermes, New Architecture and React Compiler enabled
- Expo Router 58: file-based, typed routes. Import navigation APIs from `expo-router`, never `@react-navigation/*`
- Supabase: auth, Postgres, Edge Functions (Deno)
- Gemini 2.5 Flash (plans, called only from Edge Functions); ExerciseDB via RapidAPI (exercise data and GIFs)

## Folder layout

- `app/`: screens. `index.tsx` redirects to `/login`; `(tabs)/` holds Home, Plan, Progress, More
  - Onboarding: `create-account` → `profile-builder` → `pickleball-experience` → `goals` → `injuries-equipment`
- `lib/`: `supabase.ts` (shared client; URL and anon key are hardcoded), `xp.ts` (XP, levels, badges), `generatePlan.ts` (calls `generate-plan`). Import as `@/lib/...`; keep non-screen files out of `app/`, or the web export fails
- `components/`, `hooks/`, `constants/`: Expo template leftovers; `app/` doesn't import them
- `supabase/functions/`: Edge Functions
- `metro.config.js`: stubs `@opentelemetry/*` and `react-native-web-webview` with `otel-stub.js`
- `dist/`: generated and gitignored; don't edit or search it

## Running the app

1. `npm install`
2. Create `.env` with `EXPO_PUBLIC_RAPIDAPI_KEY=...` (exercise GIFs; bundled into the app, so not secret)
3. `npm start`, or `npm run android` / `npm run ios` / `npm run web`

Phone testing uses Expo Go, which must support SDK 58. The `sdk54` in the app name, slug and folder is historical.
Lint with `npm run lint`. There is no test suite. Don't run `npm run reset-project`: it moves or deletes `app/`.
The app uses the hosted Supabase project, so local runs touch real data.

## Edge Functions

Called with `supabase.functions.invoke(name, { body })`.

| Function | Called from | What it does |
| --- | --- | --- |
| `generate-plan` | Onboarding, Plan, Home, Profile | Takes `{ profile }`, returns `{ plan }` as text. The **caller** saves it to `profiles.current_plan` and `plan_created_at`. |
| `adjust-plan` | After a workout survey (`WorkoutActiveScreen`) or logged match (`LogMatchModal`) | Not awaited. Rewrites up to 2 uncompleted days and **saves them itself**, plus `profiles.last_adjustment`, which Home shows. |
| `import-exercises` | Not called by the app | One-time ExerciseDB import into `exercises`; uses about 130 API calls. |
| `get-exercise-gif` | Not called by the app | GIF lookup; screens call ExerciseDB directly instead. |

- Plans are plain text parsed by the app: keep the `Day N:` headers, section names and `---` separators in sync.
- Function secrets: `GEMINI_API_KEY`, `RAPIDAPI_KEY`. Supabase supplies `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- Functions with database access use the service role key, which bypasses RLS, so filter by user explicitly. `generate-plan` and `adjust-plan` take the user ID from the caller's verified token, never the request body.
