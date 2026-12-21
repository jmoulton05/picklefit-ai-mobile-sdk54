import { createClient } from "jsr:@supabase/supabase-js@2";

// ─── Equipment translation: your onboarding values → ExerciseDB equipment ──────
// ExerciseDB uses its own equipment vocabulary. We map each onboarding option to
// the ExerciseDB equipment names it unlocks. "body weight" is ALWAYS included
// (no equipment needed), so even a "None" user gets a full bodyweight program.
const EQUIPMENT_MAP: Record<string, string[]> = {
  gym_access: [
    "barbell", "cable", "leverage machine", "smith machine", "dumbbell",
    "kettlebell", "ez barbell", "olympic barbell", "weighted", "assisted",
    "sled machine", "hammer", "trap bar", "resistance band", "band",
    "medicine ball", "stability ball", "bosu ball", "roller",
  ],
  dumbbells_medicine_ball: ["dumbbell", "medicine ball"],
  resistance_bands: ["resistance band", "band"],
  cardio_machines: [
    "elliptical machine", "stationary bike", "stepmill machine",
    "skierg machine", "upper body ergometer",
  ],
  jump_rope: ["rope"],
  agility_ladder: [],
  none: [],
  other: [],
};

Deno.serve(async (req) => {
  try {
    console.log("Function started");
    const apiKey = Deno.env.get("GEMINI_API_KEY");
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

    if (!apiKey || !supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: "Missing required environment secrets." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // ─── Verify the caller ─────────────────────────────────────────────────────
    // The service role key bypasses RLS, so the user ID must come from the
    // caller's verified token and never from the request body.
    const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: authData, error: authError } = token
      ? await supabase.auth.getUser(token)
      : { data: { user: null }, error: null };
    if (authError || !authData.user) {
      return new Response(
        JSON.stringify({ error: "Unauthorized" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      );
    }

    const body = await req.json();
    const profile = { ...body.profile, user_id: authData.user.id };
    console.log("Profile received, user_id:", profile.user_id);

    // ─── Fetch drill library (pickleball) ──────────────────────────────────────
    console.log("Fetching drills...");
    const userFocusAreas = [
      ...(profile.pickle_focus_area || []),
      ...(profile.fit_focus_area || []),
    ];

    const { data: drills, error: drillsError } = await supabase
      .from("drills")
      .select("name, category, skill_level, focus_areas, description, instructions, equipment, difficulty_min_dupr, difficulty_max_dupr")
      .or("difficulty_min_dupr.is.null,difficulty_min_dupr.lte." + profile.dupr_rating)
      .or("difficulty_max_dupr.is.null,difficulty_max_dupr.gte." + profile.dupr_rating)
      .limit(50);

    if (drillsError) {
      console.log("Drills error:", drillsError.message);
      return new Response(JSON.stringify({ error: drillsError.message }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }
    console.log("Drills fetched:", drills?.length || 0);

    const filteredDrills = (drills || [])
      .filter((drill) => {
        const drillFocus = drill.focus_areas || [];
        return (
          userFocusAreas.length === 0 ||
          drillFocus.some((f: string) => userFocusAreas.includes(f))
        );
      })
      .slice(0, 25);

    // Assign each drill a stable code (D1, D2, ...) and remember its exact name.
    // Gemini will reference drills BY CODE only, so it can never alter the name.
    const drillCodeToName: Record<string, string> = {};
    const drillLibraryText =
      filteredDrills.length > 0
        ? filteredDrills
            .map((drill, i) => {
              const code = `D${i + 1}`;
              drillCodeToName[code] = drill.name;
              return `${code} | ${drill.name}
  Category: ${drill.category}
  Skill Level: ${drill.skill_level}
  Focus Areas: ${(drill.focus_areas || []).join(", ")}
  Description: ${drill.description}
  Instructions: ${drill.instructions}`;
            })
            .join("\n\n")
        : "No matching drills available.";

    // ─── Fetch strength/fitness exercises from our local ExerciseDB table ───────
    // Filter to what the user's equipment unlocks (+ always bodyweight),
    // then cap at ~50 with body-part variety so the prompt stays lean.
    console.log("Fetching strength exercises...");

    const userEquipment: string[] = profile.equipment || [];
    const unlocked = new Set<string>(["body weight"]); // always include bodyweight
    for (const opt of userEquipment) {
      for (const edbEquip of EQUIPMENT_MAP[opt] || []) {
        unlocked.add(edbEquip);
      }
    }
    const equipmentList = [...unlocked];

    const { data: allExercises } = await supabase
      .from("exercises")
      .select("name, body_part, target_muscle, equipment")
      .in("equipment", equipmentList)
      .limit(400);

    // Distribute across body parts for variety, up to a cap. A larger, well-
    // distributed list means Gemini almost always finds a suitable approved
    // exercise and won't be tempted to write a name that isn't in the library.
    const EX_CAP = 80;
    const byBodyPart: Record<string, { name: string; target_muscle: string }[]> = {};
    for (const ex of allExercises || []) {
      const bp = ex.body_part || "other";
      if (!byBodyPart[bp]) byBodyPart[bp] = [];
      byBodyPart[bp].push({ name: ex.name, target_muscle: ex.target_muscle });
    }
    // Round-robin pick across body parts until we hit the cap.
    const selectedExercises: { name: string; target_muscle: string }[] = [];
    const bodyPartKeys = Object.keys(byBodyPart);
    let idx = 0;
    while (selectedExercises.length < EX_CAP && bodyPartKeys.some((k) => byBodyPart[k].length > 0)) {
      const bp = bodyPartKeys[idx % bodyPartKeys.length];
      const next = byBodyPart[bp].shift();
      if (next) selectedExercises.push(next);
      idx++;
    }

    // Title-case helper for professional display (ExerciseDB names are lowercase).
    // Keeps small connector words lowercase unless they're the first word.
    const SMALL_WORDS = new Set(["and", "or", "the", "of", "to", "for", "with", "a", "an", "on", "in"]);
    const titleCase = (s: string): string =>
      s
        .split(" ")
        .map((w, i) => {
          if (w.length === 0) return w;
          if (i > 0 && SMALL_WORDS.has(w.toLowerCase())) return w.toLowerCase();
          return w.charAt(0).toUpperCase() + w.slice(1);
        })
        .join(" ");

    // Assign each exercise a stable code (E1, E2, ...). Store the EXACT db name
    // (lowercase, for the demo lookup) and a nicely capitalized display name.
    const exerciseCodeToName: Record<string, string> = {};
    const exerciseLibraryText =
      selectedExercises.length > 0
        ? selectedExercises
            .map((e, i) => {
              const code = `E${i + 1}`;
              exerciseCodeToName[code] = titleCase(e.name);
              return `${code} | ${titleCase(e.name)} (targets: ${e.target_muscle || "general"})`;
            })
            .join("\n")
        : "No matching exercises available.";

    console.log("Strength exercises selected:", selectedExercises.length);

    // ─── Fetch recent workout feedback ────────────────────────────────────────
    console.log("Fetching feedback...");
    const { data: recentFeedback } = await supabase
      .from("workout_feedback")
      .select("difficulty, energy_level, satisfaction, pain_discomfort, notes, created_at, workout_id")
      .eq("user_id", profile.user_id)
      .order("created_at", { ascending: false })
      .limit(5);

    let feedbackWithWorkouts: any[] = [];
    if (recentFeedback && recentFeedback.length > 0) {
      const workoutIds = recentFeedback.map((f: any) => f.workout_id).filter(Boolean);
      const { data: workoutDetails } = await supabase
        .from("workouts")
        .select("id, theme, day_number, duration_seconds, user_id")
        .in("id", workoutIds)
        .eq("user_id", profile.user_id);

      const workoutMap: Record<string, any> = {};
      for (const w of workoutDetails || []) {
        workoutMap[w.id] = w;
      }

      feedbackWithWorkouts = recentFeedback
        .filter((f: any) => workoutMap[f.workout_id])
        .map((f: any) => ({ ...f, workout: workoutMap[f.workout_id] }));
    }
    console.log("Feedback entries:", feedbackWithWorkouts.length);

    // ─── Fetch total completed workouts ───────────────────────────────────────
    console.log("Fetching workout count...");
    const { data: workoutCountData } = await supabase
      .from("workouts")
      .select("id")
      .eq("user_id", profile.user_id)
      .not("completed_at", "is", null);

    const totalWorkouts = workoutCountData?.length || 0;
    const planCycle = Math.floor(totalWorkouts / 7) + 1;
    console.log("Total workouts:", totalWorkouts, "Plan cycle:", planCycle);

    // ─── Fetch personal bests ─────────────────────────────────────────────────
    console.log("Fetching personal bests...");
    const { data: recentSets } = await supabase
      .from("exercise_sets")
      .select("weight_lbs, reps, duration_seconds, workout_exercise_id, workout_exercises!inner(user_id)")
      .eq("workout_exercises.user_id", profile.user_id)
      .not("weight_lbs", "is", null)
      .order("weight_lbs", { ascending: false })
      .limit(50);

    const prMap: Record<string, { weight: number; reps: number }> = {};
    if (recentSets && recentSets.length > 0) {
      const exIds = [...new Set(recentSets.map((s: any) => s.workout_exercise_id))];
      const { data: exRows } = await supabase
        .from("workout_exercises")
        .select("id, exercise_name, user_id")
        .in("id", exIds)
        .eq("user_id", profile.user_id);

      const exMap: Record<string, string> = {};
      for (const ex of exRows || []) {
        exMap[ex.id] = ex.exercise_name;
      }

      for (const set of recentSets) {
        const name = exMap[(set as any).workout_exercise_id];
        if (!name) continue;
        if (!prMap[name] || ((set as any).weight_lbs || 0) > prMap[name].weight) {
          prMap[name] = { weight: (set as any).weight_lbs || 0, reps: (set as any).reps || 0 };
        }
      }
    }

    const prSummary = Object.entries(prMap)
      .slice(0, 8)
      .map(([name, { weight, reps }]) => `${name}: ${weight} lbs x ${reps} reps`)
      .join("\n");

    console.log("PRs found:", Object.keys(prMap).length);

    // ─── Build feedback context ───────────────────────────────────────────────
    const difficultyLabel = (n: number) =>
      n <= 1 ? "too easy" : n === 2 ? "easy" : n === 3 ? "just right" : n === 4 ? "hard" : "too hard";
    const energyLabel = (n: number) =>
      n <= 1 ? "completely drained" : n === 2 ? "tired" : n === 3 ? "okay" : n === 4 ? "good" : "energized";
    const satisfactionLabel = (n: number) =>
      n <= 1 ? "very unsatisfied" : n === 2 ? "unsatisfied" : n === 3 ? "satisfied" : n === 4 ? "very satisfied" : "excellent";

    let feedbackContext = "";

    if (feedbackWithWorkouts.length > 0) {
      const feedbackLines = feedbackWithWorkouts.map((f: any, i: number) => {
        const durationMin = f.workout?.duration_seconds
          ? Math.round(f.workout.duration_seconds / 60)
          : null;
        const parts = [
          `Workout ${i + 1}: "${f.workout?.theme || "Unknown"}" (Day ${f.workout?.day_number ?? "?"})`,
          f.difficulty ? `  - Difficulty: ${difficultyLabel(f.difficulty)} (${f.difficulty}/5)` : null,
          f.energy_level ? `  - Energy after: ${energyLabel(f.energy_level)} (${f.energy_level}/5)` : null,
          f.satisfaction ? `  - Satisfaction: ${satisfactionLabel(f.satisfaction)} (${f.satisfaction}/5)` : null,
          durationMin ? `  - Duration: ${durationMin} min` : null,
          f.pain_discomfort ? `  - Pain/discomfort: ${f.pain_discomfort}` : null,
          f.notes ? `  - User notes: ${f.notes}` : null,
        ].filter(Boolean);
        return parts.join("\n");
      });

      const rated = feedbackWithWorkouts.filter((f: any) => f.difficulty);
      const avgDifficulty = rated.length > 0
        ? rated.reduce((acc: number, f: any) => acc + f.difficulty, 0) / rated.length
        : 3;

      const ratedEnergy = feedbackWithWorkouts.filter((f: any) => f.energy_level);
      const avgEnergy = ratedEnergy.length > 0
        ? ratedEnergy.reduce((acc: number, f: any) => acc + f.energy_level, 0) / ratedEnergy.length
        : 3;

      const ratedSat = feedbackWithWorkouts.filter((f: any) => f.satisfaction);
      const avgSatisfaction = ratedSat.length > 0
        ? ratedSat.reduce((acc: number, f: any) => acc + f.satisfaction, 0) / ratedSat.length
        : 3;

      const difficultyAction =
        avgDifficulty < 2 ? "workouts were FAR TOO EASY — significantly increase sets, reps, and weight. Add supersets or reduce rest time." :
        avgDifficulty < 2.5 ? "workouts were too easy — increase weights by ~10%, add 1 extra set per exercise." :
        avgDifficulty > 4.2 ? "workouts were TOO HARD — reduce volume by 20%, drop sets from 4 to 3, increase rest time." :
        avgDifficulty > 3.8 ? "workouts were challenging — maintain similar intensity, focus on form over load." :
        "difficulty was well-balanced — maintain similar intensity with small progressive overload (~5% increase).";

      const energyAction =
        avgEnergy < 2 ? "user is consistently drained — cut session volume by 25%, add an active recovery day, reduce cardio." :
        avgEnergy < 2.5 ? "user feels tired after workouts — reduce total session length by 10 minutes." :
        avgEnergy > 4.2 ? "user recovers very well — can handle increased volume or an extra training day." :
        "";

      const satisfactionAction =
        avgSatisfaction < 2.5 ? "user is unsatisfied — significantly vary exercise selection, add more pickleball skill work, reduce repetitive gym exercises." :
        avgSatisfaction < 3 ? "user satisfaction is low — vary exercise selection and add more variety to skill days." :
        "";

      const painReports = feedbackWithWorkouts
        .filter((f: any) => f.pain_discomfort?.trim())
        .map((f: any) => f.pain_discomfort);

      const userNotes = feedbackWithWorkouts
        .filter((f: any) => f.notes?.trim())
        .map((f: any) => f.notes);

      feedbackContext = `
RECENT WORKOUT FEEDBACK (last ${feedbackWithWorkouts.length} sessions):
${feedbackLines.join("\n\n")}

ADAPTATION INSTRUCTIONS (act on these directly):
- Difficulty avg ${avgDifficulty.toFixed(1)}/5: ${difficultyAction}
- Energy avg ${avgEnergy.toFixed(1)}/5: ${energyAction || "energy levels are fine — no change needed."}
- Satisfaction avg ${avgSatisfaction.toFixed(1)}/5: ${satisfactionAction || "satisfaction is good — maintain current structure."}
${painReports.length > 0 ? `- INJURIES/PAIN REPORTED: ${painReports.join("; ")} — DO NOT include exercises that could aggravate these. Suggest alternatives.` : "- No pain reported — full exercise selection available."}
${userNotes.length > 0 ? `- User feedback notes: ${userNotes.join("; ")} — factor these into exercise selection and structure.` : ""}

This is plan cycle ${planCycle} for this user. ${planCycle > 1 ? "Ensure this plan is meaningfully different from previous cycles while maintaining progression." : "This is their first plan — start at an appropriate baseline."}`;

    } else {
      feedbackContext = `
RECENT WORKOUT FEEDBACK:
No feedback available yet — this is the user's first plan (cycle ${planCycle}). Use the profile data to make smart initial choices. Start at a moderate baseline that matches their stated fitness level.`;
    }

    const prContext = prSummary
      ? `\nKNOWN PERSONAL RECORDS (use for progressive overload — suggest slightly higher weights where appropriate):\n${prSummary}`
      : "\nNo personal records yet — use conservative starting weights appropriate for the user's profile.";

    // ─── Build prompt ─────────────────────────────────────────────────────────
    console.log("Building prompt and calling Gemini...");

    const systemInstruction = `You are PickleFit AI, an expert pickleball coach and fitness trainer.
You create safe, structured, and highly personalized 7-day training plans.
You MUST follow the exact output format provided — never skip days or add commentary outside the format.
You MUST act on every adaptation instruction in the feedback section — these are direct coaching adjustments, not suggestions.

CRITICAL — HOW TO REFERENCE EXERCISES AND DRILLS:
- The APPROVED EXERCISE LIBRARY and APPROVED DRILL LIBRARY each list items with a CODE (like E1, E2 or D1, D2).
- When you place a strength/fitness exercise in a Workout: or Fitness: section, write ONLY its code (e.g. "E7") where the name goes — never write the exercise's name.
- When you place a pickleball drill in a Pickleball Skill Work: section, write ONLY its code (e.g. "D3") — never write the drill's name.
- Warmup and Cooldown movements are freeform — write those normally (no codes needed).
- Only use codes that appear in the libraries. NEVER invent a code or write an exercise/drill name.
- ABSOLUTE RULE: every item in a Workout:, Fitness:, or Pickleball Skill Work: section MUST be a code from the libraries above. If you cannot find an ideal exercise, choose the CLOSEST suitable code that IS in the library — do NOT write a name from your own knowledge. An item written as a plain name (e.g. "Glute Bridge") instead of a code is INVALID and will be discarded, leaving the user's workout incomplete. Use codes only.
If pain or injury is reported, avoid those movement patterns entirely and choose safe alternative codes from the libraries.`;

    const userPrompt = `Create a personalized 7-day pickleball training plan for this user.

USER PROFILE:
- Age: ${profile.age} | Gender: ${profile.gender}
- Height: ${profile.height} | Weight: ${profile.weight}
- DUPR Rating: ${profile.dupr_rating}
- Current Workout Frequency: ${profile.workout_frequency} days/week
- Available Training Days: ${profile.days_per_week} days/week
- Session Length: ${profile.session_length} minutes
- Overall Goal: ${profile.goal}
- Pickleball Focus Areas: ${(profile.pickle_focus_area || []).join(", ")}
- Fitness Focus Areas: ${(profile.fit_focus_area || []).join(", ")}
- Injuries/Limitations: ${profile.injuries || "None"}
- Equipment Available: ${(profile.equipment || []).join(", ")}${profile.other_equipment ? `, ${profile.other_equipment}` : ""}
${feedbackContext}
${prContext}

APPROVED DRILL LIBRARY (reference these by CODE only, e.g. D1):
${drillLibraryText}

APPROVED EXERCISE LIBRARY (reference these by CODE only, e.g. E1):
${exerciseLibraryText}

RULES:
- Prioritize court time: roughly 70% of TRAINING days (excluding rest/recovery days) should be Pickleball Skill Work days, and about 30% should be gym/fitness days. For example: 7 training days → 5 pickleball / 2 gym; 6 → 4 pickleball / 2 gym; 4 → 3 pickleball / 1 gym; 3 → 2 pickleball / 1 gym. Round to whole days, always favoring pickleball when it's not even.
- Spread the gym days out across the week rather than clustering them together
- On gym days, suggest playing a casual game if the user feels up to it
- Respect injuries — avoid any movements that aggravate them
- Respect all pain reports from feedback — choose safe alternative codes
- Keep all workouts within ${profile.session_length} minutes
- Sets/reps for strength work: follow the adaptation instructions above
- Apply progressive overload across the week using known PRs as baseline
- Include warmup and cooldown every day (these are freeform, no codes)
- Add rest or active recovery days based on availability

OUTPUT FORMAT — follow this exactly for all 7 days:

Day 1: [Theme, e.g. "Lower Body Strength + Game Play"]
Warmup:
- [freeform movement, ~5 min]

[Workout: OR Fitness: OR Pickleball Skill Work:]
- [CODE]: [sets x reps or duration] — [brief instruction]

Cooldown:
- [freeform stretch, ~5 min]

---

Repeat for Day 2 through Day 7. In Workout/Fitness/Pickleball sections, every item must start with a CODE (E# or D#), not a name. Do not add any text before Day 1 or after Day 7.`;

    // ─── Call Gemini (with retry on transient 503/429 overload errors) ─────────
    const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

    const callGemini = async () => {
      return await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemInstruction }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.4,
              topP: 0.9,
              maxOutputTokens: 8192,
            },
          }),
        }
      );
    };

    // Gemini sometimes returns 503 (overloaded) or 429 (rate limited) under load.
    // These are transient, so retry a few times with increasing waits before
    // giving up. Most requests succeed on the 2nd or 3rd attempt.
    const MAX_ATTEMPTS = 4;
    let response: Response | null = null;
    for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
      response = await callGemini();
      console.log(`Gemini attempt ${attempt} status:`, response.status);

      // Success or a non-retryable error → stop looping.
      if (response.ok || (response.status !== 503 && response.status !== 429)) {
        break;
      }

      // Transient error and we have attempts left → wait, then retry.
      if (attempt < MAX_ATTEMPTS) {
        const waitMs = 1000 * Math.pow(2, attempt - 1); // 1s, 2s, 4s
        console.log(`Gemini ${response.status} — retrying in ${waitMs}ms...`);
        await sleep(waitMs);
      }
    }

    if (!response) {
      return new Response(JSON.stringify({ error: "No response from Gemini." }), {
        status: 503,
        headers: { "Content-Type": "application/json" },
      });
    }

    const data = await response.json();

    if (!response.ok) {
      console.log("Gemini error:", JSON.stringify(data));
      // Friendlier message for the overload case so the app can show something nice.
      const friendly =
        response.status === 503 || response.status === 429
          ? "The AI is experiencing high demand right now. Please try again in a moment."
          : "Something went wrong generating your plan. Please try again.";
      return new Response(JSON.stringify({ error: data, message: friendly }), {
        status: response.status,
        headers: { "Content-Type": "application/json" },
      });
    }

    let plan = data.candidates?.[0]?.content?.parts?.[0]?.text || "No plan generated.";
    console.log("Plan generated, length:", plan.length);

    // ─── Substitute codes → real names ─────────────────────────────────────────
    // Gemini referenced exercises/drills by code (E#, D#). Swap each code for its
    // exact name so the user sees real, correctly-spelled, capitalized names and
    // the demo lookup resolves perfectly.
    //
    // GUARANTEE: exercise/drill items must come from the approved libraries only.
    // In Workout/Fitness/Pickleball sections, every item line MUST contain a valid
    // code. Any such line that (a) has an unresolved code, or (b) has NO code at
    // all (Gemini wrote a raw name), is DROPPED — so an invented name can never
    // reach the user. Warmup/Cooldown lines are freeform and never dropped.
    let resolved = 0;
    let droppedLines = 0;

    // Track which section we're in as we walk the lines.
    const CODED_SECTION = /^(workout|fitness|pickleball skill work)\s*:/i;
    const FREEFORM_SECTION = /^(warmup|cooldown)\s*:/i;
    const SECTION_HEADER = /^[A-Za-z].*:\s*$/; // a "Section:" header line
    let inCodedSection = false;

    plan = plan
      .split("\n")
      .map((line: string) => {
        const trimmed = line.trim();

        // Update section context on header lines.
        if (CODED_SECTION.test(trimmed)) { inCodedSection = true; return line; }
        if (FREEFORM_SECTION.test(trimmed)) { inCodedSection = false; return line; }
        // A Day header or blank line — keep, doesn't change coded context meaningfully.
        if (/^Day\s+\d+\s*:/i.test(trimmed) || /^===/.test(trimmed) || /^---/.test(trimmed) || trimmed === "") {
          return line;
        }

        // Is this an item line (starts with a bullet)?
        const isItem = /^[-•*]/.test(trimmed);

        // Replace any E#/D# codes in the line with their resolved names.
        let hadCode = false;
        let unresolved = false;
        const newLine = line.replace(/\b([ED])(\d+)\b/g, (match: string, kind: string, num: string) => {
          hadCode = true;
          const code = `${kind}${num}`;
          const name = kind === "E" ? exerciseCodeToName[code] : drillCodeToName[code];
          if (name) { resolved++; return name; }
          unresolved = true;
          return match;
        });

        // In a coded section, an item line MUST have a resolved code. Drop it if
        // it had an unresolved code OR no code at all (a raw name Gemini invented).
        if (inCodedSection && isItem) {
          if (unresolved || !hadCode) { droppedLines++; return null; }
        }

        return newLine;
      })
      .filter((line: string | null) => line !== null)
      .join("\n");

    console.log("Codes resolved to names:", resolved, "| dropped invalid lines:", droppedLines);

    return new Response(JSON.stringify({ plan }), {
      headers: { "Content-Type": "application/json" },
    });

  } catch (error) {
    console.log("Caught error:", String(error));
    return new Response(JSON.stringify({ error: String(error) }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});