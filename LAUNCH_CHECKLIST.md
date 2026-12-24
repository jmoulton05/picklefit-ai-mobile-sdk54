# Launch checklist

## 1. Go live on the server
- [x] Deploy `generate-plan`, `adjust-plan` and `delete-account` (done December 24, 2026)
- [x] Remove `import-exercises` from the live project (done December 24, 2026; the code stays in the repo)
- [x] Stop strangers calling internal database functions (done December 24, 2026) with:

  ```sql
  revoke execute on function public.handle_new_user() from public, anon, authenticated;
  revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  revoke execute on function public.get_user_percentiles(uuid) from public, anon;
  ```

## 2. Supabase dashboard
- [ ] Authentication > Emails > SMTP: connect an email service. The built-in one sends only a few emails an hour
- [ ] Authentication > Emails > "Reset password" template: include `{{ .Token }}`, or users never see their code
- [ ] Authentication: turn on leaked password protection (may need a paid plan)

## 3. Contact and legal
- [ ] A working support inbox. `support@picklefit.app` can't receive mail today. If you use another address, change it in `lib/config.ts`
- [ ] Put the privacy policy on a public web page (both stores ask for the link)
- [ ] Have someone qualified read the Privacy Policy and Terms

## 4. Costs
- [ ] Set a budget alert and a daily limit for Gemini in Google Cloud. The app has no per-user limit on new plans
- [ ] Check that your RapidAPI plan covers the GIF traffic you expect

## 5. Test on a real phone
- [ ] Sign up, onboarding, create a plan, finish a workout, log a match
- [ ] Lock the phone during a workout and a rest timer
- [ ] Reset password by email, log out and in, delete the test account

## 6. Stores
- [ ] Confirm the app ID `com.jmoulton05.picklefitai` in `app.json`. It is permanent after the first upload
- [ ] Apple Developer account ($99/year), Google Play account ($25 once)
- [ ] Screenshots, description, age rating, and the privacy questionnaires (health and fitness data, shared with Google Gemini)
- [ ] A test login for the reviewers
- [ ] Build with `npx eas-cli build --platform all --profile production`
